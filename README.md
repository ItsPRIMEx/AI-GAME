# Ashenvale: Outpost Seven

An atmospheric 3D third-person alpine action-exploration PC game built with **Three.js (WebGL2 PBR)**, **TypeScript**, **React**, **Web Audio API**, and packaged for **Windows 10 / Windows 11 (x64)** via **Electron** and **GitHub Actions**.

## Features
- **PBR 3D World & Dynamic Atmosphere**: Sculpted alpine valley with animated river water shader, composite architectural landmarks (Outpost Watchtower, Research Lodge, Arched Stone Bridge, Hydro-Turbine Pier, Monolith Shrine, Ruined Bastion), instanced pine forest, continuous 24-hour Day/Night cycle, and dynamic weather (Clear, Mist, Rainstorm with lightning, Snowfall).
- **Articulated Character & NPCs**: Multi-part humanoid rig with customizable gear, procedural locomotion kinematics (walk, sprint, jump, crouch, Arc Pulse strike), 4 named NPCs with branching dialogue, and autonomous Sentinel Drones with stealth detection.
- **Spatial Procedural Audio**: Stride-synced surface footsteps (grass, stone, wood, water), spatialized river rush, wind, rain, combat SFX, and adaptive ambient score.
- **PC Graphics & Save System**: Low / Medium / High / Ultra presets, resolution scaling, FOV slider, Windowed / Borderless / Fullscreen display modes, FPS readout, and checkpoint save/load.

## Controls
- **W / A / S / D**: Move
- **Shift**: Sprint
- **Space**: Jump
- **C**: Crouch (reduces Sentinel Drone detection range)
- **Mouse / Right-Click Drag / Arrow Keys**: Camera Look & Orbit
- **Mouse Wheel**: Camera Zoom
- **E**: Interact / Speak with NPCs / Activate Terminals
- **Left Click / F**: Arc Pulse Emitter (stun Sentinel Drones & shatter crates)
- **L / 2**: Toggle Expedition Flashlight
- **Q**: Use Alpine Field Medkit
- **Tab / I**: Field Pack & Expedition Log
- **Esc / P**: Pause Menu

## GitHub Actions — Automatic Windows x64 Build & Release
1. Push this repository to GitHub.
2. Open **GitHub → Actions → Build Windows x64 Game** (runs automatically on every push, or trigger manually via **Run workflow**).
3. Once complete on the `windows-latest` runner, download **`Ashenvale-Outpost-Seven-Windows-x64`** from the job **Artifacts**.
4. Extract the `.zip` and double-click `Ashenvale Outpost Seven.exe` on Windows 10 or Windows 11 (x64).
5. To publish an official **GitHub Release**, push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   GitHub Actions (`.github/workflows/release.yml`) will automatically compile the Windows x64 `.zip` and `.exe`, generate `SHA256SUMS.txt`, and attach them to the GitHub Release.

## Local Development
```bash
npm install
npm run dev
```
