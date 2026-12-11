# 0x00 → PIXEL // THE 16.67ms DEADLINE

A full-3D spatial scrollytelling experience built inside a live **3D Neovim + Tmux + VSCode/RenderDoc GPU Debugger Workspace**, tracing a single 3D icosahedron without a cut from cold IEEE-754 hexadecimal bytes (`0x00`) to a shaded crystalline render (`PIXEL`) inside a 60 Hz `16.67 ms` VSync budget.

## Highlights

- **Continuous Kinetic Scroll Engine**: Powered by a hybrid **GSAP (`ScrollTrigger` scrub, `ScrollToPlugin`, `ScrambleTextPlugin`, `CustomEase`, `gsap.quickTo`) + React Three Fiber (`useFrame`)** architecture. Every pixel of scroll drives camera arcs, 3D spatial IDE pane orbits, stepping GLSL execution cursors, scroll-velocity particles, and shader transforms with zero dead zones—halting cleanly the instant scrolling stops or reaches `100%`.
- **Full-3D Spatial IDE Buffers**:
  - **Act I (`vbo_stream.bin`)**: Real `IcosahedronGeometry` vertex coordinates rendered as signed floats and big-endian IEEE-754 32-bit hex (`0x...`) peeling into a 3D VRAM memory corridor.
  - **Act II (`MODEL_4x4`, `VIEW_4x4`, `PROJ_4x4`)**: Three orbiting 3D spatial windows displaying live column-to-row-major Three.js matrices updating as the camera orbits.
  - **Act III (`raster_watch.dbg`)**: A glowing 3D hardware laser scan-plane slicing all 20 triangles into 560 instanced 3D voxel blocks mapped with a nearest-filtered ASCII luminance glyph atlas (` .:-=+*#%@`).
  - **Act IV (`surface.frag.glsl`)**: Floating 3D Neovim split displaying the exact `?raw`-imported GLSL fragment shader running on the GPU with Treesitter syntax highlighting and a stepping execution cursor while a 3D directional light rig orbits `-90° → +90°`.
  - **Act V (`:w !vsync_present`)**: Cylindrical 3D VSync buffer-swap shockwave resolving the voxel lattice into native high-DPI faceted geometry with direct drag-to-orbit inertia and live shader uniform controls (`uLightAzimuth`, `uRimPower`, `uWireOverlay`, `PALETTE`).
- **Universal Cursor Reactivity**: Custom 3D-snapping crosshair terminal cursor, `useMagnetic3D` tilt & radial spotlight borders on all HUD controls, plus live **Code-to-3D Quadratic Bezier Laser Beams** when hovering hex rows, matrix basis rows, triangle coverage cells, or GLSL lighting statements.
- **Responsive, Accessible & Resilient**: Dedicated compact mobile spatial deck (`< 1024px`), `prefers-reduced-motion` support, keyboard shortcuts, and a full Neovim-styled WebGL2 static fallback.

## Controls

- **Scroll**: Continuously advances or rewinds the `0.00 ms → 16.67 ms` GPU pipeline.
- **Mouse / Hover**: Tilt 3D cockpit & buttons, trace hex rows to 3D vertices, highlight 3D XYZ basis vectors from live matrices, inspect raster triangles, and isolate Cyan diffuse / Amber Fresnel / Face Normals directly from `surface.frag.glsl`.
- **Act V (Bottom of Page)**: Drag directly on the 3D icosahedron to orbit, or tweak live uniforms in the 3D Command Deck.
- **Keyboard**:
  - `1`–`5`: Smoothly fly to Acts I–V
  - `t`: Toggle 3D pointer tilt
  - `f`: Toggle Bloom & Chromatic Aberration post-processing
  - `r`: Reset Act V 3D orbit & uniforms
- **Deterministic Frame Inspection**: Append `?p=0.57` (any value in `0..1`) to the URL to lock the timeline at an exact frame (e.g., `http://localhost:5173/?p=0.57`).

## Tech Stack

- React 19, TypeScript 7, Vite 8
- Three.js (`three`), `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`
- GSAP (`gsap`, `@gsap/react`, `ScrollTrigger`, `ScrollToPlugin`, `ScrambleTextPlugin`, `SplitText`, `CustomEase`)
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
