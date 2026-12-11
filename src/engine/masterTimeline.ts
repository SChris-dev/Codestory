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

/** Smooth bell curve peaking at 1.0 in the center of [start, end], 0 outside. */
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

// v3 Diamond-Centered Orbital Choreography (780° yaw, extreme angles, macro-to-wide, dolly-zoom, banking + barrel roll)
const CAM_YAW_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -20 * DEG],
  [0.06, 25 * DEG],
  [0.12, 110 * DEG],
  [0.2, 180 * DEG],
  [0.28, 250 * DEG],
  [0.36, 320 * DEG],
  [0.45, 400 * DEG],
  [0.52, 430 * DEG],
  [0.6, 470 * DEG],
  [0.7, 540 * DEG],
  [0.78, 610 * DEG],
  [0.86, 680 * DEG],
  [0.9, 720 * DEG],
  [0.95, 765 * DEG],
  [1.0, 780 * DEG],
];

const CAM_PITCH_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 8 * DEG],
  [0.06, -28 * DEG],
  [0.12, 12 * DEG],
  [0.2, 58 * DEG],
  [0.28, 20 * DEG],
  [0.36, -22 * DEG],
  [0.45, 68 * DEG],
  [0.52, 4 * DEG],
  [0.6, -32 * DEG],
  [0.7, 14 * DEG],
  [0.78, 36 * DEG],
  [0.86, -14 * DEG],
  [0.9, 24 * DEG],
  [0.95, 18 * DEG],
  [1.0, 14 * DEG],
];

const CAM_DIST_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 3.1],
  [0.06, 5.4],
  [0.12, 11.0],
  [0.2, 7.2],
  [0.28, 4.0],
  [0.36, 6.6],
  [0.45, 9.5],
  [0.52, 2.6],
  [0.6, 5.0],
  [0.7, 6.2],
  [0.78, 3.4],
  [0.86, 7.5],
  [0.9, 12.0],
  [0.95, 6.2],
  [1.0, 5.4],
];

const CAM_BASE_ROLL_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -4 * DEG],
  [0.12, 9 * DEG],
  [0.2, -6 * DEG],
  [0.32, 7 * DEG],
  [0.45, -10 * DEG],
  [0.57, 6 * DEG],
  [0.68, 3 * DEG],
  [0.74, 0],
  [0.82, -7 * DEG],
  [0.9, 5 * DEG],
  [1.0, 0],
];

interface ZPunchWindow {
  actIndex: 0 | 1 | 2 | 3 | 4;
  start: number;
  end: number;
}

