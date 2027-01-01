from __future__ import annotations
#!/usr/bin/env python3
"""
THE GRAND MASQUERADE v43 — Complete Lebanon Data Exporter
Generates from /home/opc/Games/wip-lebanon-fully-mapped/:
  1. platforms/web/assets/lebanon_graph.bin (LBG1):
     100% single-component connected road graph across ALL of Lebanon
     (highways + arterials + city streets) for instant GTA 5 A->B GPS pathfinding!
  2. platforms/web/assets/lebanon_map.bin (LBM2):
     Re-packs the 24,000 3D road ribbons directly from the connected LBG1 graph
     so 3D roads visually connect everywhere cleanly!
  3. platforms/web/assets/meshes/lm/<slug>.bmesh + lebanon_monuments.json:
     ALL ~295 export_made/lmfaces_*.bin monuments + ALL 9 iconic &site .glb monuments
     (Raouche Pigeon Rocks, Harissa Our Lady of Lebanon, AUB College Hall & Issam Fares,
      Baalbek Jupiter & Bacchus, Byblos Castle, Sidon Sea Castle, Citadel of Tripoli,
      Tyre Hippodrome, Zaitunay Bay, Jeita Grotto, Beirut Port Silos, Nejmeh Clock, etc.)!
"""

import hashlib
import json
import math
import os
import struct
import subprocess
import zlib
from collections import deque
from pathlib import Path

import numpy as np
import zstandard as zstd

WIP_DIR = Path("/home/opc/Games/wip-lebanon-fully-mapped")
GAME_DIR = Path("/home/opc/.t3/scratch/2026-12-22-is-blood-out-47d19cda/games/grand-masquerade")
OUT_ASSETS = GAME_DIR / "platforms/web/assets"
OUT_LM_DIR = OUT_ASSETS / "meshes" / "lm"

PS1E_KEY = hashlib.sha256(b"lebamap:lebanon-1to1:data-v1").digest()
W_METERS = 194048.0
H_METERS = 210816.0
XC = W_METERS * 0.5
ZC = H_METERS * 0.5


def unseal_ps1e(path: Path) -> bytes:
    raw = path.read_bytes()
    if raw[:4] != b"PS1E":
        return raw
    iv, ct = raw[8:24], raw[24:]
    p = subprocess.run(
        ["openssl", "enc", "-aes-256-cbc", "-d", "-nopad", "-K", PS1E_KEY.hex(), "-iv", iv.hex()],
        input=ct, capture_output=True, check=True,
    )
    pt = p.stdout
    n = struct.unpack_from("<I", pt, 0)[0]
    return pt[4 : 4 + n]


def rgb_to_565(r: int, g: int, b: int) -> int:
    return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)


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
    dec = bytes(out[:read_total])
    _plen, vtype, vcnt = struct.unpack_from("<III", dec, 0)
    assert vtype == 36
    return np.frombuffer(dec, dtype=np.float32, count=vcnt * 3, offset=12).reshape(-1, 3).copy()


def decompress_rscc(path: Path) -> bytes:
    b = path.read_bytes()
    assert b[:4] == b"RSCC"
    mode, bsize, total = struct.unpack_from("<III", b, 4)
    nblocks = (total + bsize - 1) // bsize
    csizes = struct.unpack_from(f"<{nblocks}I", b, 16)
    off = 16 + 4 * nblocks
    dctx = zstd.ZstdDecompressor()
    out = bytearray()
    for cs in csizes:
        out.extend(dctx.decompress(b[off : off + cs], max_output_size=bsize))
        off += cs
    return bytes(out[:total])


