export const ACT_IDS = [
  'RAW_BUFFER',
  'VERTEX_TRANSFORM',
  'RASTERIZE',
  'FRAGMENT_SHADE',
  'FRAME_COMMITTED',
] as const;

export type ActId = (typeof ACT_IDS)[number];

export const VIM_MODES = [
  'DMA_STREAM',
  'VERT_EXEC',
  'RAST_SWEEP',
  'FRAG_ALU',
  'VSYNC_LOCK',
] as const;

export type VimMode = (typeof VIM_MODES)[number];

export const PALETTE_MODES = ['cyber', 'thermal', 'wire'] as const;
export type PaletteMode = (typeof PALETTE_MODES)[number];

export interface SpatialPanePose {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  opacity: number;
}

export interface SceneState {
  progress: number;
  rawScrollProgress: number;
  scrollVelocity: number;
  actIndex: 0 | 1 | 2 | 3 | 4;
  actId: ActId;
  vimMode: VimMode;
  frameMs: number;
  camera: {
    yaw: number;
    pitch: number;
    roll: number;
    distance: number;
    fov: number;
    lookAtX: number;
    lookAtY: number;
    lookAtZ: number;
  };
  cinematography: {
    dofFocusDistance: number;
    dofBokehScale: number;
    caretCharProgress: number;
    zPunchProgress: number;
    zPunchActIndex: 0 | 1 | 2 | 3 | 4;
    zPunchOpacity: number;
    datamoshImpulse: number;
    effectiveDatamosh: number;
    warningCascade: number;
    crtScanlineAlpha: number;
  };
  pipeline: {
    corridorSpreadZ: number;
    vertexCollapse: number;
    wireframeMorph: number;
    matrixOrbitAngle: number;
    rasterScanPos: number;
    voxelExtrusion: number;
    pixelGridSize: number;
    activeShaderLine: number;
    lightAzimuth: number;
    lightElevation: number;
    shadeMix: number;
    vsyncWipe: number;
    bloomIntensity: number;
    aberrationOffset: number;
  };
  panes: {
    hexBuffer: SpatialPanePose;
    modelMatrix: SpatialPanePose;
    viewMatrix: SpatialPanePose;
    projMatrix: SpatialPanePose;
    rasterInspector: SpatialPanePose;
    shaderEditor: SpatialPanePose;
    narrativeTerminal: SpatialPanePose;
  };
}

export interface PointerState {
  ndcX: number;
  ndcY: number;
  dampedX: number;
  dampedY: number;
  clientX: number;
  clientY: number;
  isTouch: boolean;
  isDraggingOrbit: boolean;
  isFrozenMode: boolean;
}

export interface CursorLinkTarget {
  kind: 'none' | 'vertex' | 'matrix-axis' | 'triangle' | 'shader-term' | 'ui-control';
  index: number;
  label: string;
  worldOrigin: [number, number, number];
}

export interface InteractiveUniforms {
  lightAngleOffset: number;
  rimPower: number;
  wireOverlay: number;
  paletteMode: PaletteMode;
  orbitYawOffset: number;
  orbitPitchOffset: number;
  orbitVelYaw: number;
  orbitVelPitch: number;
}

export interface UiSettings {
  tiltEnabled: boolean;
  postFxEnabled: boolean;
  reducedMotion: boolean;
  isCompactViewport: boolean;
}

export interface CursorReticleState {
  tag: string;
  snapped: boolean;
  targetRect: { left: number; top: number; width: number; height: number } | null;
}

export interface LiveMatrixSnapshot {
  modelElements: Float32Array;
  viewElements: Float32Array;
  projElements: Float32Array;
  heroWorldPos: [number, number, number];
  deformedVertices: Float32Array; // 12 * 3 world-space vertex positions updated by HeroIcosahedron
}

function emptyPose(): SpatialPanePose {
  return { x: 0, y: 0, z: -6, rotX: 0, rotY: 0, rotZ: 0, scale: 0.75, opacity: 0 };
}

export const sceneState: SceneState = {
  progress: 0,
  rawScrollProgress: 0,
  scrollVelocity: 0,
  actIndex: 0,
  actId: 'RAW_BUFFER',
  vimMode: 'DMA_STREAM',
  frameMs: 0,
  camera: {
    yaw: -0.24,
    pitch: 0.1,
    roll: 0,
    distance: 4.5,
    fov: 45,
    lookAtX: -2.6,
    lookAtY: 0.4,
    lookAtZ: 0.5,
  },
  cinematography: {
    dofFocusDistance: 4.1,
    dofBokehScale: 3.1,
    caretCharProgress: 0,
    zPunchProgress: 0,
    zPunchActIndex: 1,
    zPunchOpacity: 0,
    datamoshImpulse: 0,
    effectiveDatamosh: 0,
    warningCascade: 0,
    crtScanlineAlpha: 0.05,
  },
  pipeline: {
    corridorSpreadZ: 0,
    vertexCollapse: 0,
    wireframeMorph: 0,
    matrixOrbitAngle: 0,
    rasterScanPos: -1.2,
    voxelExtrusion: 0,
    pixelGridSize: 48,
    activeShaderLine: 1,
    lightAzimuth: -Math.PI / 2,
    lightElevation: 0.45,
    shadeMix: 0,
    vsyncWipe: 0,
    bloomIntensity: 0.75,
    aberrationOffset: 0,
  },
  panes: {
    hexBuffer: emptyPose(),
    modelMatrix: emptyPose(),
    viewMatrix: emptyPose(),
    projMatrix: emptyPose(),
    rasterInspector: emptyPose(),
    shaderEditor: emptyPose(),
    narrativeTerminal: emptyPose(),
  },
};

