import { useFrame } from '@react-three/fiber';
import { Bloom, ChromaticAberration, EffectComposer } from '@react-three/postprocessing';
import type { BloomEffect, ChromaticAberrationEffect } from 'postprocessing';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { sceneState, subscribeSettings, uiSettings } from '../engine/sceneState';

const INITIAL_OFFSET = new THREE.Vector2(0, 0);

export function PostFxRig() {
  const [enabled, setEnabled] = useState(
    () => uiSettings.postFxEnabled && !uiSettings.reducedMotion,
  );
  const bloomRef = useRef<BloomEffect>(null);
  const aberrationRef = useRef<ChromaticAberrationEffect>(null);

  useEffect(() => {
    return subscribeSettings(() => {
      setEnabled(uiSettings.postFxEnabled && !uiSettings.reducedMotion);
    });
  }, []);

  useFrame(() => {
    if (bloomRef.current) {
      bloomRef.current.intensity = sceneState.pipeline.bloomIntensity;
    }
    if (aberrationRef.current) {
      const ab = sceneState.pipeline.aberrationOffset;
      aberrationRef.current.offset.set(ab, ab * 0.65);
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
        luminanceThreshold={0.52}
        intensity={0.85}
      />
      <ChromaticAberration
        ref={aberrationRef}
        offset={INITIAL_OFFSET}
        radialModulation={false}
        modulationOffset={0.15}
      />
    </EffectComposer>
  );
}
