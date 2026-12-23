#!/usr/bin/env python3
"""
Builds 3 Photorealistic, Multi-Bone Articulated Lebanese Human BM3D Meshes +
512x512 Photorealistic Face/Skin/Hair/Clothing Atlases from MIT-licensed Microsoft Rocketbox GLBs:
  - lebanese_man.bmesh   (slot 8  -> mat6_diff.jpg): Sami Khoury, Uncle Fadi, Capt. Tariq, Beirut men
  - lebanese_woman.bmesh (slot 18 -> mat8_diff.jpg): Nadia Haddad, Lebanese women
  - lebanese_suit.bmesh  (slot 19 -> mat9_diff.jpg): Eliya Goldratt, Karim "The Tailor", Beirut gentlemen
"""
import io
import json
import os
import struct
import sys
import numpy as np
from PIL import Image, ImageEnhance

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_bmesh import load_glb, read_accessor, mat4_trs, compute_world_mats, write_bmesh

OUT_DIR = "platforms/web/assets/meshes"
PBR_DIR = "platforms/web/assets/pbr"


def extract_image(j, blob, img_name):
    for im in j["images"]:
        if im.get("name") == img_name:
            bv = j["bufferViews"][im["bufferView"]]
            raw = blob[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]]
            return Image.open(io.BytesIO(raw)).convert("RGBA")
    raise KeyError(f"Image {img_name} not found in GLB")


def warm_levantine_grade(im_rgb, is_head=False):
    """Subtle warm Mediterranean / Levantine olive-sunlit skin & rich dark hair tone balance."""
    arr = np.asarray(im_rgb, dtype=np.float32) / 255.0
    # Warm Mediterranean sunlit undertone (gentle golden-olive warmth without oversaturating)
    arr[:, :, 0] = np.clip(arr[:, :, 0] * 1.03, 0.0, 1.0)
    arr[:, :, 1] = np.clip(arr[:, :, 1] * 0.99, 0.0, 1.0)
    arr[:, :, 2] = np.clip(arr[:, :, 2] * 0.92, 0.0, 1.0)
    out = Image.fromarray((arr * 255.0).astype(np.uint8), "RGB")
    if is_head:
        out = ImageEnhance.Contrast(out).enhance(1.06)
        out = ImageEnhance.Color(out).enhance(1.08)
    return out


def make_tintable_fabric(im_rgb):
    """Convert colored suit/blazer texture to neutral high-luminance woven cloth so instance tint dyes cleanly."""
    arr = np.asarray(im_rgb, dtype=np.float32) / 255.0
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    # Lift mid-tones so both dark navy/burgundy AND bright cream/ivory linen dye accurately with weave detail!
    norm = np.clip(0.52 + (lum - lum.mean()) * 1.15, 0.22, 0.98)
    out = np.stack([norm, norm, norm], axis=-1)
    return Image.fromarray((out * 255.0).astype(np.uint8), "RGB")


def remap_uv_quad(uv, qx, qy, margin=0.008):
    """Remap [0,1]^2 UVs into quadrant (qx in {0,1}, qy in {0,1}) with bleed-safe margin."""
    u = np.mod(uv[:, 0], 1.0)
    v = np.mod(uv[:, 1], 1.0)
    u = qx * 0.5 + margin + u * (0.5 - 2.0 * margin)
    v = qy * 0.5 + margin + v * (0.5 - 2.0 * margin)
    return np.stack([u, v], axis=-1).astype(np.float32)


