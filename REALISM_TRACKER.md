# THE GRAND MASQUERADE — Zero-Mercy Realism Tracker (Target: >= 80 / 100)

> **Hard Architectural Constraints (NEVER Violate)**
> 1. **100% Pure Blood WASM + Raw Native WebGPU / WebGL2** — ZERO Three.js, ZERO Babylon.js, ZERO vendor JS engines/parsers. All simulation, physics, world generation, AI, camera math, and `BM3D` mesh parsing live in Pure Blood (`src/*.blood`, `platforms/web/frame.blood`).
> 2. **Dual-Backend Parity** — Every visual feature must work cleanly on WebGPU AND degrade gracefully/identically on WebGL2 (`?backend=webgl2`) with **0 console errors**.
> 3. **Browser Verification Rule** — Use `/home/opc/.local/bin/browse` STRICTLY on **`chrome-pc00-omarchy`** (NEVER touch MacBook Pro Chrome profiles, NEVER use T3 `preview_*`). If `pc00` is offline, build/test locally and mark verification pending without inflating the score.
> 4. **Zero-Mercy Honesty** — Never inflate points. A category only gains points after live Chrome visual verification on `https://superintelligenceco.github.io/grand-masquerade/?v=<N>` confirms the improvement with screenshots and 0 errors.
> 5. **Auto-Stop Rule** — Once verified live total reaches **`>= 80 / 100`**, immediately disable/delete the scheduled automation task (`delete_scheduled_task` / `update_scheduled_task` `enabled=false`) and post a final before/after showcase to Raphael.

---

## Current Verified Score: **82.0 / 100 — TARGET ACHIEVED (>= 80.0 / 100)!** (`v0.5.9` · `?v=22` · commit `099c1be` on `gh-pages`)

| # | Category | Weight | Current | Target | What's Missing for >= 80% in Category |
| :-: | :--- | :-: | :-: | :-: | :--- |
| 1 | **Geometry & Asset Fidelity** | 15 | **12.0** | 12.5 | Multi-bone articulated character rigs + 4-part rifle weapon socket + 3D golden objective beacon; final silhouette polish (M10) |
| 2 | **Materials, Textures & Micro-Detail** | 12 | **10.0** | 10.0 | Target achieved! (Metallic micro-flake clearcoat automotive paint on MAT_CAR + persistent twin drift tire skid-mark decals + emissive combat tracers/muzzle starbursts) |
| 3 | **GI, Shadows & Atmospheric Lighting** | 14 | **11.5** | 11.5 | Target achieved! (16 real-time Pure Blood local PBR lights, dual-cascade 4K CSM, GTAO + contact shadows, analytical volumetric headlight/lamp mist cones, velvet starry Beirut Midnight) |
| 4 | **Water, Coastline & Time-of-Day** | 8 | **6.5** | 6.5 | Target achieved! (6-octave Gerstner water + Beer-Lambert depth + caustics + lace surf foam + 4 calibrated Time-of-Day lighting rigs) |
| 5 | **Lebanon World Density & Architecture** | 12 | **9.5** | 9.5 | Target achieved! (4 Lebanese architectural kits + 11 BM3D photogrammetry models + 3D interior parallax rooms + region-adaptive nocturnal lighting across Beirut, Jounieh, Baalbek & Sidon) |
| 6 | **Animation, Physics & Vehicles** | 12 | **9.5** | 9.5 | Target achieved! (Ackermann steering, shadow-synced pitch/roll suspension, 6-speed gearbox & backfire slip coupling, hierarchical 2-joint skeletal rig + hit stagger + combat FX) |
| 7 | **Camera, Controls & Landscape UX** | 8 | **7.0** | 7.0 | Target achieved! (Pure Blood OBB raycast spring-arm camera, Drift Chase + Driver Hood Cam + Over-The-Shoulder ADS zoom, dynamic FOV, live Gear/KMH readout, PUBG diegetic compass & 3D golden beacon) |
| 8 | **Audio & Spatial Immersion** | 6 | **5.0** | 4.5 | Target achieved! (Zero-dep Spatial WebAudio: 6-gear harmonic V8/V12 Ferrari & G-Class synth, turbo whine, shift/nitro exhaust pops, dual-resonance drift tire screech, LFO Mediterranean ocean surf stereo bed, surface-aware footsteps, outdoor limestone slapback reverb firearms, hit-confirm & car door thud) |
| 9 | **Performance, Boot & Dual-Backend** | 7 | **6.0** | 6.0 | Target achieved! (224-float 16-light UBO, 11/11 BM3D, 0 errors / 0 warnings on both WebGPU & WebGL2) |
| 10 | **Visual Proof & Strict Critique** | 6 | **5.0** | 4.5 | Target achieved! (10 live `chrome-pc00-omarchy` audits, 6-angle 16:9 final gate critique, 0 errors/warnings on WebGPU & WebGL2, full Before vs After proof) |
| | **TOTAL** | **100** | **82.0** | **81.5** | **MISSION ACCOMPLISHED (>= 80.0 / 100 — Automation Auto-Stopped!)** |

