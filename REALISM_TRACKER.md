# THE GRAND MASQUERADE — Zero-Mercy Realism Tracker (Target: >= 80 / 100)

> **Hard Architectural Constraints (NEVER Violate)**
> 1. **100% Pure Blood WASM + Raw Native WebGPU / WebGL2** — ZERO Three.js, ZERO Babylon.js, ZERO vendor JS engines/parsers. All simulation, physics, world generation, AI, camera math, and `BM3D` mesh parsing live in Pure Blood (`src/*.blood`, `platforms/web/frame.blood`).
> 2. **Dual-Backend Parity** — Every visual feature must work cleanly on WebGPU AND degrade gracefully/identically on WebGL2 (`?backend=webgl2`) with **0 console errors**.
> 3. **Browser Verification Rule** — Use `/home/opc/.local/bin/browse` STRICTLY on **`chrome-pc00-omarchy`** (NEVER touch MacBook Pro Chrome profiles, NEVER use T3 `preview_*`). If `pc00` is offline, build/test locally and mark verification pending without inflating the score.
> 4. **Zero-Mercy Honesty** — Never inflate points. A category only gains points after live Chrome visual verification on `https://superintelligenceco.github.io/grand-masquerade/?v=<N>` confirms the improvement with screenshots and 0 errors.
> 5. **Auto-Stop Rule** — Once verified live total reaches **`>= 80 / 100`**, immediately disable/delete the scheduled automation task (`delete_scheduled_task` / `update_scheduled_task` `enabled=false`) and post a final before/after showcase to Raphael.

---

## Current Verified Score: **22.5 / 100** (`v0.5.1` · `?v=10` · commit `1e5c306`)

| # | Category | Weight | Current | Target | What's Missing for >= 80% in Category |
| :-: | :--- | :-: | :-: | :-: | :--- |
| 1 | **Geometry & Asset Fidelity** | 15 | **3.0** | 12.5 | Real road/curb/sidewalk/bridge meshes, palm/cedar/olive foliage `.bmesh`, streetlamps, traffic lights, seawall bollards, cafe umbrellas, parked traffic sedans, Ferrari cabin interior + dashboard + glass thickness, weapon viewmodels |
| 2 | **Materials, Textures & Micro-Detail** | 12 | **3.5** | 10.0 | Crisp asphalt + lane markings + crosswalks + manhole/crack detail maps, weathered Lebanese sandstone/limestone ashlar + normal/roughness/AO, terracotta roof tiles, bark/frond alpha-cutout textures, clearcoat car paint flake + wet puddle roughness modulation |
| 3 | **GI, Shadows & Atmospheric Lighting** | 14 | **5.5** | 11.5 | Real-time procedural sky-probe IBL specular + irradiance cubemap/octahedral reflections (so Ferrari paint & glass actually reflect sky/sun/buildings!), 2–3 cascade CSM shadows with PCF/PCSS penumbra, half-res bilateral GTAO/SSAO contact shadows, volumetric god-rays & coastal aerial perspective, ACES Filmic + auto-exposure |
| 4 | **Water, Coastline & Time-of-Day** | 8 | **1.0** | 6.5 | Multi-octave Gerstner Mediterranean waves, Beer-Lambert depth absorption, animated shoreline foam, planar/SSR sky & Beirut skyline reflections, Fresnel sun sparkle, dynamic Golden Hour / Noon / Twilight / Neon Beirut Night with emissive streetlights & dynamic car headlight pools |
| 5 | **Lebanon World Density & Architecture** | 12 | **1.5** | 9.5 | Multi-archetype Beirut/Jounieh/Byblos/Baalbek architectural kits (arched Ottoman/French Mandate facades, shutters, rooftop water tanks, AC units, Lebanese street signage, Corniche promenade, Roman temple columns), distance-culled instancing & LODs |
| 6 | **Animation, Physics & Vehicles** | 12 | **1.5** | 9.5 | Real bone-matrix GPU skeletal animation (idle/walk/sprint/aim/recoil/enter-car/ragdoll), Ackermann front-wheel steering + body pitch/roll suspension + drift tire marks + exhaust/tire smoke particles, volumetric headlight cones, muzzle flash + bullet tracers + brass casings + impact sparks/decals |
| 7 | **Camera, Controls & Landscape UX** | 8 | **2.0** | 7.0 | Camera geometry collision spring-arm (never clips into buildings/ground), velocity-lagged cinematic vehicle chase + hood cam + over-the-shoulder ADS zoom, subtle driving/gunfire micro-shake, crisp diegetic compass & objective beacon |
| 8 | **Audio & Spatial Immersion** | 6 | **0.5** | 4.5 | RPM-linked V8/V12 Ferrari + G-Class engine synth with turbo/shift pops, tire screech on lateral slip, surface-aware footsteps (asphalt/limestone/sand), Mediterranean surf loop, punchy layered firearms + outdoor slapback reverb |
| 9 | **Performance, Boot & Dual-Backend** | 7 | **2.5** | 6.0 | Keep sub-250ms first frame, maintain >= 55 FPS desktop / >= 30 FPS mobile via frustum culling + LODs + GPU instancing, 0 WebGPU/WebGL2 errors, zero WGSL unused-preload warnings on WebGL2 |
| 10 | **Visual Proof & Strict Critique** | 6 | **1.5** | 4.5 | Widescreen 16:9 multi-angle live Chrome verification (close-up vehicle paint/reflections, on-foot Beirut street-level, coastal Corniche golden-hour wide, night headlight test) every milestone with real defect-hunting & fixes |
| | **TOTAL** | **100** | **22.5** | **81.5** | **Target: >= 80.0 / 100** |