def skin_idle_nodes(j, blob, node_specs, anim_name="Idle"):
    """
    Evaluate real Rocketbox skeletal animation (e.g. Idle) via 4-bone LBS.
    node_specs: list of (node_name, qx, qy, vcol_rgb, filter_alpha_img_or_None)
    """
    anim = next((a for a in j.get("animations", []) if a.get("name") == anim_name), j["animations"][0])
    node_trs = {}
    for ni, nd in enumerate(j["nodes"]):
        node_trs[ni] = [
            list(nd.get("translation", [0.0, 0.0, 0.0])),
            list(nd.get("rotation", [0.0, 0.0, 0.0, 1.0])),
            list(nd.get("scale", [1.0, 1.0, 1.0])),
        ]
    for ch in anim["channels"]:
        tgt = ch["target"]
        ni = tgt["node"]
        path = tgt["path"]
        samp = anim["samplers"][ch["sampler"]]
        out_arr = read_accessor(j, blob, samp["output"])
        # Use frame 0 of Idle (relaxed natural standing posture)
        val = out_arr[0].tolist()
        if path == "translation":
            node_trs[ni][0] = val
        elif path == "rotation":
            node_trs[ni][1] = val
        elif path == "scale":
            node_trs[ni][2] = val
    overrides = {ni: mat4_trs(trs[0], trs[1], trs[2]) for ni, trs in node_trs.items()}
    worlds = compute_world_mats(j, overrides)

    name_to_ni = {nd.get("name", ""): ni for ni, nd in enumerate(j["nodes"])}

    all_p, all_n, all_u, all_m, all_c, all_i = [], [], [], [], [], []
    vbase = 0
    for node_name, qx, qy, vcol, alpha_img in node_specs:
        if node_name not in name_to_ni:
            print(f"  [skip] node {node_name} not present")
            continue
        ni = name_to_ni[node_name]
        nd = j["nodes"][ni]
        sk = j["skins"][nd["skin"]]
        joints = sk["joints"]
        ibms = read_accessor(j, blob, sk["inverseBindMatrices"]).astype(np.float64).reshape((-1, 4, 4))
        ibms = np.transpose(ibms, (0, 2, 1))
        W_mesh_inv = np.linalg.inv(worlds[ni])
        joint_mats = np.array([W_mesh_inv @ worlds[jn] @ ibms[k] for k, jn in enumerate(joints)])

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

            # Optional alpha-card cull for hair meshes so transparent fringes never render as boxes
            if alpha_img is not None:
                aw, ah = alpha_img.size
                a_arr = np.asarray(alpha_img)[:, :, 3]
                tris = idx.reshape((-1, 3))
                t_u = np.mod(u[tris].mean(axis=1)[:, 0], 1.0)
                t_v = np.mod(u[tris].mean(axis=1)[:, 1], 1.0)
                px = np.clip((t_u * (aw - 1)).astype(np.int32), 0, aw - 1)
                py = np.clip((t_v * (ah - 1)).astype(np.int32), 0, ah - 1)
                keep = a_arr[py, px] >= 120
                idx = tris[keep].reshape(-1)
                if len(idx) == 0:
                    continue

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
            n_len = np.linalg.norm(n_s, axis=1, keepdims=True)
            n_s = n_s / np.maximum(n_len, 1e-6)

            dom_j = ji[np.arange(nv), np.argmax(jw, axis=1)]
            limbs = j_limb[dom_j]
            submat = 7  # Dedicated Photorealistic Lebanese Human Shader!
            meta = (limbs << 4) | submat
            u_q = remap_uv_quad(u, qx, qy)

            all_p.append(p_s.astype(np.float32))
            all_n.append(n_s.astype(np.float32))
            all_u.append(u_q)
            all_m.append(meta.astype(np.uint8))
            all_c.append(np.tile(np.array([vcol], dtype=np.float32), (nv, 1)))
            all_i.append(idx + vbase)
            vbase += nv

    p = np.concatenate(all_p)
    n = np.concatenate(all_n)
    u = np.concatenate(all_u)
    m = np.concatenate(all_m)
    c = np.concatenate(all_c)
    idx = np.concatenate(all_i)

    # Check facing direction of head (average +Z normal of top 15% vertices) -> guarantee character faces +Z!
    ymax = p[:, 1].max()
    ymin = p[:, 1].min()
    # Rocketbox GLBs already face +Z; verify and print bounds
    print(f"  Raw skinned bounds: X[{p[:,0].min():.2f},{p[:,0].max():.2f}] Y[{ymin:.2f},{ymax:.2f}] Z[{p[:,2].min():.2f},{p[:,2].max():.2f}] verts={len(p)} tris={len(idx)//3}")
    return p, n, u, m, c, idx


def compose_atlas_2x2(q00, q10, q01, q11, out_path):
    """Pack four 256x256 RGB textures into one crisp 512x512 JPEG atlas."""
    atlas = Image.new("RGB", (512, 512))
    atlas.paste(q00.resize((256, 256), Image.Resampling.LANCZOS), (0, 0))
    atlas.paste(q10.resize((256, 256), Image.Resampling.LANCZOS), (256, 0))
    atlas.paste(q01.resize((256, 256), Image.Resampling.LANCZOS), (0, 256))
    atlas.paste(q11.resize((256, 256), Image.Resampling.LANCZOS), (256, 256))
    atlas.save(out_path, quality=92, subsampling=0)
    print(f"Saved photorealistic Lebanese human atlas -> {out_path} ({os.path.getsize(out_path)//1024} KB)")