const Z_PUNCH_WINDOWS: readonly ZPunchWindow[] = [
  { actIndex: 1, start: 0.175, end: 0.235 },
  { actIndex: 2, start: 0.425, end: 0.485 },
  { actIndex: 3, start: 0.675, end: 0.745 },
  { actIndex: 4, start: 0.88, end: 0.935 },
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

  // Live in-line typing caret progression (finishes at 85% through each act)
  target.cinematography.caretCharProgress = Math.min(1, actLocalT / 0.85);

  // Z-Punch kinetic title fly-through windows + alternating card side flip
  let zPunchActIndex: 0 | 1 | 2 | 3 | 4 = 1;
  let zPunchProgress = 0;
  let zPunchOpacity = 0;
  let cardSide: number = CARD_SIDE[actIndex];
  let cutBell = 0;
  for (let i = 0; i < Z_PUNCH_WINDOWS.length; i += 1) {
    const win = Z_PUNCH_WINDOWS[i];
    if (p >= win.start && p <= win.end) {
      zPunchActIndex = win.actIndex;
      zPunchProgress = (p - win.start) / (win.end - win.start);
      zPunchOpacity = bell(win.start, win.end, p);
      cardSide = lerp(
        CARD_SIDE[win.actIndex - 1],
        CARD_SIDE[win.actIndex],
        smoothstep(win.start, win.end, p),
      );
      cutBell = zPunchOpacity;
      break;
    }
  }
  target.cinematography.zPunchActIndex = zPunchActIndex;
  target.cinematography.zPunchProgress = zPunchProgress;
  target.cinematography.zPunchOpacity = uiSettings.reducedMotion ? 0 : zPunchOpacity;

  // Datamosh block-smear impulse on major act cuts (peaking at ?p=0.21, 0.455, 0.71, 0.91)
  const moshCut1 = bell(0.18, 0.235, p);
  const moshCut2 = bell(0.43, 0.48, p);
  const moshCut3 = bell(0.68, 0.74, p);
  const moshCut4 = bell(0.885, 0.935, p);
  const datamoshImpulse = Math.max(moshCut1, moshCut2, moshCut3, moshCut4);
  target.cinematography.datamoshImpulse = uiSettings.reducedMotion ? 0 : datamoshImpulse;
  if (pointerState.isFrozenMode) {
    target.cinematography.effectiveDatamosh = target.cinematography.datamoshImpulse * 0.65;
  }

  // Act III -> IV staggered crimson/amber warning cascade (peaking cleanly at ?p=0.71)
  target.cinematography.warningCascade = uiSettings.reducedMotion ? 0 : bell(0.675, 0.745, p);

  // Phosphor CRT scanline intensity (subtle throughout, elevated for Act V CRT lockdown)
  target.cinematography.crtScanlineAlpha = lerp(0.045, 0.135, smoothstep(0.75, 0.98, p));

  // Camera continuous flight + Act III -> IV 360-deg Barrel-Roll Whip (hits 180-deg peak right at p = 0.71!)
  const baseRoll = sampleTrack(p, CAM_BASE_ROLL_KNOTS);
  const rollWhipT = smoothstep(0.68, 0.74, p);
  const barrelRoll = p > 0.68 && p < 0.74 ? rollWhipT * Math.PI * 2 : 0;

  const dist = sampleTrack(p, CAM_DIST_KNOTS);
  const compact = uiSettings.isCompactViewport;

  let fov = 42 + bell(0.43, 0.48, p) * 10;
  const vert = bell(0.86, 0.96, p);
  if (vert > 0) {
    const dollyFov = Math.max(
      24,
      Math.min(70, (2 * Math.atan(3.0 / dist) * 180) / Math.PI),
    );
    fov = lerp(fov, dollyFov, vert);
  }

  target.camera.yaw = sampleTrack(p, CAM_YAW_KNOTS);
  target.camera.pitch = sampleTrack(p, CAM_PITCH_KNOTS);
  target.camera.roll = uiSettings.reducedMotion ? 0 : baseRoll + barrelRoll;
  target.camera.distance = dist;
  target.camera.fov = uiSettings.reducedMotion ? 42 : fov;
  target.camera.framing = compact ? 0 : cardSide * 0.24 * dist;
  target.camera.lookAtX = 0;
  target.camera.lookAtY = compact ? -1.25 : Math.sin(p * Math.PI * 2) * 0.12;
  target.camera.lookAtZ = 0;

  // World-space Depth-of-Field locked onto the diamond at the orbit center
  target.cinematography.dofFocusDistance = dist * (compact ? 1.18 : 1);
  target.cinematography.dofBokehScale = uiSettings.reducedMotion
    ? 0
    : p < 0.9
      ? 2.2
      : lerp(2.2, 1.0, act5T);

  // GPU Pipeline continuous transforms across p in [0, 1]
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

  target.pipeline.activeShaderLine =
    p < 0.45
      ? Math.max(1, Math.min(18, Math.floor(1 + act2T * 17)))
      : Math.max(1, Math.min(26, Math.floor(1 + act4T * 25)));

  target.pipeline.lightAzimuth = lerp(-Math.PI * 0.52, Math.PI * 0.52, act4T) + act5T * 0.35;
  target.pipeline.lightElevation = lerp(0.32, 0.68, act4T);
  target.pipeline.shadeMix = smoothstep(0.68, 0.9, p);
  target.pipeline.vsyncWipe = smoothstep(0.9, 0.995, p);
  target.pipeline.bloomIntensity = lerp(0.7, 1.24, smoothstep(0.18, 0.96, p));

  // Single camera-locked story card (camera-local coords: x right, y up, -z forward)
  const cardHide = Math.min(1, cutBell * 1.45);
  writePose(
    target.panes.storyCard,
    cardSide * 1.85,
    0.1 + Math.sin(p * Math.PI * 6) * 0.07,
    -5.6 - cutBell * 1.6,
    0.04 + Math.sin(p * Math.PI * 4) * 0.03,
    -cardSide * 0.3 + cutBell * 1.3,
    Math.sin(p * Math.PI * 5) * 0.015,
    0.74 * (1 - cutBell * 0.22),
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
