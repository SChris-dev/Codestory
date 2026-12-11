import { useGLTF } from '@react-three/drei';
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

const MODEL_URL = `${import.meta.env.BASE_URL}models/codestory_diamond.glb`;
useGLTF.preload(MODEL_URL);

// Pre-allocated scratch math objects (zero per-frame heap allocations)
const UP_VEC = new THREE.Vector3(0, 1, 0);
const scratchObj = new THREE.Object3D();
const scratchVec = new THREE.Vector3();
const scratchA = new THREE.Vector3();
const scratchB = new THREE.Vector3();
const scratchDir = new THREE.Vector3();
const scratchQuat = new THREE.Quaternion();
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

// Module-scope shader uniform bag bound to CrystalShards MeshPhysicalMaterial.onBeforeCompile
const shardUniforms = {
  uAssemble: { value: 0 },
  uBreathe: { value: 0 },
  uScanY: { value: 2.15 },
  uScanActive: { value: 0 },
  uVsyncWipe: { value: 0 },
  uHoveredFace: { value: -1 },
  uHighlightTerm: { value: 0 },
  uScrollVelocity: { value: 0 },
  uShadeMix: { value: 0 },
  uAccentA: { value: new THREE.Color('#00f0ff') },
  uAccentB: { value: new THREE.Color('#ff9e00') },
  uLightDir: { value: new THREE.Vector3(-1, 0.5, 0.5) },
};

/** Classic After-Effects back.out overshoot curve for crisp mechanical snap. */
function backOut(t: number, s = 1.65): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = t - 1;
  return 1 + (s + 1) * u * u * u + s * u * u;
}

function getMeshGeometry(
  nodes: Record<string, THREE.Object3D>,
  name: string,
): THREE.BufferGeometry {
  const obj = nodes[name];
  if (obj && obj instanceof THREE.Mesh) {
    return obj.geometry;
  }
  return new THREE.IcosahedronGeometry(1, 0);
}

