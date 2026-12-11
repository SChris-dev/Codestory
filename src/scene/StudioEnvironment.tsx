import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface SoftboxDef {
  pos: [number, number, number];
  size: [number, number];
  color: string;
  intensity: number;
}

const STUDIO_SOFTBOXES: readonly SoftboxDef[] = [
  { pos: [-7, 4.5, 6], size: [6.5, 3.2], color: '#00f0ff', intensity: 7.5 },
  { pos: [7.5, -1.8, -5], size: [6.0, 3.0], color: '#ff9e00', intensity: 7.0 },
  { pos: [0, 8.5, 2], size: [8.5, 1.6], color: '#ffffff', intensity: 8.5 },
  { pos: [0, -7, 3.5], size: [7.0, 4.0], color: '#4f46e5', intensity: 3.6 },
  { pos: [-5, -2.5, -7], size: [5.5, 2.8], color: '#10f5a0', intensity: 4.2 },
  { pos: [5.5, 5.5, 5], size: [3.2, 6.2], color: '#e0f7ff', intensity: 5.5 },
];

/**
 * Bakes a high-contrast neon-cyber studio cubemap once via PMREMGenerator
 * and attaches it declaratively to scene.environment (0.00 ms per-frame cost).
 */
export function StudioEnvironment() {
  const gl = useThree((s) => s.gl);

  const envRT = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#04060d');

    const disposables: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
    for (let i = 0; i < STUDIO_SOFTBOXES.length; i += 1) {
      const box = STUDIO_SOFTBOXES[i];
      const geo = new THREE.PlaneGeometry(box.size[0], box.size[1]);
      const col = new THREE.Color(box.color).multiplyScalar(box.intensity);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(box.pos[0], box.pos[1], box.pos[2]);
      mesh.lookAt(0, 0, 0);
      envScene.add(mesh);
      disposables.push({ geo, mat });
    }

    const rt = pmrem.fromScene(envScene, 0.035);

    for (let i = 0; i < disposables.length; i += 1) {
      disposables[i].geo.dispose();
      disposables[i].mat.dispose();
    }
    pmrem.dispose();

    return rt;
  }, [gl]);

  useEffect(() => {
    return () => {
      envRT.dispose();
    };
  }, [envRT]);

  return (
    <>
      <primitive object={envRT.texture} attach="environment" />
      <ambientLight intensity={0.32} color="#9ec5ff" />
      <directionalLight position={[-5, 6, 5]} intensity={1.85} color="#ccf7ff" />
      <directionalLight position={[6, -3, -4]} intensity={1.45} color="#ffb340" />
    </>
  );
}