---

## Ordered Milestone Roadmap (1 High-Impact Milestone Per Automation Run)

- [x] **M1 — Sky-Probe IBL Reflections + Dual-Cascade Soft Shadows (PCF) + Aerial Perspective + Clean 16:9 Verification** (`+9 pts` → `~25/100`)
  - Physically-based Rayleigh/Mie sky LUT/env-map sampled for real specular car-paint clearcoat, chrome, glass, and diffuse sky-hemisphere irradiance (both WebGPU & WebGL2).
  - Upgrade shadow map to 2-cascade CSM (near 28m ultra-crisp + far 140m) with rotated Poisson-disk PCF soft penumbra & normal-offset bias (eliminating peter-panning & shadow acne).
  - Add coastal Mediterranean aerial perspective (distance height-fog + sun in-scattering).
  - Fix unused `.wgsl` preload warning on WebGL2 (`gpu_host.js` conditional fetch, remove static preload tags).

- [ ] **M2 — Screen-Space Ambient Occlusion (GTAO/SSAO) + Contact Shadows + ACES Auto-Exposure** (`+7 pts` → `~32/100`)
  - Depth-buffer-driven GTAO/SSAO pass with edge-preserving bilateral blur so wheels ground solidly onto asphalt, building recesses pop with dark crevices, and sidewalks/curbs feel anchored.
  - Contact-shadow raymarch for tiny details (soldier boots, wheel rims, cafe chair legs) + ACES Filmic tone mapping with subtle vignette & crisp thresholded bloom.

- [ ] **M3 — Real 3D Road Network, Sidewalk Curbs, Lane Markings, Crosswalks & Corniche Seawall** (`+8 pts` → `~40/100`)
  - Replace bare terrain road coloring with true 3D raised sidewalks, beveled limestone curbs, asphalt road ribbons with dashed white/yellow lane lines, zebra crosswalks, drainage grates, and the Beirut Corniche stone seawall & promenade railing — all generated in Pure Blood (`src/engine3d.blood` + `src/meshes3d.blood`).
  - Add high-detail procedural/CC0 PBR asphalt normal+roughness+wet-puddle modulation.

- [ ] **M4 — High-Poly Lebanon Foliage & Street Furniture `.bmesh` Pack (Palms, Cedars, Streetlamps, Parked Cars, Props)** (`+8 pts` → `~48/100`)
  - Stream & parse new CC0/MIT `.bmesh` models in Pure Blood WASM: Mediterranean date palms with alpha-tested fronds + wind sway in vertex shader, Lebanese Cedar trees, ornate Corniche streetlamps, traffic lights, roadside bollards, benches, cafe parasols, and 2 additional traffic car models.
  - GPU instancing + frustum culling in Pure Blood to keep frame rates locked at 60 FPS with dense cityscapes.

