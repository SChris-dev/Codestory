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
      const eased = localT * 0.72 + localT * localT * (3 - 2 * localT) * 0.28;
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

// v2.0 Macro-to-Orbit camera knots (Reel choreography: macro start -> corridor dolly -> matrix orbit -> whip-pan -> macro GLSL -> razor-sharp signature 3D diamond finale)
const CAM_YAW_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -14 * DEG],
  [0.08, -6 * DEG],
  [0.2, 10 * DEG],
  [0.32, 29 * DEG],
  [0.45, 48 * DEG],
  [0.57, 30 * DEG],
  [0.7, 16 * DEG],
  [0.8, 28 * DEG],
  [0.9, 42 * DEG],
  [1.0, 30 * DEG],
];

const CAM_PITCH_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 6 * DEG],
  [0.08, 1 * DEG],
  [0.2, -6 * DEG],
  [0.32, 9 * DEG],
  [0.45, 24 * DEG],
  [0.57, 15 * DEG],
  [0.7, 9 * DEG],
  [0.8, 22 * DEG],
  [0.9, 34 * DEG],
  [1.0, 18 * DEG],
];

const CAM_DIST_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, 4.65],  // Macro-lens close-up on Act I tilted hex code
  [0.09, 9.6],  // Dramatic pull-out through 3D VRAM memory corridor
  [0.2, 7.4],
  [0.32, 6.9],
  [0.45, 6.3],
  [0.57, 5.45], // Tighter macro diagnostics framing
  [0.7, 5.2],
  [0.76, 4.85], // Macro caret-tracking pass on live GLSL shader
  [0.9, 6.75],
  [1.0, 5.75],  // Signature 3D diamond hero framing
];

const CAM_BASE_ROLL_KNOTS: readonly (readonly [number, number])[] = [
  [0.0, -2.5 * DEG],
  [0.2, 2.2 * DEG],
  [0.45, -2.8 * DEG],
  [0.68, 1.5 * DEG],
  [0.74, 1.0 * DEG],
  [0.9, -0.6 * DEG],
  [1.0, 0],
];

interface ZPunchWindow {
  actIndex: 0 | 1 | 2 | 3 | 4;
  start: number;
  end: number;
}

