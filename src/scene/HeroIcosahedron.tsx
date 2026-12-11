import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ASCII_RAMP } from '../engine/narrativeData';
import {
  clearCursorLink,
  cursorLinkTarget,
  interactiveUniforms,
  liveMatricesRef,
  pointerState,
  sceneState,
  setCursorLink,
  uiSettings,
} from '../engine/sceneState';
import { getIcosahedronData } from '../lib/ieee754';
import icosahedronVert from './shaders/icosahedron.vert.glsl?raw';
import surfaceFrag from './shaders/surface.frag.glsl?raw';

interface VoxelSample {
  localPos: THREE.Vector3;
  normal: THREE.Vector3;
  faceIndex: number;
  glyphIndex: number;
}

const VOXEL_VERT = /* glsl */ `
  attribute float aGlyphIdx;
  attribute vec3 aFaceNormal;
  varying vec2 vUv;
  varying float vGlyphIdx;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vGlyphIdx = aGlyphIdx;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * aFaceNormal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const VOXEL_FRAG = /* glsl */ `
  uniform sampler2D uAsciiAtlas;
  uniform float uGlyphCount;
  uniform vec3 uLightDir;
  uniform float uShadeMix;
  uniform float uRimPower;
  uniform int uHighlightTerm;
  uniform vec3 uCyan;
  uniform vec3 uAmber;
  uniform vec3 uMagenta;
  uniform vec3 uVoid;

  varying vec2 vUv;
  varying float vGlyphIdx;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);

    float diff = max(dot(N, L), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), uRimPower);

    // Choose ASCII luminance glyph dynamically from light angle in Act IV or base index in Act III
    float dynamicGlyph = mix(vGlyphIdx, floor(clamp(diff * 0.78 + fresnel * 0.32, 0.0, 0.99) * uGlyphCount), uShadeMix);
    vec2 cellUv = vec2((dynamicGlyph + vUv.x) / uGlyphCount, vUv.y);
    float glyphMask = texture2D(uAsciiAtlas, cellUv).r;

    // Crisp pixel cell border
    vec2 border = abs(vUv - 0.5);
    float frame = step(0.42, max(border.x, border.y));

    vec3 unlitCol = mix(uVoid * 1.8, mix(uCyan, uMagenta, 0.25), glyphMask * 0.9 + frame * 0.35);
    vec3 litCol = uVoid * 1.35 + uCyan * (diff * 0.95 + 0.08) + uAmber * (fresnel * 1.35);

    if (uHighlightTerm == 1) {
      litCol = uCyan * (0.14 + diff * 1.55);
    } else if (uHighlightTerm == 2) {
      litCol = uAmber * (0.08 + fresnel * 1.8);
    } else if (uHighlightTerm == 3) {
      litCol = abs(N) * 1.15;
    }

    vec3 shadedWithGlyph = mix(litCol * 0.85, litCol * 1.45 + uCyan * 0.2, glyphMask * 0.55 + frame * 0.25);
    vec3 col = mix(unlitCol, shadedWithGlyph, uShadeMix);

    gl_FragColor = vec4(col, 0.96);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createAsciiAtlasTexture(): THREE.DataTexture | THREE.CanvasTexture {
  const cellSize = 64;
  const count = ASCII_RAMP.length;
  const canvas = document.createElement('canvas');
  canvas.width = cellSize * count;
  canvas.height = cellSize;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 46px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < count; i += 1) {
      ctx.fillText(ASCII_RAMP[i], i * cellSize + cellSize * 0.5, cellSize * 0.53);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// Pre-allocated scratch math objects (zero per-frame heap allocations)
const scratchObj = new THREE.Object3D();
const scratchVec = new THREE.Vector3();
const scratchWorld = new THREE.Vector3();
const scratchColor = new THREE.Color();
const cCyan = new THREE.Color('#00f0ff');
const cAmber = new THREE.Color('#ff9e00');
const cThermalA = new THREE.Color('#ff3366');
const cThermalB = new THREE.Color('#ffd000');
const cWireA = new THREE.Color('#10f5a0');
const cWireB = new THREE.Color('#00f0ff');

export function HeroIcosahedron() {
  const ico = useMemo(() => getIcosahedronData(1.65), []);
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const vertNodesRef = useRef<THREE.InstancedMesh>(null);
  const voxelMeshRef = useRef<THREE.InstancedMesh>(null);
  const scanPlaneRef = useRef<THREE.Group>(null);
  const vsyncRingRef = useRef<THREE.Mesh>(null);
  const gizmoRef = useRef<THREE.Group>(null);
  const axisXRef = useRef<THREE.Mesh>(null);
  const axisYRef = useRef<THREE.Mesh>(null);
  const axisZRef = useRef<THREE.Mesh>(null);

  const dragLastRef = useRef<{ x: number; y: number } | null>(null);

  // Build main icosahedron BufferGeometry with custom morph & barycentric attributes
  const heroGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(ico.positions, 3));
    g.setAttribute('aFlatPos', new THREE.BufferAttribute(ico.flatPositions, 3));
    g.setAttribute('aCorridorOffset', new THREE.BufferAttribute(ico.corridorOffsets, 3));
    g.setAttribute('aBarycentric', new THREE.BufferAttribute(ico.barycentrics, 3));
    g.setAttribute('aVertexId', new THREE.BufferAttribute(ico.vertexIds, 1));
    g.setAttribute('aFaceId', new THREE.BufferAttribute(ico.faceIds, 1));
    g.computeVertexNormals();
    return g;
  }, [ico]);

  const heroMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: icosahedronVert,
        fragmentShader: surfaceFrag,
        uniforms: {
          uCorridorSpreadZ: { value: 0 },
          uVertexCollapse: { value: 0 },
          uHoveredVertex: { value: -1 },
          uScrollVelocity: { value: 0 },
          uLightDir: { value: new THREE.Vector3(-1, 0.5, 0.5) },
          uShadeMix: { value: 0 },
          uWireAlpha: { value: 0 },
          uSolidAlpha: { value: 0 },
          uScanPos: { value: -2.2 },
          uScanActive: { value: 0 },
          uVsyncWipe: { value: 0 },
          uRimPower: { value: 2.6 },
          uWireOverlay: { value: 0.35 },
          uHighlightTerm: { value: 0 },
          uHoveredFace: { value: -1 },
          uCyan: { value: new THREE.Color('#00f0ff') },
          uAmber: { value: new THREE.Color('#ff9e00') },
          uMagenta: { value: new THREE.Color('#ff3366') },
          uVoid: { value: new THREE.Color('#05060a') },
        },
        transparent: true,
        side: THREE.DoubleSide,
      }),
    [],
  );

  // Sample ~560 deterministic 3D voxel fragment blocks across all 20 triangular faces
  const voxelSamples = useMemo<VoxelSample[]>(() => {
    const samples: VoxelSample[] = [];
    const steps = 6; // 28 barycentric samples per face * 20 faces = 560 3D voxel blocks
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();

    for (let f = 0; f < ico.faces.length; f += 1) {
      const face = ico.faces[f];
      a.set(face.a[0], face.a[1], face.a[2]);
      b.set(face.b[0], face.b[1], face.b[2]);
      c.set(face.c[0], face.c[1], face.c[2]);
      const nrm = new THREE.Vector3(face.normal[0], face.normal[1], face.normal[2]);

      for (let i = 0; i <= steps; i += 1) {
        for (let j = 0; j <= steps - i; j += 1) {
          const u = (i + 0.33) / (steps + 1);
          const v = (j + 0.33) / (steps + 1);
          const w = Math.max(0, 1 - u - v);
          const pos = new THREE.Vector3()
            .addScaledVector(a, u)
            .addScaledVector(b, v)
            .addScaledVector(c, w)
            .addScaledVector(nrm, 0.045);

          const glyphIndex = Math.min(
            ASCII_RAMP.length - 1,
            Math.max(1, Math.floor(((pos.y + 1.7) / 3.4) * (ASCII_RAMP.length - 1))),
          );
          samples.push({
            localPos: pos,
            normal: nrm.clone(),
            faceIndex: f,
            glyphIndex,
          });
        }
      }
    }
    return samples;
  }, [ico]);

  const asciiAtlas = useMemo(() => createAsciiAtlasTexture(), []);

  const voxelGeometry = useMemo(() => {
    const g = new THREE.BoxGeometry(0.145, 0.145, 0.145);
    const count = voxelSamples.length;
    const glyphArr = new Float32Array(count);
    const normalArr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      glyphArr[i] = voxelSamples[i].glyphIndex;
      normalArr[i * 3] = voxelSamples[i].normal.x;
      normalArr[i * 3 + 1] = voxelSamples[i].normal.y;
      normalArr[i * 3 + 2] = voxelSamples[i].normal.z;
    }
    g.setAttribute('aGlyphIdx', new THREE.InstancedBufferAttribute(glyphArr, 1));
    g.setAttribute('aFaceNormal', new THREE.InstancedBufferAttribute(normalArr, 3));
    return g;
  }, [voxelSamples]);

  const voxelMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VOXEL_VERT,
        fragmentShader: VOXEL_FRAG,
        uniforms: {
          uAsciiAtlas: { value: asciiAtlas },
          uGlyphCount: { value: ASCII_RAMP.length },
          uLightDir: { value: new THREE.Vector3(-1, 0.5, 0.5) },
          uShadeMix: { value: 0 },
          uRimPower: { value: 2.6 },
          uHighlightTerm: { value: 0 },
          uCyan: { value: new THREE.Color('#00f0ff') },
          uAmber: { value: new THREE.Color('#ff9e00') },
          uMagenta: { value: new THREE.Color('#ff3366') },
          uVoid: { value: new THREE.Color('#05060a') },
        },
        transparent: true,
      }),
    [asciiAtlas],
  );

  // Clean GPU resource disposal on unmount
  useEffect(() => {
    return () => {
      heroGeometry.dispose();
      heroMaterial.dispose();
      voxelGeometry.dispose();
      voxelMaterial.dispose();
      asciiAtlas.dispose();
    };
  }, [asciiAtlas, heroGeometry, heroMaterial, voxelGeometry, voxelMaterial]);

  // Seed initial vertex node colors
  useEffect(() => {
    const nodes = vertNodesRef.current;
    if (!nodes) return;
    for (let i = 0; i < 12; i += 1) {
      nodes.setColorAt(i, cCyan);
    }
    if (nodes.instanceColor) nodes.instanceColor.needsUpdate = true;
  }, []);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const grp = groupRef.current;
    const mesh = meshRef.current;
    const vox = voxelMeshRef.current;
    if (!grp || !mesh) return;

    const hUniforms = (mesh.material as THREE.ShaderMaterial).uniforms;
    const vUniforms = vox ? (vox.material as THREE.ShaderMaterial).uniforms : null;

    const p = sceneState.progress;
    const pipe = sceneState.pipeline;

    // Position the hero center-right on desktop, upper-center on mobile/tablet
    const heroX = uiSettings.isCompactViewport ? 0 : 1.05;
    const heroY = uiSettings.isCompactViewport ? 0.85 : 0.08;
    grp.position.set(heroX, heroY, 0);
    liveMatricesRef.heroWorldPos[0] = heroX;
    liveMatricesRef.heroWorldPos[1] = heroY;
    liveMatricesRef.heroWorldPos[2] = 0;

    // Act V damped rotational inertia after user drag
    if (!pointerState.isDraggingOrbit) {
      const inertiaDecay = Math.exp(-5.5 * dt);
      interactiveUniforms.orbitYawOffset += interactiveUniforms.orbitVelYaw * dt * 60;
      interactiveUniforms.orbitPitchOffset += interactiveUniforms.orbitVelPitch * dt * 60;
      interactiveUniforms.orbitVelYaw *= inertiaDecay;
      interactiveUniforms.orbitVelPitch *= inertiaDecay;
    }

    // Continuous scroll-driven rotation (stops cleanly the instant scroll stops!)
    const scrollSpinY = p * Math.PI * 2.4;
    const scrollSpinX = Math.sin(p * Math.PI * 3.0) * 0.36;
    grp.rotation.set(
      scrollSpinX + interactiveUniforms.orbitPitchOffset,
      scrollSpinY + interactiveUniforms.orbitYawOffset,
      0,
    );
    grp.updateMatrixWorld(true);
    liveMatricesRef.modelElements.set(mesh.matrixWorld.elements);

    // Palette mode colors
    const primaryCol =
      interactiveUniforms.paletteMode === 'thermal'
        ? cThermalA
        : interactiveUniforms.paletteMode === 'wire'
          ? cWireA
          : cCyan;
    const secondaryCol =
      interactiveUniforms.paletteMode === 'thermal'
        ? cThermalB
        : interactiveUniforms.paletteMode === 'wire'
          ? cWireB
          : cAmber;

    (hUniforms.uCyan.value as THREE.Color).copy(primaryCol);
    (hUniforms.uAmber.value as THREE.Color).copy(secondaryCol);
    if (vUniforms) {
      (vUniforms.uCyan.value as THREE.Color).copy(primaryCol);
      (vUniforms.uAmber.value as THREE.Color).copy(secondaryCol);
    }

    // Sweeping light vector (Act IV -> V)
    const az = pipe.lightAzimuth + interactiveUniforms.lightAngleOffset;
    const el = pipe.lightElevation;
    const lx = Math.sin(az) * Math.cos(el);
    const ly = Math.sin(el);
    const lz = Math.cos(az) * Math.cos(el);
    (hUniforms.uLightDir.value as THREE.Vector3).set(lx, ly, lz).normalize();
    if (vUniforms) {
      (vUniforms.uLightDir.value as THREE.Vector3).copy(hUniforms.uLightDir.value as THREE.Vector3);
    }

    // Morph & pipeline shader uniforms
    hUniforms.uCorridorSpreadZ.value = pipe.corridorSpreadZ;
    hUniforms.uVertexCollapse.value = pipe.vertexCollapse;
    hUniforms.uScrollVelocity.value = sceneState.scrollVelocity;
    hUniforms.uHoveredVertex.value =
      cursorLinkTarget.kind === 'vertex' ? cursorLinkTarget.index : -1;
    hUniforms.uHoveredFace.value =
      cursorLinkTarget.kind === 'triangle' ? cursorLinkTarget.index : -1;
    hUniforms.uHighlightTerm.value =
      cursorLinkTarget.kind === 'shader-term' ? cursorLinkTarget.index : 0;
    if (vUniforms) {
      vUniforms.uHighlightTerm.value = hUniforms.uHighlightTerm.value;
    }

    hUniforms.uShadeMix.value = pipe.shadeMix;
    hUniforms.uRimPower.value = interactiveUniforms.rimPower;
    if (vUniforms) {
      vUniforms.uShadeMix.value = pipe.shadeMix;
      vUniforms.uRimPower.value = interactiveUniforms.rimPower;
    }
    hUniforms.uWireOverlay.value =
      interactiveUniforms.paletteMode === 'wire' ? 1.0 : interactiveUniforms.wireOverlay;

    const scanWorldX = pipe.rasterScanPos * 2.15;
    hUniforms.uScanPos.value = scanWorldX;
    hUniforms.uScanActive.value = p >= 0.44 && p <= 0.71 ? 1.0 : 0.0;
    hUniforms.uVsyncWipe.value = pipe.vsyncWipe;

    // Opacity / stage blend across Acts I -> V
    const wireAlpha =
      p < 0.16
        ? 0.08 + p * 1.4
        : p < 0.72
          ? Math.min(1.0, 0.3 + pipe.wireframeMorph * 0.75)
          : p < 0.9
            ? 0.45
            : 0.35;
    const solidAlpha =
      p < 0.45
        ? pipe.wireframeMorph * 0.16
        : p < 0.7
          ? 0.18
          : p < 0.9
            ? 0.25 + pipe.shadeMix * 0.5
            : Math.min(1.0, 0.75 + pipe.vsyncWipe * 0.25);

    hUniforms.uWireAlpha.value = wireAlpha;
    hUniforms.uSolidAlpha.value =
      interactiveUniforms.paletteMode === 'wire' && p > 0.9 ? 0.22 : solidAlpha;

    // Update 12 indexed vertex nodes + export their exact deformed world coords for LaserTraceLines
    const vNodes = vertNodesRef.current;
    const hoveredVert = cursorLinkTarget.kind === 'vertex' ? cursorLinkTarget.index : -1;
    if (vNodes) {
      const nodeVis = p < 0.5 ? 1 : Math.max(0.25, 1 - (p - 0.5) * 1.5);
      for (let i = 0; i < 12; i += 1) {
        const rec = ico.uniqueVertices[i];
        const cx = rec.flatX + (i % 2 === 0 ? 1 : -1) * 0.42 * pipe.corridorSpreadZ;
        const cy = rec.flatY + ((i % 4) - 1.5) * 0.28 * pipe.corridorSpreadZ;
        const cz = rec.corridorZ * pipe.corridorSpreadZ;

        const mx = cx + (rec.x - cx) * pipe.vertexCollapse;
        const my = cy + (rec.y - cy) * pipe.vertexCollapse;
        const mz = cz + (rec.z - cz) * pipe.vertexCollapse;

        const isHovered = i === hoveredVert;
        scratchVec.set(mx, my, mz);
        scratchWorld.copy(scratchVec).applyMatrix4(mesh.matrixWorld);
        liveMatricesRef.deformedVertices[i * 3] = scratchWorld.x;
        liveMatricesRef.deformedVertices[i * 3 + 1] = scratchWorld.y;
        liveMatricesRef.deformedVertices[i * 3 + 2] = scratchWorld.z;

        const s = (isHovered ? 0.145 : 0.068) * nodeVis;
        scratchObj.position.set(mx, my, mz);
        scratchObj.rotation.set(p * 3, p * 2, 0);
        scratchObj.scale.setScalar(s);
        scratchObj.updateMatrix();
        vNodes.setMatrixAt(i, scratchObj.matrix);

        scratchColor.copy(isHovered ? cAmber : primaryCol);
        vNodes.setColorAt(i, scratchColor);
      }
      vNodes.instanceMatrix.needsUpdate = true;
      if (vNodes.instanceColor) vNodes.instanceColor.needsUpdate = true;
    }

    // Update Act II 3D Basis Gizmo (pulses highlighted axis when hovering matrix rows)
    if (gizmoRef.current) {
      const gizmoVis = p > 0.17 && p < 0.52 ? Math.min(1, (p - 0.17) * 10) * Math.min(1, (0.52 - p) * 10) : 0;
      gizmoRef.current.visible = gizmoVis > 0.01;
      if (gizmoRef.current.visible) {
        const hoveredAxis = cursorLinkTarget.kind === 'matrix-axis' ? cursorLinkTarget.index : -1;
        gizmoRef.current.scale.setScalar(gizmoVis);
        if (axisXRef.current) axisXRef.current.scale.set(hoveredAxis === 0 ? 2.2 : 1, 1, hoveredAxis === 0 ? 2.2 : 1);
        if (axisYRef.current) axisYRef.current.scale.set(hoveredAxis === 1 ? 2.2 : 1, 1, hoveredAxis === 1 ? 2.2 : 1);
        if (axisZRef.current) axisZRef.current.scale.set(hoveredAxis === 2 ? 2.2 : 1, 1, hoveredAxis === 2 ? 2.2 : 1);
      }
    }

    // Update Act III 3D Laser Scan-Plane
    if (scanPlaneRef.current) {
      const scanVis = p >= 0.44 && p <= 0.71;
      scanPlaneRef.current.visible = scanVis;
      if (scanVis) {
        scanPlaneRef.current.position.set(scanWorldX, 0, 0);
      }
    }

    // Update Act III–V True-3D Voxel + ASCII Fragment Lattice
    if (vox) {
      const activeVoxelWindow = p >= 0.44 && p < 0.992;
      vox.visible = activeVoxelWindow;
      if (activeVoxelWindow) {
        const hoveredFace = cursorLinkTarget.kind === 'triangle' ? cursorLinkTarget.index : -1;
        const wipeY = -1.85 + pipe.vsyncWipe * 3.7;

        for (let i = 0; i < voxelSamples.length; i += 1) {
          const sample = voxelSamples[i];
          // Behind laser plane in Act III -> voxel spawns; behind VSync wipe in Act V -> voxel resolves into high-DPI mesh
          let factor = 0;
          if (p < 0.7) {
            const distBehindLaser = scanWorldX - sample.localPos.x;
            factor = Math.max(0, Math.min(1, distBehindLaser / 0.42));
          } else if (p < 0.9) {
            factor = 1.0;
          } else {
            const aboveWipe = sample.localPos.y - wipeY;
            factor = Math.max(0, Math.min(1, aboveWipe / 0.36));
          }

          if (factor <= 0.01) {
            scratchObj.scale.setScalar(0.0001);
            scratchObj.position.copy(sample.localPos);
            scratchObj.updateMatrix();
            vox.setMatrixAt(i, scratchObj.matrix);
            continue;
          }

          const isFaceHit = sample.faceIndex === hoveredFace;
          const extrudeAmt = (0.04 + factor * 0.14 + (isFaceHit ? 0.18 : 0)) * (1 - pipe.vsyncWipe * 0.65);
          const scaleFactor = factor * (isFaceHit ? 1.38 : 1.0) * (0.95 - pipe.shadeMix * 0.12);

          scratchObj.position
            .copy(sample.localPos)
            .addScaledVector(sample.normal, extrudeAmt);
          scratchObj.rotation.set(0, 0, 0);
          scratchObj.scale.setScalar(scaleFactor);
          scratchObj.updateMatrix();
          vox.setMatrixAt(i, scratchObj.matrix);
        }
        vox.instanceMatrix.needsUpdate = true;
      }
    }

    // Update Act V Cylindrical 3D VSync Buffer-Swap Shockwave Ring
    if (vsyncRingRef.current) {
      const ringVis = p > 0.9 && p < 0.995;
      vsyncRingRef.current.visible = ringVis;
      if (ringVis) {
        const yPos = -1.85 + pipe.vsyncWipe * 3.7;
        vsyncRingRef.current.position.set(0, yPos, 0);
        const s = 1.0 + Math.sin(pipe.vsyncWipe * Math.PI) * 0.32;
        vsyncRingRef.current.scale.set(s, s, 1);
      }
    }
  });

  // Act V direct 3D drag-to-orbit pointer handlers
  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (sceneState.actIndex !== 4) return;
    e.stopPropagation();
    pointerState.isDraggingOrbit = true;
    dragLastRef.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!pointerState.isDraggingOrbit || !dragLastRef.current) return;
    const dx = e.clientX - dragLastRef.current.x;
    const dy = e.clientY - dragLastRef.current.y;
    dragLastRef.current = { x: e.clientX, y: e.clientY };
    interactiveUniforms.orbitYawOffset += dx * 0.008;
    interactiveUniforms.orbitPitchOffset = Math.max(
      -1.2,
      Math.min(1.2, interactiveUniforms.orbitPitchOffset + dy * 0.008),
    );
    interactiveUniforms.orbitVelYaw = dx * 0.0022;
    interactiveUniforms.orbitVelPitch = dy * 0.0022;
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!pointerState.isDraggingOrbit) return;
    pointerState.isDraggingOrbit = false;
    dragLastRef.current = null;
    (e.target as HTMLElement | null)?.releasePointerCapture?.(e.pointerId);
  };

  return (
    <group ref={groupRef}>
      {/* Single Continuous Hero Icosahedron Mesh */}
      <mesh
        ref={meshRef}
        geometry={heroGeometry}
        material={heroMaterial}
        frustumCulled={false}
        onPointerOver={() => {
          if (sceneState.actIndex === 4) {
            setCursorLink('ui-control', 0, '[DRAG_ORBIT_3D]');
          }
        }}
        onPointerOut={() => {
          if (cursorLinkTarget.kind === 'ui-control') clearCursorLink();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />

      {/* 12 Indexed Interactive 3D Vertex Nodes */}
      <instancedMesh
        ref={vertNodesRef}
        args={[undefined, undefined, 12]}
        frustumCulled={false}
        onPointerOver={(e) => {
          if (typeof e.instanceId === 'number') {
            e.stopPropagation();
            const rec = ico.uniqueVertices[e.instanceId];
            setCursorLink('vertex', e.instanceId, `[v${e.instanceId}: ${rec.addressHex}]`);
          }
        }}
        onPointerOut={() => {
          if (cursorLinkTarget.kind === 'vertex') clearCursorLink();
        }}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Act II Live 3D XYZ Basis Vector Gizmo */}
      <group ref={gizmoRef} visible={false}>
        <mesh ref={axisXRef} position={[1.3, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 2.6, 8]} />
          <meshBasicMaterial color="#00f0ff" toneMapped={false} />
        </mesh>
        <mesh ref={axisYRef} position={[0, 1.3, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 2.6, 8]} />
          <meshBasicMaterial color="#ff9e00" toneMapped={false} />
        </mesh>
        <mesh ref={axisZRef} position={[0, 0, 1.3]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 2.6, 8]} />
          <meshBasicMaterial color="#ff3366" toneMapped={false} />
        </mesh>
      </group>

      {/* Act III Glowing 3D Hardware Laser Scan-Plane */}
      <group ref={scanPlaneRef} visible={false}>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.1, 4.1, 10, 10]} />
          <meshBasicMaterial
            color="#00f0ff"
            wireframe
            transparent
            opacity={0.38}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[4.1, 4.1]} />
          <meshBasicMaterial
            color="#ff3366"
            transparent
            opacity={0.09}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Act III–V True-3D Voxel + Nearest-Filtered ASCII Fragment Lattice */}
      <instancedMesh
        ref={voxelMeshRef}
        args={[voxelGeometry, voxelMaterial, voxelSamples.length]}
        frustumCulled={false}
        visible={false}
      />

      {/* Act V Cylindrical 3D VSync Buffer-Swap Shockwave Ring */}
      <mesh ref={vsyncRingRef} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.62, 1.84, 48]} />
        <meshBasicMaterial
          color="#10f5a0"
          side={THREE.DoubleSide}
          transparent
          opacity={0.85}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
