import { useFrame } from '@react-three/fiber';
import {
  Bloom,
  ChromaticAberration,
  DepthOfField,
  EffectComposer,
  Scanline,
  Vignette,
} from '@react-three/postprocessing';
import {
  BlendFunction,
  type BloomEffect,
  type ChromaticAberrationEffect,
  type DepthOfFieldEffect,
  Effect,
  EffectAttribute,
  type ScanlineEffect,
} from 'postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { sceneState, subscribeSettings, uiSettings } from '../engine/sceneState';

const DATAMOSH_FRAG = /* glsl */ `
  uniform float uImpulse;
  uniform float uSeed;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    if (uImpulse < 0.002) {
      outputColor = inputColor;
      return;
    }

    // Quantized macro-blocks + horizontal scan-band tear (Reel 0:07 / 0:21 datamosh smear)
    vec2 blockGrid = floor(uv * vec2(26.0, 14.0));
    float rnd = hash12(blockGrid + floor(uSeed * 12.0));
    float bandMask = step(0.52, hash12(vec2(floor(uv.y * 22.0), floor(uSeed * 18.0))));

    float smearX = (rnd - 0.5) * 0.11 * uImpulse * (0.45 + bandMask);
    float smearY = (hash12(blockGrid.yx + 7.1) - 0.5) * 0.035 * uImpulse;

    vec2 baseUv = clamp(uv + vec2(smearX, smearY), vec2(0.001), vec2(0.999));
    float rgbSplit = 0.012 * uImpulse;

    float r = texture2D(inputBuffer, clamp(baseUv + vec2(rgbSplit, 0.0), 0.001, 0.999)).r;
    float g = texture2D(inputBuffer, baseUv).g;
    float b = texture2D(inputBuffer, clamp(baseUv - vec2(rgbSplit, 0.0), 0.001, 0.999)).b;

    outputColor = vec4(r, g, b, inputColor.a);
  }
`;

class DatamoshEffect extends Effect {
  constructor() {
    super('DatamoshEffect', DATAMOSH_FRAG, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform<number>>([
        ['uImpulse', new THREE.Uniform(0)],
        ['uSeed', new THREE.Uniform(0)],
      ]),
    });
  }
}

const INITIAL_OFFSET = new THREE.Vector2(0, 0);

export function PostFxRig() {
  const [enabled, setEnabled] = useState(
    () => uiSettings.postFxEnabled && !uiSettings.reducedMotion,
  );
  const dofRef = useRef<DepthOfFieldEffect>(null);
  const bloomRef = useRef<BloomEffect>(null);
  const aberrationRef = useRef<ChromaticAberrationEffect>(null);
  const scanlineRef = useRef<ScanlineEffect>(null);
  const datamoshRef = useRef<DatamoshEffect>(null);

  const datamoshEffect = useMemo(() => new DatamoshEffect(), []);

  useEffect(() => {
    return () => {
      datamoshEffect.dispose();
    };
  }, [datamoshEffect]);

  useEffect(() => {
    return subscribeSettings(() => {
      setEnabled(uiSettings.postFxEnabled && !uiSettings.reducedMotion);
    });
  }, []);

  useFrame(() => {
    const cine = sceneState.cinematography;

    if (dofRef.current) {
      dofRef.current.bokehScale = cine.dofBokehScale;
      dofRef.current.cocMaterial.focusDistance = cine.dofFocusDistance;
    }
    if (datamoshRef.current) {
      const uImp = datamoshRef.current.uniforms.get('uImpulse');
      const uSeed = datamoshRef.current.uniforms.get('uSeed');
      if (uImp) uImp.value = cine.effectiveDatamosh;
      if (uSeed) uSeed.value = sceneState.progress * 100;
    }
    if (bloomRef.current) {
      bloomRef.current.intensity = sceneState.pipeline.bloomIntensity;
    }
    if (aberrationRef.current) {
      const ab = sceneState.pipeline.aberrationOffset;
      aberrationRef.current.offset.set(ab, ab * 0.65);
    }
    if (scanlineRef.current) {
      scanlineRef.current.blendMode.opacity.value = cine.crtScanlineAlpha;
    }
  });

  if (!enabled) {
    return null;
  }

  return (
    <EffectComposer multisampling={4}>
      <DepthOfField ref={dofRef} focusDistance={4.5} focusRange={2.6} bokehScale={0} />
      <primitive ref={datamoshRef} object={datamoshEffect} />
      <Bloom ref={bloomRef} mipmapBlur luminanceThreshold={0.5} intensity={0.9} />
      <ChromaticAberration
        ref={aberrationRef}
        offset={INITIAL_OFFSET}
        radialModulation={false}
        modulationOffset={0.15}
      />
      <Scanline ref={scanlineRef} density={1.35} opacity={0.06} />
      <Vignette offset={0.28} darkness={0.7} />
    </EffectComposer>
  );
}