export function HeroIcosahedron() {
  const ico = useMemo(() => getIcosahedronData(1.65), []);
  const { nodes } = useGLTF(MODEL_URL);

  const geometries = useMemo(
    () => ({
      shards: getMeshGeometry(nodes, 'CrystalShards'),
      core: getMeshGeometry(nodes, 'BrilliantCore'),
      socket: getMeshGeometry(nodes, 'VertexSocket'),
      strut: getMeshGeometry(nodes, 'HexStrut'),
      gimbalOuter: getMeshGeometry(nodes, 'GimbalOuter'),
      gimbalMid: getMeshGeometry(nodes, 'GimbalMid'),
      gimbalInner: getMeshGeometry(nodes, 'GimbalInner'),
    }),
    [nodes],
  );

  const groupRef = useRef<THREE.Group>(null);
  const shardsMeshRef = useRef<THREE.Mesh>(null);
  const coreMeshRef = useRef<THREE.Mesh>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);
  const socketsRef = useRef<THREE.InstancedMesh>(null);
  const socketRingsRef = useRef<THREE.InstancedMesh>(null);
  const strutsRef = useRef<THREE.InstancedMesh>(null);
  const gimbalOuterRef = useRef<THREE.Mesh>(null);
  const gimbalMidRef = useRef<THREE.Mesh>(null);
  const gimbalInnerRef = useRef<THREE.Mesh>(null);
  const scanHaloRef = useRef<THREE.Mesh>(null);
  const vsyncRingRef = useRef<THREE.Mesh>(null);

  const dragLastRef = useRef<{ x: number; y: number } | null>(null);
  const lastStrutKeyRef = useRef<number>(-1);

  // Sculpted PBR iridescent obsidian-crystal MeshPhysicalMaterial augmented with AE GPU vortex assembly
  const crystalMaterial = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#07111e',
      metalness: 0.14,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.95,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [120, 480],
      envMapIntensity: 2.5,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shardUniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 _shard_info;
          attribute vec3 _shard_center;
          attribute vec3 _shard_normal;
          uniform float uAssemble;
          uniform float uBreathe;
          uniform float uHoveredFace;
          uniform float uScrollVelocity;
          varying vec4 vShardInfo;
          varying vec3 vShardLocalPos;
          varying float vShardVis;
          varying vec3 vShardNormWorld;

          mat3 aeRotAxis(vec3 axis, float ang) {
            float c = cos(ang);
            float s = sin(ang);
            float t = 1.0 - c;
            return mat3(
              t * axis.x * axis.x + c,          t * axis.x * axis.y - s * axis.z, t * axis.x * axis.z + s * axis.y,
              t * axis.x * axis.y + s * axis.z, t * axis.y * axis.y + c,          t * axis.y * axis.z - s * axis.x,
              t * axis.x * axis.z - s * axis.y, t * axis.y * axis.z + s * axis.x, t * axis.z * axis.z + c
            );
          }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          float sIdx = _shard_info.x;
          float sT = clamp(uAssemble * 1.65 - (sIdx / 19.0) * 0.65, 0.0, 1.0);
          float sPlateScale = smoothstep(0.0, 0.22, sT);
          float sBm = sT - 1.0;
          float sBackOut = sT <= 0.001 ? 0.0 : (1.0 + 2.70158 * sBm * sBm * sBm + 1.70158 * sBm * sBm);
          float sRem = 1.0 - sBackOut;
          float sSwirl = (1.0 - smoothstep(0.0, 1.0, sT)) * 1.85;
          vec3 sTiltAxis = normalize(cross(_shard_normal, vec3(0.23, 1.0, 0.37)));
          mat3 sTumbleMat = aeRotAxis(sTiltAxis, sRem * 2.45);
          mat3 sSwirlMat = aeRotAxis(vec3(0.0, 1.0, 0.0), sSwirl);
          objectNormal = normalize(sSwirlMat * (sTumbleMat * objectNormal));`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec3 sRel = (transformed - _shard_center) * sPlateScale;
          vec3 sRotRel = sTumbleMat * sRel;
          float sFaceHit = step(abs(sIdx - uHoveredFace), 0.25);
          float sPush = sRem * 1.75 + uBreathe * 0.28 + sFaceHit * 0.18 * smoothstep(0.5, 1.0, sT);
          vec3 sPos = _shard_center + _shard_normal * sPush + sRotRel;
          sPos = sSwirlMat * sPos;
          sPos.x += uScrollVelocity * sPos.y * 0.05;
          transformed = sPos;
          vShardInfo = _shard_info;
          vShardLocalPos = sPos;
          vShardVis = sPlateScale;
          vShardNormWorld = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uScanY;
          uniform float uScanActive;
          uniform float uVsyncWipe;
          uniform float uHoveredFace;
          uniform float uHighlightTerm;
          uniform float uShadeMix;
          uniform vec3 uAccentA;
          uniform vec3 uAccentB;
          uniform vec3 uLightDir;
          varying vec4 vShardInfo;
          varying vec3 vShardLocalPos;
          varying float vShardVis;
          varying vec3 vShardNormWorld;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          if (vShardVis < 0.02) discard;
          diffuseColor.a *= vShardVis;

          vec3 sN = normalize(vShardNormWorld);
          vec3 sV = normalize(vViewPosition);
          float sDiff = max(dot(sN, normalize(uLightDir)), 0.0);
          float sFres = pow(1.0 - clamp(abs(dot(normalize(normal), sV)), 0.0, 1.0), 2.4);
          float sBevel = vShardInfo.z;
          float sPavilion = step(1.5, vShardInfo.y);

          vec3 bevelGlow = mix(uAccentA, uAccentB, sFres * 0.65) * sBevel * (0.14 + 0.36 * uShadeMix);
          vec3 pavilionGlow = uAccentB * sPavilion * (0.15 + 0.58 * uShadeMix);
          vec3 rimGlow = uAccentB * sFres * (0.24 + 0.72 * uShadeMix);
          vec3 crownGlow = uAccentA * sDiff * (0.12 + 0.34 * uShadeMix);

          float scanGlow = smoothstep(0.26, 0.0, abs(vShardLocalPos.y - uScanY)) * uScanActive;
          vec3 scanCol = mix(uAccentA, vec3(1.0, 0.2, 0.45), 0.55) * scanGlow * 1.9;

          float wipeCoord = (vShardLocalPos.y + 1.85) / 3.7;
          float wipeBand = smoothstep(0.1, 0.0, abs(wipeCoord - uVsyncWipe)) * step(0.01, uVsyncWipe) * step(uVsyncWipe, 0.99);
          vec3 wipeCol = uAccentA * wipeBand * 2.2;

          float faceHit = step(abs(vShardInfo.x - uHoveredFace), 0.25);
          vec3 hitCol = uAccentB * faceHit * 0.9;

          totalEmissiveRadiance += bevelGlow + pavilionGlow + rimGlow + crownGlow + scanCol + wipeCol + hitCol;

          if (uHighlightTerm > 0.5 && uHighlightTerm < 1.5) {
            totalEmissiveRadiance = uAccentA * (0.28 + sDiff * 1.45);
          } else if (uHighlightTerm >= 1.5 && uHighlightTerm < 2.5) {
            totalEmissiveRadiance = uAccentB * (0.18 + sFres * 1.95 + sBevel * 0.65);
          } else if (uHighlightTerm >= 2.5) {
            totalEmissiveRadiance = abs(sN) * 1.1;
          }`,
        );
    };

    return mat;
  }, []);

  useEffect(() => {
    return () => {
      crystalMaterial.dispose();
    };
  }, [crystalMaterial]);

  useEffect(() => {
    const sockets = socketsRef.current;
    if (!sockets) return;
    for (let i = 0; i < 12; i += 1) {
      sockets.setColorAt(i, cCyan);
    }
    if (sockets.instanceColor) sockets.instanceColor.needsUpdate = true;
  }, []);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const grp = groupRef.current;
    const shardsMesh = shardsMeshRef.current;
    if (!grp || !shardsMesh) return;

    const p = sceneState.progress;
    const pipe = sceneState.pipeline;

    // Diamond commands the world origin on desktop; elevated on mobile above bottom sheet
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

    // Continuous scroll-driven sculptural spin + kinetic cut pulse
    const scrollSpinY = Math.pow(p, 1.3) * Math.PI * 2.6;
    const scrollSpinX = Math.sin(p * Math.PI * 2.2) * 0.28;
    grp.rotation.set(
      scrollSpinX + interactiveUniforms.orbitPitchOffset,
      scrollSpinY + interactiveUniforms.orbitYawOffset,
      0,
    );
    grp.scale.setScalar(1 + sceneState.cinematography.cutPulse * 0.12);
    grp.updateMatrixWorld(true);
    liveMatricesRef.modelElements.set(shardsMesh.matrixWorld.elements);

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

    // Sweeping studio light direction
    const az = pipe.lightAzimuth + interactiveUniforms.lightAngleOffset;
    const el = pipe.lightElevation;
    shardUniforms.uLightDir.value
      .set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
      .normalize();

    // 1. 12 Sculpted Stellated Vertex Sockets + 12 Spinning Target Rings
    const expandT = (pipe.pointExpand - 0.16) / 0.84;
    const expand = 0.16 + 0.84 * backOut(Math.max(0, Math.min(1, expandT)), 1.35);
    const spiralAngle = (1 - Math.min(1, expandT)) * 2.4;
    const cosS = Math.cos(spiralAngle);
    const sinS = Math.sin(spiralAngle);
    const hoveredVert = cursorLinkTarget.kind === 'vertex' ? cursorLinkTarget.index : -1;
    const sockets = socketsRef.current;
    const sRings = socketRingsRef.current;

    const socketScaleVis = p < 0.5 ? 1 : Math.max(0.45, 1 - (p - 0.5) * 1.1);
    const ringVis = p < 0.24 ? 1 : Math.max(0, 1 - (p - 0.24) / 0.16);

    for (let i = 0; i < 12; i += 1) {
      const rec = ico.uniqueVertices[i];
      const rx = (rec.x * cosS - rec.z * sinS) * expand;
      const ry = rec.y * expand;
      const rz = (rec.x * sinS + rec.z * cosS) * expand;

      deformedLocal[i * 3] = rx;
      deformedLocal[i * 3 + 1] = ry;
      deformedLocal[i * 3 + 2] = rz;

      scratchVec.set(rx, ry, rz);
      scratchWorld.copy(scratchVec).applyMatrix4(shardsMesh.matrixWorld);
      liveMatricesRef.deformedVertices[i * 3] = scratchWorld.x;
      liveMatricesRef.deformedVertices[i * 3 + 1] = scratchWorld.y;
      liveMatricesRef.deformedVertices[i * 3 + 2] = scratchWorld.z;

      const isHovered = i === hoveredVert;
      if (sockets) {
        const s = (isHovered ? 0.17 : 0.088) * socketScaleVis;
        scratchObj.position.set(rx, ry, rz);
        scratchObj.rotation.set(p * 3.0 + i * 0.4, p * 2.4, 0);
        scratchObj.scale.setScalar(s);
        scratchObj.updateMatrix();
        sockets.setMatrixAt(i, scratchObj.matrix);
        scratchColor.copy(isHovered ? secondaryCol : primaryCol);
        sockets.setColorAt(i, scratchColor);
      }

      if (sRings && ringVis > 0.01) {
        scratchObj.position.set(rx, ry, rz);
        scratchLook.set(rx * 2, ry * 2, rz * 2);
        scratchObj.lookAt(scratchLook);
        scratchObj.rotateZ(p * 4.5 + i * 0.55);
        scratchObj.scale.setScalar((isHovered ? 0.16 : 0.095) * ringVis);
        scratchObj.updateMatrix();
        sRings.setMatrixAt(i, scratchObj.matrix);
      }
    }
    if (sockets) {
      sockets.instanceMatrix.needsUpdate = true;
      if (sockets.instanceColor) sockets.instanceColor.needsUpdate = true;
    }
    if (sRings) {
      sRings.visible = ringVis > 0.01;
      if (sRings.visible) {
        sRings.instanceMatrix.needsUpdate = true;
        (sRings.material as THREE.MeshBasicMaterial).color.copy(primaryCol);
        (sRings.material as THREE.MeshBasicMaterial).opacity = ringVis * 0.68;
      }
    }

    // 2. 30 Sculpted Volumetric 3D HexStrut Exoskeleton Rods (Telescoping with Back-Out Snap)
    const struts = strutsRef.current;
    if (struts) {
      const showStruts = pipe.edgeDraw > 0.004;
      struts.visible = showStruts;
      if (showStruts) {
        const strutMat = struts.material as THREE.MeshStandardMaterial;
        strutMat.emissive.copy(primaryCol);
        strutMat.emissiveIntensity = p < 0.7 ? 0.65 : 0.32;

        const strutKey = Math.round(pipe.edgeDraw * 1000) + Math.round(expand * 1000) * 2000;
        if (strutKey !== lastStrutKeyRef.current) {
          lastStrutKeyRef.current = strutKey;
          const totalEdges = ico.edges.length;
          for (let e = 0; e < totalEdges; e += 1) {
            const [aIdx, bIdx] = ico.edges[e];
            const rawT = pipe.edgeDraw * 1.6 - (e / (totalEdges - 1)) * 0.6;
            const clampedT = rawT < 0 ? 0 : rawT > 1 ? 1 : rawT;
            if (clampedT <= 0.002) {
              scratchObj.position.set(0, 0, 0);
              scratchObj.scale.setScalar(0.0001);
              scratchObj.updateMatrix();
              struts.setMatrixAt(e, scratchObj.matrix);
              continue;
            }

            const snapT = backOut(clampedT, 1.45);
            scratchA.set(
              deformedLocal[aIdx * 3],
              deformedLocal[aIdx * 3 + 1],
              deformedLocal[aIdx * 3 + 2],
            );
            scratchB.set(
              deformedLocal[bIdx * 3],
              deformedLocal[bIdx * 3 + 1],
              deformedLocal[bIdx * 3 + 2],
            );
            scratchDir.subVectors(scratchB, scratchA);
            const len = scratchDir.length();
            if (len < 1e-4) continue;
            scratchDir.divideScalar(len);
            scratchQuat.setFromUnitVectors(UP_VEC, scratchDir);

            const radialThick = 0.85 + Math.sin(clampedT * Math.PI) * 0.45;
            scratchObj.position.copy(scratchA);
            scratchObj.quaternion.copy(scratchQuat);
            scratchObj.scale.set(radialThick, Math.max(0.001, len * snapT), radialThick);
            scratchObj.updateMatrix();
            struts.setMatrixAt(e, scratchObj.matrix);
          }
          struts.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // 3. 20 Sculpted Beveled Crystal Shards (GPU Vortex + Back-Out Assembly + Seam Breathe)
    shardsMesh.visible = pipe.faceAssemble > 0.004;
    if (shardsMesh.visible) {
      shardUniforms.uAssemble.value = pipe.faceAssemble;
      shardUniforms.uBreathe.value = pipe.seamBreathe;
      shardUniforms.uScanY.value = pipe.scanHaloY;
      shardUniforms.uScanActive.value = p >= 0.44 && p <= 0.7 ? 1.0 : 0.0;
      shardUniforms.uVsyncWipe.value = pipe.vsyncWipe;
      shardUniforms.uHoveredFace.value =
        cursorLinkTarget.kind === 'triangle' ? cursorLinkTarget.index : -1;
      shardUniforms.uHighlightTerm.value =
        cursorLinkTarget.kind === 'shader-term' ? cursorLinkTarget.index : 0;
      shardUniforms.uScrollVelocity.value = sceneState.scrollVelocity;
      shardUniforms.uShadeMix.value = pipe.shadeMix;
      shardUniforms.uAccentA.value.copy(primaryCol);
      shardUniforms.uAccentB.value.copy(secondaryCol);

      const pMat = shardsMesh.material as THREE.MeshPhysicalMaterial;
      pMat.wireframe = interactiveUniforms.paletteMode === 'wire' && p > 0.9;
    }

    // 4. Sculpted 64-Facet Brilliant-Cut Inner Diamond Core + Internal Point Light
    if (coreMeshRef.current) {
      const coreVis = pipe.coreGlow > 0.01 || pipe.pointExpand < 0.98;
      coreMeshRef.current.visible = coreVis;
      if (coreVis) {
        const seedScale = pipe.pointExpand < 0.98 ? (1 - expandT) * 0.35 : 0;
        const activeScale = pipe.coreGlow > 0.01 ? 0.25 + backOut(pipe.coreGlow, 1.3) * 0.78 : seedScale;
        coreMeshRef.current.scale.setScalar(Math.max(0.01, activeScale));
        coreMeshRef.current.rotation.set(
          -scrollSpinX * 1.25,
          -scrollSpinY * 1.6,
          Math.sin(p * Math.PI * 3) * 0.25,
        );
        const coreMat = coreMeshRef.current.material as THREE.MeshPhysicalMaterial;
        coreMat.emissive.copy(secondaryCol);
        coreMat.emissiveIntensity =
          0.35 + pipe.coreGlow * 1.35 + pipe.seamBreathe * 1.45 + seedScale * 1.2;
      }
    }
    if (coreLightRef.current) {
      coreLightRef.current.color.copy(secondaryCol);
      coreLightRef.current.intensity = pipe.coreGlow * 3.8 + pipe.seamBreathe * 6.5;
    }

    // 5. 3 Sculpted Toothed 3D Astrolabe Gimbal Rings (Unfolding 0° -> 3-Axis Sphere)
    const gScale = backOut(pipe.gyroScale, 1.35);
    const unfold = pipe.gimbalUnfold;
    if (gimbalOuterRef.current) {
      gimbalOuterRef.current.visible = pipe.gyroScale > 0.01;
      if (gimbalOuterRef.current.visible) {
        gimbalOuterRef.current.scale.setScalar(0.35 + gScale * 0.65);
        gimbalOuterRef.current.rotation.set(
          unfold * 0.98 + p * 0.65,
          p * 1.45,
          unfold * 0.24,
        );
        const m = gimbalOuterRef.current.material as THREE.MeshStandardMaterial;
        m.emissive.copy(primaryCol);
        m.emissiveIntensity = 0.26 + pipe.shadeMix * 0.22;
      }
    }
    if (gimbalMidRef.current) {
      gimbalMidRef.current.visible = pipe.gyroScale > 0.01;
      if (gimbalMidRef.current.visible) {
        gimbalMidRef.current.scale.setScalar(0.3 + gScale * 0.7);
        gimbalMidRef.current.rotation.set(
          -unfold * 1.08 - p * 0.55,
          -p * 1.2,
          unfold * 0.52,
        );
        const m = gimbalMidRef.current.material as THREE.MeshStandardMaterial;
        m.emissive.copy(secondaryCol);
        m.emissiveIntensity = 0.22 + pipe.shadeMix * 0.25;
      }
    }
    if (gimbalInnerRef.current) {
      gimbalInnerRef.current.visible = pipe.gyroScale > 0.01;
      if (gimbalInnerRef.current.visible) {
        gimbalInnerRef.current.scale.setScalar(0.4 + gScale * 0.6);
        gimbalInnerRef.current.rotation.set(
          unfold * 1.48,
          p * 2.1,
          -unfold * 0.45 - p * 0.5,
        );
        const m = gimbalInnerRef.current.material as THREE.MeshStandardMaterial;
        m.emissive.copy(primaryCol);
        m.emissiveIntensity = 0.3;
      }
    }

    // 6. Chapter 3 Equatorial 3D Scan Halo
    if (scanHaloRef.current) {
      const scanVis = p >= 0.44 && p <= 0.7;
      scanHaloRef.current.visible = scanVis;
      if (scanVis) {
        scanHaloRef.current.position.set(0, pipe.scanHaloY, 0);
        const radiusPulse = 1 + (1 - Math.min(1, Math.abs(pipe.scanHaloY) / 2.15)) * 0.2;
        scanHaloRef.current.scale.set(radiusPulse, radiusPulse, 1);
      }
    }

    // 7. Chapter 5 Radial VSync Shockwave Halo
    if (vsyncRingRef.current) {
      const ringVis = p > 0.9 && p < 0.995;
      vsyncRingRef.current.visible = ringVis;
      if (ringVis) {
        const s = 0.88 + pipe.vsyncWipe * 1.65;
        vsyncRingRef.current.scale.set(s, s, 1);
        (vsyncRingRef.current.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(pipe.vsyncWipe * Math.PI) * 0.85;
      }
    }
  });

  // Chapter 5 direct 3D drag-to-orbit pointer handlers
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
      {/* 1. Sculpted 20-Shard 45°-Beveled Crystal Shell (.glb + PBR MeshPhysicalMaterial) */}
      <mesh
        ref={shardsMeshRef}
        geometry={geometries.shards}
        material={crystalMaterial}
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

      {/* 2. Sculpted 64-Facet Brilliant-Cut Inner Diamond Core (.glb) + Internal Glow Light */}
      <mesh ref={coreMeshRef} geometry={geometries.core} visible={false}>
        <meshPhysicalMaterial
          color="#162238"
          emissive="#ff9e00"
          emissiveIntensity={0.6}
          metalness={0.22}
          roughness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.03}
          iridescence={1.0}
          envMapIntensity={3.0}
        />
      </mesh>
      <pointLight ref={coreLightRef} position={[0, 0, 0]} intensity={0} distance={5.8} decay={2} />

      {/* 3. 30 Sculpted Volumetric 3D Collared HexStrut Exoskeleton Rods (.glb) */}
      <instancedMesh
        ref={strutsRef}
        args={[geometries.strut, undefined, ico.edges.length]}
        frustumCulled={false}
        visible={false}
      >
        <meshStandardMaterial
          color="#0e1828"
          emissive="#00f0ff"
          emissiveIntensity={0.65}
          metalness={0.92}
          roughness={0.16}
          envMapIntensity={2.2}
        />
      </instancedMesh>

      {/* 4. 12 Sculpted 24-Facet Stellated Vertex Sockets (.glb) */}
      <instancedMesh
        ref={socketsRef}
        args={[geometries.socket, undefined, 12]}
        frustumCulled={false}
        onPointerOver={(e) => {
          if (typeof e.instanceId === 'number') {
            e.stopPropagation();
            setCursorLink('vertex', e.instanceId, `[socket ${e.instanceId}]`);
          }
        }}
        onPointerOut={() => {
          if (cursorLinkTarget.kind === 'vertex') clearCursorLink();
        }}
      >
        <meshStandardMaterial
          color="#d8ecff"
          metalness={0.92}
          roughness={0.14}
          envMapIntensity={2.3}
        />
      </instancedMesh>

      {/* 12 Spinning Precision Coordinate Target Rings */}
      <instancedMesh
        ref={socketRingsRef}
        args={[undefined, undefined, 12]}
        frustumCulled={false}
      >
        <ringGeometry args={[1.65, 2.05, 24]} />
        <meshBasicMaterial
          color="#00f0ff"
          side={THREE.DoubleSide}
          transparent
          opacity={0.68}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 5. Three Sculpted 3D Toothed Machined Astrolabe Gimbal Rings (.glb) */}
      <mesh ref={gimbalOuterRef} geometry={geometries.gimbalOuter} visible={false}>
        <meshStandardMaterial
          color="#0c1424"
          emissive="#00f0ff"
          emissiveIntensity={0.28}
          metalness={0.92}
          roughness={0.18}
          envMapIntensity={2.2}
        />
      </mesh>
      <mesh ref={gimbalMidRef} geometry={geometries.gimbalMid} visible={false}>
        <meshStandardMaterial
          color="#17141f"
          emissive="#ff9e00"
          emissiveIntensity={0.24}
          metalness={0.92}
          roughness={0.18}
          envMapIntensity={2.2}
        />
      </mesh>
      <mesh ref={gimbalInnerRef} geometry={geometries.gimbalInner} visible={false}>
        <meshStandardMaterial
          color="#0d1728"
          emissive="#00f0ff"
          emissiveIntensity={0.3}
          metalness={0.9}
          roughness={0.16}
          envMapIntensity={2.1}
        />
      </mesh>

      {/* 6. Chapter 3 Equatorial 3D Scan Halo */}
      <mesh ref={scanHaloRef} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[1.76, 1.92, 64]} />
        <meshBasicMaterial
          color="#ff3366"
          side={THREE.DoubleSide}
          transparent
          opacity={0.84}
          toneMapped={false}
        />
      </mesh>

      {/* 7. Chapter 5 Radial VSync Shockwave Halo */}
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