const Z_PUNCH_WINDOWS: readonly ZPunchWindow[] = [
  { actIndex: 1, start: 0.175, end: 0.235 }, // VERTEX_TRANSFORM
  { actIndex: 2, start: 0.425, end: 0.485 }, // RASTER_SCAN
  { actIndex: 3, start: 0.675, end: 0.745 }, // FRAGMENT_ALU
  { actIndex: 4, start: 0.88, end: 0.935 },  // VSYNC_COMMIT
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

  // Live in-line typing caret progression (0..1 within current act)
  target.cinematography.caretCharProgress = actLocalT;

  // Z-Punch kinetic title fly-through windows
  let zPunchActIndex: 0 | 1 | 2 | 3 | 4 = 1;
  let zPunchProgress = 0;
  let zPunchOpacity = 0;
  for (let i = 0; i < Z_PUNCH_WINDOWS.length; i += 1) {
    const win = Z_PUNCH_WINDOWS[i];
    if (p >= win.start && p <= win.end) {
      zPunchActIndex = win.actIndex;
      zPunchProgress = (p - win.start) / (win.end - win.start);
      zPunchOpacity = bell(win.start, win.end, p);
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

  // Macro-lens Shallow Depth-of-Field (lush bokeh in Act I macro & Act IV GLSL macro; 0.0 in Act V so signature 3D diamond is tack-sharp!)
  const act1Macro = 1 - smoothstep(0.05, 0.17, p);
  const act4Macro = bell(0.71, 0.88, p);
  target.cinematography.dofBokehScale = uiSettings.reducedMotion
    ? 0
    : Math.max(act1Macro * 3.0, act4Macro * 2.5);
  target.cinematography.dofFocusDistance =
    act1Macro > 0.2 ? lerp(4.0, 6.2, act1T) : act4Macro > 0.2 ? lerp(4.4, 6.0, act4T) : 5.8;

  // Phosphor CRT scanline intensity (subtle throughout, elevated for Act V CRT lockdown)
  target.cinematography.crtScanlineAlpha = lerp(0.045, 0.135, smoothstep(0.75, 0.98, p));

  // Camera continuous flight + Act III -> IV 360-deg Barrel-Roll Whip (hits 180-deg peak right at p = 0.71!)
  const baseRoll = sampleTrack(p, CAM_BASE_ROLL_KNOTS);
  const rollWhipT = smoothstep(0.68, 0.74, p);
  const barrelRoll =
    p > 0.68 && p < 0.74 ? rollWhipT * Math.PI * 2 : 0;

  target.camera.yaw = sampleTrack(p, CAM_YAW_KNOTS);
  target.camera.pitch = sampleTrack(p, CAM_PITCH_KNOTS);
  target.camera.roll = uiSettings.reducedMotion ? 0 : baseRoll + barrelRoll;
  target.camera.distance = sampleTrack(p, CAM_DIST_KNOTS);
  target.camera.fov = 45 + bell(0.43, 0.48, p) * 6.5; // Whip-pan crash-zoom FOV pulse at Cut II->III

  // Caret-tracking horizontal camera lookAt during macro passes (Act I hex & Act IV GLSL), settling onto the signature 3D diamond in Act V
  const compact = uiSettings.isCompactViewport;
  if (compact) {
    target.camera.lookAtX = 0;
    target.camera.lookAtY = -0.4;
    target.camera.lookAtZ = 0;
  } else {
    const act1PanX = lerp(-2.35, -0.55, smoothstep(0.0, 0.14, p));
    const act4PanX = lerp(-1.45, -0.35, act4T);
    const defaultLookX = lerp(-0.55, -0.25, p);
    target.camera.lookAtX =
      p < 0.16
        ? act1PanX
        : p >= 0.71 && p <= 0.89
          ? lerp(defaultLookX, act4PanX, bell(0.71, 0.89, p))
          : defaultLookX;
    target.camera.lookAtY = Math.sin(p * Math.PI * 2) * 0.14;
    target.camera.lookAtZ = p < 0.12 ? lerp(0.6, 0, p / 0.12) : 0;
  }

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

  // Spatial 3D IDE Panes — continuously glide & orbit during scroll with zero pauses
  const hexVis = 1 - smoothstep(0.18, 0.25, p);
  writePose(
    target.panes.hexBuffer,
    compact ? 0 : lerp(-2.65, -3.4, act1T) - smoothstep(0.18, 0.25, p) * 1.4,
    compact ? -2.05 : lerp(0.55, 0.18, act1T),
    compact ? 0.8 : lerp(0.85, 1.25, act1T) + smoothstep(0.18, 0.25, p) * 0.8,
    lerp(0.08, -0.04, act1T),
    compact ? 0 : lerp(0.28, 0.36, act1T),
    lerp(-0.03, 0.02, act1T),
    compact ? 0.78 : lerp(0.96, 1.0, act1T),
    hexVis,
  );

  const matVis = smoothstep(0.18, 0.24, p) * (1 - smoothstep(0.43, 0.49, p));
  const mOrbit = act2T * 0.88;
  writePose(
    target.panes.modelMatrix,
    compact ? -1.15 : -2.95 + Math.cos(mOrbit) * 0.32,
    compact ? -1.85 : 1.4 + Math.sin(mOrbit * 1.4) * 0.22,
    compact ? 0.4 : 0.45 + Math.sin(mOrbit) * 0.7,
    0.08,
    compact ? 0.08 : 0.34 - mOrbit * 0.12,
    0,
    compact ? 0.62 : 0.82,
    matVis,
  );
  writePose(
    target.panes.viewMatrix,
    compact ? 0 : -3.25 + Math.sin(mOrbit) * 0.35,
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
    compact ? -1.85 : -1.65 + Math.sin(mOrbit * 1.1) * 0.22,
    compact ? 0.4 : 0.35 - Math.sin(mOrbit) * 0.55,
    -0.08,
    compact ? -0.08 : 0.32 - mOrbit * 0.1,
    0,
    compact ? 0.62 : 0.82,
    matVis,
  );

  const rastVis = smoothstep(0.43, 0.49, p) * (1 - smoothstep(0.68, 0.74, p));
  writePose(
    target.panes.rasterInspector,
    compact ? 0 : lerp(-2.95, -2.55, act3T),
    compact ? -2.0 : lerp(0.62, -0.1, act3T),
    compact ? 0.7 : lerp(-0.35, 1.1, act3T),
    lerp(0.1, -0.05, act3T),
    compact ? 0 : lerp(0.36, 0.24, act3T),
    0,
    compact ? 0.78 : 0.95,
    rastVis,
  );

  // Act IV GLSL buffer docks cleanly and fades gracefully out in Act V so the Signature 3D Diamond & Phosphor CRT Seal own the stage
  const shaderVis = smoothstep(0.69, 0.75, p) * (1 - smoothstep(0.89, 0.95, p));
  writePose(
    target.panes.shaderEditor,
    compact ? 0 : lerp(-2.9, -2.65, act4T),
    compact ? -2.05 : lerp(0.55, 0.15, act4T),
    compact ? 0.7 : lerp(0.2, 1.05, act4T),
    lerp(0.08, -0.04, act4T),
    compact ? 0 : lerp(0.34, 0.22, act4T),
    0,
    compact ? 0.76 : 0.94,
    shaderVis,
  );

  // NarrativeTerminalPane — glides cleanly below active code splits in Acts I-IV, then rises into hero left-dock for Act V Phosphor CRT + Signature Diamond Command Deck
  const narrativeArcX = compact
    ? 0
    : p >= 0.9
      ? lerp(-2.55, -2.35, act5T)
      : lerp(-2.65, -2.45, p) + Math.sin(p * Math.PI * 5) * 0.22;
  const narrativeArcY = compact
    ? -0.95
    : p < 0.2
      ? lerp(-1.72, -1.85, act1T)
      : p < 0.45
        ? lerp(1.9, 1.65, act2T)
        : p < 0.7
          ? lerp(-1.7, -1.45, act3T)
          : p < 0.9
            ? lerp(-1.78, -1.52, act4T)
            : lerp(-0.85, 0.05, act5T);
  const narrativeArcZ = compact ? 1.15 : p >= 0.9 ? lerp(1.15, 0.75, act5T) : 1.2 + Math.cos(p * Math.PI * 4) * 0.28;

  writePose(
    target.panes.narrativeTerminal,
    narrativeArcX,
    narrativeArcY,
    narrativeArcZ,
    p >= 0.9 ? 0.02 : Math.sin(p * Math.PI * 4) * 0.04,
    compact ? 0 : p >= 0.9 ? 0.22 : 0.24 + Math.cos(p * Math.PI * 3) * 0.07,
    0,
    compact ? 0.8 : p >= 0.9 ? 0.96 : 0.9,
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
