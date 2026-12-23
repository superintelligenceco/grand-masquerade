# THE GRAND MASQUERADE — Zero-Mercy Realism Tracker (Target: >= 80 / 100)

> **Hard Architectural Constraints (NEVER Violate)**
> 1. **100% Pure Blood WASM + Raw Native WebGPU / WebGL2** — ZERO Three.js, ZERO Babylon.js, ZERO vendor JS engines/parsers. All simulation, physics, world generation, AI, camera math, and `BM3D` mesh parsing live in Pure Blood (`src/*.blood`, `platforms/web/frame.blood`).
> 2. **Dual-Backend Parity** — Every visual feature must work cleanly on WebGPU AND degrade gracefully/identically on WebGL2 (`?backend=webgl2`) with **0 console errors**.
> 3. **Browser Verification Rule** — Use `/home/opc/.local/bin/browse` STRICTLY on **`chrome-pc00-omarchy`** (NEVER touch MacBook Pro Chrome profiles, NEVER use T3 `preview_*`). If `pc00` is offline, build/test locally and mark verification pending without inflating the score.
> 4. **Zero-Mercy Honesty** — Never inflate points. A category only gains points after live Chrome visual verification on `https://superintelligenceco.github.io/grand-masquerade/?v=<N>` confirms the improvement with screenshots and 0 errors.
> 5. **Auto-Stop Rule** — Once verified live total reaches **`>= 80 / 100`**, immediately disable/delete the scheduled automation task (`delete_scheduled_task` / `update_scheduled_task` `enabled=false`) and post a final before/after showcase to Raphael.

---

## Current Verified Score: **45.0 / 100** (`v0.5.4` · `?v=16` · commit `19fdbb9` on `gh-pages`)

| # | Category | Weight | Current | Target | What's Missing for >= 80% in Category |
| :-: | :--- | :-: | :-: | :-: | :--- |
| 1 | **Geometry & Asset Fidelity** | 15 | **7.5** | 12.5 | Multi-kit Lebanese architectural facades (Ottoman arches, villas, Baalbek temples), traffic sedans, Ferrari cabin interior + dashboard, weapon viewmodels |
| 2 | **Materials, Textures & Micro-Detail** | 12 | **7.0** | 10.0 | Weathered Lebanese sandstone/limestone ashlar + terracotta roof tiles, window interior parallax rooms, clearcoat car paint metallic flake + grime/cracks decals |
| 3 | **GI, Shadows & Atmospheric Lighting** | 14 | **8.0** | 11.5 | Volumetric god-rays & shafts, dynamic local point/spot light pools (headlights, streetlamps, neon signage), night sky irradiance transitions, subtle bloom lens polish |
| 4 | **Water, Coastline & Time-of-Day** | 8 | **5.5** | 6.5 | True planar/SSR skyline reflection pass & smooth continuous Golden Hour -> Twilight -> Neon Night dynamic lighting rig transitions (M7) |
| 5 | **Lebanon World Density & Architecture** | 12 | **4.5** | 9.5 | Multi-archetype Beirut/Jounieh/Byblos/Baalbek architectural kits (arched Ottoman/French Mandate facades, shutters, rooftop water tanks, AC units, Lebanese street signage, Roman temple columns) |
| 6 | **Animation, Physics & Vehicles** | 12 | **1.5** | 9.5 | Real bone-matrix GPU skeletal animation (idle/walk/sprint/aim/recoil/enter-car/ragdoll), Ackermann front-wheel steering + body pitch/roll suspension + drift tire marks + exhaust/tire smoke particles, volumetric headlight cones, muzzle flash + bullet tracers + brass casings + impact sparks/decals |
| 7 | **Camera, Controls & Landscape UX** | 8 | **2.0** | 7.0 | Camera geometry collision spring-arm (never clips into buildings/ground), velocity-lagged cinematic vehicle chase + hood cam + over-the-shoulder ADS zoom, subtle driving/gunfire micro-shake, crisp diegetic compass & objective beacon |
| 8 | **Audio & Spatial Immersion** | 6 | **0.5** | 4.5 | RPM-linked V8/V12 Ferrari + G-Class engine synth with turbo/shift pops, tire screech on lateral slip, surface-aware footsteps (asphalt/limestone/sand), Mediterranean surf loop, punchy layered firearms + outdoor slapback reverb |
| 9 | **Performance, Boot & Dual-Backend** | 7 | **5.0** | 6.0 | Keep sub-320ms boot & 0 errors on WebGPU/WebGL2 as water/multi-light/particles/audio land; add mesh LOD tiers & GPU particle instancing |
| 10 | **Visual Proof & Strict Critique** | 6 | **3.5** | 4.5 | Widescreen 16:9 multi-angle live Chrome verification (close-up vehicle paint/reflections, on-foot Beirut street-level, coastal Corniche golden-hour wide, night headlight test) every milestone with real defect-hunting & fixes |
| | **TOTAL** | **100** | **45.0** | **81.5** | **Target: >= 80.0 / 100** |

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

- [ ] **M6 — Beirut & Landmark Architectural Overhaul (Multi-Kit Facades, Arches, Shutters, Roof Details, Signage)** (`+8 pts` → `~54/100`)
  - Expand `src/meshes3d.blood` + `.bmesh` architectural kits into 4 distinct Lebanese building archetypes: French-Mandate arched sandstone townhouses, modern Beirut glass towers, Jounieh terracotta-roof coastal villas, and Baalbek fluted Roman temple colonnades.
  - Add projecting balconies, wrought-iron railings, wooden shutters, rooftop water tanks, AC compressors, warm interior window parallax rooms, and crisp Lebanese street/shop signage.

- [ ] **M7 — Dynamic Time-of-Day Lighting, Neon Beirut Night & Real-Time Local Point/Spot Lights** (`+7 pts` → `~61/100`)
  - Forward+ / tiled multi-light support (up to 16 active local lights in WebGPU + WebGL2): glowing Corniche streetlamps, volumetric Ferrari/G-Class headlight cones illuminating roads & buildings ahead, crimson brake-light ground spill, neon Beirut café signs, and dynamic sky-color transitions (Golden Hour / Crisp Noon / Twilight / Midnight).

- [ ] **M8 — Vehicle Physics Polish, Steering Wheels, Tire Marks, Particle FX & Combat Visuals** (`+7 pts` → `~68/100`)
  - Pure Blood Ackermann front-wheel steering + pitch/roll body suspension + wheel spin speed synced to ground velocity.
  - Persistent GPU-instanced drift skid marks, tire smoke, exhaust backfire, muzzle flash dynamic point light, brass shell casings, glowing bullet tracers, and concrete/metal impact sparks.

- [ ] **M9 — True Multi-Bone Skeletal Animation, Ragdoll/Hit Reactions & Camera Collision Spring-Arm** (`+6 pts` → `~74/100`)
  - Upgrade Soldier & NPC animation from coarse limb masks to clean articulated bone transforms (pelvis, spine, head, upper/lower arms, thighs, calves, weapon attach socket) for idle breathing, sprint lean, ADS aiming, recoil kick, car-entry/exit, and hit stagger.
  - Pure Blood camera raycast spring-arm collision against buildings & terrain + smooth vehicle drift cam + over-the-shoulder ADS camera.

- [ ] **M10 — Spatial WebAudio Engine + Final Polish Pass & Strict 80/100 Gate Audit** (`+7 pts` → `>= 81/100`)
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