- [ ] **M5 — Photorealistic Mediterranean Water (Gerstner Waves, Depth Absorption, Shoreline Foam & Planar/SSR Reflections)** (`+6 pts` → `~54/100`)
  - Multi-octave Gerstner wave vertex displacement + analytical normal/tangent foam cresting.
  - Beer-Lambert depth tint (shallow turquoise → deep cobalt), animated shoreline foam waves along Raouche & Jounieh Bay, Fresnel sky + skyline + sun-glint reflections.

- [ ] **M6 — Beirut & Landmark Architectural Overhaul (Multi-Kit Facades, Arches, Shutters, Roof Details, Signage)** (`+7 pts` → `~61/100`)
  - Expand `src/meshes3d.blood` + `.bmesh` architectural kits into 4 distinct Lebanese building archetypes: French-Mandate arched sandstone townhouses, modern Beirut glass towers, Jounieh terracotta-roof coastal villas, and Baalbek fluted Roman temple colonnades.
  - Add projecting balconies, wrought-iron railings, wooden shutters, rooftop water tanks, AC compressors, warm interior window parallax rooms, and crisp Lebanese street/shop signage.

- [ ] **M7 — Dynamic Time-of-Day Lighting, Neon Beirut Night & Real-Time Local Point/Spot Lights** (`+6 pts` → `~67/100`)
  - Forward+ / tiled multi-light support (up to 16 active local lights in WebGPU + WebGL2): glowing Corniche streetlamps, volumetric Ferrari/G-Class headlight cones illuminating roads & buildings ahead, crimson brake-light ground spill, neon Beirut café signs, and dynamic sky-color transitions (Golden Hour / Crisp Noon / Twilight / Midnight).

- [ ] **M8 — Vehicle Physics Polish, Steering Wheels, Tire Marks, Particle FX & Combat Visuals** (`+6 pts` → `~73/100`)
  - Pure Blood Ackermann front-wheel steering + pitch/roll body suspension + wheel spin speed synced to ground velocity.
  - Persistent GPU-instanced drift skid marks, tire smoke, exhaust backfire, muzzle flash dynamic point light, brass shell casings, glowing bullet tracers, and concrete/metal impact sparks.

- [ ] **M9 — True Multi-Bone Skeletal Animation, Ragdoll/Hit Reactions & Camera Collision Spring-Arm** (`+5 pts` → `~78/100`)
  - Upgrade Soldier & NPC animation from coarse limb masks to clean articulated bone transforms (pelvis, spine, head, upper/lower arms, thighs, calves, weapon attach socket) for idle breathing, sprint lean, ADS aiming, recoil kick, car-entry/exit, and hit stagger.
  - Pure Blood camera raycast spring-arm collision against buildings & terrain + smooth vehicle drift cam + over-the-shoulder ADS camera.

- [ ] **M10 — Spatial WebAudio Engine + Final Polish Pass & Strict 80/100 Gate Audit** (`+4 pts` → `>= 82/100`)
  - RPM-coupled V8/V12 engine synth + gearshift pops + tire screech + surface footsteps + Mediterranean ocean ambiance + layered firearm punch.
  - Full 16:9 multi-angle visual critique across Golden Hour, Noon, Night, On-Foot Close-Up, Ferrari Driving, and WebGL2 parity; fix any remaining visual flaws, verify score `>= 80 / 100`, and **auto-stop the schedule**.

---

## Iteration Log

| Run | Date (UTC) | Version | Milestone | Score Before → After | WebGPU | WebGL2 | Commit |
| :-: | :--- | :-: | :--- | :-: | :-: | :-: | :--- |
| 0 | 2026-12-23 | `v0.5.0` (`?v=9`) | Baseline: Landscape-Only, PUBG HUD, Pure Blood `BM3D` (6 models, 63.8k tris) | 3.0 → **16.0 / 100** | 145.5 ms · 0 err | 201.1 ms · 0 err | `c543158` |
| 1 | 2026-12-23 | `v0.5.1` (`?v=10`) | M1: Pure Blood 2-Cascade 4K CSM, GPU Mipmaps + 8x Aniso, Mip HDRI IBL + Clearcoat, 16-Tap Vogel GTAO, Height-Mist | 16.0 → **22.5 / 100** | 0 err · 0 warn | 0 err · 0 warn | `1e5c306` |
