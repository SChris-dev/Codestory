import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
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

// Pre-allocated module scratch objects (zero per-frame heap allocations)
const scratchObj = new THREE.Object3D();
const scratchVec = new THREE.Vector3();
const scratchLook = new THREE.Vector3();
const scratchWorld = new THREE.Vector3();
const scratchColor = new THREE.Color();
const deformedLocal = new Float32Array(12 * 3);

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
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const vertNodesRef = useRef<THREE.InstancedMesh>(null);
  const vertRingsRef = useRef<THREE.InstancedMesh>(null);
  const edgeLinesRef = useRef<THREE.LineSegments>(null);
  const gyroOuterRef = useRef<THREE.Mesh>(null);
  const gyroInnerRef = useRef<THREE.Mesh>(null);
  const scanHaloRef = useRef<THREE.Mesh>(null);
  const vsyncRingRef = useRef<THREE.Mesh>(null);

  const dragLastRef = useRef<{ x: number; y: number } | null>(null);
  const lastEdgeKeyRef = useRef<number>(-1);

  // Main 20-plate outer diamond BufferGeometry with GPU exploded-CAD face attributes
  const heroGeometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(ico.positions, 3));
    g.setAttribute('aFaceCenter', new THREE.BufferAttribute(ico.faceCenters, 3));
    g.setAttribute('aFaceNormal', new THREE.BufferAttribute(ico.faceNormals, 3));
    g.setAttribute('aBarycentric', new THREE.BufferAttribute(ico.barycentrics, 3));
    g.setAttribute('aVertexId', new THREE.BufferAttribute(ico.vertexIds, 1));
    g.setAttribute('aFaceId', new THREE.BufferAttribute(ico.faceIds, 1));
    return g;
  }, [ico]);

  const heroMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: icosahedronVert,
        fragmentShader: surfaceFrag,
        uniforms: {
          uFaceAssemble: { value: 0 },
          uHoveredVertex: { value: -1 },
          uHoveredFace: { value: -1 },
          uScrollVelocity: { value: 0 },
          uLightDir: { value: new THREE.Vector3(-1, 0.5, 0.5) },
          uShadeMix: { value: 0 },
          uWireAlpha: { value: 0 },
          uSolidAlpha: { value: 0 },
          uScanHaloY: { value: 2.1 },
          uScanActive: { value: 0 },
          uVsyncWipe: { value: 0 },
          uRimPower: { value: 2.6 },
          uWireOverlay: { value: 0.35 },
          uHighlightTerm: { value: 0 },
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

  // 30 unique progressive tip-to-tip shooting edge beams (1 single LineSegments draw call)
  const edgeLinesObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(ico.edges.length * 2 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#00f0ff',
      transparent: true,
      opacity: 0.9,
      toneMapped: false,
    });
    const ls = new THREE.LineSegments(geo, mat);
    ls.frustumCulled = false;
    return ls;
  }, [ico.edges.length]);

  useEffect(() => {
    return () => {
      heroGeometry.dispose();
      heroMaterial.dispose();
      edgeLinesObj.geometry.dispose();
      (edgeLinesObj.material as THREE.Material).dispose();
    };
  }, [edgeLinesObj, heroGeometry, heroMaterial]);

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
    if (!grp || !mesh) return;

    const hUniforms = (mesh.material as THREE.ShaderMaterial).uniforms;
    const p = sceneState.progress;
    const pipe = sceneState.pipeline;

    // Diamond owns the world origin on desktop; elevated on compact viewports above bottom sheet
    const heroX = 0;
    const heroY = uiSettings.isCompactViewport ? 0.85 : 0;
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

    // Continuous scroll-driven spin + subtle kinetic scale punch across act cuts
    const scrollSpinY = Math.pow(p, 1.35) * Math.PI * 2.8;
    const scrollSpinX = Math.sin(p * Math.PI * 2.5) * 0.32;
    grp.rotation.set(
      scrollSpinX + interactiveUniforms.orbitPitchOffset,
      scrollSpinY + interactiveUniforms.orbitYawOffset,
      0,
    );
    grp.scale.setScalar(1 + sceneState.cinematography.cutPulse * 0.14);
    grp.updateMatrixWorld(true);
    liveMatricesRef.modelElements.set(mesh.matrixWorld.elements);

    // Palette colors (ICE / FIRE / NEON)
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

    // Sweeping light vector (Act 4 -> 5)
    const az = pipe.lightAzimuth + interactiveUniforms.lightAngleOffset;
    const el = pipe.lightElevation;
    (hUniforms.uLightDir.value as THREE.Vector3)
      .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      .normalize();

    // 1. 12 Spiral Vertex Beacons + 12 Spinning 3D Target Reticle Rings
    const expand = pipe.pointExpand;
    const spiralAngle = (1 - expand) * 2.2;
    const cosS = Math.cos(spiralAngle);
    const sinS = Math.sin(spiralAngle);
    const hoveredVert = cursorLinkTarget.kind === 'vertex' ? cursorLinkTarget.index : -1;
    const vNodes = vertNodesRef.current;
    const vRings = vertRingsRef.current;

    const nodeVis = p < 0.48 ? 1 : Math.max(0.22, 1 - (p - 0.48) * 1.4);
    const ringVis = p < 0.25 ? 1 : Math.max(0, 1 - (p - 0.25) / 0.18);

    for (let i = 0; i < 12; i += 1) {
      const rec = ico.uniqueVertices[i];
      const rx = (rec.x * cosS - rec.z * sinS) * expand;
      const ry = rec.y * expand;
      const rz = (rec.x * sinS + rec.z * cosS) * expand;

      deformedLocal[i * 3] = rx;
      deformedLocal[i * 3 + 1] = ry;
      deformedLocal[i * 3 + 2] = rz;

      scratchVec.set(rx, ry, rz);
      scratchWorld.copy(scratchVec).applyMatrix4(mesh.matrixWorld);
      liveMatricesRef.deformedVertices[i * 3] = scratchWorld.x;
      liveMatricesRef.deformedVertices[i * 3 + 1] = scratchWorld.y;
      liveMatricesRef.deformedVertices[i * 3 + 2] = scratchWorld.z;

      const isHovered = i === hoveredVert;
      if (vNodes) {
        const s = (isHovered ? 0.15 : 0.072) * nodeVis;
        scratchObj.position.set(rx, ry, rz);
        scratchObj.rotation.set(p * 3.2, p * 2.4, 0);
        scratchObj.scale.setScalar(s);
        scratchObj.updateMatrix();
        vNodes.setMatrixAt(i, scratchObj.matrix);
        scratchColor.copy(isHovered ? secondaryCol : primaryCol);
        vNodes.setColorAt(i, scratchColor);
      }

      if (vRings && ringVis > 0.01) {
        scratchObj.position.set(rx, ry, rz);
        scratchLook.set(rx * 2, ry * 2, rz * 2);
        scratchObj.lookAt(scratchLook);
        scratchObj.rotateZ(p * 4 + i * 0.5);
        scratchObj.scale.setScalar((isHovered ? 0.15 : 0.088) * ringVis);
        scratchObj.updateMatrix();
        vRings.setMatrixAt(i, scratchObj.matrix);
      }
    }
    if (vNodes) {
      vNodes.instanceMatrix.needsUpdate = true;
      if (vNodes.instanceColor) vNodes.instanceColor.needsUpdate = true;
    }
    if (vRings) {
      vRings.visible = ringVis > 0.01;
      if (vRings.visible) {
        vRings.instanceMatrix.needsUpdate = true;
        (vRings.material as THREE.MeshBasicMaterial).color.copy(primaryCol);
        (vRings.material as THREE.MeshBasicMaterial).opacity = ringVis * 0.65;
      }
    }

    // 2. 30 Progressive Tip-to-Tip Shooting Edge Beams
    const edgesMesh = edgeLinesRef.current;
    if (edgesMesh) {
      const edgeFade = p < 0.7 ? 1 : Math.max(0.28, 1 - (p - 0.7) * 2.2);
      edgesMesh.visible = pipe.edgeDraw > 0.005;
      if (edgesMesh.visible) {
        const edgeMat = edgesMesh.material as THREE.LineBasicMaterial;
        edgeMat.color.copy(primaryCol);
        edgeMat.opacity = edgeFade * 0.88;

        const cacheKey = Math.round(pipe.edgeDraw * 1000) + Math.round(expand * 1000) * 2000;
        if (cacheKey !== lastEdgeKeyRef.current) {
          lastEdgeKeyRef.current = cacheKey;
          const posAttr = edgesMesh.geometry.attributes.position as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const totalEdges = ico.edges.length;
          for (let e = 0; e < totalEdges; e += 1) {
            const [aIdx, bIdx] = ico.edges[e];
            const tRaw = pipe.edgeDraw * 1.6 - (e / (totalEdges - 1)) * 0.6;
            const edgeT = tRaw < 0 ? 0 : tRaw > 1 ? 1 : tRaw;

            const ax = deformedLocal[aIdx * 3];
            const ay = deformedLocal[aIdx * 3 + 1];
            const az = deformedLocal[aIdx * 3 + 2];
            const bx = deformedLocal[bIdx * 3];
            const by = deformedLocal[bIdx * 3 + 1];
            const bz = deformedLocal[bIdx * 3 + 2];

            const o = e * 6;
            arr[o] = ax;
            arr[o + 1] = ay;
            arr[o + 2] = az;
            arr[o + 3] = ax + (bx - ax) * edgeT;
            arr[o + 4] = ay + (by - ay) * edgeT;
            arr[o + 5] = az + (bz - az) * edgeT;
          }
          posAttr.needsUpdate = true;
        }
      }
    }

    // 3. 20-Plate GPU Exploded CAD Crystal Mesh
    mesh.visible = pipe.faceAssemble > 0.004;
    if (mesh.visible) {
      hUniforms.uFaceAssemble.value = pipe.faceAssemble;
      hUniforms.uScrollVelocity.value = sceneState.scrollVelocity;
      hUniforms.uHoveredVertex.value = hoveredVert;
      hUniforms.uHoveredFace.value =
        cursorLinkTarget.kind === 'triangle' ? cursorLinkTarget.index : -1;
      hUniforms.uHighlightTerm.value =
        cursorLinkTarget.kind === 'shader-term' ? cursorLinkTarget.index : 0;
      hUniforms.uShadeMix.value = pipe.shadeMix;
      hUniforms.uRimPower.value = interactiveUniforms.rimPower;
      hUniforms.uWireOverlay.value =
        interactiveUniforms.paletteMode === 'wire' ? 1.0 : interactiveUniforms.wireOverlay;
      hUniforms.uScanHaloY.value = pipe.scanHaloY;
      hUniforms.uScanActive.value = p >= 0.44 && p <= 0.71 ? 1.0 : 0.0;
      hUniforms.uVsyncWipe.value = pipe.vsyncWipe;

      const wireAlpha = p < 0.7 ? 0.85 : 0.42;
      const solidAlpha =
        interactiveUniforms.paletteMode === 'wire' && p > 0.9
          ? 0.24
          : p < 0.7
            ? 0.62
            : p < 0.9
              ? 0.78
              : 0.86;
      hUniforms.uWireAlpha.value = wireAlpha;
      hUniforms.uSolidAlpha.value = solidAlpha;
    }

    // 4. Counter-Rotating Glowing Inner Diamond Core (Act 4 -> 5)
    if (coreMeshRef.current) {
      coreMeshRef.current.visible = pipe.coreGlow > 0.01;
      if (coreMeshRef.current.visible) {
        const s = 0.25 + pipe.coreGlow * 0.75;
        coreMeshRef.current.scale.setScalar(s);
        coreMeshRef.current.rotation.set(-scrollSpinX * 1.3, -scrollSpinY * 1.45, p * 1.2);
        const coreMat = coreMeshRef.current.material as THREE.MeshBasicMaterial;
        coreMat.color.copy(secondaryCol);
        coreMat.opacity = pipe.coreGlow * 0.62;
      }
    }

    // 5. Dual Tilted 3D Motion-Graphics Gyroscope Rings (Act 2 -> 5)
    const gScale = pipe.gyroScale;
    if (gyroOuterRef.current) {
      gyroOuterRef.current.visible = gScale > 0.01;
      if (gyroOuterRef.current.visible) {
        gyroOuterRef.current.scale.setScalar(0.4 + gScale * 0.6);
        gyroOuterRef.current.rotation.set(0.58 + p * 0.9, p * 1.8, 0.22);
        const m = gyroOuterRef.current.material as THREE.MeshBasicMaterial;
        m.color.copy(primaryCol);
        m.opacity = gScale * 0.28;
      }
    }
    if (gyroInnerRef.current) {
      gyroInnerRef.current.visible = gScale > 0.01;
      if (gyroInnerRef.current.visible) {
        gyroInnerRef.current.scale.setScalar(0.35 + gScale * 0.65);
        gyroInnerRef.current.rotation.set(-0.74 - p * 0.65, -p * 1.4, 0.38);
        const m = gyroInnerRef.current.material as THREE.MeshBasicMaterial;
        m.color.copy(secondaryCol);
        m.opacity = gScale * 0.22;
      }
    }

    // 6. Act 3 Equatorial Laser Scan Halo
    if (scanHaloRef.current) {
      const scanVis = p >= 0.44 && p <= 0.71;
      scanHaloRef.current.visible = scanVis;
      if (scanVis) {
        scanHaloRef.current.position.set(0, pipe.scanHaloY, 0);
        const radiusPulse = 1 + (1 - Math.min(1, Math.abs(pipe.scanHaloY) / 2.1)) * 0.22;
        scanHaloRef.current.scale.set(radiusPulse, radiusPulse, 1);
      }
    }

    // 7. Act 5 Radial VSync Shockwave Halo
    if (vsyncRingRef.current) {
      const ringVis = p > 0.9 && p < 0.995;
      vsyncRingRef.current.visible = ringVis;
      if (ringVis) {
        const s = 0.9 + pipe.vsyncWipe * 1.5;
        vsyncRingRef.current.scale.set(s, s, 1);
        (vsyncRingRef.current.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(pipe.vsyncWipe * Math.PI) * 0.85;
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
      {/* Outer 20-Plate Exploded CAD Crystal Shell */}
      <mesh
        ref={meshRef}
        geometry={heroGeometry}
        material={heroMaterial}
        frustumCulled={false}
        visible={false}
        onPointerOver={() => {
          if (sceneState.actIndex === 4) {
            setCursorLink('ui-control', 0, '[drag to spin]');
          }
        }}
        onPointerOut={() => {
          if (cursorLinkTarget.kind === 'ui-control') clearCursorLink();
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />

      {/* Glowing Counter-Rotating Inner Diamond Core */}
      <mesh ref={coreMeshRef} visible={false}>
        <icosahedronGeometry args={[0.68, 0]} />
        <meshBasicMaterial
          color="#ff9e00"
          wireframe
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>

      {/* 30 Progressive Tip-to-Tip Shooting Edge Beams */}
      <primitive ref={edgeLinesRef} object={edgeLinesObj} />

      {/* 12 Interactive Spiral Vertex Beacons */}
      <instancedMesh
        ref={vertNodesRef}
        args={[undefined, undefined, 12]}
        frustumCulled={false}
        onPointerOver={(e) => {
          if (typeof e.instanceId === 'number') {
            e.stopPropagation();
            setCursorLink('vertex', e.instanceId, `[point ${e.instanceId}]`);
          }
        }}
        onPointerOut={() => {
          if (cursorLinkTarget.kind === 'vertex') clearCursorLink();
        }}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* 12 Spinning 3D Coordinate Target Reticle Rings */}
      <instancedMesh
        ref={vertRingsRef}
        args={[undefined, undefined, 12]}
        frustumCulled={false}
      >
        <ringGeometry args={[1.65, 2.05, 20]} />
        <meshBasicMaterial
          color="#00f0ff"
          side={THREE.DoubleSide}
          transparent
          opacity={0.65}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Dual Tilted 3D Motion-Graphics Gyroscope Rings */}
      <mesh ref={gyroOuterRef} visible={false}>
        <ringGeometry args={[2.26, 2.295, 72]} />
        <meshBasicMaterial
          color="#00f0ff"
          side={THREE.DoubleSide}
          transparent
          opacity={0.28}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={gyroInnerRef} visible={false}>
        <ringGeometry args={[2.56, 2.585, 64]} />
        <meshBasicMaterial
          color="#ff9e00"
          side={THREE.DoubleSide}
          transparent
          opacity={0.22}
          toneMapped={false}
        />
      </mesh>

      {/* Act 3 Equatorial Laser Scan Halo */}
      <mesh ref={scanHaloRef} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.74, 1.9, 64]} />
        <meshBasicMaterial
          color="#ff3366"
          side={THREE.DoubleSide}
          transparent
          opacity={0.82}
          toneMapped={false}
        />
      </mesh>

      {/* Act 5 Radial VSync Shockwave Halo */}
      <mesh ref={vsyncRingRef} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.65, 1.82, 64]} />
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
