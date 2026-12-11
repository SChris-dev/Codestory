import { Canvas } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { SpatialIdeManager } from '../ide/SpatialIdeManager';
import { CameraRig } from './CameraRig';
import { DirectionalLightRig } from './DirectionalLightRig';
import { HeroIcosahedron } from './HeroIcosahedron';
import { PostFxRig } from './PostFxRig';
import styles from './StageCanvas.module.css';
import { VboMemoryCorridor } from './VboMemoryCorridor';
import { VoidGridEnvironment } from './VoidGridEnvironment';

export function StageCanvas() {
  const htmlPortalRef = useRef<HTMLDivElement | null>(null);
  const [tabHidden, setTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  return (
    <div className={styles.stageWrapper}>
      <Canvas
        dpr={[1, 1.75]}
        frameloop={tabHidden ? 'never' : 'always'}
        camera={{ fov: 45, near: 0.1, far: 120, position: [0, 0.5, 12.6] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: true,
        }}
      >
        <color attach="background" args={['#05060a']} />
        <fog attach="fog" args={['#05060a', 14, 34]} />

        <CameraRig />
        <VoidGridEnvironment />
        <VboMemoryCorridor />
        <HeroIcosahedron />
        <DirectionalLightRig />
        <SpatialIdeManager portalRef={htmlPortalRef} />
        <PostFxRig />
      </Canvas>

      {/* External DOM portal required by R3F 9.8 + Drei 10.7 + React 19 <Html> */}
      <div ref={htmlPortalRef} className={styles.spatialPortal} />
    </div>
  );
}