export const pointerState: PointerState = {
  ndcX: 0,
  ndcY: 0,
  dampedX: 0,
  dampedY: 0,
  clientX: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 0,
  clientY: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 0,
  isTouch: false,
  isDraggingOrbit: false,
  isFrozenMode: false,
};

export const cursorLinkTarget: CursorLinkTarget = {
  kind: 'none',
  index: -1,
  label: '',
  worldOrigin: [-3.2, 0.2, 0],
};

export const interactiveUniforms: InteractiveUniforms = {
  lightAngleOffset: 0,
  rimPower: 2.6,
  wireOverlay: 0.35,
  paletteMode: 'cyber',
  orbitYawOffset: 0,
  orbitPitchOffset: 0,
  orbitVelYaw: 0,
  orbitVelPitch: 0,
};

export const uiSettings: UiSettings = {
  tiltEnabled: true,
  postFxEnabled: true,
  reducedMotion: false,
  isCompactViewport: typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
};

export const cursorReticleState: CursorReticleState = {
  tag: '',
  snapped: false,
  targetRect: null,
};

export const liveMatricesRef: LiveMatrixSnapshot = {
  modelElements: new Float32Array(16),
  viewElements: new Float32Array(16),
  projElements: new Float32Array(16),
  heroWorldPos: [0.95, 0, 0],
  deformedVertices: new Float32Array(12 * 3),
};

// Lightweight discrete pub/sub (never fires per-frame during scroll; only on act or control changes)
type ActListener = (actIndex: 0 | 1 | 2 | 3 | 4) => void;
type VoidListener = () => void;

const actListeners = new Set<ActListener>();
const settingsListeners = new Set<VoidListener>();
const uniformListeners = new Set<VoidListener>();
const cursorLinkListeners = new Set<VoidListener>();

let lastNotifiedAct: 0 | 1 | 2 | 3 | 4 = 0;

export function notifyActIfChanged(nextAct: 0 | 1 | 2 | 3 | 4): void {
  if (nextAct !== lastNotifiedAct) {
    lastNotifiedAct = nextAct;
    actListeners.forEach((fn) => fn(nextAct));
  }
}

export function subscribeActChange(fn: ActListener): () => void {
  actListeners.add(fn);
  return () => {
    actListeners.delete(fn);
  };
}

export function updateUiSettings(partial: Partial<UiSettings>): void {
  Object.assign(uiSettings, partial);
  settingsListeners.forEach((fn) => fn());
}

export function subscribeSettings(fn: VoidListener): () => void {
  settingsListeners.add(fn);
  return () => {
    settingsListeners.delete(fn);
  };
}

export function updateInteractiveUniforms(partial: Partial<InteractiveUniforms>): void {
  Object.assign(interactiveUniforms, partial);
  uniformListeners.forEach((fn) => fn());
}

export function resetOrbitAndUniforms(): void {
  interactiveUniforms.lightAngleOffset = 0;
  interactiveUniforms.rimPower = 2.6;
  interactiveUniforms.wireOverlay = 0.35;
  interactiveUniforms.paletteMode = 'cyber';
  interactiveUniforms.orbitYawOffset = 0;
  interactiveUniforms.orbitPitchOffset = 0;
  interactiveUniforms.orbitVelYaw = 0;
  interactiveUniforms.orbitVelPitch = 0;
  uniformListeners.forEach((fn) => fn());
}

export function subscribeUniforms(fn: VoidListener): () => void {
  uniformListeners.add(fn);
  return () => {
    uniformListeners.delete(fn);
  };
}

export function setCursorLink(
  kind: CursorLinkTarget['kind'],
  index: number,
  label = '',
  worldOrigin?: [number, number, number],
): void {
  cursorLinkTarget.kind = kind;
  cursorLinkTarget.index = index;
  cursorLinkTarget.label = label;
  if (worldOrigin) {
    cursorLinkTarget.worldOrigin[0] = worldOrigin[0];
    cursorLinkTarget.worldOrigin[1] = worldOrigin[1];
    cursorLinkTarget.worldOrigin[2] = worldOrigin[2];
  }
  cursorLinkListeners.forEach((fn) => fn());
}

export function clearCursorLink(): void {
  if (cursorLinkTarget.kind === 'none') return;
  cursorLinkTarget.kind = 'none';
  cursorLinkTarget.index = -1;
  cursorLinkTarget.label = '';
  cursorLinkListeners.forEach((fn) => fn());
}

export function subscribeCursorLink(fn: VoidListener): () => void {
  cursorLinkListeners.add(fn);
  return () => {
    cursorLinkListeners.delete(fn);
  };
}

export function setCursorReticle(
  tag: string,
  el?: HTMLElement | null,
): void {
  cursorReticleState.tag = tag;
  if (el) {
    const r = el.getBoundingClientRect();
    cursorReticleState.snapped = true;
    cursorReticleState.targetRect = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
  } else {
    cursorReticleState.snapped = false;
    cursorReticleState.targetRect = null;
  }
}

export function clearCursorReticle(): void {
  cursorReticleState.tag = '';
  cursorReticleState.snapped = false;
  cursorReticleState.targetRect = null;
}
