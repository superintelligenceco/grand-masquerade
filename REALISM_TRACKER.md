# THE GRAND MASQUERADE — Zero-Mercy Realism Tracker (Target: >= 80 / 100)

> **Hard Architectural Constraints (NEVER Violate)**
> 1. **100% Pure Blood WASM + Raw Native WebGPU / WebGL2** — ZERO Three.js, ZERO Babylon.js, ZERO vendor JS engines/parsers. All simulation, physics, world generation, AI, camera math, and `BM3D` mesh parsing live in Pure Blood (`src/*.blood`, `platforms/web/frame.blood`).
> 2. **Dual-Backend Parity** — Every visual feature must work cleanly on WebGPU AND degrade gracefully/identically on WebGL2 (`?backend=webgl2`) with **0 console errors**.
> 3. **Browser Verification Rule** — Use `/home/opc/.local/bin/browse` STRICTLY on **`chrome-pc00-omarchy`** (NEVER touch MacBook Pro Chrome profiles, NEVER use T3 `preview_*`). If `pc00` is offline, build/test locally and mark verification pending without inflating the score.
> 4. **Zero-Mercy Honesty** — Never inflate points. A category only gains points after live Chrome visual verification on `https://superintelligenceco.github.io/grand-masquerade/?v=<N>` confirms the improvement with screenshots and 0 errors.
> 5. **Auto-Stop Rule** — Once verified live total reaches **`>= 80 / 100`**, immediately disable/delete the scheduled automation task (`delete_scheduled_task` / `update_scheduled_task` `enabled=false`) and post a final before/after showcase to Raphael.

---

## Current Verified Score: **31.0 / 100** (`v0.5.2` · `?v=12` · commit `726da47` / `54acde5`)

| # | Category | Weight | Current | Target | What's Missing for >= 80% in Category |
| :-: | :--- | :-: | :-: | :-: | :--- |
| 1 | **Geometry & Asset Fidelity** | 15 | **4.5** | 12.5 | Photogrammetry palm/cedar/olive foliage `.bmesh`, ornate streetlamps, traffic lights, cafe umbrellas, benches, concrete barriers, parked traffic sedans, Ferrari cabin interior + dashboard + glass thickness, weapon viewmodels |
| 2 | **Materials, Textures & Micro-Detail** | 12 | **5.5** | 10.0 | Weathered Lebanese sandstone/limestone ashlar + normal/roughness/AO, terracotta roof tiles, bark/frond alpha-cutout textures, clearcoat car paint flake + grime/cracks/manhole decals |
| 3 | **GI, Shadows & Atmospheric Lighting** | 14 | **7.5** | 11.5 | Volumetric god-rays & shafts, dynamic local point/spot light pools (headlights, streetlamps, neon signage), night sky irradiance transitions, subtle bloom lens polish |
| 4 | **Water, Coastline & Time-of-Day** | 8 | **1.5** | 6.5 | Multi-octave Gerstner Mediterranean waves, Beer-Lambert depth absorption, animated shoreline foam, planar/SSR sky & Beirut skyline reflections, Fresnel sun sparkle, dynamic Golden Hour / Noon / Twilight / Neon Beirut Night |
| 5 | **Lebanon World Density & Architecture** | 12 | **2.5** | 9.5 | Multi-archetype Beirut/Jounieh/Byblos/Baalbek architectural kits (arched Ottoman/French Mandate facades, shutters, rooftop water tanks, AC units, Lebanese street signage, Roman temple columns), dense street furniture, distance-culled instancing & LODs |
| 6 | **Animation, Physics & Vehicles** | 12 | **1.5** | 9.5 | Real bone-matrix GPU skeletal animation (idle/walk/sprint/aim/recoil/enter-car/ragdoll), Ackermann front-wheel steering + body pitch/roll suspension + drift tire marks + exhaust/tire smoke particles, volumetric headlight cones, muzzle flash + bullet tracers + brass casings + impact sparks/decals |
| 7 | **Camera, Controls & Landscape UX** | 8 | **2.0** | 7.0 | Camera geometry collision spring-arm (never clips into buildings/ground), velocity-lagged cinematic vehicle chase + hood cam + over-the-shoulder ADS zoom, subtle driving/gunfire micro-shake, crisp diegetic compass & objective beacon |
| 8 | **Audio & Spatial Immersion** | 6 | **0.5** | 4.5 | RPM-linked V8/V12 Ferrari + G-Class engine synth with turbo/shift pops, tire screech on lateral slip, surface-aware footsteps (asphalt/limestone/sand), Mediterranean surf loop, punchy layered firearms + outdoor slapback reverb |
| 9 | **Performance, Boot & Dual-Backend** | 7 | **3.5** | 6.0 | Maintain >= 55 FPS desktop / >= 30 FPS mobile under high city/foliage density via Pure Blood frustum culling + LODs + GPU instancing; keep sub-300ms boot & 0 errors on WebGPU/WebGL2 |
| 10 | **Visual Proof & Strict Critique** | 6 | **2.0** | 4.5 | Widescreen 16:9 multi-angle live Chrome verification (close-up vehicle paint/reflections, on-foot Beirut street-level, coastal Corniche golden-hour wide, night headlight test) every milestone with real defect-hunting & fixes |
| | **TOTAL** | **100** | **31.0** | **81.5** | **Target: >= 80.0 / 100** |