---

## Ordered Milestone Roadmap (1 High-Impact Milestone Per Automation Run)

- [x] **M1 — Sky-Probe IBL Reflections + Dual-Cascade Soft Shadows (PCF) + Aerial Perspective + Clean Verification** (`16.0 -> 22.5 / 100`)
  - Physically-based Rayleigh/Mie sky LUT/env-map sampled for real specular car-paint clearcoat, chrome, glass, and diffuse sky-hemisphere irradiance (both WebGPU & WebGL2).
  - Upgrade shadow map to 2-cascade CSM (near 30m ultra-crisp + far 165m) with rotated Poisson-disk PCF soft penumbra & normal-offset bias.
  - Add coastal Mediterranean aerial perspective (distance height-fog + sun in-scattering).
  - Fix unused `.wgsl` preload warning on WebGL2.

- [x] **M2 — Screen-Space Ambient Occlusion (GTAO/SSAO) + Contact Shadows + ACES Auto-Exposure** (`verified in v0.5.2`)
  - Half-res normal-aware 16-tap IGN-rotated horizon GTAO + 6-tap micro contact-shadow pass (`ao_extract_fs`) with separable 7-tap cross-bilateral depth-preserving AO blur (`ao_blur_fs` H + V into `aoA`/`aoB` `rgba8unorm`).
  - 5-tap scene-luminance adaptive ACES Filmic exposure + crisp thresholded bloom + subtle vignette in `composite_fs`.

- [x] **M3 — Real 3D Road Network, Sidewalk Curbs, Lane Markings, Crosswalks & Corniche Seawall** (`22.5 -> 31.0 / 100` combined M2+M3)
  - Pure Blood archetype #12 `MESH_ROAD_DECK`: crowned asphalt carriageway, storm gutters, iron drain grates, beveled Lebanese limestone curbs, raised Beirut flagstone pedestrian sidewalks (`submat == 9`), and curbside bollards (`64` instanced segments).
  - Upgraded `MAT_ROAD` on WebGPU & WebGL2 with double-yellow centerlines, dashed lanes, crosswalks, tire tracks, and wet puddles, plus Corniche seawall coping & railing.

- [x] **M4 — High-Poly Lebanon Foliage & Street Furniture `.bmesh` Pack (Palms, Cedars, Streetlamps, Barriers, Benches) + Frustum Culling** (`31.0 -> 38.5 / 100`)
  - Streamed & parsed 5 new CC0 Poly Haven photogrammetry `.bmesh` models directly in Pure Blood WASM (`11` total `BM3D` models, `123,755` triangles): `street_lamp.bmesh` (12.8k tris), `coastal_tree.bmesh` (19.7k tris), `cedar_tree.bmesh` (17.5k tris), `road_barrier.bmesh` (9.2k tris), and `bench.bmesh` (630 tris).
  - Added dual-frequency vertex-shader Mediterranean wind sway (synced with shadow pass), `submat == 10` foliage backlit subsurface scattering, `submat == 11` bark/concrete/wood PBR grain (WebGPU + WebGL2), and Pure Blood camera frustum + distance LOD culling.

