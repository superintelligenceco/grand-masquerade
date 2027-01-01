import http.server
import json
import os
import socketserver
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

WEB_DIR = Path("dist/web").resolve()
ART_DIR = Path("/home/opc/.t3/userdata/providers/antigravity/ff2a8c3e10d8a60da8ccbf80a52adc571bd1fb84b68a04c49c7f4f2bc61ecd9b/antigravity-acp/brain/d005d6c5-3a66-4bdd-a0d9-bd9590635851")

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)
    def log_message(self, format, *args):
        pass
    def guess_type(self, path):
        if path.endswith(".wasm"): return "application/wasm"
        if path.endswith(".wgsl"): return "text/plain; charset=utf-8"
        if path.endswith(".bmesh") or path.endswith(".bin"): return "application/octet-stream"
        return super().guess_type(path)

httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
base_url = f"http://127.0.0.1:{port}/?v=41"

errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True, executable_path="/home/opc/.cache/ms-playwright/chromium-1248/chrome-linux-arm64/chrome",
        args=[
            "--enable-unsafe-webgpu",
            "--use-gl=angle",
            "--use-angle=swiftshader-webgl",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--no-sandbox",
        ],
    )
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("console", lambda m: errors.append(f"console.error: {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

    page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
    page.wait_for_function("() => window.__gm_bootMs > 0 && window.__gm_meshesReady >= 33", timeout=35000)

    boot_stats = page.evaluate("""() => ({
      backend: window.__gm_backend,
      bootMs: window.__gm_bootMs,
      meshesReady: window.__gm_meshesReady,
      buildingsLoaded: window.__gm_buildingsLoaded,
      poisLoaded: window.__gm_poisLoaded,
      realBldgStreamed: window.__gm_stat(47),
      colliders: window.__gm_stat(42),
    })""")
    print("BOOT_STATS:", json.dumps(boot_stats))

    # Enter Free Roam
    page.click("#btn-free-roam")
    page.wait_for_timeout(900)
    page.screenshot(path=str(ART_DIR / "v41_beirut_raouche.png"))

    # Teleport to Downtown Beirut / Martyrs' Sq & Hamra for dense 1:1 city shot
    dt_stats = page.evaluate("""() => {
      window.__gm_teleport(-36500, 480, 'DOWNTOWN BEIRUT');
      return { streamed: window.__gm_stat(47), colliders: window.__gm_stat(42), elev: window.__gm_stat(45) };
    }""")
    page.wait_for_timeout(900)
    page.screenshot(path=str(ART_DIR / "v41_downtown_1to1.png"))
    print("DOWNTOWN_STATS:", json.dumps(dt_stats))

    # Test GTA 5 Driving + Nitro + Drive-By Shooting
    page.evaluate("() => window.__gm_act(16, 2)")  # Call Ferrari 458
    page.wait_for_timeout(300)
    pre_drive = page.evaluate("() => ({ nitro: window.__gm_stat(50), mag: window.__gm_stat(51), inCar: window.__gm_stat(9) })")
    page.keyboard.down("w")
    page.keyboard.down("Shift")
    page.wait_for_timeout(1100)
    page.mouse.move(640, 360)
    page.mouse.down(button="left")
    page.wait_for_timeout(450)
    page.mouse.up(button="left")
    page.keyboard.up("Shift")
    page.keyboard.up("w")
    post_drive = page.evaluate("""() => ({
      speedKmh: window.__gm_stat(11),
      nitro: window.__gm_stat(50),
      mag: window.__gm_stat(51),
      carHp: window.__gm_stat(57),
    })""")
    page.screenshot(path=str(ART_DIR / "v41_driving_nitro.png"))
    print("DRIVE_TEST:", json.dumps({"pre": pre_drive, "post": post_drive}))

    # Test Gun System: On-Foot Fast Auto Fire (MP5 10.5 RPS!) + Reload [R] + Weapon Wheel [Tab]
    page.evaluate("() => window.__gm_act(4, 0)")  # Exit car
    page.wait_for_timeout(200)
    mag_before = page.evaluate("() => window.__gm_stat(51)")
    page.keyboard.down(" ")
    page.wait_for_timeout(700)
    page.keyboard.up(" ")
    mag_after_burst = page.evaluate("() => window.__gm_stat(51)")
    page.keyboard.press("r")
    page.wait_for_timeout(1650)
    mag_after_reload = page.evaluate("() => ({ mag: window.__gm_stat(51), res: window.__gm_stat(52) })")
    print("GUN_TEST:", json.dumps({"magBefore": mag_before, "magAfterBurst": mag_after_burst, "fired": mag_before - mag_after_burst, "afterReload": mag_after_reload}))

    # Weapon Wheel screenshot
    page.keyboard.press("Tab")
    page.wait_for_timeout(250)
    page.screenshot(path=str(ART_DIR / "v41_weapon_wheel.png"))
    page.keyboard.press("Tab")
    page.wait_for_timeout(150)

    # Test Real GTA 5 Service Venues (Barber=1, Garage=2, Ahweh=3, Gas=4) in Beirut!
    venues = page.evaluate("""() => {
      const { x, z, kind } = window.__gm_poiArrays;
      const out = {};
      for (const tk of [1, 2, 3, 4]) {
        let bestI = -1, bestD2 = Infinity;
        for (let i = 0; i < kind.length; i++) {
          if (kind[i] !== tk) continue;
          const dx = x[i] + 37500, dz = z[i] - 500;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) { bestD2 = d2; bestI = i; }
        }
        if (bestI >= 0) out[tk] = { wx: x[bestI], wz: z[bestI] };
      }
      return out;
    }""")
    venue_checks = {}
    for k_str, pos in venues.items():
        k = int(k_str)
        page.evaluate("({ wx, wz }) => window.__gm_teleport(wx + 4.0, wz + 4.0, 'VENUE')", pos)
        page.wait_for_timeout(450)
        res = page.evaluate("""() => ({
          nearbyKind: window.__gm_stat(49),
          interactRes: window.__gm_act(12, 0),
          wanted: window.__gm_stat(3),
          nitro: window.__gm_stat(50),
          armor: window.__gm_stat(55),
          style: window.__gm_stat(58),
          prompt: document.getElementById('interact-pill')?.textContent || '',
        })""")
        venue_checks[k] = res
        if k == 3:
            page.screenshot(path=str(ART_DIR / "v41_ahweh_storefront.png"))
    print("VENUE_TESTS:", json.dumps(venue_checks))

    # Open GTA 5 Interactive Map [M], zoom in, set Purple GPS Waypoint, take screenshot!
    page.keyboard.press("m")
    page.wait_for_timeout(500)
    page.click("#btn-map-zin")
    page.wait_for_timeout(250)
    box = page.locator("#gta-map-stage").bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.56, box["y"] + box["height"] * 0.48)
    page.wait_for_timeout(350)
    wp_text = page.locator("#gta-map-wp").text_content()
    print("MAP_WP:", wp_text)
    page.screenshot(path=str(ART_DIR / "v41_gta_map.png"))

    browser.close()

httpd.shutdown()
print("ERRORS:", len(errors), errors)
assert len(errors) == 0, f"Console/Page errors: {errors}"
assert boot_stats["buildingsLoaded"] == 383406, f"Expected 383406 buildings, got {boot_stats['buildingsLoaded']}"
assert boot_stats["poisLoaded"] == 10349, f"Expected 10349 POIs, got {boot_stats['poisLoaded']}"
assert boot_stats["meshesReady"] >= 33, f"Expected >=33 meshes, got {boot_stats['meshesReady']}"
assert dt_stats["streamed"] >= 400, f"Expected dense 1:1 buildings in Downtown, got {dt_stats['streamed']}"
assert post_drive["speedKmh"] > 30, f"Expected driving speed > 30, got {post_drive['speedKmh']}"
assert post_drive["nitro"] < 100, f"Expected nitro drain, got {post_drive['nitro']}"
assert (mag_before - mag_after_burst) >= 3, f"Expected fast auto burst >=3 rounds, got {mag_before - mag_after_burst}"
assert mag_after_reload["mag"] == 30, f"Expected full mag 30 after reload, got {mag_after_reload}"
print("ALL_V41_E2E_ASSERTIONS_PASSED!")