def extract_rscc_tris(scn_path: Path, skip_names=("_col_", "col_", "plug_", "float_boat")) -> np.ndarray:
    """Extract all visual triangle positions (N, 3, 3) from a Godot 4 RSCC PackedScene."""
    buf = decompress_rscc(scn_path)
    off = 20
    tlen = struct.unpack_from("<I", buf, off)[0]
    off += 4 + tlen
    importmd_ofs, flags, uid = struct.unpack_from("<QIq", buf, off)
    off += 20 + 11 * 4
    str_cnt = struct.unpack_from("<I", buf, off)[0]
    off += 4
    strings = []
    for _ in range(str_cnt):
        sl = struct.unpack_from("<I", buf, off)[0]
        off += 4
        strings.append(buf[off : off + sl].rstrip(b"\x00").decode("utf-8", errors="replace"))
        off += sl
    ext_cnt = struct.unpack_from("<I", buf, off)[0]
    off += 4
    for _ in range(ext_cnt):
        sl = struct.unpack_from("<I", buf, off)[0]
        off += 4 + sl
        sl = struct.unpack_from("<I", buf, off)[0]
        off += 4 + sl
        if flags & 4:
            off += 8
    int_cnt = struct.unpack_from("<I", buf, off)[0]
    off += 4
    internals = []
    for _ in range(int_cnt):
        sl = struct.unpack_from("<I", buf, off)[0]
        off += 4
        ip = buf[off : off + sl].rstrip(b"\x00").decode("utf-8", errors="replace")
        off += sl
        iofs = struct.unpack_from("<Q", buf, off)[0]
        off += 8
        internals.append((ip, iofs))

    def read_str(p):
        sl = struct.unpack_from("<I", buf, p)[0]
        p += 4
        return buf[p : p + sl].rstrip(b"\x00").decode("utf-8", errors="replace"), p + sl

    def read_prop(p):
        tp = struct.unpack_from("<I", buf, p)[0]
        p += 4
        if tp in (0, 1):
            return None, p
        elif tp == 2:
            return struct.unpack_from("<I", buf, p)[0] != 0, p + 4
        elif tp == 3:
            return struct.unpack_from("<i", buf, p)[0], p + 4
        elif tp == 4:
            return struct.unpack_from("<f", buf, p)[0], p + 4
        elif tp == 5:
            return read_str(p)
        elif tp == 10:
            return struct.unpack_from("<2f", buf, p), p + 8
        elif tp == 12:
            return struct.unpack_from("<3f", buf, p), p + 12
        elif tp == 15:
            return struct.unpack_from("<6f", buf, p), p + 24
        elif tp == 16:
            return struct.unpack_from("<9f", buf, p), p + 36
        elif tp == 17:
            return struct.unpack_from("<12f", buf, p), p + 48
        elif tp == 20:
            return struct.unpack_from("<4f", buf, p), p + 16
        elif tp == 24:
            ot = struct.unpack_from("<I", buf, p)[0]
            p += 4
            if ot == 0:
                return None, p
            elif ot in (1, 5):
                s, p = read_str(p)
                return ("o", s), p
            elif ot in (2, 3, 4):
                return ("o", struct.unpack_from("<I", buf, p)[0]), p + 4
            raise ValueError(f"obj ot={ot}")
        elif tp == 26:
            cnt = struct.unpack_from("<I", buf, p)[0] & 0x7FFFFFFF
            p += 4
            d = {}
            for _ in range(cnt):
                k, p = read_prop(p)
                v, p = read_prop(p)
                d[k] = v
            return d, p
        elif tp == 30:
            cnt = struct.unpack_from("<I", buf, p)[0] & 0x7FFFFFFF
            p += 4
            arr = []
            for _ in range(cnt):
                v, p = read_prop(p)
                arr.append(v)
            return arr, p
        elif tp == 31:
            n = struct.unpack_from("<I", buf, p)[0]
            p += 4
            b = buf[p : p + n]
            p += n + ((4 - (n % 4)) % 4)
            return b, p
        elif tp == 32:
            n = struct.unpack_from("<I", buf, p)[0]
            p += 4
            return np.frombuffer(buf, dtype="<i4", count=n, offset=p).copy(), p + n * 4
        elif tp == 33:
            n = struct.unpack_from("<I", buf, p)[0]
            p += 4
            return np.frombuffer(buf, dtype="<f4", count=n, offset=p).copy(), p + n * 4
        elif tp == 36:
            n = struct.unpack_from("<I", buf, p)[0]
            p += 4
            return np.frombuffer(buf, dtype="<f4", count=n * 3, offset=p).reshape(n, 3).copy(), p + n * 12
        elif tp == 40:
            return struct.unpack_from("<q", buf, p)[0], p + 8
        elif tp == 41:
            return struct.unpack_from("<d", buf, p)[0], p + 8
        elif tp == 42:
            return read_str(p)
        elif tp in (44, 50):
            return struct.unpack_from("<4f", buf, p), p + 16
        raise ValueError(f"Unknown tp={tp} at {p-4}")

    all_tris = []
    for ip, iofs in internals:
        p = iofs
        it, p = read_str(p)
        if it != "ArrayMesh":
            continue
        pcnt = struct.unpack_from("<I", buf, p)[0]
        p += 4
        rname, surfs = "", []
        for _ in range(pcnt):
            nidx = struct.unpack_from("<I", buf, p)[0]
            p += 4
            pname = strings[nidx] if nidx < len(strings) else ""
            val, p = read_prop(p)
            if pname == "resource_name":
                rname = val
            elif pname == "_surfaces" and isinstance(val, list):
                surfs = val
        if any(sk in rname.lower() for sk in skip_names):
            continue
        for s in surfs:
            vc = s.get("vertex_count", 0)
            ic = s.get("index_count", 0)
            vd = s.get("vertex_data", b"")
            id_ = s.get("index_data", b"")
            if vc < 3 or len(vd) < vc * 12:
                continue
            # First vc*12 bytes are contiguous float32 (x, y, z) positions!
            pos = np.frombuffer(vd, dtype="<f4", count=vc * 3, offset=0).reshape(vc, 3)
            if ic >= 3 and len(id_) >= ic * 2:
                if len(id_) == ic * 2:
                    idx = np.frombuffer(id_, dtype="<u2", count=ic)
                else:
                    idx = np.frombuffer(id_, dtype="<u4", count=ic)
                n_t = ic // 3
                idx = idx[: n_t * 3]
                if idx.max() < vc:
                    all_tris.append(pos[idx].reshape(n_t, 3, 3))
            else:
                n_t = vc // 3
                all_tris.append(pos[: n_t * 3].reshape(n_t, 3, 3))
    if not all_tris:
        return np.zeros((0, 3, 3), dtype=np.float32)
    return np.concatenate(all_tris, axis=0).astype(np.float32)