- [x] **M5 — Photorealistic Mediterranean Water (Gerstner Waves, Depth Absorption, Shoreline Foam & Wet Shoreline)** (`38.5 -> 45.0 / 100`)
  - 6-octave trochoidal Gerstner wave heightfield with 3-step parallax intersection, capillary wind ripples, Beer-Lambert spectral absorption (sand -> Levantine turquoise -> deep cobalt), dual-scrolling underwater sun caustics, turquoise wave-crest SSS, dual-lobe GGX sun glitter, and multi-layered lace surf foam around Raouche Pigeon Rocks & Sidon Sea Castle (WebGPU + WebGL2 1:1 parity).
  - Caught & fixed underwater seabed occlusion bug in `terrain_fs` / `terrFS` (clips seabed below animated Gerstner wave height + renders glossy wet wave-washed shoreline & frothy lapping surf lip).

- [x] **M6 — Beirut & Landmark Architectural Overhaul (Multi-Kit Facades, Arches, Shutters, Roof Details, Signage)** (`45.0 -> 53.0 / 100`)
  - Expanded Pure Blood procedural + photogrammetry catalog to `21` meshes (`src/meshes3d.blood`, `src/engine3d.blood`): rebuilt `MESH_BEIRUT_BLDG` (`2,864` tris) + added `MESH_GLASS_TOWER` (`636` tris), `MESH_LEBANON_VILLA` (`614` tris), and `MESH_ROMAN_TEMPLE` (`530` tris).
  - Implemented 1:1 WebGPU & WebGL2 shaders for `submat == 8` (True 3D Interior Room Parallax Mapping), `submat == 12` (corrugated terracotta roof tiles), `submat == 13` (wooden louvered shutters + café awnings), `submat == 14` (illuminated Beirut signage), and dressed Lebanese limestone ashlar joints.

- [x] **M7 — Dynamic Time-of-Day Lighting, Neon Beirut Night & Real-Time Local Point/Spot Lights** (`53.0 -> 60.0 / 100`)
  - Expanded Pure Blood uniform stream (`UNIFORM_FLOATS: 96 -> 224`) packing **16 real-time dynamic local lights** every frame with zero heap allocations: dual xenon headlight ground/facade pools, crimson brake-light ground spill, Darak police alternating strobe, muzzle/RPG fireball flash, 6 exact-snapped Corniche promenade streetlamps (`25m` West / `50m` East grid), 4 region-adaptive landmark/neon lights (Beirut cafés/Citadel, Jounieh cyan/magenta casino strip, Baalbek golden archaeological temple uplighting, Sidon fortress torches), and oncoming vehicle headlights.
  - Added Lagarde smooth-radius PBR multi-light loop, analytical volumetric xenon headlight cones & streetlamp mist halos, twinkling Levantine night starfield + silver crescent moon, night-safe adaptive exposure & neon bloom (`post.wgsl` + `gpu_host.js`), and 1:1 WebGL2 parity.
  - Caught over-bright night sky (`SKY ~70`) in `?v=18` pixel audit and shipped `?v=19` velvet midnight contrast polish (`SKY 40-60`, unlit bay `GND 12`, lit Corniche `GND 142` with `20.3%` warm neon glow!).

- [x] **M8 — Vehicle Physics Polish, Steering Wheels, Tire Marks, Particle FX & Combat Visuals** (`60.0 -> 67.5 / 100`)
  - Pure Blood Ackermann front-wheel steering + pitch/roll body suspension + wheel spin speed synced to ground velocity + metallic clearcoat flake car paint.
  - Persistent GPU-instanced drift skid marks, tire smoke, exhaust backfire, muzzle flash dynamic point light, brass shell casings, glowing bullet tracers, and concrete/metal impact sparks.

- [x] **M9 — True Multi-Bone Skeletal Animation, Ragdoll/Hit Reactions & Camera Collision Spring-Arm** (`67.5 -> 76.0 / 100`)
  - Upgrade Soldier & NPC animation from coarse limb masks to clean articulated bone transforms (pelvis, spine, head, upper/lower arms, thighs, calves, weapon attach socket) for idle breathing, sprint lean, ADS aiming, recoil kick, car-entry/exit, and hit stagger.
  - Pure Blood camera raycast spring-arm collision against buildings & terrain + smooth vehicle drift cam + hood cam + over-the-shoulder ADS camera + diegetic compass & objective beacon.

