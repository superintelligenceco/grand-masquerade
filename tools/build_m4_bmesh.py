#!/usr/bin/env python3
"""
Builds M4 Poly Haven CC0 Photogrammetry BM3D assets parsed directly in Pure Blood WASM (`src/bmesh.blood`).
Outputs:
  platforms/web/assets/meshes/street_lamp.bmesh   (MESH_STREET_LAMP  = 13)
  platforms/web/assets/meshes/coastal_tree.bmesh  (MESH_COASTAL_TREE = 14)
  platforms/web/assets/meshes/cedar_tree.bmesh    (MESH_CEDAR_TREE   = 15)
  platforms/web/assets/meshes/road_barrier.bmesh  (MESH_ROAD_BARRIER = 16)
  platforms/web/assets/meshes/bench.bmesh         (MESH_BENCH        = 17)
"""
import glob, json, os, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_bmesh import (
    read_accessor,
    compute_world_mats,
    cluster_decimate,
    write_bmesh,
    OUT_DIR,
)

BASE_DIR = "/tmp/gm_assets/polyhaven"


def load_gltf(asset_name):
    adir = os.path.join(BASE_DIR, asset_name)
    gpath = sorted(glob.glob(os.path.join(adir, "*.gltf")))[0]
    j = json.load(open(gpath, "r", encoding="utf-8"))
    bin_uri = j["buffers"][0]["uri"]
    blob = open(os.path.join(adir, bin_uri), "rb").read()
    return adir, j, blob


def load_mat_textures(adir, j):
    tex_cache = {}
    mat_tex = {}
    for mi, m in enumerate(j.get("materials", [])):
        pbr = m.get("pbrMetallicRoughness", {})
        bct = pbr.get("baseColorTexture")
        if not bct:
            mat_tex[mi] = (None, (0.0, 0.0), (1.0, 1.0))
            continue
        tidx = bct["index"]
        img_idx = j["textures"][tidx]["source"]
        uri = j["images"][img_idx]["uri"]
        full = os.path.join(adir, uri)
        if full not in tex_cache and os.path.exists(full):
            tex_cache[full] = np.array(Image.open(full).convert("RGB"), dtype=np.float32) / 255.0
        ext = bct.get("extensions", {}).get("KHR_texture_transform", {})
        off = tuple(ext.get("offset", [0.0, 0.0]))
        scl = tuple(ext.get("scale", [1.0, 1.0]))
        mat_tex[mi] = (tex_cache.get(full), off, scl)
    return mat_tex


def sample_texture(img, uv, off=(0.0, 0.0), scl=(1.0, 1.0), fallback=(0.5, 0.5, 0.5), min_lum_fix=None):
    nv = len(uv)
    if img is None:
        return np.tile(np.array([fallback], dtype=np.float32), (nv, 1))
    h, w, _ = img.shape
    u = np.mod(uv[:, 0] * scl[0] + off[0], 1.0)
    v = np.mod(uv[:, 1] * scl[1] + off[1], 1.0)
    px = np.clip((u * (w - 1)).astype(np.int32), 0, w - 1)
    py = np.clip((v * (h - 1)).astype(np.int32), 0, h - 1)
    cols = img[py, px].copy()
    if min_lum_fix is not None:
        lum = cols.mean(axis=1)
        bad = lum < 0.14
        if np.any(bad):
            cols[bad] = np.array(min_lum_fix, dtype=np.float32)
    return cols


