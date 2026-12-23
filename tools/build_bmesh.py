#!/usr/bin/env python3
"""
Builds compact BM3D binary 3D mesh assets parsed directly in Pure Blood WASM (`src/bmesh.blood`).
Format (little-endian):
  Header (24 bytes):
    magic: 4 bytes ("BM3D")
    vert_count: u32
    idx_count: u32
    scale_x, scale_y, scale_z: f32 (multiplier for i16/32767.0)
  Vertices (vert_count * 16 bytes):
    px, py, pz: i16 ([-32767..32767] -> * scale / 32767.0)
    nx, ny, nz: i8  ([-127..127])
    meta: u8        ((limb_id << 4) | submat)
    u, v: u16       ([0..65535] -> [0..1])
    rgb565: u16     (per-vertex albedo/part tint)
  Indices (idx_count * 2 bytes):
    u16 indices
"""
import io, json, math, os, struct, subprocess
import numpy as np
from PIL import Image

OUT_DIR = "platforms/web/assets/meshes"
PBR_DIR = "platforms/web/assets/pbr"
os.makedirs(OUT_DIR, exist_ok=True)


def pack_rgb565(r, g, b):
    ri = max(0, min(31, int(round(r * 31.0))))
    gi = max(0, min(63, int(round(g * 63.0))))
    bi = max(0, min(31, int(round(b * 31.0))))
    return (ri << 11) | (gi << 5) | bi


def load_glb(path):
    data = open(path, "rb").read()
    magic, ver, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF"
    clen, ctype = struct.unpack_from("<II", data, 12)
    j = json.loads(data[20 : 20 + clen].decode("utf-8"))
    off = 20 + clen
    bin_blob = b""
    if off + 8 <= len(data):
        blen, btype = struct.unpack_from("<II", data, off)
        bin_blob = data[off + 8 : off + 8 + blen]
    return j, bin_blob


def read_accessor(j, bin_blob, idx):
    acc = j["accessors"][idx]
    bv = j["bufferViews"][acc["bufferView"]]
    comp_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    n_map = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
    dtype = np.dtype(comp_map[acc["componentType"]])
    nc = n_map[acc["type"]]
    count = acc["count"]
    byte_off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = bv.get("byteStride", 0)
    elem_bytes = dtype.itemsize * nc
    if stride == 0 or stride == elem_bytes:
        arr = np.frombuffer(bin_blob, dtype=dtype, count=count * nc, offset=byte_off)
    else:
        raw = np.frombuffer(bin_blob, dtype=np.uint8, count=stride * (count - 1) + elem_bytes, offset=byte_off)
        arr = np.lib.stride_tricks.as_strided(raw, shape=(count, elem_bytes), strides=(stride, 1)).copy().view(dtype)
    arr = arr.reshape((count, nc)) if nc > 1 else arr.reshape((count,))
    if acc.get("normalized", False):
        if dtype == np.uint8:
            arr = arr.astype(np.float32) / 255.0
        elif dtype == np.uint16:
            arr = arr.astype(np.float32) / 65535.0
    return arr


def mat4_trs(t=(0, 0, 0), r=(0, 0, 0, 1), s=(1, 1, 1)):
    x, y, z, w = r
    rot = np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0],
        [0, 0, 0, 1],
    ], dtype=np.float64)
    sc = np.diag([s[0], s[1], s[2], 1.0])
    tr = np.eye(4, dtype=np.float64)
    tr[:3, 3] = t
    return tr @ rot @ sc


def node_local_mat(node):
    if "matrix" in node:
        return np.array(node["matrix"], dtype=np.float64).reshape((4, 4)).T
    t = node.get("translation", [0, 0, 0])
    r = node.get("rotation", [0, 0, 0, 1])
    s = node.get("scale", [1, 1, 1])
    return mat4_trs(t, r, s)


def compute_world_mats(j, local_overrides=None):
    n = len(j.get("nodes", []))
    parents = [-1] * n
    for i, nd in enumerate(j.get("nodes", [])):
        for c in nd.get("children", []):
            parents[c] = i
    locals_m = [node_local_mat(nd) for nd in j.get("nodes", [])]
    if local_overrides:
        for k, v in local_overrides.items():
            locals_m[k] = v
    worlds = [None] * n

    def get_w(i):
        if worlds[i] is not None:
            return worlds[i]
        if parents[i] == -1:
            worlds[i] = locals_m[i]
        else:
            worlds[i] = get_w(parents[i]) @ locals_m[i]
        return worlds[i]

    for i in range(n):
        get_w(i)
    return worlds


