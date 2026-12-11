# Codestory — How Code Becomes a Diamond in 16.67 ms

A locked-60fps full-3D motion-design scrollytelling experience showing how simple **Python, JavaScript, and C** turns 12 coordinates into a glowing crystalline 3D diamond inside one `16.67 ms` frame.

## Five Motion-Design Stages

1. **01 · 12 Points (`points.py`)** — Twelve vertex beacons and spinning 3D target reticle rings burst outward from the center along a golden spiral. Hover any coordinate line to fire a 3D laser beam straight to that point.
2. **02 · 30 Lines (`lines.js`)** — Thirty neon edge beams shoot tip-to-tip from crown to base to lock the wireframe frame while two precision 3D gyroscope rings expand into orbit around it.
3. **03 · 20 Faces (`faces.c`)** — Twenty exploded triangular crystal plates materialize floating outward along their normals and cascade-slam shut in a pure GPU vertex shader as an equatorial 3D laser halo sweeps down the diamond.
4. **04 · Add Light (`light.py`)** — An orbiting 3D light rig sweeps blue Lambertian faces and gold Fresnel edges across the facets while a glowing counter-rotating inner diamond core ignites inside.
5. **05 · The Diamond (`diamond.js`)** — A radial VSync shockwave ring bursts outward at `16.67 ms`, leaving the multi-layer crystalline diamond ready to drag-and-spin with `ICE / FIRE / NEON` styles and live light angle control.

## 60fps Engineering & Clean Stage

- **Single-Pass Post-Processing**: `<EffectComposer multisampling={0}>` with merged mipmap `<Bloom>` + `<Vignette>` at `dpr={[1, 1.5]}` (`alpha: false`, `stencil: false`).
- **Zero Per-Frame Bloat Loops**: Exploded 20-facet crystal assembly and the 96-star field run 100% in GPU vertex shaders, zero `backdrop-filter` or animated CSS blur passes, and zero layout-thrashing DOM writes during scroll.
- **Spring-Damped Floating Code Card**: One minimal `286px` 3D terminal card floats with physical inertia beside the diamond while a smooth 5-shot `425°` camera arc keeps the diamond center stage.

## Controls & Cut Inspection

- **Scroll**: Continuously advances or rewinds from `0.00 ms → 16.67 ms` (halts cleanly with zero drift the moment scroll stops).
- **Hover / Drag**: Hover code lines to trace 3D points, pop crystal plates, or isolate blue glow / gold rim / surface angles; drag directly on the diamond in Step 5 to spin it with inertia.
- **Keyboard**:
  - `1`–`5`: Smoothly fly to Steps 1–5
  - `t`: Toggle 3D pointer tilt
  - `f`: Toggle Bloom & Vignette post-processing
  - `r`: Reset diamond spin and light angle
- **Deterministic Cut Inspection (`?p=<0..1>`)**:
  - `?p=0.04` — Step 1 spiral points & reticle rings (`points.py`)
  - `?p=0.32` — Step 2 shooting 30 edge beams & gyro rings (`lines.js`)
  - `?p=0.57` — Step 3 exploded 20-plate crystal slam (`faces.c`)
  - `?p=0.80` — Step 4 swinging light & inner diamond core (`light.py`)
  - `?p=0.98` — Step 5 interactive diamond finale (`diamond.js`)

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