def export_tris_to_bmesh(tris: np.ndarray, dst_path: Path, rgb_tint: tuple[int, int, int], max_tris: int = 3200, is_rock: bool = False, is_alamin: bool = False, is_harissa: bool = False):
    """Fast vectorized BM3D binary mesh writer."""
    if len(tris) == 0:
        return None
    e1 = tris[:, 1] - tris[:, 0]
    e2 = tris[:, 2] - tris[:, 0]
    cross = np.cross(e1, e2)
    areas = 0.5 * np.linalg.norm(cross, axis=1)
    valid = (areas > 1e-4) & np.all(np.isfinite(tris.reshape(-1, 9)), axis=1)
    tris = tris[valid]
    cross = cross[valid]
    areas = areas[valid]
    if len(tris) == 0:
        return None

    if len(tris) > max_tris:
        keep_idx = np.argsort(areas)[-max_tris:]
        keep_idx.sort()
        tris = tris[keep_idx]
        cross = cross[keep_idx]

    flat_v = tris.reshape(-1, 3)
    cx = 0.5 * (float(flat_v[:, 0].min()) + float(flat_v[:, 0].max()))
    cz = 0.5 * (float(flat_v[:, 2].min()) + float(flat_v[:, 2].max()))
    min_y = float(np.percentile(flat_v[:, 1], 1.5))
    tris = tris.copy()
    tris[:, :, 0] -= cx
    tris[:, :, 1] -= min_y
    tris[:, :, 2] -= cz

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

    # Deduplicate vertices fast with numpy structured keys
    h_frac = np.clip(flat_v[:, 1] / max(sy, 1.0), 0.0, 1.0)
    base_r, base_g, base_b = rgb_tint
    # Vectorized key hashing
    k_arr = np.empty(len(flat_v), dtype=[("x", "<i2"), ("y", "<i2"), ("z", "<i2"), ("nx", "i1"), ("ny", "i1"), ("nz", "i1")])
    k_arr["x"] = q_pos[:, 0]
    k_arr["y"] = q_pos[:, 1]
    k_arr["z"] = q_pos[:, 2]
    k_arr["nx"] = q_nor[:, 0] >> 2
    k_arr["ny"] = q_nor[:, 1] >> 2
    k_arr["nz"] = q_nor[:, 2] >> 2
    _, uniq_first, inv_idx = np.unique(k_arr, return_index=True, return_inverse=True)
    # Preserve deterministic order by sorting uniq_first
    order = np.argsort(uniq_first)
    rank = np.empty_like(order)
    rank[order] = np.arange(len(order))
    uniq_idx = uniq_first[order]
    out_indices = rank[inv_idx].astype("<u2")

    if len(uniq_idx) > 65535:
        return None

    upos = q_pos[uniq_idx]
    unor = q_nor[uniq_idx]
    uu = u16[uniq_idx]
    uv_ = v16[uniq_idx]
    uhf = h_frac[uniq_idx]
    ufv = flat_v[uniq_idx]

    shade = 0.76 + 0.26 * uhf
    if is_rock:
        # Stratified warm Mediterranean limestone sea-stack bands (Raouche Pigeon Rocks!)
        band = 0.90 + 0.14 * np.sin(ufv[:, 1] * 0.55)
        wet = np.where(ufv[:, 1] < 4.5, 0.72, 1.0)
        shade = shade * band * wet
    rr = np.clip(np.round(base_r * shade), 0, 255).astype(np.uint16)
    gg = np.clip(np.round(base_g * shade), 0, 255).astype(np.uint16)
    bb = np.clip(np.round(base_b * shade), 0, 255).astype(np.uint16)
    if is_alamin:
        dome = (uhf > 0.42) & (uhf < 0.78) & (np.abs(ufv[:, 0]) < sx * 0.46) & (np.abs(ufv[:, 2]) < sz * 0.46)
        rr = np.where(dome, 48, rr)
        gg = np.where(dome, 128, gg)
        bb = np.where(dome, 212, bb)
    if is_harissa:
        # Pure sunlit white sanctuary & bronze statue glow near crown
        crown = uhf > 0.76
        rr = np.where(crown, 252, rr)
        gg = np.where(crown, 248, gg)
        bb = np.where(crown, 238, bb)

    c565 = ((rr >> 3) << 11) | ((gg >> 2) << 5) | (bb >> 3)
    v_dtype = np.dtype("<i2,<i2,<i2,i1,i1,i1,u1,<u2,<u2,<u2")
    v_struct = np.empty(len(uniq_idx), dtype=v_dtype)
    v_struct["f0"] = upos[:, 0]
    v_struct["f1"] = upos[:, 1]
    v_struct["f2"] = upos[:, 2]
    v_struct["f3"] = unor[:, 0]
    v_struct["f4"] = unor[:, 1]
    v_struct["f5"] = unor[:, 2]
    v_struct["f6"] = 0
    v_struct["f7"] = uu
    v_struct["f8"] = uv_
    v_struct["f9"] = c565

    header = struct.pack("<4sIIfff", b"BM3D", len(uniq_idx), len(out_indices), sx, sy, sz)
    dst_path.write_bytes(header + v_struct.tobytes() + out_indices.tobytes())
    return len(uniq_idx), len(out_indices) // 3, (sx, sy, sz)