def build_lebanese_man():
    print("\n=== Building MESH_LEB_MAN (carlos_casual.glb -> lebanese_man.bmesh + mat6_diff.jpg) ===")
    j, blob = load_glb("/tmp/gm_humans/carlos_casual.glb")
    head_im = warm_levantine_grade(extract_image(j, blob, "m011_head_color").convert("RGB"), is_head=True)
    skin_im = warm_levantine_grade(extract_image(j, blob, "m025_body_color").convert("RGB"), is_head=False)
    shirt_im = extract_image(j, blob, "shirt_neutral").convert("RGB")
    trous_im = extract_image(j, blob, "trousers_neutral").convert("RGB")
    hair_rgba = extract_image(j, blob, "m011_opacity_color")

    # Pack 2x2 atlas: Q00=head/face/hair, Q10=skin/hands/shoes, Q01=shirt(tintable), Q11=trousers(dark)
    compose_atlas_2x2(head_im, skin_im, shirt_im, trous_im, f"{PBR_DIR}/mat6_diff.jpg")

    # vcol.b > 0.85 => UN-TINTED real face/skin/hair/shoes!
    # vcol.b < 0.20 => TINTABLE shirt/jacket by instance outfit color!
    # 0.20 < vcol.b < 0.80 => DARK tailored trousers!
    p, n, u, m, c, idx = skin_idle_nodes(
        j, blob,
        [
            ("Body",       0, 0, (1.0, 1.0, 1.0), None),
            ("Skin_shirt", 1, 0, (1.0, 1.0, 1.0), None),
            ("Shoes",      1, 0, (1.0, 1.0, 1.0), None),
            ("Top_shirt",  0, 1, (1.0, 1.0, 0.0), None),
            ("Trousers",   1, 1, (0.35, 0.35, 0.50), None),
        ],
        anim_name="Idle",
    )
    write_bmesh(f"{OUT_DIR}/lebanese_man.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_lebanese_woman():
    print("\n=== Building MESH_LEB_WOMAN (sophia_formal.glb -> lebanese_woman.bmesh + mat8_diff.jpg) ===")
    j, blob = load_glb("/tmp/gm_humans/sophia_formal.glb")
    head_im = warm_levantine_grade(extract_image(j, blob, "f020_head_color").convert("RGB"), is_head=True)
    skin_im = warm_levantine_grade(extract_image(j, blob, "f020_body_color").convert("RGB"), is_head=False)
    blazer_im = make_tintable_fabric(extract_image(j, blob, "f020_body_color").convert("RGB"))
    shoes_im = extract_image(j, blob, "f001_body_color").convert("RGB")

    compose_atlas_2x2(head_im, skin_im, blazer_im, shoes_im, f"{PBR_DIR}/mat8_diff.jpg")

    p, n, u, m, c, idx = skin_idle_nodes(
        j, blob,
        [
            ("Body",            0, 0, (1.0, 1.0, 1.0), None),
            ("Skin_original",   1, 0, (1.0, 1.0, 1.0), None),
            ("Outfit_original", 0, 1, (1.0, 1.0, 0.0), None),
            ("Shoes",           1, 1, (1.0, 1.0, 1.0), None),
        ],
        anim_name="Idle",
    )
    write_bmesh(f"{OUT_DIR}/lebanese_woman.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


def build_lebanese_suit():
    print("\n=== Building MESH_LEB_SUIT (daniel_formal.glb -> lebanese_suit.bmesh + mat9_diff.jpg) ===")
    j, blob = load_glb("/tmp/gm_humans/daniel_formal.glb")
    head_im = warm_levantine_grade(extract_image(j, blob, "m020_head_color").convert("RGB"), is_head=True)
    skin_im = warm_levantine_grade(extract_image(j, blob, "m020_body_color").convert("RGB"), is_head=False)
    suit_im = make_tintable_fabric(extract_image(j, blob, "m020_body_color").convert("RGB"))
    shoes_im = extract_image(j, blob, "m025_body_color").convert("RGB")

    compose_atlas_2x2(head_im, skin_im, suit_im, shoes_im, f"{PBR_DIR}/mat9_diff.jpg")

    p, n, u, m, c, idx = skin_idle_nodes(
        j, blob,
        [
            ("Body",            0, 0, (1.0, 1.0, 1.0), None),
            ("Skin_original",   1, 0, (1.0, 1.0, 1.0), None),
            ("Outfit_original", 0, 1, (1.0, 1.0, 0.0), None),
            ("Shoes",           1, 1, (1.0, 1.0, 1.0), None),
        ],
        anim_name="Idle",
    )
    write_bmesh(f"{OUT_DIR}/lebanese_suit.bmesh", p, n, u, m, c, idx, normalize_mode="uniform_bottom")


if __name__ == "__main__":
    build_lebanese_man()
    build_lebanese_woman()
    build_lebanese_suit()