def extract_primitives(adir, j, blob, node_indices, mat_fn, prim_policy=None):
    worlds = compute_world_mats(j)
    mat_tex = load_mat_textures(adir, j)
    all_p, all_n, all_u, all_m, all_c, all_i = [], [], [], [], [], []
    vbase = 0
    rng = np.random.default_rng(42)

    for ni in node_indices:
        nd = j["nodes"][ni]
        if "mesh" not in nd:
            continue
        W = worlds[ni]
        R = W[:3, :3]
        Nmat = np.linalg.inv(R).T
        det_neg = np.linalg.det(R) < 0
        mesh = j["meshes"][nd["mesh"]]
        for pr in mesh["primitives"]:
            attrs = pr["attributes"]
            p = read_accessor(j, blob, attrs["POSITION"]).astype(np.float64)
            nv = len(p)
            n = read_accessor(j, blob, attrs["NORMAL"]).astype(np.float64) if "NORMAL" in attrs else np.tile([[0.0, 1.0, 0.0]], (nv, 1))
            u = read_accessor(j, blob, attrs["TEXCOORD_0"]).astype(np.float32) if "TEXCOORD_0" in attrs else np.zeros((nv, 2), dtype=np.float32)
            idx = read_accessor(j, blob, pr["indices"]).astype(np.uint32) if "indices" in pr else np.arange(nv, dtype=np.uint32)

            if det_neg:
                t = idx.reshape((-1, 3))
                idx = t[:, [0, 2, 1]].reshape(-1)

            mat_idx = pr.get("material", 0)
            mname = j["materials"][mat_idx].get("name", "") if mat_idx < len(j.get("materials", [])) else ""
            p_w = (p @ R.T) + W[:3, 3]
            n_w = n @ Nmat.T
            nl = np.linalg.norm(n_w, axis=1, keepdims=True)
            n_w = np.where(nl > 1e-6, n_w / np.maximum(nl, 1e-6), np.array([[0.0, 1.0, 0.0]]))

            img, off, scl = mat_tex.get(mat_idx, (None, (0.0, 0.0), (1.0, 1.0)))
            meta_byte, cols = mat_fn(mname, mat_idx, u, img, off, scl)

            pol = prim_policy(mname) if prim_policy else {}
            if pol.get("mode") == "clumps":
                # Keep contiguous multi-triangle leaf/twig tufts intact & gently inflate each tuft so canopy is lush!
                tris = idx.reshape((-1, 3))
                chunk = pol.get("chunk", 16)
                keep_chunks = pol.get("keep_chunks", 750)
                n_chunks = len(tris) // chunk
                if n_chunks > keep_chunks:
                    sel_c = np.sort(rng.choice(n_chunks, size=keep_chunks, replace=False))
                    sel_t = np.concatenate([np.arange(c * chunk, (c + 1) * chunk) for c in sel_c])
                    tris = tris[sel_t]
                used, new_idx = np.unique(tris.reshape(-1), return_inverse=True)
                p_w = p_w[used].astype(np.float32)
                n_w = n_w[used].astype(np.float32)
                u = u[used]
                cols = cols[used]
                idx = new_idx.astype(np.uint32)
                # Inflate each selected chunk around its local centroid for rich canopy silhouette!
                inflate = pol.get("inflate", 1.0)
                if inflate != 1.0:
                    t2 = idx.reshape((-1, 3))
                    for ci in range(0, len(t2), chunk):
                        sub_v = np.unique(t2[ci : ci + chunk].reshape(-1))
                        cen = p_w[sub_v].mean(axis=0)
                        p_w[sub_v] = cen + (p_w[sub_v] - cen) * inflate
                nv = len(p_w)
                meta_arr = np.full((nv,), meta_byte, dtype=np.uint8)
            else:
                p_w = p_w.astype(np.float32)
                n_w = n_w.astype(np.float32)
                meta_arr = np.full((nv,), meta_byte, dtype=np.uint8)
                gres = pol.get("grid_res")
                if gres:
                    p_w, n_w, u, meta_arr, cols, idx = cluster_decimate(p_w, n_w, u, meta_arr, cols, idx, grid_res=gres)
                    nv = len(p_w)

            all_p.append(p_w)
            all_n.append(n_w)
            all_u.append(u)
            all_m.append(meta_arr)
            all_c.append(cols.astype(np.float32))
            all_i.append(idx + vbase)
            vbase += nv

    return (
        np.concatenate(all_p), np.concatenate(all_n), np.concatenate(all_u),
        np.concatenate(all_m), np.concatenate(all_c), np.concatenate(all_i),
    )