def parse_landmarks_gdc() -> list[dict]:
    """Decode exact LIST array from game/scripts/world/landmarks.gdc."""
    raw = (WIP_DIR / "game/scripts/world/landmarks.gdc").read_bytes()
    data = zstd.ZstdDecompressor().decompress(raw[12:])
    id_cnt, const_cnt, line_cnt, tok_cnt = struct.unpack_from("<4I", data, 0)
    off = 16
    for _ in range(id_cnt):
        slen = struct.unpack_from("<I", data, off)[0]
        off += 4 + 4 * slen
    consts = []
    for _ in range(const_cnt):
        hdr = struct.unpack_from("<I", data, off)[0]
        off += 4
        vt, fl = hdr & 0xFFFF, hdr >> 16
        if vt == 0:
            v = None
        elif vt == 1:
            v = struct.unpack_from("<I", data, off)[0] != 0
            off += 4
        elif vt == 2:
            v = struct.unpack_from("<q" if (fl & 1) else "<i", data, off)[0]
            off += 8 if (fl & 1) else 4
        elif vt == 3:
            v = struct.unpack_from("<d" if (fl & 1) else "<f", data, off)[0]
            off += 8 if (fl & 1) else 4
        elif vt in (4, 21):
            slen = struct.unpack_from("<I", data, off)[0]
            off += 4
            v = data[off : off + slen].decode("utf-8", errors="replace")
            off += slen + ((4 - (slen % 4)) % 4)
        elif vt == 5:
            v = struct.unpack_from("<2f", data, off)
            off += 8
        elif vt == 9:
            v = struct.unpack_from("<3f", data, off)
            off += 12
        elif vt == 20:
            v = struct.unpack_from("<4f", data, off)
            off += 16
        consts.append(v)

    tok_off = off + line_cnt * 16
    toks = [struct.unpack_from("<II", data, tok_off + i * 8) for i in range(tok_cnt)]

    rows = []
    depth = 0
    cur = []
    started = False
    for i in range(140, len(toks)):
        x, _ = toks[i]
        tk = x & 0x7F
        val = x >> 8
        if tk == 73:
            depth += 1
            started = True
            if depth == 2:
                cur = []
        elif tk == 74:
            if depth == 2:
                rows.append(cur)
            depth -= 1
            if started and depth == 0:
                break
        elif depth == 2:
            if tk == 3:
                cur.append(consts[val])
            elif tk == 41:
                cur.append("__MINUS__")

    out = []
    for r in rows:
        vals = []
        neg = False
        for x in r:
            if x == "__MINUS__":
                neg = True
            else:
                vals.append(-x if (neg and isinstance(x, (int, float))) else x)
                neg = False
        if len(vals) >= 4 and isinstance(vals[0], str) and isinstance(vals[1], (int, float)):
            out.append({
                "name": vals[0],
                "lon": float(vals[1]),
                "lat": float(vals[2]),
                "tag": str(vals[3]),
                "yaw": float(vals[4]) if len(vals) >= 5 and isinstance(vals[4], (int, float)) else 0.0,
                "rad": float(vals[5]) if len(vals) >= 6 and isinstance(vals[5], (int, float)) else 20.0,
            })
    return out


def tint_for_slug(slug: str, name: str) -> tuple[int, int, int]:
    s = (slug + " " + name).lower()
    if any(k in s for k in ("rock", "raouche", "grotto", "jeita", "cave", "bridge", "cliff")):
        return (218, 198, 166)
    if any(k in s for k in ("mosque", "alamin", "hariri", "cathedral", "church", "basilica", "harissa", "bkerke", "monastery", "saint", "st_")):
        return (242, 232, 212)
    if any(k in s for k in ("baalbek", "temple", "roman", "ruin", "tyre", "castle", "citadel", "fort", "mseilha", "palace", "beiteddine", "serail", "khans", "souk", "byblos", "sidon")):
        return (232, 206, 164)
    if any(k in s for k in ("tower", "terrace", "platinum", "marina", "zaitunay", "hotel", "phoenicia", "le_gray", "abc", "mall", "hospital")):
        return (222, 232, 240)
    if any(k in s for k in ("cedar", "forest", "pine", "tree", "park")):
        return (110, 152, 92)
    if any(k in s for k in ("silo", "port", "egg", "murr", "holiday_inn", "fair", "stadium", "sports")):
        return (218, 212, 202)
    return (234, 222, 200)


