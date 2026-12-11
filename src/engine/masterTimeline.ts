import type { RefObject } from 'react';
import { useEffect } from 'react';
import { CYBER_EASE, gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { ACT_SPECS } from './narrativeData';
import {
  ACT_IDS,
  notifyActIfChanged,
  pointerState,
  sceneState,
  type SceneState,
  type SpatialPanePose,
  uiSettings,
  updateUiSettings,
  VIM_MODES,
} from './sceneState';

const DEG = Math.PI / 180;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Piecewise linear with slight smooth blend at knots so slopes are NEVER zero mid-act.
 */
function sampleTrack(p: number, knots: readonly (readonly [number, number])[]): number {
  if (p <= knots[0][0]) return knots[0][1];
  const last = knots[knots.length - 1];
  if (p >= last[0]) return last[1];

  for (let i = 0; i < knots.length - 1; i += 1) {
    const [p0, v0] = knots[i];
    const [p1, v1] = knots[i + 1];
    if (p >= p0 && p <= p1) {
      const localT = (p - p0) / (p1 - p0);
      // 70% linear + 30% smoothstep keeps continuous non-zero velocity everywhere while softening corners
      const eased = localT * 0.7 + localT * localT * (3 - 2 * localT) * 0.3;
      return lerp(v0, v1, eased);
    }
  }
  return last[1];
}

// Piecewise exact millisecond clock (0.00 -> 3.40 -> 7.80 -> 12.10 -> 15.80 -> 16.67)
const CLOCK_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 0.0],
  [0.2, 3.4],
  [0.45, 7.8],
  [0.7, 12.1],
  [0.9, 15.8],
  [1.0, 16.67],
];

function computeFrameMs(p: number): number {
  const clamped = clamp01(p);
  for (let i = 0; i < CLOCK_KNOTS.length - 1; i += 1) {
    const [p0, m0] = CLOCK_KNOTS[i];
    const [p1, m1] = CLOCK_KNOTS[i + 1];
    if (clamped >= p0 && clamped <= p1) {
      return lerp(m0, m1, (clamped - p0) / (p1 - p0));
    }
  }
  return 16.67;
}

// Continuous multi-axis camera flight knots — every interval moves cleanly with zero dead plateaus
const CAM_YAW_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -8 * DEG],
  [0.1, 1 * DEG],
  [0.2, 10 * DEG],
  [0.32, 29 * DEG],
  [0.45, 48 * DEG],
  [0.57, 32 * DEG],
  [0.7, 16 * DEG],
  [0.8, 29 * DEG],
  [0.9, 42 * DEG],
  [1.0, 30 * DEG],
];

const CAM_PITCH_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 4 * DEG],
  [0.1, -1 * DEG],
  [0.2, -6 * DEG],
  [0.32, 9 * DEG],
  [0.45, 24 * DEG],
  [0.57, 16 * DEG],
  [0.7, 9 * DEG],
  [0.8, 22 * DEG],
  [0.9, 34 * DEG],
  [1.0, 18 * DEG],
];

const CAM_ROLL_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 0],
  [0.2, 2.2 * DEG],
  [0.45, -2.8 * DEG],
  [0.7, 1.6 * DEG],
  [0.9, -0.8 * DEG],
  [1.0, 0],
];

const CAM_DIST_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 12.6],
  [0.1, 9.8],
  [0.2, 7.6],
  [0.32, 7.1],
  [0.45, 6.7],
  [0.57, 6.1],
  [0.7, 5.9],
  [0.8, 6.5],
  [0.9, 6.9],
  [1.0, 6.1],
];

function writePose(
  out: SpatialPanePose,
  x: number,
  y: number,
  z: number,
  rotX: number,
  rotY: number,
  rotZ: number,
  scale: number,
  opacity: number,
): void {
  out.x = x;
  out.y = y;
  out.z = z;
  out.rotX = rotX;
  out.rotY = rotY;
  out.rotZ = rotZ;
  out.scale = scale;
  out.opacity = opacity;
}

/**
 * Pure deterministic evaluator: identical output scrolling down or scrolling up for any p in [0, 1].
 */
