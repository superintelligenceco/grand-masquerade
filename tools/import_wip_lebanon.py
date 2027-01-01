#!/usr/bin/env python3
"""
THE GRAND MASQUERADE — FULL 100% UNCROPPED 1:1 Lebanon Importer (LBM2)
Imports the ENTIRE 194,048m x 210,816m Lebanon world directly from
/home/opc/Games/wip-lebanon-fully-mapped/ at TRUE 1:1 SCALE (1 unit = 1 meter):
  - 0% cropping: full Akkar/Hermel -> Naqoura/Tyre, Mediterranean Sea -> Anti-Lebanon/Baalbek
  - 512x512 real elevation DEM (i16 meters: -2000m .. +3073m Qurnat as-Sawda)
  - 512x512 real coastline SDF (u8: [-600m .. +600m])
  - 8,000 real Lebanese highway, arterial & city road segments from map_roads.bin (PS1M)
  - 4,000 real Lebanese urban buildings from pois.json (60,728 POIs) + world.json (1,984 places)
  - 100% uncropped 2048x2224 far_paint.png aerial terrain texture (lebanon_terrain.webp)
  - 100% uncropped 1516x1647 map.png tactical map texture (lebanon_minimap.webp)
  - 12 real 1:1 meter 3D Lebanese landmark meshes (export_made/lmfaces_*.bin -> Pure Blood BM3D)
"""

import hashlib
import io
import json
import math
import struct
import subprocess
import zlib
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
import zstandard as zstd

WIP_DIR = Path("/home/opc/Games/wip-lebanon-fully-mapped")
GAME_DIR = Path("/home/opc/.t3/scratch/2026-12-22-is-blood-out-47d19cda/games/grand-masquerade")
OUT_ASSETS = GAME_DIR / "platforms/web/assets"
OUT_MESHES = OUT_ASSETS / "meshes"

PS1E_KEY = hashlib.sha256(b"lebamap:lebanon-1to1:data-v1").digest()

# FULL 100% UNCROPPED 1:1 LEBANON (1 game unit = 1 meter!)
# Full far.bin / far_paint.png / map.png extent: 194,048m x 210,816m
W_METERS = 194048.0
H_METERS = 210816.0
XC = W_METERS * 0.5   # 97024.0
ZC = H_METERS * 0.5   # 105408.0
X0, X1 = -XC, XC      # [-97024.0, +97024.0]
Z0, Z1 = -ZC, ZC      # [-105408.0, +105408.0]
GW = 512
GH = 512

# 12 Real 1:1 Meter 3D Lebanese Landmark Meshes from wip-lebanon-fully-mapped/export_made/
# (lmfaces_file, out_bmesh_name, rgb_tint, scale_1to1, max_tris)
LANDMARK_EXPORTS = [
    ("lmfaces_manara.bin",              "lm_manara.bmesh",   (242, 232, 214), 1.0,  4000),
    ("lmfaces_beirut_terraces.bin",     "lm_terraces.bmesh", (222, 232, 240), 1.0,  4000),
    ("lmfaces_aub_college_hall.bin",    "lm_aub.bmesh",      (236, 214, 178), 1.0,  4000),
    ("lmfaces_alamin.bin",              "lm_alamin.bmesh",   (238, 210, 162), 1.0, 11000),
    ("lmfaces_st_paul_harissa.bin",     "lm_harissa.bmesh",  (242, 234, 218), 1.0,  6000),
    ("lmfaces_casino_liban.bin",        "lm_casino.bmesh",   (234, 224, 206), 1.0,  6000),
    ("lmfaces_baalbek_venus.bin",       "lm_baalbek.bmesh",  (228, 194, 146), 1.0,  4000),
    ("lmfaces_tripoli_clock.bin",       "lm_tripoli.bmesh",  (234, 216, 184), 1.0,  4000),
    ("lmfaces_hariri_mosque_sidon.bin", "lm_sidon.bmesh",    (240, 226, 198), 1.0,  7000),
    ("lmfaces_martyrs.bin",             "lm_martyrs.bmesh",  (232, 220, 196), 1.0,  9000),
    ("lmfaces_beirut_souks.bin",        "lm_souks.bmesh",    (234, 222, 200), 1.0, 11000),
    ("lmfaces_tyre_mina.bin",           "lm_tyre.bmesh",       (224, 196, 154), 1.0,  9000),
    ("lmfaces_the_egg.bin",             "lm_egg.bmesh",        (216, 208, 196), 1.0,  5500),
    ("lmfaces_sports_city.bin",         "lm_sports.bmesh",     (228, 226, 222), 1.0,  9000),
    ("lmfaces_st_georges_hotel.bin",    "lm_stgeorges.bmesh",  (236, 230, 218), 1.0,  6000),
    ("lmfaces_beiteddine.bin",          "lm_beiteddine.bmesh", (236, 216, 180), 1.0,  7000),
]

AMMUNATION_SPOTS = [
    ("Ammu-Nation Raouche",   35.4758, 33.8908),
    ("Ammu-Nation Hamra",     35.4835, 33.8965),
    ("Ammu-Nation Achrafieh", 35.5180, 33.8880),
    ("Ammu-Nation Antelias",  35.5880, 33.9165),
    ("Ammu-Nation Jounieh",   35.6225, 33.9795),
    ("Ammu-Nation Byblos",    35.6495, 34.1225),
    ("Ammu-Nation Batroun",   35.6605, 34.2545),
    ("Ammu-Nation Tripoli",   35.8415, 34.4355),
    ("Ammu-Nation Bsharri",   36.0110, 34.2515),
    ("Ammu-Nation Hermel",    36.3865, 34.3950),
    ("Ammu-Nation Baalbek",   36.2085, 34.0075),
    ("Ammu-Nation Zahle",     35.9045, 33.8485),
    ("Ammu-Nation Choueifat", 35.4950, 33.8130),
    ("Ammu-Nation Sidon",     35.3775, 33.5625),
    ("Ammu-Nation Nabatieh",  35.4840, 33.3775),
    ("Ammu-Nation Tyre",      35.2025, 33.2710),
]


