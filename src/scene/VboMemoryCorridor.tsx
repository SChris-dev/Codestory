import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { cursorLinkTarget, liveMatricesRef, sceneState } from '../engine/sceneState';
import { getIcosahedronData } from '../lib/ieee754';

const BYTES_PER_VERTEX = 12;
const TOTAL_CELLS = 12 * BYTES_PER_VERTEX; // 144 bytes (real VRAM footprint of 12 vec3 floats)

const scratchObj = new THREE.Object3D();
const scratchColor = new THREE.Color();
const cAmber = new THREE.Color('#ff9e00');
const cCyan = new THREE.Color('#00f0ff');
const cHot = new THREE.Color('#ffffff');

export function VboMemoryCorridor() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const ico = useMemo(() => getIcosahedronData(1.65), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < TOTAL_CELLS; i += 1) {
      mesh.setColorAt(i, i % 4 === 0 ? cAmber : cCyan);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const p = sceneState.progress;
    // Active throughout Act I and collapses cleanly during Act II (fades out after p = 0.44)
    const visibility = p < 0.36 ? 1 : Math.max(0, 1 - (p - 0.36) / 0.1);
    mesh.visible = visibility > 0.01;
    if (!mesh.visible) return;

    const spreadZ = sceneState.pipeline.corridorSpreadZ;
    const collapse = sceneState.pipeline.vertexCollapse;
    const heroX = liveMatricesRef.heroWorldPos[0];
    const heroY = liveMatricesRef.heroWorldPos[1];
    const hoveredVert = cursorLinkTarget.kind === 'vertex' ? cursorLinkTarget.index : -1;

    for (let v = 0; v < 12; v += 1) {
      const rec = ico.uniqueVertices[v];
      const isHovered = v === hoveredVert;

      const targetX = heroX + rec.x;
      const targetY = heroY + rec.y;
      const targetZ = rec.z;

      for (let b = 0; b < BYTES_PER_VERTEX; b += 1) {
        const idx = v * BYTES_PER_VERTEX + b;
        const laneX = heroX + rec.flatX + ((b % 4) - 1.5) * 0.18;
        const laneY = heroY + rec.flatY + (Math.floor(b / 4) - 1) * 0.12;
        const laneZ = rec.corridorZ * spreadZ * 1.45 - (b - 5.5) * 0.22 * spreadZ;

        const px = laneX + (targetX - laneX) * collapse;
        const py = laneY + (targetY - laneY) * collapse;
        const pz = laneZ + (targetZ - laneZ) * collapse;

        const baseScale = (1 - collapse * 0.72) * visibility * (isHovered ? 1.55 : 1);
        scratchObj.position.set(px, py, pz);
        scratchObj.rotation.set(
          collapse * 0.8 + b * 0.12,
          spreadZ * 0.65 + v * 0.2,
          0,
        );
        scratchObj.scale.set(
          0.11 * baseScale,
          0.06 * baseScale,
          (0.16 + spreadZ * 0.28) * baseScale,
        );
        scratchObj.updateMatrix();
        mesh.setMatrixAt(idx, scratchObj.matrix);

        if (isHovered) {
          scratchColor.copy(b % 2 === 0 ? cHot : cAmber);
        } else {
          scratchColor.copy(b % 4 === 0 ? cAmber : cCyan).multiplyScalar(0.55 + spreadZ * 0.45);
        }
        mesh.setColorAt(idx, scratchColor);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, TOTAL_CELLS]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial transparent opacity={0.78} toneMapped={false} />
    </instancedMesh>
  );
}
