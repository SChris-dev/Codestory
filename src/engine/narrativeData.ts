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
    tmuxLabel: '01 genesis',
    bufferTab: 'points.py',
    bufferFile: 'points.py',
    lang: 'python',
    commandPrompt: '$ python points.py',
    headlineParts: ['12 ', 'SOCKETS'],
    headlineAccessible: '12 SOCKETS',
    punchWord: 'GENESIS',
    watermark: '01',
    narrative: 'Twelve star-sockets spiral out from zero.',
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
    tmuxLabel: '02 lattice',
    bufferTab: 'lattice.js',
    bufferFile: 'lattice.js',
    lang: 'javascript',
    commandPrompt: '$ node lattice.js',
    headlineParts: ['30 ', 'STRUTS'],
    headlineAccessible: '30 STRUTS',
    punchWord: 'LATTICE',
    watermark: '02',
    narrative: 'Thirty struts & gimbals lock the frame.',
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
    tmuxLabel: '03 forge',
    bufferTab: 'shards.c',
    bufferFile: 'shards.c',
    lang: 'c',
    commandPrompt: '$ ./shards',
    headlineParts: ['20 ', 'SHARDS'],
    headlineAccessible: '20 SHARDS',
    punchWord: 'FORGE',
    watermark: '03',
    narrative: 'Twenty beveled crystal shards slam home.',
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
    tmuxLabel: '04 ignition',
    bufferTab: 'light.py',
    bufferFile: 'light.py',
    lang: 'python',
    commandPrompt: '$ python light.py',
    headlineParts: ['CORE ', 'IGNITION'],
    headlineAccessible: 'CORE IGNITION',
    punchWord: 'IGNITION',
    watermark: '04',
    narrative: 'Seams part as the inner core ignites.',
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
    punchWord: 'THE DIAMOND',
    watermark: '05',
    narrative: '16.67 ms. Drag the relic to spin.',
  },
] as const;

export const ASCII_RAMP = ' .:-=+*#%@';