def unseal_ps1e(path: Path) -> bytes:
    raw = path.read_bytes()
    if raw[:4] != b"PS1E":
        return raw
    iv = raw[8:24]
    ct = raw[24:]
    p = subprocess.run(
        ["openssl", "enc", "-aes-256-cbc", "-d", "-nopad", "-K", PS1E_KEY.hex(), "-iv", iv.hex()],
        input=ct,
        capture_output=True,
        check=True,
    )
    pt = p.stdout
    n = struct.unpack_from("<I", pt, 0)[0]
    return pt[4 : 4 + n]


def read_ctex_image(ctex_glob: str) -> Image.Image:
    matches = list((WIP_DIR / ".godot/imported").glob(ctex_glob))
    assert matches, f"No ctex found for {ctex_glob}"
    b = matches[0].read_bytes()
    pos = b.find(b"RIFF")
    assert pos != -1, f"No RIFF/WebP in {matches[0]}"
    return Image.open(io.BytesIO(b[pos:])).convert("RGB")


def read_gcpf_lmfaces(path: Path) -> np.ndarray:
    b = path.read_bytes()
    assert b[:4] == b"GCPF", f"Not GCPF: {path}"
    mode, bsize, read_total = struct.unpack_from("<III", b, 4)
    nblocks = (read_total + bsize - 1) // bsize
    csizes = struct.unpack_from(f"<{nblocks}I", b, 16)
    off = 16 + 4 * nblocks
    dctx = zstd.ZstdDecompressor()
    out = bytearray()
    for cs in csizes:
        chunk = b[off : off + cs]
        off += cs
        if mode == 2:
            out.extend(dctx.decompress(chunk, max_output_size=bsize))
        elif mode == 1:
            out.extend(zlib.decompress(chunk))
        else:
            raise ValueError(f"Unsupported GCPF mode {mode}")
    dec = bytes(out[:read_total])
    _plen, vtype, vcnt = struct.unpack_from("<III", dec, 0)
    assert vtype == 36, f"Expected PackedVector3Array (36), got {vtype}"
    return np.frombuffer(dec, dtype=np.float32, count=vcnt * 3, offset=12).reshape(-1, 3).copy()


def rgb_to_565(r: int, g: int, b: int) -> int:
    return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)


def export_lmfaces_to_bmesh(src_path: Path, dst_path: Path, rgb_tint: tuple[int, int, int], scale: float, max_tris: int):
    verts = read_gcpf_lmfaces(src_path)
    n_tris = len(verts) // 3
    tris = verts[: n_tris * 3].reshape(n_tris, 3, 3)

    e1 = tris[:, 1] - tris[:, 0]
    e2 = tris[:, 2] - tris[:, 0]
    cross = np.cross(e1, e2)
    areas = 0.5 * np.linalg.norm(cross, axis=1)
    valid = areas > 1e-4
    tris = tris[valid]
    cross = cross[valid]
    areas = areas[valid]

    if len(tris) > max_tris:
        keep_idx = np.argsort(areas)[-max_tris:]
        keep_idx.sort()
        tris = tris[keep_idx]
        cross = cross[keep_idx]

    flat_v = tris.reshape(-1, 3)
    cx = 0.5 * (flat_v[:, 0].min() + flat_v[:, 0].max())
    cz = 0.5 * (flat_v[:, 2].min() + flat_v[:, 2].max())
    min_y = float(np.percentile(flat_v[:, 1], 1.5))
    tris[:, :, 0] = (tris[:, :, 0] - cx) * scale
    tris[:, :, 1] = (tris[:, :, 1] - min_y) * scale
    tris[:, :, 2] = (tris[:, :, 2] - cz) * scale

    flat_v = tris.reshape(-1, 3)
    sx = float(max(abs(flat_v[:, 0].min()), abs(flat_v[:, 0].max()), 0.5))
    sy = float(max(abs(flat_v[:, 1].min()), abs(flat_v[:, 1].max()), 0.5))
    sz = float(max(abs(flat_v[:, 2].min()), abs(flat_v[:, 2].max()), 0.5))

    norms = cross / np.maximum(np.linalg.norm(cross, axis=1, keepdims=True), 1e-6)
    q_pos = np.clip(np.round(flat_v / np.array([sx, sy, sz], dtype=np.float32) * 32767.0), -32767, 32767).astype(np.int16)
    q_nor = np.repeat(np.clip(np.round(norms * 127.0), -127, 127).astype(np.int8), 3, axis=0)

    abs_n = np.abs(np.repeat(norms, 3, axis=0))
    uv = np.zeros((len(flat_v), 2), dtype=np.float32)
    dom_x = (abs_n[:, 0] >= abs_n[:, 1]) & (abs_n[:, 0] >= abs_n[:, 2])
    dom_y = (~dom_x) & (abs_n[:, 1] >= abs_n[:, 2])
    dom_z = (~dom_x) & (~dom_y)
    uv[dom_x, 0] = flat_v[dom_x, 2] * 0.10
    uv[dom_x, 1] = flat_v[dom_x, 1] * 0.10
    uv[dom_y, 0] = flat_v[dom_y, 0] * 0.10
    uv[dom_y, 1] = flat_v[dom_y, 2] * 0.10
    uv[dom_z, 0] = flat_v[dom_z, 0] * 0.10
    uv[dom_z, 1] = flat_v[dom_z, 1] * 0.10
    u16 = np.round((uv[:, 0] % 1.0) * 65535.0).astype(np.uint16)
    v16 = np.round((uv[:, 1] % 1.0) * 65535.0).astype(np.uint16)

    h_frac = np.clip(flat_v[:, 1] / max(sy, 1.0), 0.0, 1.0)
    base_r, base_g, base_b = rgb_tint
    is_alamin = "alamin" in dst_path.name
    keys = {}
    out_verts = []
    out_indices = []
    for vi in range(len(flat_v)):
        px, py, pz = int(q_pos[vi, 0]), int(q_pos[vi, 1]), int(q_pos[vi, 2])
        nx, ny, nz = int(q_nor[vi, 0]), int(q_nor[vi, 1]), int(q_nor[vi, 2])
        key = (px, py, pz, nx >> 2, ny >> 2, nz >> 2)
        idx = keys.get(key)
        if idx is None:
            idx = len(out_verts)
            keys[key] = idx
            hf = float(h_frac[vi])
            shade = 0.78 + 0.24 * hf
            rr = int(min(255, base_r * shade))
            gg = int(min(255, base_g * shade))
            bb = int(min(255, base_b * shade))
            if is_alamin and 0.42 < hf < 0.78 and abs(flat_v[vi, 0]) < sx * 0.46 and abs(flat_v[vi, 2]) < sz * 0.46:
                rr, gg, bb = 48, 128, 212
            c565 = rgb_to_565(rr, gg, bb)
            out_verts.append((px, py, pz, nx, ny, nz, 0, int(u16[vi]), int(v16[vi]), c565))
        out_indices.append(idx)

    assert len(out_verts) <= 65535, f"Too many verts in {dst_path}: {len(out_verts)}"
    buf = bytearray()
    buf.extend(struct.pack("<4sIIfff", b"BM3D", len(out_verts), len(out_indices), sx, sy, sz))
    for v in out_verts:
        buf.extend(struct.pack("<hhhbbbBHHH", *v))
    for ix in out_indices:
        buf.extend(struct.pack("<H", ix))
    dst_path.write_bytes(bytes(buf))
    return len(out_verts), len(out_indices) // 3, len(buf), (sx, sy, sz)



