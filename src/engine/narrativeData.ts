import type { ActId, PaletteMode, VimMode } from './sceneState';

export interface ActNarrativeSpec {
  index: 0 | 1 | 2 | 3 | 4;
  id: ActId;
  actNumber: string;
  vimMode: VimMode;
  accentVar: string;
  scrollStart: number;
  scrollEnd: number;
  jumpProgress: number;
  msStart: number;
  msEnd: number;
  tmuxLabel: string;
  bufferTab: string;
  bufferFile: string;
  lang: 'python' | 'javascript' | 'c';
  commandPrompt: string;
  headlineParts: string[];
  headlineAccessible: string;
  punchWord: string;
  watermark: string;
  narrative: string;
}

export const PALETTE_LABELS: Record<PaletteMode, string> = {
  cyber: 'ICE',
  thermal: 'FIRE',
  wire: 'NEON',
};

export const ACT_SPECS: readonly ActNarrativeSpec[] = [
  {
    index: 0,
    id: 'RAW_BUFFER',
    actNumber: '01',
    vimMode: 'LOAD',
    accentVar: 'var(--amber)',
    scrollStart: 0.0,
    scrollEnd: 0.2,
    jumpProgress: 0.04,
    msStart: 0.0,
    msEnd: 3.4,
    tmuxLabel: '01 points',
    bufferTab: 'points.py',
    bufferFile: 'points.py',
    lang: 'python',
    commandPrompt: '$ python points.py',
    headlineParts: ['12 ', 'POINTS'],
    headlineAccessible: '12 POINTS',
    punchWord: 'POINTS',
    watermark: '01',
    narrative: 'Twelve coordinates burst into empty space.',
  },
  {
    index: 1,
    id: 'VERTEX_TRANSFORM',
    actNumber: '02',
    vimMode: 'CONNECT',
    accentVar: 'var(--cyan)',
    scrollStart: 0.2,
    scrollEnd: 0.45,
    jumpProgress: 0.32,
    msStart: 3.4,
    msEnd: 7.8,
    tmuxLabel: '02 lines',
    bufferTab: 'lines.js',
    bufferFile: 'lines.js',
    lang: 'javascript',
    commandPrompt: '$ node lines.js',
    headlineParts: ['30 ', 'LINES'],
    headlineAccessible: '30 LINES',
    punchWord: 'LINES',
    watermark: '02',
    narrative: 'Thirty lines snap the frame together.',
  },
  {
    index: 2,
    id: 'RASTERIZE',
    actNumber: '03',
    vimMode: 'FILL',
    accentVar: 'var(--magenta)',
    scrollStart: 0.45,
    scrollEnd: 0.7,
    jumpProgress: 0.57,
    msStart: 7.8,
    msEnd: 12.1,
    tmuxLabel: '03 faces',
    bufferTab: 'faces.c',
    bufferFile: 'faces.c',
    lang: 'c',
    commandPrompt: '$ ./faces',
    headlineParts: ['20 ', 'FACES'],
    headlineAccessible: '20 FACES',
    punchWord: 'FACES',
    watermark: '03',
    narrative: 'Twenty crystal plates lock into place.',
  },
  {
    index: 3,
    id: 'FRAGMENT_SHADE',
    actNumber: '04',
    vimMode: 'LIGHT',
    accentVar: 'var(--cyan)',
    scrollStart: 0.7,
    scrollEnd: 0.9,
    jumpProgress: 0.8,
    msStart: 12.1,
    msEnd: 15.8,
    tmuxLabel: '04 light',
    bufferTab: 'light.py',
    bufferFile: 'light.py',
    lang: 'python',
    commandPrompt: '$ python light.py',
    headlineParts: ['ADD ', 'LIGHT'],
    headlineAccessible: 'ADD LIGHT',
    punchWord: 'LIGHT',
    watermark: '04',
    narrative: 'Light sweeps blue faces and gold edges.',
  },
  {
    index: 4,
    id: 'FRAME_COMMITTED',
    actNumber: '05',
    vimMode: 'DONE',
    accentVar: 'var(--emerald)',
    scrollStart: 0.9,
    scrollEnd: 1.0,
    jumpProgress: 0.985,
    msStart: 15.8,
    msEnd: 16.67,
    tmuxLabel: '05 diamond',
    bufferTab: 'diamond.js',
    bufferFile: 'diamond.js',
    lang: 'javascript',
    commandPrompt: '$ node diamond.js',
    headlineParts: ['THE ', 'DIAMOND'],
    headlineAccessible: 'THE DIAMOND',
    punchWord: 'DIAMOND',
    watermark: '05',
    narrative: 'Built in 16.67 ms. Drag to spin.',
  },
] as const;

export const ASCII_RAMP = ' .:-=+*#%@';