def build_connected_road_graph(lonlat_to_game):
    print("=== 1. Building 100% Connected Road Graph (LBG1) from data/data/graph.bin ===")
    gb = unseal_ps1e(WIP_DIR / "data/data/graph.bin")
    magic, ver, nn, ne = struct.unpack_from("<4sIII", gb, 0)
    assert magic == b"PS1G"

    nodes_raw = np.frombuffer(gb, dtype="<f4", count=nn * 2, offset=16).reshape(nn, 2).copy()
    # Convert WIP coords -> game coords
    nodes_x = nodes_raw[:, 0] - XC
    nodes_z = nodes_raw[:, 1] - ZC

    edge_dt = np.dtype([("u", "<u4"), ("v", "<u4"), ("l", "<f4"), ("fl", "<u4")])
    edges_raw = np.frombuffer(gb, dtype=edge_dt, count=ne, offset=16 + nn * 8)
    e_u = edges_raw["u"]
    e_v = edges_raw["v"]
    e_cls = (edges_raw["fl"] & 0xFF).astype(np.uint8)
    e_one = ((edges_raw["fl"] >> 8) & 0xFF).astype(np.uint8)

    # Major city centers for including detailed local streets (cls 6..7)
    city_centers = [
        lonlat_to_game(35.495, 33.890) + (8500.0,),   # Greater Beirut + Raouche + Hamra + Achrafieh + Airport
        lonlat_to_game(35.635, 33.980) + (4500.0,),   # Jounieh + Harissa + Kaslik
        lonlat_to_game(35.648, 34.122) + (2800.0,),   # Byblos
        lonlat_to_game(35.660, 34.255) + (2200.0,),   # Batroun
        lonlat_to_game(35.840, 34.436) + (3800.0,),   # Tripoli
        lonlat_to_game(35.375, 33.562) + (3000.0,),   # Sidon
        lonlat_to_game(35.205, 33.272) + (2800.0,),   # Tyre
        lonlat_to_game(36.205, 34.006) + (2800.0,),   # Baalbek
        lonlat_to_game(35.902, 33.848) + (2800.0,),   # Zahle
        lonlat_to_game(35.485, 33.377) + (2200.0,),   # Nabatieh
    ]
    in_city = np.zeros(nn, dtype=bool)
    for cx, cz, cr in city_centers:
        dx = nodes_x - cx
        dz = nodes_z - cz
        in_city |= (dx * dx + dz * dz) <= (cr * cr)

    # Keep all cls 1..5 everywhere + cls 6 in dense areas + cls 7 inside core Beirut (4.5km)
    bx, bz = lonlat_to_game(35.495, 33.893)
    in_beirut_core = ((nodes_x - bx) ** 2 + (nodes_z - bz) ** 2) <= (4600.0 ** 2)
    keep_mask = (e_cls <= 5) | ((e_cls == 6) & (in_city[e_u] | in_city[e_v])) | ((e_cls == 7) & (in_beirut_core[e_u] & in_beirut_core[e_v]))
    kept_idx = np.nonzero(keep_mask)[0]
    print(f"  Selected {len(kept_idx)} candidate road edges (all Lebanon highways/arterials + city streets)")

    # Build adjacency to find the GIANT CONNECTED COMPONENT
    adj = [[] for _ in range(nn)]
    for ei in kept_idx:
        u, v = int(e_u[ei]), int(e_v[ei])
        if u == v:
            continue
        adj[u].append((v, int(e_cls[ei]), int(e_one[ei])))
        adj[v].append((u, int(e_cls[ei]), int(e_one[ei])))

    vis = bytearray(nn)
    best_comp = []
    for s in range(nn):
        if vis[s] or not adj[s]:
            continue
        q = deque([s])
        vis[s] = 1
        comp = []
        while q:
            u = q.popleft()
            comp.append(u)
            for w, _, _ in adj[u]:
                if not vis[w]:
                    vis[w] = 1
                    q.append(w)
        if len(comp) > len(best_comp):
            best_comp = comp
    in_giant = bytearray(nn)
    for u in best_comp:
        in_giant[u] = 1
    print(f"  Giant connected component: {len(best_comp)} nodes (100% mutually reachable!)")

    # Contract degree-2 nearly-collinear vertices to make the graph super compact & fast for A* and 3D ribbons!
    # Keep: intersections (deg != 2), class transitions, or vertices whose deviation from chord > tol_m
    deg = [len(adj[u]) if in_giant[u] else 0 for u in range(nn)]
    # Deduplicate parallel edges per vertex
    adj_clean = [{} for _ in range(nn)]
    for ei in kept_idx:
        u, v = int(e_u[ei]), int(e_v[ei])
        if u == v or not (in_giant[u] and in_giant[v]):
            continue
        c = int(e_cls[ei])
        if v not in adj_clean[u] or c < adj_clean[u][v]:
            adj_clean[u][v] = c
            adj_clean[v][u] = c

    # Iteratively contract degree-2 nodes where chord deviation is small and segment length stays <= 220m
    removed = bytearray(nn)
    for u in best_comp:
        if removed[u] or len(adj_clean[u]) != 2:
            continue
        nbs = list(adj_clean[u].items())
        (a, ca), (b, cb) = nbs[0], nbs[1]
        if a == b or ca != cb:
            continue
        if b in adj_clean[a]:
            continue
        ax, az = float(nodes_x[a]), float(nodes_z[a])
        ux, uz = float(nodes_x[u]), float(nodes_z[u])
        bx_, bz_ = float(nodes_x[b]), float(nodes_z[b])
        dx, dz = bx_ - ax, bz_ - az
        chord = math.hypot(dx, dz)
        max_seg = 120.0 if in_beirut_core[u] else (190.0 if ca <= 3 else 160.0)
        if chord > max_seg or chord < 1.0:
            continue
        # Perpendicular distance from u to chord (a -> b)
        perp = abs((ux - ax) * dz - (uz - az) * dx) / chord
        tol = 5.0 if in_beirut_core[u] else (10.0 if ca <= 4 else 12.0)
        if perp <= tol:
            del adj_clean[a][u]
            del adj_clean[b][u]
            adj_clean[a][b] = ca
            adj_clean[b][a] = ca
            adj_clean[u].clear()
            removed[u] = 1

    # Remap remaining nodes to 0..N-1
    new_id = np.full(nn, -1, dtype=np.int32)
    final_nodes = []
    for u in best_comp:
        if not removed[u] and adj_clean[u]:
            new_id[u] = len(final_nodes)
            final_nodes.append(u)

    final_edges = []
    for u in final_nodes:
        nu = int(new_id[u])
        ux, uz = float(nodes_x[u]), float(nodes_z[u])
        for v, c in adj_clean[u].items():
            nv = int(new_id[v])
            if nv > nu:
                l = math.hypot(float(nodes_x[v]) - ux, float(nodes_z[v]) - uz)
                final_edges.append((nu, nv, l, c))

    # Verify single connected component!
    n_fn = len(final_nodes)
    chk = [[] for _ in range(n_fn)]
    for u, v, l, c in final_edges:
        chk[u].append(v)
        chk[v].append(u)
    vis2 = bytearray(n_fn)
    q = deque([0])
    vis2[0] = 1
    cnt2 = 0
    while q:
        x = q.popleft()
        cnt2 += 1
        for y in chk[x]:
            if not vis2[y]:
                vis2[y] = 1
                q.append(y)
    assert cnt2 == n_fn, f"Graph disconnected: {cnt2}/{n_fn}"
    print(f"  Simplified 100% CONNECTED graph: {n_fn} nodes, {len(final_edges)} edges (verified 1 single component!)")

    # Write lebanon_graph.bin (LBG1)
    # Header: <4sII (magic, n_nodes, n_edges)
    # Nodes: n_nodes * <ff (x, z)
    # Edges: n_edges * <IIHBB (u, v, len_m_u16, cls, flags)
    out = bytearray()
    out.extend(struct.pack("<4sII", b"LBG1", n_fn, len(final_edges)))
    for u in final_nodes:
        out.extend(struct.pack("<ff", float(nodes_x[u]), float(nodes_z[u])))
    for u, v, l, c in final_edges:
        lm = max(1, min(65535, int(round(l))))
        out.extend(struct.pack("<IIHBB", u, v, lm, c, 0))
    graph_path = OUT_ASSETS / "lebanon_graph.bin"
    graph_path.write_bytes(bytes(out))
    print(f"  Saved {graph_path.name}: {len(out)//1024} KB ({n_fn} nodes, {len(final_edges)} edges)")

    # Return prioritized 24,000 road segments for LBM2 (3D road ribbons!)
    # Priority: all highways (cls 1..3), Beirut/major city roads (cls 4..7), then rest of cls 4..5
    bx, bz = lonlat_to_game(35.495, 33.893)
    scored = []
    for u, v, l, c in final_edges:
        if l < 4.0:
            continue
        ou, ov = final_nodes[u], final_nodes[v]
        x0, z0 = float(nodes_x[ou]), float(nodes_z[ou])
        x1, z1 = float(nodes_x[ov]), float(nodes_z[ov])
        mx, mz = 0.5 * (x0 + x1), 0.5 * (z0 + z1)
        dist_b = math.hypot(mx - bx, mz - bz)
        # Road kind for Blood engine: 0=motorway(14m), 1=trunk/primary(10.5m), 2=secondary/tertiary(8m), 3=city(6.5m)
        if c == 1:
            rk = 0; w = 14.0; prio = 0
        elif c in (2, 3):
            rk = 1; w = 10.5; prio = 1
        elif c in (4, 5):
            rk = 2; w = 8.0; prio = 2 if dist_b < 15000.0 else 3
        else:
            rk = 3; w = 6.5; prio = 2 if dist_b < 6500.0 else 4
        scored.append((prio, dist_b * 0.0001, x0, z0, x1, z1, w, rk))
    scored.sort(key=lambda t: (t[0], t[1]))
    top_roads = scored[:24000]
    print(f"  Selected {len(top_roads)} connected 3D road segments for lebanon_map.bin (LBM2)")
    return top_roads