def write_bm3d_exact(dst_path: Path, pos: np.ndarray, nor: np.ndarray, uv: np.ndarray, rgb_u8: np.ndarray, idx: np.ndarray):
    """Write exact Pure Blood BM3D binary (<4sIIfff header + <hhhbbbBHHH 16B verts + <H u16 indices)."""
    sx = float(max(abs(pos[:, 0].min()), abs(pos[:, 0].max()), 0.5))
    sy = float(max(abs(pos[:, 1].min()), abs(pos[:, 1].max()), 0.5))
    sz = float(max(abs(pos[:, 2].min()), abs(pos[:, 2].max()), 0.5))
    q_pos = np.clip(np.round(pos / np.array([sx, sy, sz], dtype=np.float32) * 32767.0), -32767, 32767).astype(np.int16)
    q_nor = np.clip(np.round(nor * 127.0), -127, 127).astype(np.int8)
    u16 = np.clip(np.round((uv[:, 0] % 1.0) * 65535.0), 0, 65535).astype(np.uint16)
    v16 = np.clip(np.round((uv[:, 1] % 1.0) * 65535.0), 0, 65535).astype(np.uint16)
    assert len(pos) <= 65535, f"Too many verts in {dst_path}: {len(pos)}"
    buf = bytearray()
    buf.extend(struct.pack("<4sIIfff", b"BM3D", len(pos), len(idx), sx, sy, sz))
    for i in range(len(pos)):
        c565 = rgb_to_565(int(rgb_u8[i, 0]), int(rgb_u8[i, 1]), int(rgb_u8[i, 2]))
        buf.extend(struct.pack(
            "<hhhbbbBHHH",
            int(q_pos[i, 0]), int(q_pos[i, 1]), int(q_pos[i, 2]),
            int(q_nor[i, 0]), int(q_nor[i, 1]), int(q_nor[i, 2]),
            0, int(u16[i]), int(v16[i]), c565
        ))
    buf.extend(idx.astype("<u2").tobytes())
    dst_path.write_bytes(bytes(buf))
    return len(pos), len(idx) // 3, len(buf), (sx, sy, sz)


def load_store_kit_piece(sk: dict, sb: bytes, kind_name: str, variant: int = 0):
    it = sk["kinds"][kind_name][variant % len(sk["kinds"][kind_name])]
    at, nv, nt = it["at"], it["nv"], it["nt"]
    pos = np.frombuffer(sb, dtype=np.float32, offset=at, count=nv * 3).reshape(nv, 3).copy()
    nor = np.frombuffer(sb, dtype=np.float32, offset=at + nv * 12, count=nv * 3).reshape(nv, 3).copy()
    uv  = np.frombuffer(sb, dtype=np.float32, offset=at + nv * 24, count=nv * 2).reshape(nv, 2).copy()
    rgb = np.frombuffer(sb, dtype=np.float32, offset=at + nv * 32, count=nv * 3).reshape(nv, 3).copy()
    idx = np.frombuffer(sb, dtype=np.uint32,  offset=at + nv * 48, count=nt * 3).copy()
    rgb_u8 = np.clip(np.round(rgb * 255.0), 32, 255).astype(np.uint8)
    return pos, nor, uv, rgb_u8, idx


def make_box_mesh(cx, cy, cz, sx, sy, sz, rgb_tuple):
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    faces = [
        ((0, 0, 1),  [(-hx,-hy, hz), ( hx,-hy, hz), ( hx, hy, hz), (-hx, hy, hz)]),
        ((0, 0,-1),  [( hx,-hy,-hz), (-hx,-hy,-hz), (-hx, hy,-hz), ( hx, hy,-hz)]),
        ((1, 0, 0),  [( hx,-hy, hz), ( hx,-hy,-hz), ( hx, hy,-hz), ( hx, hy, hz)]),
        ((-1,0, 0),  [(-hx,-hy,-hz), (-hx,-hy, hz), (-hx, hy, hz), (-hx, hy,-hz)]),
        ((0, 1, 0),  [(-hx, hy, hz), ( hx, hy, hz), ( hx, hy,-hz), (-hx, hy,-hz)]),
        ((0,-1, 0),  [(-hx,-hy,-hz), ( hx,-hy,-hz), ( hx,-hy, hz), (-hx,-hy, hz)]),
    ]
    ps, ns, us, cs, ix = [], [], [], [], []
    base = 0
    for n, quad in faces:
        for (x, y, z), (u, v) in zip(quad, [(0, 0), (1, 0), (1, 1), (0, 1)]):
            ps.append([cx + x, cy + y, cz + z])
            ns.append(list(n))
            us.append([u, v])
            cs.append(list(rgb_tuple))
        ix.extend([base, base + 1, base + 2, base, base + 2, base + 3])
        base += 4
    return (
        np.array(ps, dtype=np.float32),
        np.array(ns, dtype=np.float32),
        np.array(us, dtype=np.float32),
        np.array(cs, dtype=np.uint8),
        np.array(ix, dtype=np.uint32),
    )


