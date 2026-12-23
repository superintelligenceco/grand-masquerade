# THE GRAND MASQUERADE

An open-world Lebanon crime-thriller mobile game written in **100% pure Blood** (`caps: []`, `@budget(max_heap_allocs: 0)` simulation tick), inspired by Anomaly's Blood graphics/UI/verification stack (`pkg/ui`, `pkg/shader`, `pkg/verify`).

**Play live in browser (WebGPU / Mobile PWA):** `https://superintelligenceco.github.io/grand-masquerade/`

## Story & Setting
- **All of Lebanon (11 Playable Regions & Borders):** Beirut (*Ahwet El Oumara* & Port), Jounieh, Byblos, Tripoli, Zahle, Baalbek, Northern Border (Akkar), Eastern Border (Masnaa Ridge), Sidon (Sea Castle), Tyre & Southern Border, and Beirut Citadel.
- **4-Act Crime Thriller:**
  - **Act I:** Darak convoy & Beirut courthouse — framed by an anonymous tip for a military vehicle crash and sentenced to 10 years. Wealthy fixer **Eliya Goldratt** posts bail for **Tony** and **Ali** and brings them to **Ahwet El Oumara**.
  - **Act II:** Undercover infiltrations & syndicate warfare destabilizing the rival **Harbor Cartel** and **Bekaa Syndicate** across Lebanon's cities and borders.
  - **Act III:** A **Lebanese Military Intelligence** dossier reveals the twist — Eliya staged the crash and tip-off himself to use Tony and Ali as pawns for a rogue foreign private-military syndicate.
  - **Act IV:** Tony & Ali unite as co-op wingmen, dismantle Eliya's cartel lieutenants, and storm Eliya's Beirut Citadel penthouse.

## Gameplay & Blood Engineering Highlights
- **Formally Verified Respect Rule (`pkg/verify`):** Exhaustively model-checked with Blood's built-in `verify.spec` / `Spec.explore` — **Respect NEVER decreases except on Player Death**.
- **Full 10-Weapon Arsenal:** 9mm Pistol, MP5 SMG, Pump Shotgun, AK-47 Rifle, Frag Grenade, SVD Sniper (3x pierce), Auto Shotgun, PKM Machine Gun, M79 Grenade Launcher, and RPG-7 Rocket Launcher (plus a Sandbox Unlock toggle in the Armory).
- **Blood `pkg/shader` Atmosphere:** Mediterranean sunset, coastal shimmer, Baalbek ember dusk, and Darak siren sweeps authored in Blood's WGSL front-end, verified to cross-compile to **Metal Shading Language (MSL 3.x)** and render live on WebGPU.
- **Cross-Platform Targets:** WebAssembly + WebGPU PWA (`platforms/web`), Native iOS Metal (`platforms/ios`), Native Android Vulkan 1.1 (`platforms/android`), with a 32-byte `GMSQ` binary save codec.

## Build & Verify
```bash
# Type-check & lint (0 errors, 0 findings)
blood check
blood lint

# Run all 5 tests (pkg/verify model check, pkg/shader WGSL->MSL, arsenal, snapshot, headless ui.Scene)
blood test

# Build WebAssembly WebGPU PWA bundle -> dist/web/
./platforms/web/build-web.sh

# Build native iOS Metal / Android Vulkan staticlibs
./platforms/ios/build-ios.sh
./platforms/android/build-android.sh
```
