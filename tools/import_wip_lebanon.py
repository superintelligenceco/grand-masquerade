#!/usr/bin/env python3
"""
THE GRAND MASQUERADE — Real Lebanon Open-World Importer
Imports 100% directly from /home/opc/Games/wip-lebanon-fully-mapped/:
  1. data/data/world.json       -> Exact 1:1 Lebanon projection, 1,984 cities/towns, border, lakes
  2. data/data/far.bin (PS1F)   -> Real 1516x1647 (128m) terrain DEM (-2000m..+3073m), urban & tree masks
  3. data/data/map_roads.bin    -> Real Lebanese road network (PS1M motorways & primary highways)
  4. data/data/pois.json        -> Real 60,728 Lebanese POIs for urban building placement
  5. .godot/imported/far_paint.png-*.ctex -> Real 6064x6588 painted aerial terrain texture (lebanon_terrain.webp)
  6. .godot/imported/map.png-*.ctex       -> Real 1516x1647 tactical map texture (lebanon_minimap.webp)
  7. export_made/lmfaces_*.bin  -> 9 real 3D Lebanese architectural landmarks -> Pure Blood BM3D (.bmesh)
"""

import hashlib
import io
import json
import math
import os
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

# Game world bounds (1 game unit = 100 meters, True North-Up Lebanon!)
# Centered on (lon_c=35.58, lat_c=33.92) so all 11 regions & story landmarks align exactly.
LON_C = 35.58
LAT_C = 33.92
GW = 256
GH = 256
X0, X1 = -480.0, 820.0   # 130 km E-W
Z0, Z1 = -960.0, 880.0   # 184 km N-S

# 11 Game Regions (for gentle city-plaza flattening so roads/vehicles sit flush)
REGIONS = [
    ("Beirut",          -91.1,   30.8, 18.0, 4.0),
    ("Jounieh Bay",      30.8,  -66.1, 14.0, 2.2),
    ("Byblos",           61.3, -223.9, 13.0, 3.0),
    ("Tripoli",         232.3, -571.8, 15.0, 3.0),
    ("Zahle",           293.3,   82.8, 14.0, None),
    ("Baalbek",         572.3,  -93.9, 16.0, None),
    ("Northern Border", 402.3, -785.2, 14.0, None),
    ("Eastern Border",  354.3,  243.9, 14.0, None),
    ("Sidon",          -197.4,  398.4, 14.0, 2.2),
    ("Tyre",           -359.1,  722.9, 14.0, 2.2),
    ("Eliya Citadel",   -58.0,   28.0, 14.0, 3.2),
]