def export_storefront_bmeshes():
    sk = json.loads((WIP_DIR / "assets/kit/store_kit.json").read_text())
    sb = (WIP_DIR / "assets/kit/store_kit.bin").read_bytes()

    def combine(parts):
        P, N, U, C, I = [], [], [], [], []
        voff = 0
        for p_, n_, u_, c_, i_ in parts:
            P.append(p_); N.append(n_); U.append(u_); C.append(c_); I.append(i_ + voff)
            voff += len(p_)
        return np.vstack(P), np.vstack(N), np.vstack(U), np.vstack(C), np.concatenate(I)

    def place(piece, tx=0.0, ty=0.0, tz=0.0, sc=1.0):
        p_, n_, u_, c_, i_ = piece
        p2 = p_ * sc
        p2[:, 0] += tx; p2[:, 1] += ty; p2[:, 2] += tz
        return p2, n_, u_, c_, i_

    # 1. AHWEH / LEBANESE SHISHA CAFE
    res_ahweh = write_bm3d_exact(OUT_MESHES / "shop_ahweh.bmesh", *combine([
        make_box_mesh(0.0, 2.0, -2.0, 7.6, 4.0, 4.2, (224, 202, 168)),
        make_box_mesh(0.0, 3.85, 0.45, 7.8, 0.55, 1.8, (192, 68, 38)),
        place(load_store_kit_piece(sk, sb, "cafe_front", 0), -1.7, 0.0, 0.15, 1.45),
        place(load_store_kit_piece(sk, sb, "cafe_front", 1),  1.7, 0.0, 0.15, 1.45),
        place(load_store_kit_piece(sk, sb, "cafe_over", 0),   0.0, 2.8, 0.40, 1.55),
        place(load_store_kit_piece(sk, sb, "cafe_side", 0),  -2.2, 0.0, 1.35, 1.25),
        place(load_store_kit_piece(sk, sb, "cafe_side", 1),   2.2, 0.0, 1.35, 1.25),
    ]))
    # 2. BARBER / SALON
    res_barber = write_bm3d_exact(OUT_MESHES / "shop_barber.bmesh", *combine([
        make_box_mesh(0.0, 2.0, -1.9, 6.8, 4.0, 4.0, (228, 226, 220)),
        make_box_mesh(0.0, 3.85, 0.35, 7.0, 0.65, 1.2, (36, 156, 214)),
        make_box_mesh(-3.2, 1.6, 0.35, 0.38, 2.4, 0.38, (232, 48, 56)),
        make_box_mesh( 3.2, 1.6, 0.35, 0.38, 2.4, 0.38, (44, 114, 232)),
        place(load_store_kit_piece(sk, sb, "beauty_front", 0), -1.5, 0.0, 0.15, 1.40),
        place(load_store_kit_piece(sk, sb, "beauty_front", 1),  1.5, 0.0, 0.15, 1.40),
        place(load_store_kit_piece(sk, sb, "beauty_over", 0),   0.0, 2.75, 0.35, 1.50),
        place(load_store_kit_piece(sk, sb, "beauty_side", 0),   0.0, 0.0, 1.15, 1.20),
    ]))
    # 3. AUTO GARAGE / WORKSHOP
    res_garage = write_bm3d_exact(OUT_MESHES / "shop_garage.bmesh", *combine([
        make_box_mesh(0.0, 2.5, -3.4, 11.4, 5.0, 7.2, (168, 172, 178)),
        make_box_mesh(0.0, 4.75, 0.45, 11.8, 0.9, 1.6, (238, 136, 28)),
        make_box_mesh(-4.4, 2.1, 0.22, 1.8, 4.2, 0.5, (114, 120, 128)),
        make_box_mesh( 4.4, 2.1, 0.22, 1.8, 4.2, 0.5, (114, 120, 128)),
        make_box_mesh( 0.0, 1.9, 0.12, 6.8, 3.6, 0.25, (30, 34, 42)),
        place(load_store_kit_piece(sk, sb, "car_front", 0), -4.2, 0.0, 0.45, 1.35),
        place(load_store_kit_piece(sk, sb, "car_over", 0),   0.0, 3.65, 0.55, 1.75),
        place(load_store_kit_piece(sk, sb, "car_side", 0),   4.2, 0.0, 1.25, 1.35),
    ]))
    # 4. LEBANESE GAS STATION (Canopy + 4 pumps + store_kit kiosk)
    res_gas = write_bm3d_exact(OUT_MESHES / "shop_gas.bmesh", *combine([
        make_box_mesh(0.0, 5.3,  0.0, 15.0, 1.1, 9.6, (240, 242, 246)),
        make_box_mesh(0.0, 5.45, 4.82, 15.1, 0.55, 0.22, (218, 36, 38)),
        make_box_mesh(0.0, 5.45,-4.82, 15.1, 0.55, 0.22, (218, 36, 38)),
        make_box_mesh(-5.2, 2.5,  0.0, 0.85, 5.0, 0.85, (218, 222, 228)),
        make_box_mesh( 5.2, 2.5,  0.0, 0.85, 5.0, 0.85, (218, 222, 228)),
        make_box_mesh(-2.8, 0.22, 0.0, 2.2, 0.44, 5.2, (148, 152, 158)),
        make_box_mesh( 2.8, 0.22, 0.0, 2.2, 0.44, 5.2, (148, 152, 158)),
        make_box_mesh(-2.8, 1.35, 1.1, 0.9, 1.9, 0.75, (226, 44, 42)),
        make_box_mesh(-2.8, 1.35,-1.1, 0.9, 1.9, 0.75, (32, 168, 78)),
        make_box_mesh( 2.8, 1.35, 1.1, 0.9, 1.9, 0.75, (226, 44, 42)),
        make_box_mesh( 2.8, 1.35,-1.1, 0.9, 1.9, 0.75, (32, 168, 78)),
        make_box_mesh(0.0, 1.8, -7.2, 7.2, 3.6, 3.8, (224, 226, 230)),
        place(load_store_kit_piece(sk, sb, "kiosk", 0), 0.0, 0.0, -5.2, 1.45),
    ]))
    for nm, r in [("shop_ahweh.bmesh", res_ahweh), ("shop_barber.bmesh", res_barber),
                  ("shop_garage.bmesh", res_garage), ("shop_gas.bmesh", res_gas)]:
        print(f"  {nm:22s}: {r[0]:5d} verts, {r[1]:5d} tris, {r[2]//1024:4d} KB, half=({r[3][0]:.1f},{r[3][1]:.1f},{r[3][2]:.1f})")


