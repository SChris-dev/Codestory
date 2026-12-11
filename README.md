# Codestory — How Code Becomes a Diamond in 16.67 ms

A full-3D scrollytelling experience showing how familiar **Python, JavaScript, and C** turns a list of numbers into a glowing 3D diamond inside a single 60 Hz frame (`16.67 ms`).

## The Five Steps

1. **Numbers (`points.py`)** — Starts with 12 points in a Python list and a `for` loop (`print(p)`), floating out in deep space. Hover any point line to trace a 3D laser beam straight to that point.
2. **Shape (`shape.js`)** — A JavaScript `for` loop joins every three points into 20 triangles (`drawLine`, `console.log`), folding loose dots into a wireframe diamond.
3. **Pixels (`fill.c`)** — Nested C `for` loops test pixels across the screen (`inside_triangle`, `paint`, `printf`) as a 3D laser sweep extrudes 560 pixel blocks across the faces.
4. **Light (`light.py`)** — A swinging 3D light illuminates the diamond with blue brightness and an orange edge rim (`dot`, `max`, `print`). Hover any lighting line to isolate it on the diamond.
5. **Diamond (`show.js`)** — Right on time at `16.67 ms`. The voxel blocks resolve into the crystalline 3D diamond framed by a 48-node spherical constellation—drag directly on the diamond to spin it or tweak `LIGHT`, `GLOW`, `LINES`, and `COLOR` (`ICE / FIRE / NEON`).

## Motion & Camera Design

- **Diamond-Centered Wild Orbit**: The diamond sits at the world origin while the camera continuously orbits through `780°` of yaw, plunges from high top-down angles (`+68°`) to low hero angles (`-32°`), swings from tight macro (`2.6u`) to wide establishing shots (`12u`), performs a dolly-zoom into the finale, banks dynamically, and whips through a `360°` barrel roll between Steps 3 and 4.
- **Camera-Locked Story Card**: One clean floating 3D code card stays locked in front of the camera (with FOV compensation so text stays crisp at every zoom) and alternates left/right across acts while the diamond automatically counter-frames on the opposite side.
- **Zero-Drift Stop-Scroll Law**: Every pixel of scroll drives motion; stopping scroll freezes the camera, spin, and velocity datamosh cleanly while keeping pointer tilt, hover lasers, and Act V drag-to-orbit live.

## Controls & Cut Inspection

- **Scroll**: Continuously advances or rewinds the 5 steps from `0.00 ms → 16.67 ms`.
- **Hover / Drag**: Hover code lines to fire 3D laser beams onto points, triangles, or lighting terms; drag the diamond directly in Step 5 to spin it with inertia.
- **Keyboard**:
  - `1`–`5`: Smoothly fly to Steps 1–5
  - `t`: Toggle 3D pointer tilt
  - `f`: Toggle post-processing (Depth of Field, Datamosh, Bloom, Chromatic Aberration, CRT Scanline & Vignette)
  - `r`: Reset diamond spin and lighting controls
- **Deterministic Cut Inspection (`?p=<0..1>`)**: Lock any exact moment in dev:
  - `?p=0.04` — Step 1 macro points (`points.py`)
  - `?p=0.21` — Cut 1 → 2 Z-punch (`SHAPE`) & datamosh smear
  - `?p=0.32` — Step 2 connecting triangles (`shape.js`)
  - `?p=0.52` — Step 3 close-up pixel sweep (`fill.c`)
  - `?p=0.71` — Cut 3 → 4 barrel-roll whip & warning stack
  - `?p=0.80` — Step 4 swinging light (`light.py`)
  - `?p=0.91` — Cut 4 → 5 dolly-zoom reveal (`DIAMOND`)
  - `?p=0.98` — Step 5 interactive diamond finale (`show.js`)

## Tech Stack

- React 19, TypeScript 7, Vite 8
- Three.js (`three`), `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`
- GSAP (`gsap`, `@gsap/react`, `ScrollTrigger`, `ScrollToPlugin`, `ScrambleTextPlugin`, `CustomEase`)
- CSS Modules + CSS Custom Properties (`JetBrains Mono`, `Space Mono`)

## Local Development

```bash
npm install
npm run dev
```

Build & lint verification:

```bash
npm run build
npm run lint
```
