import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { interactiveUniforms, liveMatricesRef, sceneState } from '../engine/sceneState';

const LIGHT_RADIUS = 3.6;

export function DirectionalLightRig() {
  const rigRef = useRef<THREE.Group>(null);
  const emitterRef = useRef<THREE.Group>(null);

  // Lightweight native THREE.Line beam (zero Line2/LineMaterial per-frame overhead)
  const beamLine = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, LIGHT_RADIUS - 1.75),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color: '#ff9e00',
      transparent: true,
      opacity: 0.42,
      toneMapped: false,
    });
    return new THREE.Line(geo, mat);
  }, []);

  useEffect(() => {
    return () => {
      beamLine.geometry.dispose();
      (beamLine.material as THREE.Material).dispose();
    };
  }, [beamLine]);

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
        <mesh>
          <ringGeometry args={[0.22, 0.27, 24]} />
          <meshBasicMaterial
            color="#00f0ff"
            side={THREE.DoubleSide}
            transparent
            opacity={0.85}
            toneMapped={false}
          />
        </mesh>
        <primitive object={beamLine} />
      </group>
    </group>
  );
}