def recompute_smooth_normals(pos, indices):
    nor = np.zeros_like(pos, dtype=np.float64)
    tris = indices.reshape((-1, 3))
    p0 = pos[tris[:, 0]]
    p1 = pos[tris[:, 1]]
    p2 = pos[tris[:, 2]]
    fn = np.cross(p1 - p0, p2 - p0)
    np.add.at(nor, tris[:, 0], fn)
    np.add.at(nor, tris[:, 1], fn)
    np.add.at(nor, tris[:, 2], fn)
    lens = np.linalg.norm(nor, axis=1, keepdims=True)
    nor = np.where(lens > 1e-8, nor / np.maximum(lens, 1e-8), np.array([[0, 1, 0]]))
    return nor.astype(np.float32)


def cluster_decimate(pos, nor, uv, meta, rgb, indices, grid_res=46):
    """Fast topology-preserving vertex-clustering decimation grouped by meta (submat+limb) so material boundaries stay razor sharp!"""
    if len(pos) == 0 or len(indices) == 0:
        return pos, nor, uv, meta, rgb, indices
    pmin = pos.min(axis=0)
    pmax = pos.max(axis=0)
    span = np.maximum(pmax - pmin, 1e-5)
    q = np.floor((pos - pmin) / span * grid_res).astype(np.int64)
    # Quantize normal octant too (dot threshold ~60 deg) so hard body creases stay crisp!
    nq = np.floor((nor + 1.0) * 1.49).astype(np.int64)
    keys = (
        (meta.astype(np.int64) << 44)
        | ((q[:, 0] & 0x3FF) << 34)
        | ((q[:, 1] & 0x3FF) << 24)
        | ((q[:, 2] & 0x3FF) << 14)
        | ((nq[:, 0] & 0x7) << 11)
        | ((nq[:, 1] & 0x7) << 8)
        | ((nq[:, 2] & 0x7) << 5)
    )
    uniq, inv = np.unique(keys, return_inverse=True)
    nv = len(uniq)
    cnt = np.bincount(inv, minlength=nv).astype(np.float64)[:, None]
    npos = np.zeros((nv, 3), dtype=np.float64)
    nnor = np.zeros((nv, 3), dtype=np.float64)
    nuv = np.zeros((nv, 2), dtype=np.float64)
    nrgb = np.zeros((nv, 3), dtype=np.float64)
    nmeta = np.zeros((nv,), dtype=np.uint8)
    for d in range(3):
        npos[:, d] = np.bincount(inv, weights=pos[:, d], minlength=nv)
        nnor[:, d] = np.bincount(inv, weights=nor[:, d], minlength=nv)
        nrgb[:, d] = np.bincount(inv, weights=rgb[:, d], minlength=nv)
    for d in range(2):
        nuv[:, d] = np.bincount(inv, weights=uv[:, d], minlength=nv)
    nmeta[inv] = meta

    npos /= cnt
    nrgb /= cnt
    nuv /= cnt
    nl = np.linalg.norm(nnor, axis=1, keepdims=True)
    nnor = np.where(nl > 1e-6, nnor / np.maximum(nl, 1e-6), np.array([[0, 1, 0]]))

    tris = inv[indices.reshape((-1, 3))]
    keep = (tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 2] != tris[:, 0])
    tris = tris[keep]
    # Remove unused vertices
    used, new_idx = np.unique(tris.reshape(-1), return_inverse=True)
    return (
        npos[used].astype(np.float32),
        nnor[used].astype(np.float32),
        nuv[used].astype(np.float32),
        nmeta[used],
        nrgb[used].astype(np.float32),
        new_idx.astype(np.uint32),
    )


