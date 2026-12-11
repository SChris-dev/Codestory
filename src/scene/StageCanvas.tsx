import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import { SpatialIdeManager } from '../ide/SpatialIdeManager';
import { CameraRig } from './CameraRig';
import { DirectionalLightRig } from './DirectionalLightRig';
import { HeroIcosahedron } from './HeroIcosahedron';
import { PostFxRig } from './PostFxRig';
import styles from './StageCanvas.module.css';
import { VboMemoryCorridor } from './VboMemoryCorridor';
import { VoidGridEnvironment } from './VoidGridEnvironment';

export function StageCanvas() {
  const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null);
  const stablePortalRef = useMemo(() => ({ current: portalEl }), [portalEl]);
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
        {/* Only mount <Html> panes once the external DOM portal node is committed & immutable */}
        {portalEl !== null && <SpatialIdeManager portalRef={stablePortalRef} />}
        <PostFxRig />
      </Canvas>

      {/* External DOM portal required by R3F 9.8 + Drei 10.7 + React 19 <Html> */}
      <div ref={setPortalEl} className={styles.spatialPortal} />
    </div>
  );
}