def build_street_lamp():
    adir, j, blob = load_gltf("street_lamp_01")

    def mat_fn(mname, mi, u, img, off, scl):
        ml = mname.lower()
        if "bulb" in ml:
            return 4, np.tile([[1.0, 0.90, 0.68]], (len(u), 1))
        if "glass" in ml:
            return 4, np.tile([[1.0, 0.84, 0.52]], (len(u), 1))
        cols = sample_texture(img, u, off, scl, fallback=(0.14, 0.16, 0.18))
        return 3, np.clip(cols * 1.15, 0.06, 0.85)

    def pol(mname):
        return {"grid_res": 32} if "lamp_01" == mname.lower()[-7:] else {}

    p, n, u, m, c, idx = extract_primitives(adir, j, blob, [0], mat_fn, prim_policy=pol)
    write_bmesh(f"{OUT_DIR}/street_lamp.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_coastal_tree():
    adir, j, blob = load_gltf("island_tree_01")

    def mat_fn(mname, mi, u, img, off, scl):
        ml = mname.lower()
        if "leave" in ml:
            cols = sample_texture(img, u, off, scl, fallback=(0.20, 0.38, 0.14), min_lum_fix=(0.18, 0.36, 0.13))
            cols[:, 1] = np.clip(cols[:, 1] * 1.22, 0.10, 0.72)
            cols[:, 0] = np.clip(cols[:, 0] * 0.92, 0.04, 0.52)
            cols[:, 2] = np.clip(cols[:, 2] * 0.88, 0.03, 0.36)
            return (5 << 4) | 10, cols
        cols = sample_texture(img, u, off, scl, fallback=(0.34, 0.25, 0.18))
        return 11, np.clip(cols, 0.08, 0.75)

    def pol(mname):
        ml = mname.lower()
        if "leave" in ml:
            return {"mode": "clumps", "chunk": 18, "keep_chunks": 460, "inflate": 2.5}
        if "branch" in ml:
            return {"mode": "clumps", "chunk": 18, "keep_chunks": 220, "inflate": 1.35}
        return {"grid_res": 18}

    p, n, u, m, c, idx = extract_primitives(adir, j, blob, [0], mat_fn, prim_policy=pol)
    write_bmesh(f"{OUT_DIR}/coastal_tree.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_cedar_tree():
    adir, j, blob = load_gltf("fir_tree_01")

    def mat_fn(mname, mi, u, img, off, scl):
        ml = mname.lower()
        if "twig" in ml:
            cols = sample_texture(img, u, off, scl, fallback=(0.14, 0.28, 0.15), min_lum_fix=(0.13, 0.27, 0.14))
            cols[:, 0] = np.clip(cols[:, 0] * 0.65, 0.04, 0.36)
            cols[:, 1] = np.clip(cols[:, 1] * 0.95, 0.10, 0.54)
            cols[:, 2] = np.clip(cols[:, 2] * 0.88, 0.06, 0.34)
            return (5 << 4) | 10, cols
        cols = sample_texture(img, u, off, scl, fallback=(0.30, 0.22, 0.16))
        return 11, np.clip(cols, 0.07, 0.70)

    def pol(mname):
        ml = mname.lower()
        if "twig" in ml:
            return {"mode": "clumps", "chunk": 16, "keep_chunks": 420, "inflate": 2.3}
        return {"grid_res": 16}

    p, n, u, m, c, idx = extract_primitives(adir, j, blob, [2], mat_fn, prim_policy=pol)
    write_bmesh(f"{OUT_DIR}/cedar_tree.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_road_barrier():
    adir, j, blob = load_gltf("concrete_road_barrier")

    def mat_fn(mname, mi, u, img, off, scl):
        cols = sample_texture(img, u, off, scl, fallback=(0.62, 0.60, 0.56))
        return 11, np.clip(cols, 0.12, 0.92)

    p, n, u, m, c, idx = extract_primitives(adir, j, blob, [0], mat_fn, prim_policy=lambda _: {"grid_res": 28})
    write_bmesh(f"{OUT_DIR}/road_barrier.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_bench():
    adir, j, blob = load_gltf("painted_wooden_bench")

    def mat_fn(mname, mi, u, img, off, scl):
        cols = sample_texture(img, u, off, scl, fallback=(0.35, 0.28, 0.22))
        return 11, np.clip(cols, 0.08, 0.88)

    p, n, u, m, c, idx = extract_primitives(adir, j, blob, [0], mat_fn)
    write_bmesh(f"{OUT_DIR}/bench.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


if __name__ == "__main__":
    build_street_lamp()
    build_coastal_tree()
    build_cedar_tree()
    build_road_barrier()
    build_bench()
    print("ALL 5 M4 PHOTOGRAMMETRY BM3D ASSETS BUILT!")