def write_bmesh(out_path, pos, nor, uv, meta, rgb, indices, normalize_mode="unit_box"):
    assert len(pos) <= 65535, f"Too many vertices for u16: {len(pos)}"
    pmin = pos.min(axis=0)
    pmax = pos.max(axis=0)
    center = 0.5 * (pmin + pmax)
    ext = np.maximum(pmax - pmin, 1e-5)

    if normalize_mode == "unit_box":
        # Map cleanly to [-0.5, +0.5] per axis (matches Blood instance scale directly!)
        pos_n = (pos - center) / ext
    elif normalize_mode == "uniform_bottom":
        # Uniform scale so height = 1.0, feet at y = -0.5, centered in XZ
        s = ext[1]
        pos_n = pos.copy()
        pos_n[:, 0] = (pos[:, 0] - center[0]) / s
        pos_n[:, 1] = (pos[:, 1] - pmin[1]) / s - 0.5
        pos_n[:, 2] = (pos[:, 2] - center[2]) / s
    elif normalize_mode == "uniform_center":
        s = float(ext.max())
        pos_n = (pos - center) / s
    else:
        pos_n = pos.copy()

    scale = np.maximum(np.abs(pos_n).max(axis=0), 1e-4).astype(np.float32)
    qpos = np.clip(np.round(pos_n / scale * 32767.0), -32767, 32767).astype(np.int16)
    nl = np.linalg.norm(nor, axis=1, keepdims=True)
    nor_u = np.where(nl > 1e-6, nor / np.maximum(nl, 1e-6), np.array([[0, 1, 0]]))
    qnor = np.clip(np.round(nor_u * 127.0), -127, 127).astype(np.int8)
    quv = np.clip(np.round(np.mod(uv, 1.0) * 65535.0), 0, 65535).astype(np.uint16)

    buf = bytearray()
    buf += struct.pack("<4sIIfff", b"BM3D", len(pos_n), len(indices), float(scale[0]), float(scale[1]), float(scale[2]))
    for i in range(len(pos_n)):
        c565 = pack_rgb565(float(rgb[i, 0]), float(rgb[i, 1]), float(rgb[i, 2]))
        buf += struct.pack(
            "<hhhbbbBHHH",
            int(qpos[i, 0]), int(qpos[i, 1]), int(qpos[i, 2]),
            int(qnor[i, 0]), int(qnor[i, 1]), int(qnor[i, 2]),
            int(meta[i]),
            int(quv[i, 0]), int(quv[i, 1]),
            int(c565),
        )
    buf += indices.astype(np.uint16).tobytes()
    open(out_path, "wb").write(buf)
    print(f"WROTE {out_path:46s} verts={len(pos_n):5d} tris={len(indices)//3:5d} size={len(buf)//1024:4d}KB scale={scale.round(3)}")


def collect_nodes(j, bin_blob, worlds, node_filter, mat_classifier, flip_z=False, rot_y_180=False):
    all_p, all_n, all_u, all_m, all_c, all_i = [], [], [], [], [], []
    vbase = 0
    for ni, nd in enumerate(j.get("nodes", [])):
        if "mesh" not in nd:
            continue
        nm = nd.get("name", "")
        if not node_filter(ni, nm):
            continue
        W = worlds[ni]
        R = W[:3, :3]
        Nmat = np.linalg.inv(R).T
        det_neg = np.linalg.det(R) < 0
        mesh = j["meshes"][nd["mesh"]]
        for pr in mesh.get("primitives", []):
            attrs = pr["attributes"]
            p = read_accessor(j, bin_blob, attrs["POSITION"]).astype(np.float64)
            nv = len(p)
            if "NORMAL" in attrs:
                n = read_accessor(j, bin_blob, attrs["NORMAL"]).astype(np.float64)
            else:
                n = np.tile(np.array([[0.0, 1.0, 0.0]]), (nv, 1))
            if "TEXCOORD_0" in attrs:
                u = read_accessor(j, bin_blob, attrs["TEXCOORD_0"]).astype(np.float32)
            else:
                u = np.zeros((nv, 2), dtype=np.float32)
            idx = read_accessor(j, bin_blob, pr["indices"]).astype(np.uint32) if "indices" in pr else np.arange(nv, dtype=np.uint32)

            p_w = (p @ R.T) + W[:3, 3]
            n_w = n @ Nmat.T
            if rot_y_180:
                p_w[:, 0] = -p_w[:, 0]
                p_w[:, 2] = -p_w[:, 2]
                n_w[:, 0] = -n_w[:, 0]
                n_w[:, 2] = -n_w[:, 2]
            if flip_z:
                p_w[:, 2] = -p_w[:, 2]
                n_w[:, 2] = -n_w[:, 2]
                det_neg = not det_neg
            if det_neg:
                t = idx.reshape((-1, 3))
                idx = t[:, [0, 2, 1]].reshape(-1)

            mat_idx = pr.get("material", 0)
            mname = j["materials"][mat_idx].get("name", "") if "materials" in j and mat_idx < len(j["materials"]) else ""
            submat, col = mat_classifier(nm, mname, mat_idx, u)
            all_p.append(p_w.astype(np.float32))
            all_n.append(n_w.astype(np.float32))
            all_u.append(u)
            all_m.append(np.full((nv,), submat, dtype=np.uint8))
            if isinstance(col, np.ndarray):
                all_c.append(col.astype(np.float32))
            else:
                all_c.append(np.tile(np.array([col], dtype=np.float32), (nv, 1)))
            all_i.append(idx + vbase)
            vbase += nv
    return (
        np.concatenate(all_p), np.concatenate(all_n), np.concatenate(all_u),
        np.concatenate(all_m), np.concatenate(all_c), np.concatenate(all_i),
    )


