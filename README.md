# 0x00 → PIXEL // THE 16.67ms DEADLINE

A full-3D spatial scrollytelling experience built inside a live **3D Neovim + Tmux + VSCode/RenderDoc GPU Debugger Workspace**, tracing a single crystalline 3D diamond/icosahedron without a cut from cold IEEE-754 hexadecimal bytes (`0x00`) to a shaded high-DPI render (`PIXEL`) inside a 60 Hz `16.67 ms` VSync budget.

## Highlights

- **v2.0 Macro Cinematography & Kinetic Typography**:
  - **Macro-Lens Shallow Depth-of-Field + Caret-Tracking Pan**: WebGL `<DepthOfField>` paired with ref-driven optical line-focus bokeh and horizontal camera caret tracking (`|`) across 3D-tilted code buffers (`vbo_stream.bin` & `surface.frag.glsl`). Hovering any blurred line pulls it immediately into razor-sharp focus.
  - **Oversized Z-Punch Kinetic Titles**: Glowing amber/cyan `Space Mono` transition typography punching forward along the Z-axis at act boundaries (`0.20`, `0.45`, `0.70`, `0.90`).
  - **360°/180° Camera Barrel-Roll Whip & Cascading Deadline Warnings**: At the Act III → IV cut (`p = 0.68..0.74`), the camera executes a barrel-roll whip while 3 staggered 3D crimson/amber deadline alert banners fan across Z-depth.
  - **Velocity-Gated Datamosh UV Block-Smear**: Custom post-processing `DatamoshEffect` fires macro-block displacement and RGB channel splitting dynamically across scroll cuts and settles cleanly to `0` the instant scrolling stops.
  - **Signature 3D Diamond Finale & Phosphor CRT Lockdown**: Act V drops DOF bokeh to `0.0` so the faceted crystalline 3D diamond shines tack-sharp with Cyan Lambertian diffuse, Amber Fresnel rim, specular glint, and a 36-node 3D cyan node-graph constellation backdrop—paired with a high-halation phosphor-green (`#22FF66`) CRT commit readout and Hardware VSync Verification Seal.
- **Continuous Kinetic Scroll Engine**: Powered by a hybrid **GSAP (`ScrollTrigger` scrub, `ScrollToPlugin`, `ScrambleTextPlugin`, `CustomEase`, `gsap.quickTo`) + React Three Fiber (`useFrame`)** architecture. Every pixel of scroll continuously drives camera arcs, 3D spatial IDE pane orbits, stepping GLSL execution cursors, scroll-velocity particles, and shader transforms with zero dead zones—halting cleanly the instant scrolling stops or reaches `100%`.
- **Full-3D Spatial IDE Buffers**:
  - **Act I (`vbo_stream.bin`)**: Real `IcosahedronGeometry` vertex coordinates rendered as signed floats and big-endian IEEE-754 32-bit hex (`0x...`) with live `|` typing and optical macro bokeh peeling into a 3D VRAM memory corridor.
  - **Act II (`MODEL_4x4`, `VIEW_4x4`, `PROJ_4x4`)**: Three orbiting 3D spatial windows displaying live column-to-row-major Three.js matrices updating as the camera orbits.
  - **Act III (`raster_watch.dbg`)**: 3D IDE Diagnostics Table (`Entire Frame │ 0 Errors │ Tris │ Frags`) with live scan-swept coverage rows, compact 20-triangle coverage cells, and a glowing 3D laser scan-plane slicing all 20 triangles into 560 instanced 3D voxel blocks mapped with an ASCII luminance glyph atlas (` .:-=+*#%@`).
  - **Act IV (`surface.frag.glsl`)**: Floating 3D Neovim split displaying the exact `?raw`-imported GLSL fragment shader running on the GPU with Treesitter syntax highlighting, live `ch`-accurate caret typing, optical macro bokeh, and interactive shader term isolation while a 3D directional light rig orbits `-90° → +90°`.
  - **Act V (`:w !vsync_present`)**: Cylindrical 3D VSync buffer-swap shockwave resolving the voxel lattice into the **Signature 3D Diamond** with phosphor-green CRT verification seal, direct drag-to-orbit inertia, and live shader uniform controls (`uLightAzimuth`, `uRimPower`, `uWireOverlay`, `PALETTE`).
- **Universal Cursor Reactivity**: Custom 3D-snapping crosshair terminal cursor, `useMagnetic3D` tilt & radial spotlight borders on all HUD controls, plus live **Code-to-3D Quadratic Bezier Laser Beams** when hovering hex rows, matrix basis rows, diagnostics/triangle cells, or GLSL lighting statements.
- **Responsive, Accessible & Resilient**: Dedicated compact mobile spatial deck (`< 1024px`), `prefers-reduced-motion` support, keyboard shortcuts, and a full Neovim-styled WebGL2 static fallback.

## Controls & Deterministic Inspection

- **Scroll**: Continuously advances or rewinds the `0.00 ms → 16.67 ms` GPU pipeline.
- **Mouse / Hover**: Tilt 3D cockpit & buttons, trace hex rows to 3D vertices, highlight 3D XYZ basis vectors from live matrices, inspect raster diagnostics & triangles, and isolate Cyan diffuse / Amber Fresnel / Face Normals directly from `surface.frag.glsl`.
- **Act V (Bottom of Page)**: Drag directly on the Signature 3D Diamond to orbit, or patch live uniforms in the Command Deck.
- **Keyboard**:
  - `1`–`5`: Smoothly fly to Acts I–V
  - `t`: Toggle 3D pointer tilt
  - `f`: Toggle post-processing (Macro DOF, Datamosh, Bloom, Chromatic Aberration, CRT Scanline & Vignette)
  - `r`: Reset Act V 3D orbit & uniforms
- **Deterministic Cut Inspection (`?p=<0..1>`)**: Lock the timeline to exact cinematography cuts in dev:
  - `?p=0.04` — Act I Macro-Lens Bokeh & Live Caret Hex Buffer
  - `?p=0.21` — Cut I → II Z-Punch (`VERTEX_TRANSFORM`) & Datamosh Smear
  - `?p=0.32` — Act II Live Orbiting `MODEL / VIEW / PROJ` 4×4 Matrices
  - `?p=0.57` — Act III 3D IDE Diagnostics Table & Hardware Laser Scan
  - `?p=0.71` — Cut III → IV 180° Barrel-Roll Whip & 3D Deadline Warning Cascade
  - `?p=0.80` — Act IV Macro GLSL Fragment ALU Split & Orbiting Light Rig
  - `?p=0.98` — Act V Phosphor CRT VSync Seal & Signature 3D Crystalline Diamond

## Tech Stack

- React 19, TypeScript 7, Vite 8
- Three.js (`three`), `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`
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
