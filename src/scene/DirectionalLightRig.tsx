import { Line } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { interactiveUniforms, liveMatricesRef, sceneState } from '../engine/sceneState';

const LIGHT_RADIUS = 3.6;

export function DirectionalLightRig() {
  const rigRef = useRef<THREE.Group>(null);
  const emitterRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const rig = rigRef.current;
    const emitter = emitterRef.current;
    if (!rig || !emitter) return;

    const p = sceneState.progress;
    const vis = p < 0.66 ? 0 : Math.min(1, (p - 0.66) / 0.08);
    rig.visible = vis > 0.01;
    if (!rig.visible) return;

    const az = sceneState.pipeline.lightAzimuth + interactiveUniforms.lightAngleOffset;
    const el = sceneState.pipeline.lightElevation;
    const lx = Math.sin(az) * Math.cos(el) * LIGHT_RADIUS;
    const ly = Math.sin(el) * LIGHT_RADIUS;
    const lz = Math.cos(az) * Math.cos(el) * LIGHT_RADIUS;

    rig.position.set(liveMatricesRef.heroWorldPos[0], liveMatricesRef.heroWorldPos[1], 0);
    emitter.position.set(lx, ly, lz);
    emitter.lookAt(rig.position);
    emitter.scale.setScalar(vis);
  });

  return (
    <group ref={rigRef} visible={false}>
      <group ref={emitterRef}>
        <mesh>
          <octahedronGeometry args={[0.14, 0]} />
          <meshBasicMaterial color="#ff9e00" toneMapped={false} />
        </mesh>
        <mesh rotation={[0, 0, 0]}>
          <ringGeometry args={[0.22, 0.27, 24]} />
          <meshBasicMaterial
            color="#00f0ff"
            side={THREE.DoubleSide}
            transparent
            opacity={0.85}
            toneMapped={false}
          />
        </mesh>
        <Line
          points={[
            [0, 0, 0],
            [0, 0, LIGHT_RADIUS - 1.75],
          ]}
          color="#ff9e00"
          lineWidth={1.2}
          transparent
          opacity={0.45}
          dashed
          dashSize={0.18}
          gapSize={0.12}
        />
      </group>
    </group>
  );
}