def patch_lbm2_roads(top_roads):
    print("=== 2. Updating lebanon_map.bin (LBM2) with 100% Connected Road Ribbons ===")
    lbm_path = OUT_ASSETS / "lebanon_map.bin"
    old = lbm_path.read_bytes()
    magic, gw, gh, x0, x1, z0, z1, n_roads_old, n_bldg = struct.unpack_from("<4sIIffffII", old, 0)
    assert magic == b"LBM2"
    dem_size = gw * gh * 2
    sdf_size = gw * gh
    off_dem = 36
    off_sdf = off_dem + dem_size
    off_roads = off_sdf + sdf_size
    dem_bytes = old[off_dem:off_sdf]
    sdf_bytes = old[off_sdf:off_roads]

    new_roads = bytearray()
    for _, _, rx0, rz0, rx1, rz1, rw, rk in top_roads:
        new_roads.extend(struct.pack("<5f", rx0, rz0, rx1, rz1, rw))

    hdr = struct.pack("<4sIIffffII", b"LBM2", gw, gh, x0, x1, z0, z1, len(top_roads), n_bldg)
    new_lbm = hdr + dem_bytes + sdf_bytes + bytes(new_roads)
    lbm_path.write_bytes(new_lbm)
    print(f"  Updated {lbm_path.name}: {len(new_lbm)//1024} KB ({len(top_roads)} connected roads, gw={gw}x{gh})")


