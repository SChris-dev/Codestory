import { Canvas, extend } from '@react-three/fiber';
import { Component, type ReactNode, Suspense, useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { SpatialIdeManager } from '../ide/SpatialIdeManager';
import { CameraRig } from './CameraRig';
import { DirectionalLightRig } from './DirectionalLightRig';
import { HeroIcosahedron } from './HeroIcosahedron';
import { PostFxRig } from './PostFxRig';
import styles from './StageCanvas.module.css';
import { StudioEnvironment } from './StudioEnvironment';
import { VoidGridEnvironment } from './VoidGridEnvironment';

// Belt-and-suspenders guard in R3F 9.8.2 catalogue for ThreeLine
extend({ ThreeLine: THREE.Line });

interface SubBoundaryProps {
  children: ReactNode;
}

interface SubBoundaryState {
  failed: boolean;
}

class CanvasSubBoundary extends Component<SubBoundaryProps, SubBoundaryState> {
  state: SubBoundaryState = { failed: false };

  static getDerivedStateFromError(): SubBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error): void {
    console.warn('Non-fatal 3D sub-layer disabled:', error);
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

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
        dpr={[1, 1.5]}
        frameloop={tabHidden ? 'never' : 'always'}
        camera={{ fov: 42, near: 0.1, far: 100, position: [0, 0.5, 6] }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: false,
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        <color attach="background" args={['#04060c']} />
        <fog attach="fog" args={['#04060c', 15, 36]} />

        <StudioEnvironment />
        <CameraRig />
        <VoidGridEnvironment />
        <Suspense fallback={null}>
          <HeroIcosahedron />
        </Suspense>
        <DirectionalLightRig />
        {/* Only mount <Html> panes once the external DOM portal node is committed & immutable */}
        {portalEl !== null && <SpatialIdeManager portalRef={stablePortalRef} />}
        <CanvasSubBoundary>
          <PostFxRig />
        </CanvasSubBoundary>
      </Canvas>

      {/* External DOM portal required by R3F 9.8 + Drei 10.7 + React 19 <Html> */}
      <div ref={setPortalEl} className={styles.spatialPortal} />
    </div>
  );
}