export function evaluateSceneAtProgress(rawP: number, target: SceneState = sceneState): SceneState {
  const p = clamp01(rawP);
  target.progress = p;

  let actIndex: 0 | 1 | 2 | 3 | 4 = 0;
  if (p >= 0.9) actIndex = 4;
  else if (p >= 0.7) actIndex = 3;
  else if (p >= 0.45) actIndex = 2;
  else if (p >= 0.2) actIndex = 1;
  else actIndex = 0;

  target.actIndex = actIndex;
  target.actId = ACT_IDS[actIndex];
  target.vimMode = VIM_MODES[actIndex];
  target.frameMs = computeFrameMs(p);

  // Camera continuous flight
  target.camera.yaw = sampleTrack(p, CAM_YAW_KNOTS);
  target.camera.pitch = sampleTrack(p, CAM_PITCH_KNOTS);
  target.camera.roll = uiSettings.reducedMotion ? 0 : sampleTrack(p, CAM_ROLL_KNOTS);
  target.camera.distance = sampleTrack(p, CAM_DIST_KNOTS);
  target.camera.fov = 45;
  // Subtle continuous lookAt shift framing the 3D icosahedron right-of-center on desktop
  target.camera.lookAtX = uiSettings.isCompactViewport ? 0 : lerp(-0.55, -0.35, p);
  target.camera.lookAtY = uiSettings.isCompactViewport ? -0.45 : Math.sin(p * Math.PI * 2) * 0.14;
  target.camera.lookAtZ = 0;

  // Pipeline continuous transforms across p in [0, 1]
  const act1T = clamp01(p / 0.2);
  const act2T = clamp01((p - 0.2) / 0.25);
  const act3T = clamp01((p - 0.45) / 0.25);
  const act4T = clamp01((p - 0.7) / 0.2);
  const act5T = clamp01((p - 0.9) / 0.1);

  target.pipeline.corridorSpreadZ =
    p < 0.2 ? smoothstep(0.0, 0.2, p) : 1 - smoothstep(0.2, 0.34, p);
  target.pipeline.vertexCollapse = smoothstep(0.16, 0.38, p);
  target.pipeline.wireframeMorph = smoothstep(0.2, 0.44, p);
  target.pipeline.matrixOrbitAngle = p * Math.PI * 3.4;
  target.pipeline.rasterScanPos = lerp(-1.25, 1.25, act3T);
  target.pipeline.voxelExtrusion =
    p < 0.45
      ? 0
      : p < 0.7
        ? smoothstep(0.45, 0.68, p)
        : p < 0.9
          ? 1.0
          : 1.0 - smoothstep(0.9, 0.99, p);
  target.pipeline.pixelGridSize =
    p < 0.45
      ? 48
      : p < 0.7
        ? lerp(48, 24, act3T)
        : p < 0.9
          ? lerp(24, 16, act4T)
          : lerp(16, 1, smoothstep(0.9, 0.985, p));

  // Stepping GLSL execution line across Act II (1..18) and Act IV (1..26)
  target.pipeline.activeShaderLine =
    p < 0.45
      ? Math.max(1, Math.min(18, Math.floor(1 + act2T * 17)))
      : Math.max(1, Math.min(26, Math.floor(1 + act4T * 25)));

  target.pipeline.lightAzimuth = lerp(-Math.PI * 0.52, Math.PI * 0.52, act4T) + act5T * 0.35;
  target.pipeline.lightElevation = lerp(0.32, 0.68, act4T);
  target.pipeline.shadeMix = smoothstep(0.68, 0.9, p);
  target.pipeline.vsyncWipe = smoothstep(0.9, 0.995, p);
  target.pipeline.bloomIntensity = lerp(0.65, 1.15, smoothstep(0.2, 0.95, p));

  // Spatial 3D IDE Panes — continuously glide & orbit during scroll with zero pauses!
  const compact = uiSettings.isCompactViewport;

  // 1. HexBufferSplit (Act I primary, glides smoothly left/forward off-stage into Act II)
  const hexVis = 1 - smoothstep(0.18, 0.27, p);
  writePose(
    target.panes.hexBuffer,
    compact ? 0 : lerp(-2.75, -3.45, act1T) - smoothstep(0.18, 0.27, p) * 1.4,
    compact ? -2.05 : lerp(0.55, 0.15, act1T),
    compact ? 0.8 : lerp(0.6, 1.35, act1T) + smoothstep(0.18, 0.27, p) * 0.9,
    lerp(0.06, -0.04, act1T),
    compact ? 0 : lerp(0.24, 0.36, act1T),
    lerp(-0.02, 0.02, act1T),
    compact ? 0.78 : lerp(0.95, 1.02, act1T),
    hexVis,
  );

  // 2. MatrixOrbitPanes (Act II — 3 live 4x4 panes orbiting cleanly around the wireframe)
  const matVis = smoothstep(0.17, 0.24, p) * (1 - smoothstep(0.43, 0.5, p));
  const mOrbit = act2T * 0.85;
  writePose(
    target.panes.modelMatrix,
    compact ? -1.15 : -2.95 + Math.cos(mOrbit) * 0.32,
    compact ? -1.85 : 1.38 + Math.sin(mOrbit * 1.4) * 0.22,
    compact ? 0.4 : 0.4 + Math.sin(mOrbit) * 0.75,
    0.08,
    compact ? 0.08 : 0.34 - mOrbit * 0.12,
    0,
    compact ? 0.62 : 0.82,
    matVis,
  );
  writePose(
    target.panes.viewMatrix,
    compact ? 0.0 : -3.25 + Math.sin(mOrbit) * 0.35,
    compact ? -2.2 : -0.15 + Math.cos(mOrbit * 1.2) * 0.22,
    compact ? 0.8 : 0.95 + Math.cos(mOrbit) * 0.65,
    0,
    compact ? 0 : 0.38 - mOrbit * 0.14,
    0,
    compact ? 0.62 : 0.82,
    matVis,
  );
  writePose(
    target.panes.projMatrix,
    compact ? 1.15 : -2.85 - Math.cos(mOrbit) * 0.28,
    compact ? -1.85 : -1.62 + Math.sin(mOrbit * 1.1) * 0.22,
    compact ? 0.4 : 0.35 - Math.sin(mOrbit) * 0.55,
    -0.08,
    compact ? -0.08 : 0.32 - mOrbit * 0.1,
    0,
    compact ? 0.62 : 0.82,
    matVis,
  );

  // 3. RasterWatchPane (Act III)
  const rastVis = smoothstep(0.42, 0.49, p) * (1 - smoothstep(0.68, 0.75, p));
  writePose(
    target.panes.rasterInspector,
    compact ? 0 : lerp(-2.95, -2.55, act3T),
    compact ? -2.0 : lerp(0.55, -0.25, act3T),
    compact ? 0.7 : lerp(-0.5, 1.15, act3T),
    lerp(0.09, -0.06, act3T),
    compact ? 0 : lerp(0.36, 0.22, act3T),
    0,
    compact ? 0.78 : 0.94,
    rastVis,
  );

  // 4. LiveShaderSplit (Active subtly in late Act II + hero split in Act IV & compact docked in Act V)
  const shaderVis =
    smoothstep(0.67, 0.74, p) * (1 - smoothstep(0.91, 0.97, p) * 0.22);
  writePose(
    target.panes.shaderEditor,
    compact ? 0 : lerp(-3.05, -2.75, act4T) - act5T * 0.2,
    compact ? -2.05 : lerp(0.45, -0.05, act4T) + act5T * 0.25,
    compact ? 0.7 : lerp(-0.4, 1.0, act4T) + act5T * 0.35,
    lerp(0.07, -0.04, act4T),
    compact ? 0 : lerp(0.38, 0.24, act4T),
    0,
    compact ? 0.76 : 0.94,
    shaderVis,
  );

  // 5. NarrativeTerminalPane (Always alive on an offset 3D arc — glides continuously across every act)
  const narrativeArcX = compact
    ? 0
    : lerp(-2.6, -2.4, p) + Math.sin(p * Math.PI * 5) * 0.28;
  const narrativeArcY = compact
    ? -0.95
    : p < 0.2
      ? lerp(-1.55, -1.75, act1T)
      : p < 0.45
        ? lerp(1.85, 1.55, act2T)
        : p < 0.7
          ? lerp(-1.62, -1.35, act3T)
          : p < 0.9
            ? lerp(-1.72, -1.52, act4T)
            : lerp(-1.45, -1.25, act5T);
  const narrativeArcZ = compact ? 1.15 : 1.35 + Math.cos(p * Math.PI * 4) * 0.35;

  writePose(
    target.panes.narrativeTerminal,
    narrativeArcX,
    narrativeArcY,
    narrativeArcZ,
    Math.sin(p * Math.PI * 4) * 0.05,
    compact ? 0 : 0.24 + Math.cos(p * Math.PI * 3) * 0.08,
    0,
    compact ? 0.8 : 0.92,
    1.0,
  );

  return target;
}