def build_ferrari():
    j, blob = load_glb("/tmp/gm_assets/ferrari_raw.glb")
    worlds = compute_world_mats(j)

    # Check forward axis of Ferrari body
    ext_names = {"body", "glass", "chrome", "lights", "lights_red", "leds", "grills", "plastic_gray", "metal", "carbon_fibre_trim", "carbon fibre", "wipers", "yellow_trim", "trim", "brakes"}

    def ferrari_mat(nname, mname, mi, u):
        ml = mname.lower()
        nl = nname.lower()
        if ml == "body_color" or nl == "body":
            return 0, (1.0, 1.0, 1.0)            # 0 = inherit vehicle clearcoat paint!
        if "glass_gray" in ml or nl == "glass":
            return 1, (0.05, 0.08, 0.12)         # 1 = reflective tinted glass
        if "chrome" in ml or "metal" in ml or nl in ("chrome", "metal", "rim_rr", "wheel", "nuts"):
            return 2, (0.82, 0.84, 0.88)         # 2 = mirror chrome / alloy
        if "projector" in ml or "led" in ml or nl in ("lights", "leds"):
            return 4, (1.0, 0.96, 0.84)          # 4 = HDR glowing Xenon headlight
        if "taillight" in ml or nl in ("lights_red", "brakes"):
            return 5, (1.0, 0.08, 0.06)          # 5 = HDR glowing crimson taillight
        if "yellow" in ml or nl == "yellow_trim":
            return 6, (0.98, 0.80, 0.08)         # 6 = fixed trim accent (caliper/badge)
        if "leather_red" in ml:
            return 6, (0.45, 0.08, 0.08)
        return 3, (0.07, 0.075, 0.085)           # 3 = matte tire / carbon / dark trim

    # Body (only exterior nodes under main, skipping heavy hidden seat upholstery!)
    p, n, u, m, c, idx = collect_nodes(j, blob, worlds, lambda ni, nm: nm in ext_names and ni <= 21, ferrari_mat, rot_y_180=True)
    p, n, u, m, c, idx = cluster_decimate(p, n, u, m, c, idx, grid_res=46)
    write_bmesh(f"{OUT_DIR}/ferrari_body.bmesh", p, n, u, m, c, idx, normalize_mode="unit_box")

    # Single detailed Ferrari 5-spoke Wheel + Tire + Brake (wheel_rr subtree = nodes 23..28)
    pw, nw, uw, mw, cw, idxw = collect_nodes(j, blob, worlds, lambda ni, nm: 23 <= ni <= 28, ferrari_mat, rot_y_180=True)
    pw, nw, uw, mw, cw, idxw = cluster_decimate(pw, nw, uw, mw, cw, idxw, grid_res=22)
    write_bmesh(f"{OUT_DIR}/ferrari_wheel.bmesh", pw, nw, uw, mw, cw, idxw, normalize_mode="unit_box")


