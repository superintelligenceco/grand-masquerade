#!/usr/bin/env python3
import os, glob
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

ART = "/home/opc/.t3/userdata/providers/antigravity/ff2a8c3e10d8a60da8ccbf80a52adc571bd1fb84b68a04c49c7f4f2bc61ecd9b/antigravity-acp/brain/d005d6c5-3a66-4bdd-a0d9-bd9590635851"
OUT = "/home/opc/.t3/scratch/2026-12-22-is-blood-out-47d19cda/games/grand-masquerade/platforms/web/assets/noir"
os.makedirs(OUT, exist_ok=True)

def find_art(prefix):
    files = sorted(glob.glob(os.path.join(ART, f"{prefix}_*.jpg")) + glob.glob(os.path.join(ART, f"{prefix}_*.png")))
    assert files, f"Missing generated art for {prefix}"
    return files[-1]

def make_seamless_tile(img_path, out_path, size=512):
    """Center-crop square, resize, and apply subtle periodic edge cross-blend so tiling has zero visible seams."""
    im = Image.open(img_path).convert("RGB")
    w, h = im.size
    m = min(w, h)
    im = im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2))
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    arr = np.array(im, dtype=np.float32)

    # Roll by half-width/height and blend a smooth radial/edge diamond window to erase any edge discontinuity
    rolled = np.roll(np.roll(arr, size // 2, axis=0), size // 2, axis=1)
    y = np.linspace(-1.0, 1.0, size)[:, None]
    x = np.linspace(-1.0, 1.0, size)[None, :]
    # 1 in center, smoothly dropping to 0 near outer 22% border
    wx = np.clip((1.0 - np.abs(x)) / 0.28, 0.0, 1.0)
    wy = np.clip((1.0 - np.abs(y)) / 0.28, 0.0, 1.0)
    w_center = (wx * wy)
    # Smoothstep
    w_center = w_center * w_center * (3.0 - 2.0 * w_center)
    w_center = w_center[:, :, None]

    # Blend original center with rolled patch at the borders, then roll back so center stays pristine
    blended = arr * w_center + rolled * (1.0 - w_center)
    out_im = Image.fromarray(np.clip(blended, 0, 255).astype(np.uint8), "RGB")
    out_im.save(out_path, "WEBP", quality=84, method=6)
    print(f"Tile {os.path.basename(out_path)}: {out_im.size}, {os.path.getsize(out_path)//1024}KB")

def chroma_cutout_magenta(img_path, out_path, max_dim=640, rotate180=False):
    im = Image.open(img_path).convert("RGBA")
    if rotate180:
        im = im.rotate(180)
    arr = np.array(im, dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    mag = np.minimum(r, b) - g
    is_bg_cand = (mag > 48) & (r > 135) & (b > 135) & (g < 150)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_cand[0, x]: visited[0, x] = True; q.append((0, x))
        if is_bg_cand[h - 1, x]: visited[h - 1, x] = True; q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0] and not visited[y, 0]: visited[y, 0] = True; q.append((y, 0))
        if is_bg_cand[y, w - 1] and not visited[y, w - 1]: visited[y, w - 1] = True; q.append((y, w - 1))

    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    pure_mag = (r > 215) & (b > 215) & (g < 55)
    bg_mask = visited | pure_mag

    bg_img = Image.fromarray((bg_mask.astype(np.uint8) * 255))
    near_bg = np.array(bg_img.filter(ImageFilter.MaxFilter(5))) > 0

    alpha = np.where(bg_mask, 0, 255).astype(np.uint8)
    fringe = near_bg & (~bg_mask)
    f_mag = np.clip((mag - 15) / 80.0, 0.0, 1.0)
    alpha_f = alpha.astype(np.float32)
    alpha_f[fringe & (mag > 28)] *= np.clip(1.0 - f_mag[fringe & (mag > 28)] * 0.92, 0.0, 1.0)

    out_rgba = arr.astype(np.uint8).copy()
    despill = fringe & (mag > 12)
    if np.any(despill):
        nr = out_rgba[:, :, 0].astype(np.float32)
        ng = out_rgba[:, :, 1].astype(np.float32)
        nb = out_rgba[:, :, 2].astype(np.float32)
        lim = np.minimum(nr, nb) - np.clip(mag, 0, 255) * 0.72
        out_rgba[:, :, 0] = np.where(despill, np.clip(np.minimum(nr, np.maximum(ng + 12, lim)), 0, 255), nr).astype(np.uint8)
        out_rgba[:, :, 2] = np.where(despill, np.clip(np.minimum(nb, np.maximum(ng + 12, lim)), 0, 255), nb).astype(np.uint8)

    out_rgba[:, :, 3] = np.clip(alpha_f, 0, 255).astype(np.uint8)
    res = Image.fromarray(out_rgba, "RGBA")

    bbox = res.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        res = res.crop((max(0, x0 - 4), max(0, y0 - 4), min(w, x1 + 4), min(h, y1 + 4)))

    res.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    res.save(out_path, "WEBP", quality=90, method=6)
    print(f"Cutout {os.path.basename(out_path)}: {res.size}, {os.path.getsize(out_path)//1024}KB")

# 1. Seamless oil-painted ground tiles (512x512 WebP)
tiles = [
    ("noir_tile_sea", "tile_sea.webp", 512),
    ("noir_tile_limestone", "tile_limestone.webp", 512),
    ("noir_tile_asphalt", "tile_asphalt.webp", 512),
]
for pref, dst, sz in tiles:
    make_seamless_tile(find_art(pref), os.path.join(OUT, dst), size=sz)

# 2. Key art & scene backdrops (16:9 WebP)
scenes = [
    ("noir_key_beirut", "key_beirut.webp", 1440),
    ("noir_scene_cafe", "scene_cafe.webp", 1360),
    ("noir_scene_pier4", "scene_pier4.webp", 1360),
    ("noir_scene_jounieh", "scene_jounieh.webp", 1360),
    ("noir_scene_citadel", "scene_citadel.webp", 1360),
]
for pref, dst, mw in scenes:
    im = Image.open(find_art(pref)).convert("RGB")
    im.thumbnail((mw, mw), Image.Resampling.LANCZOS)
    p = os.path.join(OUT, dst)
    im.save(p, "WEBP", quality=86, method=6)
    print(f"Scene {dst}: {im.size}, {os.path.getsize(p)//1024}KB")

# 3. Portraits (3:4 WebP, crop Ali's white border)
portraits = [
    ("noir_portrait_tony", "portrait_tony.webp", 0.0),
    ("noir_portrait_ali", "portrait_ali.webp", 0.095),
    ("noir_portrait_goldratt", "portrait_goldratt.webp", 0.0),
    ("noir_portrait_nadia", "portrait_nadia.webp", 0.0),
    ("noir_portrait_fadi", "portrait_fadi.webp", 0.0),
    ("noir_portrait_tariq", "portrait_tariq.webp", 0.0),
    ("noir_portrait_karim", "portrait_karim.webp", 0.0),
]
for pref, dst, crop_pct in portraits:
    im = Image.open(find_art(pref)).convert("RGB")
    if crop_pct > 0:
        w, h = im.size
        dx, dy = int(w * crop_pct), int(h * crop_pct)
        im = im.crop((dx, dy, w - dx, h - dy))
    im.thumbnail((512, 682), Image.Resampling.LANCZOS)
    p = os.path.join(OUT, dst)
    im.save(p, "WEBP", quality=88, method=6)
    print(f"Portrait {dst}: {im.size}, {os.path.getsize(p)//1024}KB")

# 4. Isometric buildings, props & vehicles (transparent WebP)
sprites = [
    ("noir_iso_cafe_bldg", "iso_cafe.webp", 540, False),
    ("noir_iso_villa_bldg", "iso_villa.webp", 540, False),
    ("noir_iso_tailor_bldg", "iso_tailor.webp", 500, False),
    ("noir_iso_citadel_bldg", "iso_citadel.webp", 640, False),
    ("noir_iso_pier_crane", "iso_pier4.webp", 600, False),
    ("noir_iso_jounieh_villa", "iso_jounieh.webp", 580, False),
    ("noir_iso_palm_tree", "iso_palm.webp", 360, False),
    ("noir_iso_raouche_rocks", "iso_raouche.webp", 620, False),
    ("noir_iso_gclass", "veh_gclass.webp", 260, True),
    ("noir_iso_coupe", "veh_coupe.webp", 260, False),
    ("noir_iso_darak", "veh_darak.webp", 260, True),
    ("noir_iso_taxi", "veh_taxi.webp", 260, False),
]
for pref, dst, dim, rot180 in sprites:
    chroma_cutout_magenta(find_art(pref), os.path.join(OUT, dst), max_dim=dim, rotate180=rot180)