# 9 Real 3D Lebanese Landmark Meshes from wip-lebanon-fully-mapped/export_made/
# (lmfaces_file, out_bmesh_name, rgb_tint, scale_m_to_game)
LANDMARK_EXPORTS = [
    ("lmfaces_manara.bin",              "lm_manara.bmesh",   (242, 232, 214), 0.72),
    ("lmfaces_beirut_terraces.bin",     "lm_terraces.bmesh", (222, 232, 240), 0.65),
    ("lmfaces_aub_college_hall.bin",    "lm_aub.bmesh",      (236, 214, 178), 0.75),
    ("lmfaces_alamin.bin",              "lm_alamin.bmesh",   (238, 210, 162), 0.72),
    ("lmfaces_st_paul_harissa.bin",     "lm_harissa.bmesh",  (242, 234, 218), 0.72),
    ("lmfaces_casino_liban.bin",        "lm_casino.bmesh",   (234, 224, 206), 0.42),
    ("lmfaces_baalbek_venus.bin",       "lm_baalbek.bmesh",  (228, 194, 146), 0.95),
    ("lmfaces_tripoli_clock.bin",       "lm_tripoli.bmesh",  (234, 216, 184), 0.85),
    ("lmfaces_hariri_mosque_sidon.bin", "lm_sidon.bmesh",    (240, 226, 198), 0.72),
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


def export_lmfaces_to_bmesh(src_path: Path, dst_path: Path, rgb_tint: tuple[int, int, int], scale: float):
    verts = read_gcpf_lmfaces(src_path)  # (N*3, 3) triangle soup
    n_tris = len(verts) // 3
    tris = verts[: n_tris * 3].reshape(n_tris, 3, 3)

    # Filter degenerate triangles & cap to <= 12,000 tris for ultra-fast web streaming
    e1 = tris[:, 1] - tris[:, 0]
    e2 = tris[:, 2] - tris[:, 0]
    cross = np.cross(e1, e2)
    areas = 0.5 * np.linalg.norm(cross, axis=1)
    valid = areas > 1e-4
    tris = tris[valid]
    cross = cross[valid]
    areas = areas[valid]

    MAX_TRIS = 11000
    if len(tris) > MAX_TRIS:
        # Keep the largest / most visually prominent architectural faces
        keep_idx = np.argsort(areas)[-MAX_TRIS:]
        keep_idx.sort()
        tris = tris[keep_idx]
        cross = cross[keep_idx]

    # Center horizontally (X, Z) and align bottom (min Y = 0, shifted so model sits cleanly on ground)
    flat_v = tris.reshape(-1, 3)
    cx = 0.5 * (flat_v[:, 0].min() + flat_v[:, 0].max())
    cz = 0.5 * (flat_v[:, 2].min() + flat_v[:, 2].max())
    min_y = float(np.percentile(flat_v[:, 1], 1.5))
    tris[:, :, 0] = (tris[:, :, 0] - cx) * scale
    tris[:, :, 1] = (tris[:, :, 1] - min_y) * scale
    tris[:, :, 2] = (tris[:, :, 2] - cz) * scale

    # Normalize to unit scale? No — BM3D supports arbitrary sx, sy, sz directly!
    # We keep actual scaled game units in sx, sy, sz so instance scale=(1,1,1) renders at real size!
    flat_v = tris.reshape(-1, 3)
    sx = float(max(abs(flat_v[:, 0].min()), abs(flat_v[:, 0].max()), 0.5))
    sy = float(max(abs(flat_v[:, 1].min()), abs(flat_v[:, 1].max()), 0.5))
    sz = float(max(abs(flat_v[:, 2].min()), abs(flat_v[:, 2].max()), 0.5))

    # Compute crisp per-face normals
    norms = cross / np.maximum(np.linalg.norm(cross, axis=1, keepdims=True), 1e-6)
    # Godot CCW vs our winding: verify average outward normal points generally up/out
    # Deduplicate (quantized pos + quantized normal) so shared coplanar verts weld cleanly (<65535 verts)
    q_pos = np.clip(np.round(flat_v / np.array([sx, sy, sz], dtype=np.float32) * 32767.0), -32767, 32767).astype(np.int16)
    q_nor = np.repeat(np.clip(np.round(norms * 127.0), -127, 127).astype(np.int8), 3, axis=0)

    # Box-projected UVs based on dominant normal axis
    abs_n = np.abs(np.repeat(norms, 3, axis=0))
    uv = np.zeros((len(flat_v), 2), dtype=np.float32)
    dom_x = (abs_n[:, 0] >= abs_n[:, 1]) & (abs_n[:, 0] >= abs_n[:, 2])
    dom_y = (~dom_x) & (abs_n[:, 1] >= abs_n[:, 2])
    dom_z = (~dom_x) & (~dom_y)
    uv[dom_x, 0] = flat_v[dom_x, 2] * 0.12
    uv[dom_x, 1] = flat_v[dom_x, 1] * 0.12
    uv[dom_y, 0] = flat_v[dom_y, 0] * 0.12
    uv[dom_y, 1] = flat_v[dom_y, 2] * 0.12
    uv[dom_z, 0] = flat_v[dom_z, 0] * 0.12
    uv[dom_z, 1] = flat_v[dom_z, 1] * 0.12
    u16 = np.round((uv[:, 0] % 1.0) * 65535.0).astype(np.uint16)
    v16 = np.round((uv[:, 1] % 1.0) * 65535.0).astype(np.uint16)

    # Subtle architectural height shading in vertex color (darker base, sun-warmed stone & domes)
    h_frac = np.clip(flat_v[:, 1] / max(sy, 1.0), 0.0, 1.0)
    base_r, base_g, base_b = rgb_tint
    # Special turquoise dome highlight for Al-Amin Mosque upper domes!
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
            # Al-Amin Mosque iconic royal-blue dome (center top portion, ny > 0.2)
            if is_alamin and hf > 0.42 and hf < 0.78 and abs(flat_v[vi, 0]) < sx * 0.46 and abs(flat_v[vi, 2]) < sz * 0.46:
                rr, gg, bb = 48, 128, 212
            c565 = rgb_to_565(rr, gg, bb)
            out_verts.append((px, py, pz, nx, ny, nz, 0, int(u16[vi]), int(v16[vi]), c565))
        out_indices.append(idx)

    assert len(out_verts) <= 65535, f"Too many welded verts in {dst_path}: {len(out_verts)}"
    buf = bytearray()
    buf.extend(struct.pack("<4sIIfff", b"BM3D", len(out_verts), len(out_indices), sx, sy, sz))
    for v in out_verts:
        buf.extend(struct.pack("<hhhbbbBHHH", *v))
    for ix in out_indices:
        buf.extend(struct.pack("<H", ix))
    dst_path.write_bytes(bytes(buf))
    return len(out_verts), len(out_indices) // 3, len(buf), (sx, sy, sz)


def main():
    OUT_ASSETS.mkdir(parents=True, exist_ok=True)
    OUT_MESHES.mkdir(parents=True, exist_ok=True)

    print("=== 1. Reading world.json from wip-lebanon-fully-mapped ===")
    wj = json.loads(unseal_ps1e(WIP_DIR / "data/data/world.json"))
    lon0 = float(wj["lon0"])
    lat_top = float(wj["lat_top"])
    kx = float(wj["kx"])
    kz = float(wj["kz"])

    xc_wip = (LON_C - lon0) * kx
    zc_wip = (lat_top - LAT_C) * kz
    print(f"  world.json: lon0={lon0} lat_top={lat_top} kx={kx:.2f} kz={kz:.2f} center_wip=({xc_wip:.1f}, {zc_wip:.1f})")

    def wip_to_game(wx, wz):
        return (wx - xc_wip) * 0.01, (wz - zc_wip) * 0.01

    def game_to_wip(gx, gz):
        return gx * 100.0 + xc_wip, gz * 100.0 + zc_wip

    def lonlat_to_game(lon, lat):
        return wip_to_game((lon - lon0) * kx, (lat_top - lat) * kz)

    wx0, wz0 = game_to_wip(X0, Z0)
    wx1, wz1 = game_to_wip(X1, Z1)
    print(f"  Game box [{X0},{X1}]x[{Z0},{Z1}] -> wip meters [{wx0:.1f},{wx1:.1f}]x[{wz0:.1f},{wz1:.1f}]")

    print("=== 2. Reading far.bin (PS1F v3) real Lebanon DEM & urban mask ===")
    far = unseal_ps1e(WIP_DIR / "data/data/far.bin")
    magic, ver, nx, nz, step, nx2, nz2, step2 = struct.unpack_from("<4s7I", far, 0)
    assert magic == b"PS1F"
    N0 = nx * nz
    h0 = np.frombuffer(far, dtype=np.int16, count=N0, offset=32).reshape(nz, nx).astype(np.float32)
    u0 = np.frombuffer(far, dtype=np.uint8, count=N0, offset=32 + 7 * N0).reshape(nz, nx)
    print(f"  far.bin: {nx}x{nz} @ {step}m step, elev [{h0.min():.0f}m, {h0.max():.0f}m]")

    # Sample far.bin bilinearly onto our 256x256 game DEM grid
    gx_arr = np.linspace(X0, X1, GW, dtype=np.float64)
    gz_arr = np.linspace(Z0, Z1, GH, dtype=np.float64)
    GX, GZ = np.meshgrid(gx_arr, gz_arr)
    WX = GX * 100.0 + xc_wip
    WZ = GZ * 100.0 + zc_wip

    fx = np.clip(WX / step, 0.0, nx - 1.001)
    fz = np.clip(WZ / step, 0.0, nz - 1.001)
    ix = fx.astype(np.int32)
    iz = fz.astype(np.int32)
    tx = (fx - ix).astype(np.float32)
    tz = (fz - iz).astype(np.float32)

    elev_m = (
        h0[iz, ix] * (1.0 - tx) * (1.0 - tz)
        + h0[iz, ix + 1] * tx * (1.0 - tz)
        + h0[iz + 1, ix] * (1.0 - tx) * tz
        + h0[iz + 1, ix + 1] * tx * tz
    )
    elev_m = gaussian_filter(elev_m, sigma=0.65)

    # Exact Coastline SDF from far.bin real land/sea boundary (h > 0.5m)
    land_mask = elev_m > 0.5
    dist_land = distance_transform_edt(land_mask)      # in grid cells
    dist_sea = distance_transform_edt(~land_mask)
    cell_x = (X1 - X0) / (GW - 1)
    cell_z = (Z1 - Z0) / (GH - 1)
    cell_avg = 0.5 * (cell_x + cell_z)
    coast_sdf = np.where(land_mask, dist_land * cell_avg, -dist_sea * cell_avg)

    # Convert real meters -> playable 3D game height
    # Smooth coastal rise + dramatic Mount Lebanon peaks (up to ~145 game units) + deep Mediterranean seabed
    game_h = np.where(
        land_mask,
        1.15 + np.maximum(elev_m, 0.0) * 0.048,
        np.maximum(elev_m * 0.035, -14.0),
    ).astype(np.float32)

    # Gently flatten small playable plazas around our 11 city hubs so vehicles/roads/landmarks sit flush
    for name, rx, rz, fr, flat_override in REGIONS:
        d = np.hypot(GX - rx, GZ - rz)
        mask = d < fr
        if not np.any(mask):
            continue
        k = np.clip(1.0 - d[mask] / fr, 0.0, 1.0)
        sm = k * k * (3.0 - 2.0 * k) * 0.85
        # Sample target height at hub center
        cix = int(np.clip(round((rx - X0) / (X1 - X0) * (GW - 1)), 0, GW - 1))
        ciz = int(np.clip(round((rz - Z0) / (Z1 - Z0) * (GH - 1)), 0, GH - 1))
        target_h = flat_override if flat_override is not None else float(max(game_h[ciz, cix], 2.0))
        game_h[mask] = game_h[mask] * (1.0 - sm) + target_h * sm

    # Ensure sea cells stay underwater and land cells >= 0.45
    game_h = np.where(land_mask, np.maximum(game_h, 0.55), np.minimum(game_h, -0.35)).astype(np.float32)

    coast_u8 = np.clip(np.round((coast_sdf / 60.0) * 127.5 + 127.5), 0, 255).astype(np.uint8)
    elev_u8 = np.clip(np.round(np.maximum(elev_m, 0.0) / 12.2), 0, 255).astype(np.uint8)
    print(f"  256x256 DEM ready: land={land_mask.sum()}/{GW*GH}, game_h=[{game_h.min():.1f}, {game_h.max():.1f}], max_real={elev_m.max():.0f}m")

    print("=== 3. Exporting real wip-lebanon-fully-mapped far_paint.png & map.png ===")
    # far_paint.png is 6064x6588 @ 32m/px
    far_paint = read_ctex_image("far_paint.png-*.ctex")
    fp_w, fp_h = far_paint.size
    px0 = max(0, int(round(wx0 / 32.0)))
    pz0 = max(0, int(round(wz0 / 32.0)))
    px1 = min(fp_w, int(round(wx1 / 32.0)))
    pz1 = min(fp_h, int(round(wz1 / 32.0)))
    fp_crop = far_paint.crop((px0, pz0, px1, pz1)).resize((1536, 2048), Image.Resampling.LANCZOS)
    terrain_webp = OUT_ASSETS / "lebanon_terrain.webp"
    fp_crop.save(terrain_webp, format="WEBP", quality=86, method=4)
    print(f"  Saved {terrain_webp.name}: {fp_crop.size}, {terrain_webp.stat().st_size // 1024} KB (cropped from {far_paint.size})")

    # map.png is 1516x1647 @ 128m/px
    map_img = read_ctex_image("map.png-*.ctex")
    mw, mh = map_img.size
    mx0 = max(0, int(round(wx0 / 128.0)))
    mz0 = max(0, int(round(wz0 / 128.0)))
    mx1 = min(mw, int(round(wx1 / 128.0)))
    mz1 = min(mh, int(round(wz1 / 128.0)))
    map_crop = map_img.crop((mx0, mz0, mx1, mz1)).resize((1024, 1448), Image.Resampling.LANCZOS)
    minimap_webp = OUT_ASSETS / "lebanon_minimap.webp"
    map_crop.save(minimap_webp, format="WEBP", quality=88, method=4)
    print(f"  Saved {minimap_webp.name}: {map_crop.size}, {minimap_webp.stat().st_size // 1024} KB (cropped from {map_img.size})")

    print("=== 4. Extracting real Lebanese highways from map_roads.bin (PS1M) ===")
    mr = unseal_ps1e(WIP_DIR / "data/data/map_roads.bin")
    magic, ver, nrec = struct.unpack_from("<4sII", mr, 0)
    assert magic == b"PS1M"
    off = 12
    # Collect tile segments for kind=0 (motorways) and kind=1 (primary highways)
    # Build spatial grid buckets to keep clean, non-redundant highway stretches across all of Lebanon
    TILE_M = 8192.0
    cand_roads = []  # (priority, length, x1, z1, x2, z2, width)
    cell_seen = {}

    def sample_land(gx, gz):
        ix_ = int(np.clip(round((gx - X0) / (X1 - X0) * (GW - 1)), 0, GW - 1))
        iz_ = int(np.clip(round((gz - Z0) / (Z1 - Z0) * (GH - 1)), 0, GH - 1))
        return coast_sdf[iz_, ix_]

    for _ in range(nrec):
        tx, tz, kind, cnt, zlen = struct.unpack_from("<5i", mr, off)
        off += 20
        zb = mr[off : off + zlen]
        off += zlen
        if kind > 1:
            continue
        pts = np.frombuffer(zlib.decompress(zb), dtype=np.float32).reshape(-1, 2)
        if len(pts) < 2:
            continue
        # pts are pairs of endpoints (p0, p1), (p2, p3)... inside tile (tx*8192, tz*8192)
        # Convert to world meters -> game units
        ox, oz = tx * TILE_M, tz * TILE_M
        pA = pts[0::2]
        pB = pts[1::2]
        gx1 = (pA[:, 0] + ox - xc_wip) * 0.01
        gz1 = (pA[:, 1] + oz - zc_wip) * 0.01
        gx2 = (pB[:, 0] + ox - xc_wip) * 0.01
        gz2 = (pB[:, 1] + oz - zc_wip) * 0.01

        # Chain contiguous endpoints within each tile into long smooth road segments
        # Build adjacency by quantized endpoint (0.15 units = 15m)
        adj = {}
        segs = []
        for i in range(len(gx1)):
            if not (X0 + 15 < gx1[i] < X1 - 15 and Z0 + 15 < gz1[i] < Z1 - 15):
                continue
            segs.append((float(gx1[i]), float(gz1[i]), float(gx2[i]), float(gz2[i])))
            k1 = (int(round(gx1[i] * 6)), int(round(gz1[i] * 6)))
            k2 = (int(round(gx2[i] * 6)), int(round(gz2[i] * 6)))
            adj.setdefault(k1, []).append((len(segs) - 1, 0))
            adj.setdefault(k2, []).append((len(segs) - 1, 1))

        used = [False] * len(segs)
        # Walk chains and emit clean 10..42 game-unit (1km..4.2km) road deck spans
        step_target = 16.0 if kind == 0 else 22.0
        road_w = 11.5 if kind == 0 else 8.8
        for si in range(len(segs)):
            if used[si]:
                continue
            used[si] = True
            sx0, sz0, sx1, sz1 = segs[si]
            chain = [(sx0, sz0), (sx1, sz1)]
            # Extend forward
            for _walk in range(180):
                ex, ez = chain[-1]
                ke = (int(round(ex * 6)), int(round(ez * 6)))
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

            # Subsample chain by distance
            ax, az = chain[0]
            for bx, bz in chain[1:]:
                dist = math.hypot(bx - ax, bz - az)
                if dist >= step_target or (bx == chain[-1][0] and bz == chain[-1][1] and dist >= 6.5):
                    mx, mz = 0.5 * (ax + bx), 0.5 * (az + bz)
                    # Grid dedup so we don't stack parallel divided-highway lanes on top of each other
                    bsize = 11.0 if kind == 0 else 16.0
                    # Extra density in Beirut / Jounieh / Byblos / Tripoli / Baalbek
                    near_beirut = math.hypot(mx + 80.0, mz - 32.0) < 95.0
                    if near_beirut:
                        bsize = 7.5
                    bk = (int(math.floor(mx / bsize)), int(math.floor(mz / bsize)))
                    if sample_land(mx, mz) > 1.2 and cell_seen.get(bk, 0) < (2 if near_beirut else 1):
                        cell_seen[bk] = cell_seen.get(bk, 0) + 1
                        prio = (3 if kind == 0 else 1) + (2 if near_beirut else 0)
                        cand_roads.append((prio, dist, ax, az, bx, bz, road_w))
                    ax, az = bx, bz

    cand_roads.sort(key=lambda r: (-r[0], -r[1]))
    MAX_ROADS = 560
    roads = [(r[2], r[3], r[4], r[5], r[6]) for r in cand_roads[:MAX_ROADS]]
    print(f"  Selected {len(roads)} real Lebanese highway/arterial segments (from {len(cand_roads)} chained candidates)")

    print("=== 5. Extracting real urban buildings from pois.json & far.bin urban mask ===")
    pois_data = json.loads(unseal_ps1e(WIP_DIR / "data/data/pois.json"))
    pois_list = pois_data["p"]
    # Bin 60,728 real Lebanese POIs into urban cells (~10 unit = 1km cells, finer 6u in Beirut)
    poi_bins = {}
    for item in pois_list:
        wx, wz = float(item[0]), float(item[1])
        gx, gz = wip_to_game(wx, wz)
        if not (X0 + 20 < gx < X1 - 20 and Z0 + 20 < gz < Z1 - 20):
            continue
        near_beirut = math.hypot(gx + 72.0, gz - 34.0) < 110.0
        cell = 8.5 if near_beirut else 18.0
        key = (int(math.floor(gx / cell)), int(math.floor(gz / cell)), near_beirut)
        cur = poi_bins.get(key)
        if cur is None:
            poi_bins[key] = [1, gx, gz]
        else:
            cur[0] += 1
            cur[1] += gx
            cur[2] += gz

    bldg_cands = []
    for (kx_, kz_, near_b), (cnt, sx_, sz_) in poi_bins.items():
        if cnt < (4 if near_b else 12):
            continue
        bx = sx_ / cnt
        bz = sz_ / cnt
        if sample_land(bx, bz) < 4.5:
            continue
        # Sample real elevation to pick Mediterranean villa vs Beirut tower vs glass tower
        cix = int(np.clip(round((bx - X0) / (X1 - X0) * (GW - 1)), 0, GW - 1))
        ciz = int(np.clip(round((bz - Z0) / (Z1 - Z0) * (GH - 1)), 0, GH - 1))
        em = float(elev_m[ciz, cix])
        if em > 520.0:
            kind = 2  # Lebanese red-roof mountain villa
            bw, bh, bd = 14.5 + (cnt % 5), 11.5 + (cnt % 4), 13.5 + (cnt % 4)
        elif near_b and cnt > 38:
            kind = 1  # Beirut waterfront glass skyscraper
            bw, bh, bd = 18.0 + (cnt % 6), 34.0 + min(cnt * 0.32, 32.0), 16.0 + (cnt % 5)
        else:
            kind = 0  # Beirut limestone apartment block
            bw, bh, bd = 15.0 + (cnt % 6), 19.0 + min(cnt * 0.22, 22.0), 14.0 + (cnt % 5)
        bldg_cands.append((cnt, bx, bz, bw, bh, bd, float(kind)))

    bldg_cands.sort(key=lambda b: -b[0])
    MAX_BLDGS = 165
    buildings = [(b[1], b[2], b[3], b[4], b[5], b[6]) for b in bldg_cands[:MAX_BLDGS]]
    print(f"  Selected {len(buildings)} real urban building clusters from {len(pois_list)} POIs")

    print("=== 6. Writing LBM1 binary pack (lebanon_map.bin) ===")
    lbm = bytearray()
    lbm.extend(struct.pack("<4sIIffffHH", b"LBM1", GW, GH, X0, X1, Z0, Z1, len(roads), len(buildings)))
    lbm.extend(game_h.astype("<f4").tobytes())
    lbm.extend(coast_u8.tobytes())
    lbm.extend(elev_u8.tobytes())
    for rx1, rz1, rx2, rz2, rw in roads:
        lbm.extend(struct.pack("<5f", rx1, rz1, rx2, rz2, rw))
    for bx, bz, bw, bh, bd, bk in buildings:
        lbm.extend(struct.pack("<6f", bx, bz, bw, bh, bd, bk))
    out_bin = OUT_ASSETS / "lebanon_map.bin"
    out_bin.write_bytes(bytes(lbm))
    print(f"  Saved {out_bin.name}: {len(lbm) // 1024} KB")

    print("=== 7. Converting 9 real 3D Lebanese landmarks (lmfaces_*.bin -> Pure Blood BM3D) ===")
    lm_stats = []
    for src_name, dst_name, tint, sc in LANDMARK_EXPORTS:
        vc, tc, szb, dims = export_lmfaces_to_bmesh(
            WIP_DIR / "export_made" / src_name,
            OUT_MESHES / dst_name,
            tint,
            sc,
        )
        print(f"  {dst_name:22s}: {vc:5d} verts, {tc:5d} tris, {szb//1024:4d} KB, half-extents=({dims[0]:.1f},{dims[1]:.1f},{dims[2]:.1f})")
        lm_stats.append({"file": dst_name, "source": src_name, "verts": vc, "tris": tc, "bytes": szb})

    # Print exact landmark game coordinates for engine3d.blood placement verification
    print("\n=== Exact Landmark Coordinates (from wip-lebanon-fully-mapped/landmarks.gdc) ===")
    landmarks_ll = [
        ("Manara Lighthouse",   35.4698382, 33.9000392),
        ("Beirut Terraces",     35.4995,    33.9012),
        ("AUB College Hall",    35.482358,  33.899988),
        ("Al-Amin Mosque",      35.506003,  33.89522),
        ("St Paul Harissa",     35.65005,   33.979317),
        ("Casino du Liban",     35.639946,  34.01485),
        ("Baalbek Venus",       36.206249,  34.006011),
        ("Tripoli Clock Tower", 35.838456,  34.436918),
        ("Sidon Hariri Mosque", 35.385717,  33.578589),
    ]
    lm_coords = {}
    for name, lon, lat in landmarks_ll:
        gx, gz = lonlat_to_game(lon, lat)
        cix = int(np.clip(round((gx - X0) / (X1 - X0) * (GW - 1)), 0, GW - 1))
        ciz = int(np.clip(round((gz - Z0) / (Z1 - Z0) * (GH - 1)), 0, GH - 1))
        print(f"  {name:22s}: game=({gx:+7.1f}, {gz:+7.1f})  game_h={game_h[ciz,cix]:5.1f}  real_elev={elev_m[ciz,cix]:5.0f}m")
        lm_coords[name] = [round(gx, 1), round(gz, 1)]

    meta = {
        "source": str(WIP_DIR),
        "format": "LBM1",
        "grid": [GW, GH],
        "bounds": {"x0": X0, "x1": X1, "z0": Z0, "z1": Z1},
        "roads": len(roads),
        "buildings": len(buildings),
        "landmarks": lm_stats,
        "landmark_coords": lm_coords,
    }
    (OUT_ASSETS / "lebanon_meta.json").write_text(json.dumps(meta, indent=2))
    print("\nDONE! 100% imported from /home/opc/Games/wip-lebanon-fully-mapped/")


if __name__ == "__main__":
    main()