def build_suv():
    j, blob = load_glb("/tmp/gm_assets/suv_luxury.glb")
    worlds = compute_world_mats(j)
    cm = np.array(Image.open("/tmp/gm_assets/suv_colormap.png").convert("RGB"), dtype=np.float32) / 255.0
    ch, cw_img, _ = cm.shape

    def suv_mat(nname, mname, mi, u):
        px = np.clip((np.mod(u[:, 0], 1.0) * (cw_img - 1)).astype(np.int32), 0, cw_img - 1)
        py = np.clip((np.mod(u[:, 1], 1.0) * (ch - 1)).astype(np.int32), 0, ch - 1)
        cols = cm[py, px]
        # Classify per-vertex later; return default here
        return 0, cols

    p, n, u, m, c, idx = collect_nodes(j, blob, worlds, lambda ni, nm: nm == "body", suv_mat, rot_y_180=False)
    # Auto-classify glass, headlights, taillights, dark trim, and main body paint from sampled colormap!
    for i in range(len(p)):
        r, g, b = float(c[i, 0]), float(c[i, 1]), float(c[i, 2])
        if r > 0.72 and g < 0.35 and b < 0.35:
            m[i] = 5  # Crimson glowing taillight!
        elif r > 0.80 and g > 0.75 and b > 0.50:
            m[i] = 4  # Bright Xenon headlight!
        elif b > r + 0.08 and r < 0.55:
            m[i] = 1  # Tinted reflective glass window!
            c[i] = [0.06, 0.09, 0.14]
        elif max(r, g, b) < 0.25:
            m[i] = 3  # Matte dark bumper/grille/trim
        elif abs(r - g) < 0.08 and abs(g - b) < 0.08 and r > 0.60:
            m[i] = 2  # Chrome trim
        else:
            m[i] = 0  # Main painted G-Class/SUV body -> inherits instance paint color!
            c[i] = [1.0, 1.0, 1.0]
    write_bmesh(f"{OUT_DIR}/suv_body.bmesh", p, n, u, m, c, idx, normalize_mode="unit_box")