---

## Ordered Milestone Roadmap (1 High-Impact Milestone Per Automation Run)

- [x] **M1 — Sky-Probe IBL Reflections + Dual-Cascade Soft Shadows (PCF) + Aerial Perspective + Clean 16:9 Verification** (`16.0 -> 22.5 / 100`)
  - Physically-based Rayleigh/Mie sky LUT/env-map sampled for real specular car-paint clearcoat, chrome, glass, and diffuse sky-hemisphere irradiance (both WebGPU & WebGL2).
  - Upgrade shadow map to 2-cascade CSM (near 30m ultra-crisp + far 165m) with rotated Poisson-disk PCF soft penumbra & normal-offset bias (eliminating peter-panning & shadow acne).
  - Add coastal Mediterranean aerial perspective (distance height-fog + sun in-scattering).
  - Fix unused `.wgsl` preload warning on WebGL2 (`gpu_host.js` conditional fetch, remove static preload tags).

- [x] **M2 — Screen-Space Ambient Occlusion (GTAO/SSAO) + Contact Shadows + ACES Auto-Exposure** (`verified in v0.5.2`)
  - Half-res normal-aware 16-tap IGN-rotated horizon GTAO + 6-tap micro contact-shadow pass (`ao_extract_fs`) with separable 7-tap cross-bilateral depth-preserving AO blur (`ao_blur_fs` H + V into `aoA`/`aoB` `rgba8unorm`).
  - 5-tap scene-luminance adaptive ACES Filmic exposure + crisp thresholded bloom + subtle vignette in `composite_fs`.

- [x] **M3 — Real 3D Road Network, Sidewalk Curbs, Lane Markings, Crosswalks & Corniche Seawall** (`22.5 -> 31.0 / 100` combined M2+M3)
  - Pure Blood archetype #12 `MESH_ROAD_DECK` (`NUM_MESHES = 13`): crowned asphalt carriageway, dark recessed storm gutters, brushed-iron storm drain grates, beveled Lebanese limestone curbs, raised Beirut flagstone pedestrian sidewalks (`submat == 9`), and curbside stone/chrome bollards (64 road-deck instances in Beirut).
  - Upgraded `MAT_ROAD` (`mat == 6`) on WebGPU & WebGL2: double-yellow Lebanese highway centerline, dashed inner lane guides, white shoulder lines, zebra crosswalks, tire-track wear darkening, wet puddle mirror reflections, and `submat == 9` limestone flagstone paving grid.
  - Upgraded Beirut Corniche promenade seawall with coping cap, coastal railing, and seaside benches.

- [ ] **M4 — High-Poly Lebanon Foliage & Street Furniture `.bmesh` Pack (Palms, Cedars, Streetlamps, Barriers, Benches) + Frustum Culling** (`+8–10 pts` → `~40/100`)
  - Download & convert CC0 Poly Haven photogrammetry `.gltf` models (`street_lamp_01`, `island_tree_01`, `fir_tree_01`, `concrete_road_barrier`, `painted_wooden_bench`) via `tools/build_bmesh.py` → Pure Blood `BM3D` streamer (`src/meshes3d.blood` + `src/engine3d.blood`).
  - Add vertex-shader Mediterranean wind sway for palms/cedars + Pure Blood camera frustum culling & distance LODs to keep 60 FPS with dense Beirut Corniche & Mount Lebanon world furniture.

- [ ] **M5 — Photorealistic Mediterranean Water (Gerstner Waves, Depth Absorption, Shoreline Foam & Planar/SSR Reflections)** (`+7 pts` → `~47/100`)
  - Multi-octave Gerstner wave vertex displacement + analytical normal/tangent foam cresting.
  - Beer-Lambert depth tint (shallow turquoise → deep cobalt), animated shoreline foam waves along Raouche & Jounieh Bay, Fresnel sky + skyline + sun-glint reflections.