def export_all_monuments(lonlat_to_game):
    print("=== 3. Exporting ALL Real 3D Monuments (295 lmfaces + 9 Iconic &site GLBs) ===")
    OUT_LM_DIR.mkdir(parents=True, exist_ok=True)
    raw_entries = parse_landmarks_gdc()
    print(f"  Parsed {len(raw_entries)} entries from landmarks.gdc")

    # 3A. Export ALL 9 Hero &site .glb/.scn monuments directly from .godot/imported/
    def find_scn(import_rel: str) -> Path | None:
        imp = WIP_DIR / import_rel
        if not imp.exists():
            return None
        for line in imp.read_text(errors="replace").splitlines():
            if "path=" in line and "res://" in line:
                rel = line.split("res://")[-1].strip().strip('"')
                p = WIP_DIR / rel
                if p.exists():
                    return p
        return None

    HERO_SITES = [
        ("site_raouche",         "Raouche Pigeon Rocks",              35.470268, 33.889732, ["assets/raouche/rocks.glb.import"],                                          (224, 202, 168), 6500, 55.0, -4.5, True, False, False),
        ("site_harissa",         "Our Lady of Lebanon, Harissa",      35.651345, 33.981634, ["assets/harissa/basilica.glb.import", "assets/harissa/buildings.glb.import"],  (246, 240, 228), 6500, 75.0, -1.5, False, False, True),
        ("site_baalbek_jupiter", "Temple of Jupiter, Baalbek",        36.204000, 34.006500, ["assets/baalbek/jupiter.glb.import"],                                          (232, 202, 154), 6500, 85.0, -1.0, False, False, False),
        ("site_baalbek_bacchus", "Temple of Bacchus, Baalbek",        36.204550, 34.005650, ["assets/baalbek/bacchus.glb.import"],                                          (228, 198, 150), 5500, 60.0, -1.0, False, False, False),
        ("site_byblos_castle",   "Byblos Crusader Castle",            35.646410, 34.119880, ["assets/byblos/castle.glb.import"],                                            (230, 210, 174), 5000, 55.0, -1.0, False, False, False),
        ("site_sidon_castle",    "Sidon Sea Castle",                  35.370976, 33.567106, ["assets/sidon/castle.glb.import", "assets/sidon/causeway.glb.import"],         (226, 206, 170), 5500, 55.0, -1.5, False, False, False),
        ("site_tripoli_citadel", "Citadel of Tripoli",                35.844519, 34.433491, ["assets/tripoli/citadel.glb.import"],                                          (228, 210, 176), 5500, 75.0, -1.5, False, False, False),
        ("site_tyre_hippodrome", "Tyre Roman Hippodrome",             35.210477, 33.270510, ["assets/tyre/circus_east.glb.import", "assets/tyre/spina.glb.import"],         (228, 202, 160), 5500, 95.0, -0.8, False, False, False),
        ("site_zaitunay",        "Zaitunay Bay & Marina Towers",      35.497200, 33.902500, ["assets/zaitunay/towers.glb.import", "assets/zaitunay/yacht_club.glb.import"], (220, 232, 242), 6500, 85.0, -1.0, False, False, False),
    ]

    manifest = []
    exported_slugs = set()

    for slug, name, lon, lat, imp_list, tint, max_t, rad, y_off, is_rock, is_al, is_har in HERO_SITES:
        tris_parts = []
        for imp_rel in imp_list:
            scn = find_scn(imp_rel)
            if scn:
                t = extract_rscc_tris(scn)
                if len(t) > 0:
                    tris_parts.append(t)
        if not tris_parts:
            print(f"  WARN: no tris for hero {slug}")
            continue
        tris = np.concatenate(tris_parts, axis=0)
        res = export_tris_to_bmesh(tris, OUT_LM_DIR / f"{slug}.bmesh", tint, max_tris=max_t, is_rock=is_rock, is_alamin=is_al, is_harissa=is_har)
        if res:
            nv, nt, dims = res
            gx, gz = lonlat_to_game(lon, lat)
            manifest.append({
                "slug": slug, "name": name, "x": round(gx, 1), "z": round(gz, 1),
                "lon": round(lon, 6), "lat": round(lat, 6),
                "yaw": 0.0, "rad": rad, "y_off": y_off,
                "sx": round(dims[0], 1), "sy": round(dims[1], 1), "sz": round(dims[2], 1),
                "hero": 1,
            })
            exported_slugs.add(slug)
            print(f"  HERO {slug:22s}: {nv:5d}v {nt:5d}t half=({dims[0]:.0f},{dims[1]:.0f},{dims[2]:.0f})m @ ({gx:.0f},{gz:.0f})")

    # 3B. Export ALL 295 export_made/lmfaces_<slug>.bin monuments!
    FEATURED_SLUGS = {
        "aub_college_hall", "issam_fares", "manara", "alamin", "martyrs", "port_silos",
        "nejmeh_clock", "serail", "phoenicia", "beirut_souks", "beirut_terraces", "the_egg",
        "holiday_inn", "murr_tower", "st_georges_hotel", "sports_city", "national_museum",
        "sursock_museum", "sursock_palace", "st_paul_harissa", "casino_liban", "bkerke",
        "jeita", "beiteddine", "moussa_castle", "cedars", "tripoli_clock", "lion_tower",
        "mseilha", "batroun_wall", "hariri_mosque_sidon", "tyre_mina", "tyre_lighthouse",
        "baalbek_venus", "baalbek_stones", "anjar", "beaufort", "hermel_pyramid", "faqra",
        "rachid_karami_fair", "le_gray", "opera_beirut", "stgeorge", "parliament",
    }

    lm_count = 0
    seen_entry = set()
    for e in raw_entries:
        tag = e["tag"]
        if not tag.startswith("@"):
            continue
        slug = tag[1:]
        src = WIP_DIR / "export_made" / f"lmfaces_{slug}.bin"
        if not src.exists():
            continue
        key = (slug, round(e["lon"], 4), round(e["lat"], 4))
        if key in seen_entry:
            continue
        seen_entry.add(key)

        dst = OUT_LM_DIR / f"{slug}.bmesh"
        is_feat = slug in FEATURED_SLUGS
        if slug not in exported_slugs:
            verts = read_gcpf_lmfaces(src)
            n_tris = len(verts) // 3
            tris = verts[: n_tris * 3].reshape(n_tris, 3, 3)
            tint = tint_for_slug(slug, e["name"])
            max_t = 3800 if is_feat else 1800
            res = export_tris_to_bmesh(tris, dst, tint, max_tris=max_t, is_alamin=(slug == "alamin"))
            if not res:
                continue
            exported_slugs.add(slug)
            dims = res[2]
        else:
            # Read half-extents from header
            hdr = dst.read_bytes()[:24]
            _, _, _, sx, sy, sz = struct.unpack("<4sIIfff", hdr)
            dims = (sx, sy, sz)

        gx, gz = lonlat_to_game(e["lon"], e["lat"])
        rad = max(float(e["rad"]), min(85.0, max(dims[0], dims[2]) * 0.95))
        manifest.append({
            "slug": slug, "name": e["name"], "x": round(gx, 1), "z": round(gz, 1),
            "lon": round(e["lon"], 6), "lat": round(e["lat"], 6),
            "yaw": round(math.radians(e["yaw"]), 4), "rad": round(rad, 1), "y_off": -0.6,
            "sx": round(dims[0], 1), "sy": round(dims[1], 1), "sz": round(dims[2], 1),
            "hero": 1 if is_feat else 0,
        })
        lm_count += 1

    # Save lebanon_monuments.json
    man_path = OUT_ASSETS / "lebanon_monuments.json"
    man_path.write_text(json.dumps(manifest, separators=(",", ":")))
    total_kb = sum(p.stat().st_size for p in OUT_LM_DIR.glob("*.bmesh")) // 1024
    print(f"  EXPORTED {len(manifest)} TOTAL 3D MONUMENTS ({len(exported_slugs)} unique .bmesh files, {total_kb} KB total, {man_path.stat().st_size//1024} KB manifest)!")


def main():
    wj = json.loads(unseal_ps1e(WIP_DIR / "data/data/world.json"))
    lon0, lat_top, kx, kz = float(wj["lon0"]), float(wj["lat_top"]), float(wj["kx"]), float(wj["kz"])

    def lonlat_to_game(lon, lat):
        return (lon - lon0) * kx - XC, (lat_top - lat) * kz - ZC

    top_roads = build_connected_road_graph(lonlat_to_game)
    patch_lbm2_roads(top_roads)
    export_all_monuments(lonlat_to_game)
    print("\n=== DONE! v43 Lebanon Connected Graph + ALL Monuments Ready ===")


if __name__ == "__main__":
    main()
