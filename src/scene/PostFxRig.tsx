import { useFrame } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { BloomEffect } from 'postprocessing';
import { useEffect, useRef, useState } from 'react';
import { sceneState, subscribeSettings, uiSettings } from '../engine/sceneState';

export function PostFxRig() {
  const [enabled, setEnabled] = useState(
    () => uiSettings.postFxEnabled && !uiSettings.reducedMotion,
  );
  const bloomRef = useRef<BloomEffect>(null);

  useEffect(() => {
    return subscribeSettings(() => {
      setEnabled(uiSettings.postFxEnabled && !uiSettings.reducedMotion);
    });
  }, []);

  useFrame(() => {
    if (bloomRef.current) {
      bloomRef.current.intensity = sceneState.pipeline.bloomIntensity;
    }
  });

  if (!enabled) {
    return null;
  }

  return (
    <EffectComposer multisampling={4}>
      <Bloom
        ref={bloomRef}
        mipmapBlur
        luminanceThreshold={0.72}
        levels={5}
        intensity={0.72}
      />
      <Vignette offset={0.3} darkness={0.62} />
    </EffectComposer>
  );
}