- [ ] **M6 — Beirut & Landmark Architectural Overhaul (Multi-Kit Facades, Arches, Shutters, Roof Details, Signage)** (`+8 pts` → `~55/100`)
  - Expand `src/meshes3d.blood` + `.bmesh` architectural kits into 4 distinct Lebanese building archetypes: French-Mandate arched sandstone townhouses, modern Beirut glass towers, Jounieh terracotta-roof coastal villas, and Baalbek fluted Roman temple colonnades.
  - Add projecting balconies, wrought-iron railings, wooden shutters, rooftop water tanks, AC compressors, warm interior window parallax rooms, and crisp Lebanese street/shop signage.

- [ ] **M7 — Dynamic Time-of-Day Lighting, Neon Beirut Night & Real-Time Local Point/Spot Lights** (`+7 pts` → `~62/100`)
  - Forward+ / tiled multi-light support (up to 16 active local lights in WebGPU + WebGL2): glowing Corniche streetlamps, volumetric Ferrari/G-Class headlight cones illuminating roads & buildings ahead, crimson brake-light ground spill, neon Beirut café signs, and dynamic sky-color transitions (Golden Hour / Crisp Noon / Twilight / Midnight).

- [ ] **M8 — Vehicle Physics Polish, Steering Wheels, Tire Marks, Particle FX & Combat Visuals** (`+7 pts` → `~69/100`)
  - Pure Blood Ackermann front-wheel steering + pitch/roll body suspension + wheel spin speed synced to ground velocity.
  - Persistent GPU-instanced drift skid marks, tire smoke, exhaust backfire, muzzle flash dynamic point light, brass shell casings, glowing bullet tracers, and concrete/metal impact sparks.

- [ ] **M9 — True Multi-Bone Skeletal Animation, Ragdoll/Hit Reactions & Camera Collision Spring-Arm** (`+6 pts` → `~75/100`)
  - Upgrade Soldier & NPC animation from coarse limb masks to clean articulated bone transforms (pelvis, spine, head, upper/lower arms, thighs, calves, weapon attach socket) for idle breathing, sprint lean, ADS aiming, recoil kick, car-entry/exit, and hit stagger.
  - Pure Blood camera raycast spring-arm collision against buildings & terrain + smooth vehicle drift cam + over-the-shoulder ADS camera.

- [ ] **M10 — Spatial WebAudio Engine + Final Polish Pass & Strict 80/100 Gate Audit** (`+6 pts` → `>= 81/100`)
  - RPM-coupled V8/V12 engine synth + gearshift pops + tire screech + surface footsteps + Mediterranean ocean ambiance + layered firearm punch.
  - Full 16:9 multi-angle visual critique across Golden Hour, Noon, Night, On-Foot Close-Up, Ferrari Driving, and WebGL2 parity; fix any remaining visual flaws, verify score `>= 80 / 100`, and **auto-stop the schedule**.

---

## Iteration Log

| Run | Date (UTC) | Version | Milestone | Score Before → After | WebGPU | WebGL2 | Commit |
| :-: | :--- | :-: | :--- | :-: | :-: | :-: | :--- |
| 0 | 2026-12-23 | `v0.5.0` (`?v=9`) | Baseline: Landscape-Only, PUBG HUD, Pure Blood `BM3D` (6 models, 63.8k tris) | 3.0 → **16.0 / 100** | 145.5 ms · 0 err | 201.1 ms · 0 err | `c543158` |
| 1 | 2026-12-23 | `v0.5.1` (`?v=10`) | M1: Pure Blood 2-Cascade 4K CSM, GPU Mipmaps + 8x Aniso, Mip HDRI IBL + Clearcoat, Height-Mist | 16.0 → **22.5 / 100** | 0 err · 0 warn | 0 err · 0 warn | `1e5c306` |
| 2 | 2026-12-23 | `v0.5.2` (`?v=12`) | M2+M3: Half-Res Bilateral GTAO + Contact Shadows + Auto-Exposure ACES + Pure Blood 3D Road Decks, Curbs, Flagstone Sidewalks, Crosswalks, Bollards & Corniche Seawall | 22.5 → **31.0 / 100** | 307.3 ms · 0 err · 0 warn | 278.6 ms · 0 err · 0 warn | `726da47` |