def main():
    OUT_ASSETS.mkdir(parents=True, exist_ok=True)
    OUT_MESHES.mkdir(parents=True, exist_ok=True)

    print("=== 1. Reading world.json (FULL 100% UNCROPPED 1:1 Lebanon) ===")
    wj = json.loads(unseal_ps1e(WIP_DIR / "data/data/world.json"))
    lon0 = float(wj["lon0"])
    lat_top = float(wj["lat_top"])
    kx = float(wj["kx"])
    kz = float(wj["kz"])

    def wip_to_game(wx, wz):
        return wx - XC, wz - ZC

    def lonlat_to_game(lon, lat):
        return (lon - lon0) * kx - XC, (lat_top - lat) * kz - ZC

    print(f"  FULL 1:1 extent: [{X0:.0f}, {X1:.0f}] x [{Z0:.0f}, {Z1:.0f}] ({W_METERS/1000:.1f} km x {H_METERS/1000:.1f} km)")

    print("=== 2. Reading far.bin (PS1F v3) — 100% UNCROPPED 512x512 1:1 DEM & Coast SDF ===")
    far = unseal_ps1e(WIP_DIR / "data/data/far.bin")
    magic, ver, nx, nz, step, nx2, nz2, step2 = struct.unpack_from("<4s7I", far, 0)
    assert magic == b"PS1F"
    N0 = nx * nz
    h0 = np.frombuffer(far, dtype=np.int16, count=N0, offset=32).reshape(nz, nx).astype(np.float32)

    # Full uncropped bilinear resample from 1516x1647 -> 512x512
    fx = np.linspace(0.0, nx - 1.001, GW, dtype=np.float32)
    fz = np.linspace(0.0, nz - 1.001, GH, dtype=np.float32)
    FX, FZ = np.meshgrid(fx, fz)
    ix = FX.astype(np.int32)
    iz = FZ.astype(np.int32)
    tx = FX - ix
    tz = FZ - iz
    elev_m = (
        h0[iz, ix] * (1.0 - tx) * (1.0 - tz)
        + h0[iz, ix + 1] * tx * (1.0 - tz)
        + h0[iz + 1, ix] * (1.0 - tx) * tz
        + h0[iz + 1, ix + 1] * tx * tz
    )
    elev_m = gaussian_filter(elev_m, sigma=0.55)

    # Exact Coastline SDF in real 1:1 meters (from full 1516x1647 resolution for crisp bays/peninsulas!)
    land_hi = h0 > 0.5
    dist_land_hi = distance_transform_edt(land_hi) * float(step)
    dist_sea_hi = distance_transform_edt(~land_hi) * float(step)
    sdf_hi = np.where(land_hi, dist_land_hi, -dist_sea_hi).astype(np.float32)
    coast_sdf_m = (
        sdf_hi[iz, ix] * (1.0 - tx) * (1.0 - tz)
        + sdf_hi[iz, ix + 1] * tx * (1.0 - tz)
        + sdf_hi[iz + 1, ix] * (1.0 - tx) * tz
        + sdf_hi[iz + 1, ix + 1] * tx * tz
    )

    # Encode height as signed int16 in exact 1:1 decimeters? No, exact meters (or 0.25m = *4 so +-8191m at 25cm precision!)
    # Wait: i16 * 0.25m gives [-8191.75m, +8191.75m] with 25cm vertical smoothness!
    # Keep sea <= -0.5m and coastal land >= 1.5m so ocean never pokes through Beirut Corniche!
    elev_clean = np.where(coast_sdf_m > 0.0, np.maximum(elev_m, 1.5), np.minimum(elev_m, -1.0))
    elev_q4 = np.clip(np.round(elev_clean * 4.0), -32767, 32767).astype(np.int16)

    # Coast SDF encoded in u8: [-600m, +600m] -> [0, 255]
    coast_u8 = np.clip(np.round((coast_sdf_m / 600.0) * 127.5 + 127.5), 0, 255).astype(np.uint8)
    print(f"  512x512 DEM ready: elev=[{elev_clean.min():.1f}m, {elev_clean.max():.1f}m], land={(coast_sdf_m > 0).sum()}/{GW*GH}")

    print("=== 3. Exporting 100% UNCROPPED far_paint.png & map.png ===")
    far_paint = read_ctex_image("far_paint.png-*.ctex")
    fp_full = far_paint.resize((2048, 2224), Image.Resampling.LANCZOS)
    terrain_webp = OUT_ASSETS / "lebanon_terrain.webp"
    fp_full.save(terrain_webp, format="WEBP", quality=85, method=4)
    print(f"  Saved 100% uncropped {terrain_webp.name}: {fp_full.size}, {terrain_webp.stat().st_size // 1024} KB (from {far_paint.size})")

    map_img = read_ctex_image("map.png-*.ctex")
    minimap_webp = OUT_ASSETS / "lebanon_minimap.webp"
    map_img.save(minimap_webp, format="WEBP", quality=88, method=4)
    print(f"  Saved 100% uncropped {minimap_webp.name}: {map_img.size}, {minimap_webp.stat().st_size // 1024} KB (1:1 native!)")

    print("=== 4. Extracting 8,000 real Lebanese roads across ALL of Lebanon (map_roads.bin) ===")
    mr = unseal_ps1e(WIP_DIR / "data/data/map_roads.bin")
    magic, ver, nrec = struct.unpack_from("<4sII", mr, 0)
    assert magic == b"PS1M"
    off = 12
    TILE_M = 8192.0
    cand_roads = []
    cell_seen = {}

    def sample_sdf_m(gx, gz):
        ix_ = int(np.clip(round((gx - X0) / W_METERS * (GW - 1)), 0, GW - 1))
        iz_ = int(np.clip(round((gz - Z0) / H_METERS * (GH - 1)), 0, GH - 1))
        return float(coast_sdf_m[iz_, ix_])

    for _ in range(nrec):
        tx, tz, kind, cnt, zlen = struct.unpack_from("<5i", mr, off)
        off += 20
        zb = mr[off : off + zlen]
        off += zlen
        if kind > 2:
            continue
        pts = np.frombuffer(zlib.decompress(zb), dtype=np.float32).reshape(-1, 2)
        if len(pts) < 2:
            continue
        ox, oz = tx * TILE_M, tz * TILE_M
        pA = pts[0::2]
        pB = pts[1::2]
        gx1 = pA[:, 0] + ox - XC
        gz1 = pA[:, 1] + oz - ZC
        gx2 = pB[:, 0] + ox - XC
        gz2 = pB[:, 1] + oz - ZC

        # Only keep kind=2 (urban streets) inside major Lebanese cities so Beirut/Tripoli/Jounieh/Sidon/Tyre/Baalbek have real city grids!
        tile_cx = ox + 4096.0 - XC
        tile_cz = oz + 4096.0 - ZC
        in_major_city = (
            math.hypot(tile_cx + 38000, tile_cz - 400) < 9500      # Beirut
            or math.hypot(tile_cx + 25800, tile_cz + 8900) < 6000  # Jounieh
            or math.hypot(tile_cx + 23400, tile_cz + 24400) < 4500 # Byblos
            or math.hypot(tile_cx + 5100, tile_cz + 59200) < 7000  # Tripoli
            or math.hypot(tile_cx - 28000, tile_cz + 11700) < 5500 # Baalbek
            or math.hypot(tile_cx - 180, tile_cz - 6000) < 5500    # Zahle
            or math.hypot(tile_cx + 48800, tile_cz - 36900) < 5500 # Sidon
            or math.hypot(tile_cx + 65000, tile_cz - 70000) < 5500 # Tyre
        )
        if kind == 2 and not in_major_city:
            continue

        adj = {}
        segs = []
        for i in range(len(gx1)):
            segs.append((float(gx1[i]), float(gz1[i]), float(gx2[i]), float(gz2[i])))
            k1 = (int(round(gx1[i] * 0.25)), int(round(gz1[i] * 0.25)))
            k2 = (int(round(gx2[i] * 0.25)), int(round(gz2[i] * 0.25)))
            adj.setdefault(k1, []).append((len(segs) - 1, 0))
            adj.setdefault(k2, []).append((len(segs) - 1, 1))

        used = [False] * len(segs)
        step_target = 68.0 if kind == 0 else (85.0 if kind == 1 else 58.0)
        road_w = 14.0 if kind == 0 else (10.0 if kind == 1 else 7.2)
        for si in range(len(segs)):
            if used[si]:
                continue
            used[si] = True
            sx0, sz0, sx1, sz1 = segs[si]
            chain = [(sx0, sz0), (sx1, sz1)]
            for _walk in range(240):
                ex, ez = chain[-1]
                ke = (int(round(ex * 0.25)), int(round(ez * 0.25)))
                nxt = None
                for nsi, end_id in adj.get(ke, ()):
                    if not used[nsi]:
                        used[nsi] = True
                        a, b, c, d = segs[nsi]
                        nxt = (c, d) if end_id == 0 else (a, b)
                        break
                if nxt is None:
                    break
                chain.append(nxt)

            # Angle-aware continuous polyline simplification (follows real curves with ZERO gaps!)
            ax, az = chain[0]
            prev_dx, prev_dz = 0.0, 0.0
            for ci_pt in range(1, len(chain)):
                bx, bz = chain[ci_pt]
                dx, dz = bx - ax, bz - az
                dist = math.hypot(dx, dz)
                if dist < 1.0:
                    continue
                turn_sharp = False
                if prev_dx != 0.0 or prev_dz != 0.0:
                    nx, nz = dx / dist, dz / dist
                    # Emit vertex when road bends > ~14 deg so curves hug real streets cleanly
                    if nx * prev_dx + nz * prev_dz < 0.968:
                        turn_sharp = True
                is_last = (ci_pt == len(chain) - 1)
                if dist >= step_target or (turn_sharp and dist >= 16.0) or (is_last and dist >= 14.0):
                    mx, mz = 0.5 * (ax + bx), 0.5 * (az + bz)
                    # Allow continuous road chains (cap overlapping duplicates only in same 22m micro-cell)
                    bsize = 24.0 if kind == 0 else (34.0 if kind == 1 else 42.0)
                    bk = (int(math.floor(mx / bsize)), int(math.floor(mz / bsize)), kind)
                    cap = 3 if kind == 0 else (2 if kind == 1 else 1)
                    if sample_sdf_m(mx, mz) > 4.0 and cell_seen.get(bk, 0) < cap:
                        cell_seen[bk] = cell_seen.get(bk, 0) + 1
                        prio = (6 if kind == 0 else (3 if kind == 1 else 1)) + (3 if in_major_city else 0)
                        cand_roads.append((prio, dist, ax, az, bx, bz, road_w))
                    prev_dx, prev_dz = dx / dist, dz / dist
                    ax, az = bx, bz

    cand_roads.sort(key=lambda r: (-r[0], -r[1]))
    MAX_ROADS = 24000
    roads = [(r[2], r[3], r[4], r[5], r[6]) for r in cand_roads[:MAX_ROADS]]
    print(f"  Selected {len(roads)} real 1:1 road segments across ALL of Lebanon (from {len(cand_roads)} chained candidates)")

    print("=== 5. Writing LBM2 binary pack (512x512 DEM + 14,000 real roads) ===")
    lbm = bytearray()
    lbm.extend(struct.pack("<4sIIffffII", b"LBM2", GW, GH, X0, X1, Z0, Z1, len(roads), 0))
    lbm.extend(elev_q4.astype("<i2").tobytes())
    lbm.extend(coast_u8.tobytes())
    for rx1, rz1, rx2, rz2, rw in roads:
        lbm.extend(struct.pack("<5f", rx1, rz1, rx2, rz2, rw))
    out_bin = OUT_ASSETS / "lebanon_map.bin"
    out_bin.write_bytes(bytes(lbm))
    print(f"  Saved {out_bin.name}: {len(lbm) // 1024} KB (512x512 DEM + {len(roads)} real roads)")

    print("=== 6A. Exporting ALL 383,406 REAL 1:1 LEBANESE BUILDINGS from city.bin -> lebanon_buildings.bin (LBB1) ===")
    cb = unseal_ps1e(WIP_DIR / "data/data/city.bin")
    c_magic, c_ver, n_cells = struct.unpack("<4sII", cb[:12])
    assert c_magic == b"PS1C" and c_ver == 3
    n_bldgs = (len(cb) - (12 + n_cells * 16)) // 16
    lbb = struct.pack("<4sIII", b"LBB1", 1, n_cells, n_bldgs) + cb[12:]
    (OUT_ASSETS / "lebanon_buildings.bin").write_bytes(lbb)
    print(f"  Saved lebanon_buildings.bin: {len(lbb)//1024} KB ({n_cells} spatial cells, {n_bldgs:,} REAL 1:1 buildings!)")
    buildings = []

    print("=== 6B. Curating GTA 5-Density Real Lebanese Venues (~115 iconic Barbers, Garages, Ahwet, Gas, Banks, Hospitals, Ammu-Nation) ===")
    pois_data = json.loads(unseal_ps1e(WIP_DIR / "data/data/pois.json"))
    kind_map = {11: 1, 14: 2, 5: 3, 16: 4, 3: 5, 20: 6}
    # Major Lebanese hubs so Beirut + every iconic Lebanese city gets well-spaced GTA 5 venues!
    hubs = [
        (-39180.0,  1137.0, 1.0),  # Beirut Raouche / Corniche
        (-36500.0,   480.0, 1.0),  # Downtown Beirut / Hamra / Gemmayzeh
        (-35412.0,  1784.0, 1.1),  # Beirut Achrafieh / Badaro
        (-25880.0, -8962.0, 1.2),  # Jounieh
        (-23172.0,-24462.0, 1.3),  # Byblos
        (-19600.0,-38800.0, 1.4),  # Batroun
        ( -5693.0,-59576.0, 1.2),  # Tripoli
        (   185.0,  5994.0, 1.3),  # Zahle
        ( 28289.0,-11767.0, 1.3),  # Baalbek
        (-48240.0, 36929.0, 1.2),  # Sidon
        (-65066.0, 70030.0, 1.3),  # Tyre
        (-35000.0, 56000.0, 1.5),  # Nabatieh
        (-16800.0, -8800.0, 1.5),  # Faraya / Mount Lebanon
    ]
    cands_by_kind = {1: [], 2: [], 3: [], 4: [], 5: [], 6: []}
    for item in pois_data["p"]:
        gt = kind_map.get(item[2])
        if gt is None:
            continue
        gx, gz = wip_to_game(float(item[0]), float(item[1]))
        if not (X0 + 300 < gx < X1 - 300 and Z0 + 300 < gz < Z1 - 300):
            continue
        if sample_sdf_m(gx, gz) < 12.0:
            continue
        # Score by proximity to nearest major hub so iconic city locations come first
        best_d = min(math.hypot(gx - hx, gz - hz) * hw for hx, hz, hw in hubs)
        trade_id = int(item[4]) if len(item) > 4 else 0
        cands_by_kind[gt].append((best_d, gx, gz, (gt & 0xFF) | ((trade_id & 0xFF) << 8)))

    # GTA 5 style per-type caps across the whole country (clean, readable, non-cluttered!)
    max_per_kind = {1: 18, 2: 18, 3: 22, 4: 24, 5: 12, 6: 12}
    poi_entries = []
    poi_counts = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0}
    accepted_all = []
    accepted_kind = {k: [] for k in range(1, 8)}

    # Add curated Ammu-Nation shops first (10-12 across Lebanon, spaced cleanly)
    for _nm, lon, lat in AMMUNATION_SPOTS:
        gx, gz = lonlat_to_game(lon, lat)
        if sample_sdf_m(gx, gz) < 8.0:
            continue
        in_beirut = math.hypot(gx + 37500.0, gz - 900.0) < 6000.0
        min_same = 1800.0 if in_beirut else 8500.0
        if any(math.hypot(gx - ax, gz - az) < min_same for ax, az in accepted_kind[7]):
            continue
        poi_entries.append((gx, gz, 7))
        accepted_all.append((gx, gz))
        accepted_kind[7].append((gx, gz))
        poi_counts[7] += 1

    # Greedily select well-spaced real Barbers, Garages, Ahwet, Gas Stations, Banks, Hospitals
    for gt in [4, 2, 1, 3, 6, 5]:
        cands_by_kind[gt].sort(key=lambda t: t[0])
        cap = max_per_kind[gt]
        for _score, gx, gz, flg in cands_by_kind[gt]:
            if poi_counts[gt] >= cap:
                break
            in_beirut = math.hypot(gx + 37500.0, gz - 900.0) < 6000.0
            min_same = 1150.0 if in_beirut else 6500.0
            min_any  = 240.0  if in_beirut else 550.0
            if any(math.hypot(gx - ax, gz - az) < min_same for ax, az in accepted_kind[gt]):
                continue
            if any(math.hypot(gx - ax, gz - az) < min_any for ax, az in accepted_all):
                continue
            poi_entries.append((gx, gz, flg))
            accepted_all.append((gx, gz))
            accepted_kind[gt].append((gx, gz))
            poi_counts[gt] += 1
    lbp = bytearray(struct.pack("<4sI", b"LBP1", len(poi_entries)))
    for gx, gz, flg in poi_entries:
        lbp.extend(struct.pack("<ffI", gx, gz, flg))
    (OUT_ASSETS / "lebanon_pois.bin").write_bytes(bytes(lbp))
    print(f"  Saved lebanon_pois.bin: {len(lbp)//1024} KB ({len(poi_entries):,} POIs: {poi_counts})")

    print("=== 6C. Exporting 4 real 3D Lebanese storefronts from store_kit.bin -> BM3D ===")
    export_storefront_bmeshes()

    print("=== 7. Exporting 16 real 1:1 meter 3D Lebanese landmarks -> Pure Blood BM3D ===")
    lm_stats = []
    for src_name, dst_name, tint, sc, max_t in LANDMARK_EXPORTS:
        vc, tc, szb, dims = export_lmfaces_to_bmesh(
            WIP_DIR / "export_made" / src_name,
            OUT_MESHES / dst_name,
            tint,
            sc,
            max_t,
        )
        print(f"  {dst_name:22s}: {vc:5d} verts, {tc:5d} tris, {szb//1024:4d} KB, half-extents=({dims[0]:.1f}m,{dims[1]:.1f}m,{dims[2]:.1f}m)")
        lm_stats.append({"file": dst_name, "source": src_name, "verts": vc, "tris": tc, "bytes": szb})

    # Export key regions & top 220 real Lebanese places for real-time GPS town display!
    places_out = []
    seen_p = set()
    for pl in sorted(wj["places"], key=lambda p: (-p.get("pop", 0), p["name"])):
        name = pl["name"]
        if name in seen_p:
            continue
        seen_p.add(name)
        gx, gz = wip_to_game(float(pl["x"]), float(pl["z"]))
        places_out.append({"n": name, "ar": pl.get("ar", ""), "x": round(gx), "z": round(gz), "t": pl.get("type", "")})
        if len(places_out) >= 260:
            break

    print("\n=== Exact 1:1 Meter Coordinates for Cities & 12 Real Landmarks ===")
    landmarks_ll = [
        ("Raouche",             35.4712,    33.8897),
        ("Manara Lighthouse",   35.4698382, 33.9000392),
        ("Beirut Terraces",     35.4995,    33.9012),
        ("AUB College Hall",    35.482358,  33.899988),
        ("Al-Amin Mosque",      35.506003,  33.89522),
        ("Martyrs Square",      35.507153,  33.896381),
        ("Beirut Souks",        35.503677,  33.899386),
        ("The Egg",             35.5067,    33.8935),
        ("Sports City",         35.4959,    33.8673),
        ("St Georges Hotel",    35.4955,    33.9016),
        ("Beiteddine Palace",   35.5800,    33.6948),
        ("Jounieh",             35.6199,    33.9808),
        ("St Paul Harissa",     35.65005,   33.979317),
        ("Casino du Liban",     35.639946,  34.01485),
        ("Byblos",              35.646,     34.1205),
        ("Batroun",             35.658,     34.255),
        ("Tripoli",             35.8445,    34.4335),
        ("Tripoli Clock Tower", 35.838456,  34.436918),
        ("Akkar / Halba",       36.0778,    34.5450),
        ("Hermel",              36.3845,    34.3941),
        ("Bsharri / Cedars",    36.049,     34.244),
        ("Zahle",               35.902,     33.846),
        ("Baalbek Venus",       36.206249,  34.006011),
        ("Masnaa",              35.950,     33.702),
        ("Sidon Castle",        35.370976,  33.567106),
        ("Sidon Hariri Mosque", 35.385717,  33.578589),
        ("Tyre Al-Mina",        35.195868,  33.268759),
        ("Naqoura",             35.1370,    33.1180),
    ]
    lm_coords = {}
    for name, lon, lat in landmarks_ll:
        gx, gz = lonlat_to_game(lon, lat)
        cix = int(np.clip(round((gx - X0) / W_METERS * (GW - 1)), 0, GW - 1))
        ciz = int(np.clip(round((gz - Z0) / H_METERS * (GH - 1)), 0, GH - 1))
        mx_uv = (gx - X0) / W_METERS
        my_uv = (gz - Z0) / H_METERS
        print(f"  {name:22s}: ({gx:+8.1f}, {gz:+8.1f})  elev={elev_clean[ciz,cix]:6.1f}m  uv=({mx_uv:.3f}, {my_uv:.3f})")
        lm_coords[name] = [round(gx, 1), round(gz, 1), round(mx_uv, 4), round(my_uv, 4)]

    meta = {
        "source": str(WIP_DIR),
        "format": "LBM2",
        "scale": "1:1 (1 game unit = 1 meter, 100% uncropped Lebanon)",
        "grid": [GW, GH],
        "bounds": {"x0": X0, "x1": X1, "z0": Z0, "z1": Z1},
        "roads": len(roads),
        "buildings": n_bldgs,
        "poi_counts": poi_counts,
        "landmarks": lm_stats,
        "landmark_coords": lm_coords,
        "places": places_out,
    }
    (OUT_ASSETS / "lebanon_meta.json").write_text(json.dumps(meta))
    print("\nDONE! 100% UNCROPPED TRUE 1:1 LEBANON (194 km x 211 km) READY!")


if __name__ == "__main__":
    main()
