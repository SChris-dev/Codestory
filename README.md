# Codestory — How Code Becomes a Diamond in 16.67 ms

A cinematic 60+ FPS full-3D motion-design experience featuring a procedurally sculpted, Blender-grade multi-part **`.glb` Diamond Relic**, PBR neon studio HDRI reflections, live character-writing **Python / JavaScript / C** code, and After-Effects style SVG Trim-Paths choreography across a `1350vh` scroll film.

## Sculpted `.glb` Relic (`public/models/codestory_diamond.glb`)

Generated deterministically in Node (`npm run generate:glb` → `scripts/generate-diamond-glb.mjs`) and self-validated with `THREE.GLTFLoader`:

- **`CrystalShards`** — 20 thick, 45°-beveled cut-crystal prism blocks with inner pavilion pyramids and custom glTF attributes (`_SHARD_INFO`, `_SHARD_CENTER`, `_SHARD_NORMAL`) shaded with `MeshPhysicalMaterial` (`clearcoat: 1.0`, `iridescence: 0.95`) + GPU After-Effects vortex & `back.out` overshoot assembly.
- **`BrilliantCore`** — Sculpted 14-sided brilliant-cut inner gemstone illuminated by a pulsing internal `PointLight`.
- **`VertexSocket`** — Compound 24-facet stellated star-octahedron sockets instanced across all 12 corners.
- **`HexStrut`** — Volumetric 3D collared hexagonal rods telescoping tip-to-tip across all 30 edges.
- **`GimbalOuter` / `GimbalMid` / `GimbalInner`** — Three diamond-profile machined astrolabe rings with extruded 3D degree teeth and cardinal vernier lugs unfolding into a 3-axis sphere.

## Five Motion-Design Chapters (`1350vh`)

1. **01 · GENESIS (`points.py`)** — Twelve stellated sockets and target rings spiral outward from zero as Python code writes live character-by-character.
2. **02 · LATTICE (`lattice.js`)** — Thirty volumetric hex struts telescope point-to-point with elastic overshoot while three toothed astrolabe gimbal rings unfold across three axes.
3. **03 · FORGE (`shards.c`)** — Twenty thick beveled crystal shards swirl in along 105° 3D vortex trajectories and slam shut with mechanical `back.out` snap as an equatorial scan halo sweeps down.
4. **04 · IGNITION (`light.py`)** — All twenty sealed crystal seams breathe open (`+0.28u`) to expose the blazing brilliant-cut inner diamond core flooding the bevels with internal golden light while the studio rig orbits.
5. **05 · THE DIAMOND (`diamond.js`)** — A radial VSync shockwave expands outward at `16.67 ms`, leaving the finished `.glb` Diamond Relic interactive (`ICE / FIRE / NEON`, `LIGHT` angle, drag-to-spin inertia).

## Controls & Cut Inspection

- **Scroll**: Continuously advances or rewinds `0.00 ms → 16.67 ms` with speed-ramped chapter whip cuts and live character-writing code lines (halts cleanly the moment scroll stops).
- **Hover / Drag**: Hover code lines to trace 3D laser beams to sockets, pop individual beveled crystal shards, or isolate blue glow / gold chamfers / facet normals; drag the diamond in Step 5 to spin it.
- **Keyboard**: `1`–`5` jump chapters · `t` toggle 3D tilt · `f` toggle 4x-MSAA Bloom & Vignette · `r` reset diamond spin & light.
- **Deterministic Cut Inspection (`?p=<0..1>`)**:
  - `?p=0.06` — Chapter 1 star-sockets spiral (`points.py`)
  - `?p=0.32` — Chapter 2 volumetric hex struts & unfolding gimbals (`lattice.js`)
  - `?p=0.56` — Chapter 3 3D vortex 20-shard crystal slam (`shards.c`)
  - `?p=0.79` — Chapter 4 breathing seam core ignition (`light.py`)
  - `?p=0.98` — Chapter 5 interactive `.glb` Diamond Relic (`diamond.js`)

## Local Development

```bash
npm install
npm run generate:glb   # Regenerates & validates public/models/codestory_diamond.glb
npm run dev
```

Build & lint verification:

```bash
npm run build
npm run lint
```
