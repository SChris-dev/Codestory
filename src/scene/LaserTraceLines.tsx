import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { cursorLinkTarget, liveMatricesRef } from '../engine/sceneState';
import { getIcosahedronData } from '../lib/ieee754';

const SEGMENTS = 32;
const scratchStart = new THREE.Vector3();
const scratchEnd = new THREE.Vector3();
const scratchMid = new THREE.Vector3();
const scratchPt = new THREE.Vector3();
const scratchMat = new THREE.Matrix4();

export function LaserTraceLines() {
  const ico = useMemo(() => getIcosahedronData(1.65), []);
  const lineRef = useRef<THREE.Line>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((SEGMENTS + 1) * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#ff9e00',
      transparent: true,
      opacity: 0.92,
      toneMapped: false,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    line.visible = false;
    return line;
  }, []);

  useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      (lineObj.material as THREE.Material).dispose();
    };
  }, [lineObj]);

  useFrame((state) => {
    const ring = ringRef.current;
    const kind = cursorLinkTarget.kind;
    const active =
      kind === 'vertex' ||
      kind === 'matrix-axis' ||
      kind === 'triangle' ||
      kind === 'shader-term';

    lineObj.visible = active;
    if (ring) ring.visible = active;
    if (!active) return;

    scratchStart.set(
      cursorLinkTarget.worldOrigin[0],
      cursorLinkTarget.worldOrigin[1],
      cursorLinkTarget.worldOrigin[2],
    );

    const hx = liveMatricesRef.heroWorldPos[0];
    const hy = liveMatricesRef.heroWorldPos[1];
    const hz = liveMatricesRef.heroWorldPos[2];

    if (kind === 'vertex' && cursorLinkTarget.index >= 0 && cursorLinkTarget.index < 12) {
      const i3 = cursorLinkTarget.index * 3;
      scratchEnd.set(
        liveMatricesRef.deformedVertices[i3],
        liveMatricesRef.deformedVertices[i3 + 1],
        liveMatricesRef.deformedVertices[i3 + 2],
      );
      (lineObj.material as THREE.LineBasicMaterial).color.set('#ff9e00');
    } else if (kind === 'matrix-axis') {
      scratchMat.fromArray(liveMatricesRef.modelElements);
      const axisIdx = cursorLinkTarget.index;
      scratchEnd.set(
        axisIdx === 0 ? 2.1 : 0,
        axisIdx === 1 ? 2.1 : 0,
        axisIdx === 2 ? 2.1 : 0,
      );
      scratchEnd.applyMatrix4(scratchMat);
      (lineObj.material as THREE.LineBasicMaterial).color.set(
        axisIdx === 0 ? '#00f0ff' : axisIdx === 1 ? '#ff9e00' : '#ff3366',
      );
    } else if (kind === 'triangle' && cursorLinkTarget.index >= 0 && cursorLinkTarget.index < ico.faces.length) {
      const face = ico.faces[cursorLinkTarget.index];
      scratchMat.fromArray(liveMatricesRef.modelElements);
      scratchEnd.set(face.center[0], face.center[1], face.center[2]).applyMatrix4(scratchMat);
      (lineObj.material as THREE.LineBasicMaterial).color.set('#ff3366');
    } else {
      scratchEnd.set(hx, hy, hz);
      (lineObj.material as THREE.LineBasicMaterial).color.set(
        cursorLinkTarget.index === 2 ? '#ff9e00' : '#00f0ff',
      );
    }

    // Elevated quadratic Bezier midpoint arching cleanly in 3D space
    scratchMid
      .addVectors(scratchStart, scratchEnd)
      .multiplyScalar(0.5)
      .add(scratchPt.set(0, 0.55, 0.75));

    const posAttr = lineObj.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i <= SEGMENTS; i += 1) {
      const t = i / SEGMENTS;
      const inv = 1 - t;
      const x = inv * inv * scratchStart.x + 2 * inv * t * scratchMid.x + t * t * scratchEnd.x;
      const y = inv * inv * scratchStart.y + 2 * inv * t * scratchMid.y + t * t * scratchEnd.y;
      const z = inv * inv * scratchStart.z + 2 * inv * t * scratchMid.z + t * t * scratchEnd.z;
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    posAttr.needsUpdate = true;

    if (ring) {
      ring.position.copy(scratchEnd);
      ring.lookAt(state.camera.position);
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 7) * 0.16;
      ring.scale.setScalar(pulse);
    }
  });

  return (
    <group>
      <primitive ref={lineRef} object={lineObj} />
      <mesh ref={ringRef} visible={false}>
        <ringGeometry args={[0.16, 0.22, 24]} />
        <meshBasicMaterial
          color="#ff9e00"
          side={THREE.DoubleSide}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
