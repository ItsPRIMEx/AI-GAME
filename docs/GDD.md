# Ashenvale: Outpost Seven — Game Design Document (GDD)

## 1. High Concept
**Ashenvale: Outpost Seven** is a third-person 3D alpine action-exploration game set in a remote coastal mountain valley where an automated weather and relay station has fallen dark after a geomagnetic storm. You play as **Ranger Alex Mercer**, sent to reconnect the valley's hydro-turbine, neutralize rogue reconnaissance drones, and realign the ancient ridge monolith and watchtower communications array.

## 2. Art Direction & Visual Identity
- **Palette**: Cold slate pine greens, weathered cedar timber, wet granite masonry, glacial river teal, and warm amber lantern/beacon accents.
- **Lighting & Atmosphere**:
  - Physically Based Rendering (PBR) with `ACESFilmicToneMapping`, `RoomEnvironment` IBL reflections, soft PCF shadows, and horizon-matched exponential fog (`FogExp2`).
  - Post-processing pipeline (`EffectComposer`) with selective bloom (`UnrealBloomPass`) for beacons, arc pulses, shrine crystals, and lanterns, plus subtle vignette and color grading.
  - Continuous 24-hour Day/Night cycle (Dawn, Noon, Golden Hour, Dusk, Midnight) and dynamic weather states (Clear, Alpine Mist, Rainstorm, Snowfall).
- **Procedural Asset Craft**:
  - Multi-channel procedural canvas textures (Albedo, Normal/Bump, Roughness) with anisotropic filtering.
  - Composite 8–14 part articulated humanoid character rigs (head with facial features, eyes, hair, layered jacket, backpack, articulated limbs) and multi-part architectural landmarks.

## 3. Core Gameplay Systems
- **Third-Person Traversal**: Responsive WASD movement, Sprint (`Shift`), Jump (`Space`), Crouch/Stealth (`C`), Camera Orbit (Pointer Lock Mouse Look or Drag-Look + `Q/E` yaw), and smooth third-person collision avoidance.
- **Combat & Tools**:
  - **Arc Pulse Emitter (`[1]` / Left Click)**: Discharges a short-range electromagnetic shockwave that disrupts rogue Sentinel Drones and shatters supply crates.
  - **Expedition Flashlight (`[2]` / `[L]`)**: Real-time SpotLight cone with battery management for night & storm visibility.
  - **Field Medkits (`[Q]`)**: Restore health in the field.
- **Stealth & AI**:
  - 4 named human NPCs with distinct schedules, animations, and branching contextual dialogue (`[E]`).
  - Autonomous Sentinel Drones with sight cones, searchlights, stealth detection (crouching reduces detection radius), patrol routes, and ranged plasma warnings.
- **3-Act Campaign Progression**:
  1. *Act I — Reignite the Valley*: Report to Commander Vance, salvage 3 Power Cells across the bridge, docks, and ruins, and assist Engineer Kira Sato in restarting the Hydro-Turbine.
  2. *Act II — Signal in the Storm*: Neutralize or bypass the rogue Sentinel Drones on the northern ridge and recover the Transponder Core.
  3. *Act III — Solstice Alignment*: Charge the Northern Monolith Shrine and activate the Watchtower Comms Relay.

## 4. Audio Architecture
100% procedural Web Audio API soundscape:
- Stride-synced surface footsteps (grass, stone, timber, shallow water).
- Spatialized river rushing, elevation wind gusts, storm rain & thunder, and generative ambient synth score.
- Tactile SFX for Arc Pulse, crate shattering, pickups, dialogue cues, and turbine startup.

## 5. PC Performance & Windows Build Pipeline
- **Scalable Quality Tiers**: Low, Medium, High, Ultra (adjusts shadow resolution, post-processing, foliage/particle counts, and pixel ratio) plus Resolution Scale, FOV, Display Mode (Windowed / Borderless / Fullscreen), and FPS HUD.
- **Automated Windows x64 Build**: GitHub Actions (`.github/workflows/build-windows.yml` and `.github/workflows/release.yml`) compiles the Vite + TypeScript build and packages a standalone Windows 10/11 x64 desktop executable + ZIP release via Electron Builder on `windows-latest`.