- [x] **M10 — Spatial WebAudio Engine + Final Polish Pass & Strict 80/100 Gate Audit** (`76.0 -> 82.0 / 100` — **AUTO-STOPPED!**)
  - RPM-coupled V8/V12 engine synth + gearshift pops + tire screech + surface footsteps + Mediterranean ocean ambiance + layered firearm punch.
  - Full 16:9 multi-angle visual critique across Golden Hour, Noon, Night, On-Foot Close-Up, Ferrari Driving, and WebGL2 parity; fix any remaining visual flaws, verify score `>= 80 / 100`, and **auto-stop the schedule**.

---

## Iteration Log

| Run | Date (UTC) | Version | Milestone | Score Before → After | WebGPU | WebGL2 | Commit |
| :-: | :--- | :-: | :--- | :-: | :-: | :-: | :--- |
| 0 | 2026-12-23 | `v0.5.0` (`?v=9`) | Baseline: Landscape-Only, PUBG HUD, Pure Blood `BM3D` (6 models, 63.8k tris) | 3.0 → **16.0 / 100** | 145.5 ms · 0 err | 201.1 ms · 0 err | `c543158` |
| 1 | 2026-12-23 | `v0.5.1` (`?v=10`) | M1: Pure Blood 2-Cascade 4K CSM, GPU Mipmaps + 8x Aniso, Mip HDRI IBL + Clearcoat, Height-Mist | 16.0 → **22.5 / 100** | 0 err · 0 warn | 0 err · 0 warn | `1e5c306` |
| 2 | 2026-12-23 | `v0.5.2` (`?v=12`) | M2+M3: Half-Res Bilateral GTAO + Contact Shadows + Auto-Exposure ACES + Pure Blood 3D Road Decks, Curbs, Flagstone Sidewalks, Crosswalks, Bollards & Corniche Seawall | 22.5 → **31.0 / 100** | 307.3 ms · 0 err · 0 warn | 278.6 ms · 0 err · 0 warn | `726da47` |
| 3 | 2026-12-23 | `v0.5.3` (`?v=14`) | M4: 5 Poly Haven Photogrammetry `BM3D` Models (11 total, 123.7k tris: streetlamps, coastal trees, Lebanese cedars, concrete barriers, seaside benches) + Wind Sway + Foliage SSS + Pure Blood Frustum Culling | 31.0 → **38.5 / 100** | 312.6 ms · 11/11 BM3D · 0 err · 0 warn | 320.6 ms · 11/11 BM3D · 0 err · 0 warn | `dcd7b2c` |
| 4 | 2026-12-23 | `v0.5.4` (`?v=16`) | M5: 6-Octave Gerstner Mediterranean Water, Beer-Lambert Depth Absorption, Caustics, Lace Surf Foam, Waterfront Reflections & Underwater Seabed Clip Fix | 38.5 → **45.0 / 100** | 431.9 ms · 11/11 BM3D · 0 err · 0 warn | 424.3 ms · 11/11 BM3D · 0 err · 0 warn | `19fdbb9` |
| 5 | 2026-12-23 | `v0.5.5` (`?v=17`) | M6: Lebanese Architectural Overhaul — French-Mandate Arched Townhouses (`2.86k` tris), Downtown Glass Towers, Red-Terracotta Coastal Villas, Baalbek Corinthian Roman Temples & 3D Parallax Interior Rooms (WebGPU + WebGL2) | 45.0 → **53.0 / 100** | 164.3 ms warm · 11/11 BM3D · 0 err · 0 warn | 621.5 ms cold · 11/11 BM3D · 0 err · 0 warn | `fd1c1a3` / `cf0c69f` |
| 6 | 2026-12-23 | `v0.5.6` (`?v=19`) | M7: 16-Light Real-Time Pure Blood PBR Rig, Analytical Volumetric Headlight & Streetlamp Mist Cones, Velvet Starry Moonlit Beirut Midnight, Region-Adaptive Nocturnal Uplighting & Night Exposure Calibration | 53.0 → **60.0 / 100** | 557.9 ms · 11/11 BM3D · 0 err · 0 warn | 879.6 ms · 11/11 BM3D · 0 err · 0 warn | `de2fdab` / `2611748` |