def build_soldier():
    j, blob = load_glb("/tmp/gm_assets/Soldier.glb")
    # 1. Extract real Vanguard diffuse texture -> platforms/web/assets/pbr/mat6_diff.jpg (512x512)!
    im_def = j["images"][1]  # vanguard_vanguard_diffuse_tga
    bv = j["bufferViews"][im_def["bufferView"]]
    img_bytes = blob[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]]
    im = Image.open(io.BytesIO(img_bytes)).convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    im.save(f"{PBR_DIR}/mat6_diff.jpg", quality=88)
    print(f"Saved real Soldier diffuse texture -> {PBR_DIR}/mat6_diff.jpg")

    # 2. Evaluate the REAL Mixamo "Idle" skeletal pose at t=0 so Soldier stands combat-ready (not T-pose)!
    idle_anim = next(a for a in j["animations"] if a.get("name") == "Idle")
    node_trs = {}
    for ni, nd in enumerate(j["nodes"]):
        node_trs[ni] = [
            list(nd.get("translation", [0.0, 0.0, 0.0])),
            list(nd.get("rotation", [0.0, 0.0, 0.0, 1.0])),
            list(nd.get("scale", [1.0, 1.0, 1.0])),
        ]
    for ch in idle_anim["channels"]:
        tgt = ch["target"]
        ni = tgt["node"]
        path = tgt["path"]
        samp = idle_anim["samplers"][ch["sampler"]]
        out_arr = read_accessor(j, blob, samp["output"])
        val = out_arr[0].tolist()
        if path == "translation":
            node_trs[ni][0] = val
        elif path == "rotation":
            node_trs[ni][1] = val
        elif path == "scale":
            node_trs[ni][2] = val
    overrides = {ni: mat4_trs(trs[0], trs[1], trs[2]) for ni, trs in node_trs.items()}
    worlds = compute_world_mats(j, overrides)

    # Skinning helper: evaluate real 4-bone linear blend skinning & tag limb_id for real-time run swing!
    all_p, all_n, all_u, all_m, all_c, all_i = [], [], [], [], [], []
    vbase = 0
    for ni in [1, 2]:  # vanguard_Mesh (body) + vanguard_visor (helmet visor)
        nd = j["nodes"][ni]
        sk = j["skins"][nd["skin"]]
        joints = sk["joints"]
        ibms = read_accessor(j, blob, sk["inverseBindMatrices"]).astype(np.float64).reshape((-1, 4, 4))
        # glTF MAT4 is column-major
        ibms = np.transpose(ibms, (0, 2, 1))
        W_mesh_inv = np.linalg.inv(worlds[ni])
        joint_mats = np.array([W_mesh_inv @ worlds[jn] @ ibms[k] for k, jn in enumerate(joints)])

        # Map each joint index to limb_id (0=torso/head, 1=left_leg, 2=right_leg, 3=left_arm, 4=right_arm)
        j_limb = np.zeros(len(joints), dtype=np.uint8)
        for k, jn in enumerate(joints):
            jname = j["nodes"][jn].get("name", "").lower()
            if "leftupleg" in jname or "leftleg" in jname or "leftfoot" in jname or "lefttoe" in jname:
                j_limb[k] = 1
            elif "rightupleg" in jname or "rightleg" in jname or "rightfoot" in jname or "righttoe" in jname:
                j_limb[k] = 2
            elif "leftarm" in jname or "leftforearm" in jname or "lefthand" in jname:
                j_limb[k] = 3
            elif "rightarm" in jname or "rightforearm" in jname or "righthand" in jname:
                j_limb[k] = 4

        mesh = j["meshes"][nd["mesh"]]
        for pr in mesh["primitives"]:
            attrs = pr["attributes"]
            p = read_accessor(j, blob, attrs["POSITION"]).astype(np.float64)
            n = read_accessor(j, blob, attrs["NORMAL"]).astype(np.float64)
            u = read_accessor(j, blob, attrs["TEXCOORD_0"]).astype(np.float32)
            ji = read_accessor(j, blob, attrs["JOINTS_0"]).astype(np.int32)
            jw = read_accessor(j, blob, attrs["WEIGHTS_0"]).astype(np.float64)
            idx = read_accessor(j, blob, pr["indices"]).astype(np.uint32)

            # Linear blend skinning in world space
            nv = len(p)
            M = (
                jw[:, 0:1, None] * joint_mats[ji[:, 0]]
                + jw[:, 1:2, None] * joint_mats[ji[:, 1]]
                + jw[:, 2:3, None] * joint_mats[ji[:, 2]]
                + jw[:, 3:4, None] * joint_mats[ji[:, 3]]
            )
            W_n = worlds[ni]
            M = np.einsum("ab,nbc->nac", W_n, M)
            p_h = np.concatenate([p, np.ones((nv, 1))], axis=1)
            p_s = np.einsum("nij,nj->ni", M, p_h)[:, :3]
            n_s = np.einsum("nij,nj->ni", M[:, :3, :3], n)
            # Flip Y/Z orientation so soldier faces +Z forward
            p_s[:, 0] = -p_s[:, 0]
            p_s[:, 2] = -p_s[:, 2]
            n_s[:, 0] = -n_s[:, 0]
            n_s[:, 2] = -n_s[:, 2]

            dom_j = ji[np.arange(nv), np.argmax(jw, axis=1)]
            limbs = j_limb[dom_j]
            submat = 7 if ni == 1 else 1  # 7 = Soldier real diffuse texture, 1 = glossy helmet visor!
            meta = (limbs << 4) | submat
            col = (1.0, 1.0, 1.0) if ni == 1 else (0.06, 0.12, 0.22)

            all_p.append(p_s.astype(np.float32))
            all_n.append(n_s.astype(np.float32))
            all_u.append(u)
            all_m.append(meta.astype(np.uint8))
            all_c.append(np.tile(np.array([col], dtype=np.float32), (nv, 1)))
            all_i.append(idx + vbase)
            vbase += nv

    p = np.concatenate(all_p); n = np.concatenate(all_n); u = np.concatenate(all_u)
    m = np.concatenate(all_m); c = np.concatenate(all_c); idx = np.concatenate(all_i)
    write_bmesh(f"{OUT_DIR}/soldier.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_polyhaven_prop(glb_path, out_name, grid_res=None, submat=0):
    j, blob = load_glb(glb_path)
    worlds = compute_world_mats(j)
    p, n, u, m, c, idx = collect_nodes(j, blob, worlds, lambda ni, nm: True, lambda nm, mn, mi, u: (submat, (1.0, 1.0, 1.0)))
    if grid_res:
        p, n, u, m, c, idx = cluster_decimate(p, n, u, m, c, idx, grid_res=grid_res)
    write_bmesh(f"{OUT_DIR}/{out_name}", p, n, u, m, c, idx, normalize_mode="unit_box")


if __name__ == "__main__":
    build_ferrari()
    build_suv()
    build_soldier()
    build_polyhaven_prop("/tmp/gm_assets/cliff_lod.glb", "cliff.bmesh", grid_res=None, submat=0)
    build_polyhaven_prop("/tmp/gm_assets/cafe_lod.glb", "cafe.bmesh", grid_res=None, submat=3)
    print("ALL BM3D HIGH-POLY ASSETS BUILT!")
