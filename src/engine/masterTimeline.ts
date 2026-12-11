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

function bell(start: number, end: number, x: number): number {
  if (x <= start || x >= end) return 0;
  const t = (x - start) / (end - start);
  return Math.sin(t * Math.PI);
}

/**
 * Piecewise continuous blend keeping strictly non-zero slopes across every scroll interval.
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
      const s = localT * localT * localT * (localT * (localT * 6 - 15) + 10);
      const eased = localT * 0.5 + s * 0.5;
      return lerp(v0, v1, eased);
    }
  }
  return last[1];
}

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

// v4.0 Intentional 5-Shot Motion-Design Camera Arc (425° continuous orbit, clean banking, zero upside-down flips)
const CAM_YAW_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -24 * DEG],
  [0.1, 10 * DEG],
  [0.2, 48 * DEG],
  [0.32, 102 * DEG],
  [0.45, 160 * DEG],
  [0.58, 222 * DEG],
  [0.7, 285 * DEG],
  [0.8, 342 * DEG],
  [0.9, 392 * DEG],
  [1.0, 425 * DEG],
];

const CAM_PITCH_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 14 * DEG],
  [0.1, -6 * DEG],
  [0.2, -16 * DEG],
  [0.32, -20 * DEG],
  [0.45, 18 * DEG],
  [0.58, 34 * DEG],
  [0.7, 12 * DEG],
  [0.8, -12 * DEG],
  [0.9, 18 * DEG],
  [1.0, 13 * DEG],
];

const CAM_DIST_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 3.3],
  [0.1, 4.8],
  [0.2, 5.6],
  [0.32, 4.9],
  [0.45, 5.8],
  [0.58, 6.3],
  [0.7, 4.6],
  [0.8, 3.7],
  [0.9, 5.5],
  [1.0, 4.85],
];

const CAM_BASE_ROLL_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -3 * DEG],
  [0.2, 6 * DEG],
  [0.45, -7 * DEG],
  [0.7, 8 * DEG],
  [0.82, -6 * DEG],
  [0.92, 3 * DEG],
  [1.0, 0],
];

interface CutWindow {
  actIndex: 0 | 1 | 2 | 3 | 4;
  start: number;
  end: number;
}

const CUT_WINDOWS: readonly CutWindow[] = [
  { actIndex: 1, start: 0.175, end: 0.23 },
  { actIndex: 2, start: 0.425, end: 0.48 },
  { actIndex: 3, start: 0.675, end: 0.735 },
  { actIndex: 4, start: 0.88, end: 0.93 },
];

const CARD_SIDE = [-1, 1, -1, 1, -1] as const;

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
 * Pure deterministic evaluator: identical frame scrolling down or up for any p in [0, 1].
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

  const act1T = clamp01(p / 0.2);
  const act2T = clamp01((p - 0.2) / 0.25);
  const act3T = clamp01((p - 0.45) / 0.25);
  const act4T = clamp01((p - 0.7) / 0.2);
  const act5T = clamp01((p - 0.9) / 0.1);

  const actLocalT =
    actIndex === 0
      ? act1T
      : actIndex === 1
        ? act2T
        : actIndex === 2
          ? act3T
          : actIndex === 3
            ? act4T
            : act5T;

  target.cinematography.caretCharProgress = Math.min(1, actLocalT / 0.82);

  // Smooth side swap & kinetic diamond pulse across act cuts
  let cardSide: number = CARD_SIDE[actIndex];
  let cutBell = 0;
  for (let i = 0; i < CUT_WINDOWS.length; i += 1) {
    const win = CUT_WINDOWS[i];
    if (p >= win.start && p <= win.end) {
      cardSide = lerp(
        CARD_SIDE[win.actIndex - 1],
        CARD_SIDE[win.actIndex],
        smoothstep(win.start, win.end, p),
      );
      cutBell = bell(win.start, win.end, p);
      break;
    }
  }
  target.cinematography.cutPulse = uiSettings.reducedMotion ? 0 : cutBell;

  // Camera continuous flight
  const dist = sampleTrack(p, CAM_DIST_KNOTS);
  const compact = uiSettings.isCompactViewport;

  target.camera.yaw = sampleTrack(p, CAM_YAW_KNOTS);
  target.camera.pitch = sampleTrack(p, CAM_PITCH_KNOTS);
  target.camera.roll = uiSettings.reducedMotion ? 0 : sampleTrack(p, CAM_BASE_ROLL_KNOTS);
  target.camera.distance = dist;
  target.camera.fov = 42;
  target.camera.framing = compact ? 0 : cardSide * 0.17 * dist;
  target.camera.lookAtX = 0;
  target.camera.lookAtY = compact ? -1.1 : Math.sin(p * Math.PI * 2) * 0.1;
  target.camera.lookAtZ = 0;

  // 5-Stage 3D Motion-Design Diamond Pipeline
  target.pipeline.pointExpand = 0.22 + 0.78 * smoothstep(0.0, 0.18, p);
  target.pipeline.edgeDraw = smoothstep(0.19, 0.43, p);
  target.pipeline.gyroScale = smoothstep(0.21, 0.42, p);
  target.pipeline.faceAssemble = smoothstep(0.45, 0.69, p);
  target.pipeline.scanHaloY = lerp(2.1, -2.1, smoothstep(0.45, 0.69, p));
  target.pipeline.coreGlow = smoothstep(0.69, 0.88, p);
  target.pipeline.lightAzimuth = lerp(-Math.PI * 0.6, Math.PI * 0.6, act4T) + act5T * 0.35;
  target.pipeline.lightElevation = lerp(0.28, 0.62, act4T);
  target.pipeline.shadeMix = smoothstep(0.68, 0.89, p);
  target.pipeline.vsyncWipe = smoothstep(0.9, 0.99, p);
  target.pipeline.bloomIntensity = lerp(0.65, 0.98, smoothstep(0.2, 0.95, p));

  // Single compact 3D floating StoryCard (camera-local coords, softly damped in SpatialIdePane)
  const cardHide = Math.min(1, cutBell * 1.35);
  writePose(
    target.panes.storyCard,
    cardSide * 2.25,
    0.06 + Math.sin(p * Math.PI * 4) * 0.06,
    -5.8 - cutBell * 1.1,
    0.03 + Math.sin(p * Math.PI * 3) * 0.025,
    -cardSide * 0.24 + cutBell * 0.65,
    Math.sin(p * Math.PI * 4) * 0.012,
    0.72,
    1 - cardHide,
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
    duration: 1.0,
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
          scrub: reducedMotion ? true : 0.45,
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