export function scrollToProgress(targetP: number): void {
  const clamped = clamp01(targetP);
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const targetY = clamped * maxScroll;

  if (uiSettings.reducedMotion) {
    window.scrollTo({ top: targetY, behavior: 'auto' });
    return;
  }

  gsap.to(window, {
    scrollTo: { y: targetY, autoKill: true },
    duration: 1.05,
    ease: CYBER_EASE,
  });
}

export function scrollToAct(actIndex: 0 | 1 | 2 | 3 | 4): void {
  const spec = ACT_SPECS[actIndex];
  scrollToProgress(spec.jumpProgress);
}

export function useMasterScrollEngine(
  trackRef: RefObject<HTMLDivElement | null>,
  frozenProgress: number | null,
  reducedMotion: boolean,
): void {
  // Sync viewport breakpoint & reducedMotion flags
  useEffect(() => {
    updateUiSettings({
      reducedMotion,
      postFxEnabled: !reducedMotion,
      tiltEnabled: !reducedMotion && frozenProgress === null,
    });
  }, [reducedMotion, frozenProgress]);

  useEffect(() => {
    const onResize = () => {
      updateUiSettings({ isCompactViewport: window.innerWidth < 1024 });
      ScrollTrigger.refresh();
    };
    const isCoarse = window.matchMedia('(pointer: coarse)').matches;
    pointerState.isTouch = isCoarse;
    pointerState.isFrozenMode = frozenProgress !== null;
    if (isCoarse) {
      updateUiSettings({ tiltEnabled: false });
    }

    const onPointerMove = (e: PointerEvent) => {
      if (pointerState.isFrozenMode || e.pointerType === 'touch') return;
      pointerState.clientX = e.clientX;
      pointerState.clientY = e.clientY;
      pointerState.ndcX = (e.clientX / window.innerWidth) * 2 - 1;
      pointerState.ndcY = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [frozenProgress]);

  // Master GSAP ScrollTrigger scrub timeline (native scroll, zero wheel hijack)
  useGSAP(
    () => {
      if (frozenProgress !== null) {
        evaluateSceneAtProgress(frozenProgress, sceneState);
        sceneState.rawScrollProgress = frozenProgress;
        sceneState.scrollVelocity = 0;
        notifyActIfChanged(sceneState.actIndex);
        return;
      }

      const track = trackRef.current;
      if (!track) return;

      // Initialize at current scroll ratio immediately
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const initialP = clamp01(window.scrollY / maxScroll);
      const proxy = { p: initialP };
      evaluateSceneAtProgress(initialP, sceneState);
      sceneState.rawScrollProgress = initialP;
      notifyActIfChanged(sceneState.actIndex);

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: track,
          start: 'top top',
          end: 'bottom bottom',
          scrub: reducedMotion ? true : 0.55,
          onUpdate: (self) => {
            sceneState.rawScrollProgress = self.progress;
            const rawVel = self.getVelocity() / 3200;
            const clampedVel = Math.max(-1, Math.min(1, rawVel));
            sceneState.scrollVelocity = reducedMotion ? 0 : clampedVel;
          },
        },
      });

      tl.to(proxy, {
        p: 1,
        ease: 'none',
        duration: 1,
        onUpdate: () => {
          evaluateSceneAtProgress(proxy.p, sceneState);
          notifyActIfChanged(sceneState.actIndex);
        },
      });

      // Refresh after fonts load so ScrollTrigger bounds stay exact
      void document.fonts.ready.then(() => {
        ScrollTrigger.refresh();
      });

      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    },
    { dependencies: [frozenProgress, reducedMotion] },
  );
}
