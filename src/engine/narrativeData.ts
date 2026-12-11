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
    tmuxLabel: '1 points',
    bufferTab: 'points.py',
    bufferFile: 'points.py',
    lang: 'python',
    commandPrompt: '$ python points.py',
    headlineParts: ['JUST ', 'NUMBERS'],
    headlineAccessible: 'JUST NUMBERS',
    punchWord: 'NUMBERS',
    watermark: '01 NUMBERS',
    narrative:
      'Your screen draws a new picture 60 times every second. That gives the computer 16.67 milliseconds to make each one — and it starts with nothing but a list of points.',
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
    tmuxLabel: '2 shape',
    bufferTab: 'shape.js',
    bufferFile: 'shape.js',
    lang: 'javascript',
    commandPrompt: '$ node shape.js',
    headlineParts: ['CONNECT ', 'THE DOTS'],
    headlineAccessible: 'CONNECT THE DOTS',
    punchWord: 'SHAPE',
    watermark: '02 SHAPE',
    narrative:
      'Every three points get joined into a triangle. Twenty triangles later, the loose dots have become a shape.',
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
    tmuxLabel: '3 pixels',
    bufferTab: 'fill.c',
    bufferFile: 'fill.c',
    lang: 'c',
    commandPrompt: '$ gcc fill.c -o fill && ./fill',
    headlineParts: ['FILL ', 'THE PIXELS'],
    headlineAccessible: 'FILL THE PIXELS',
    punchWord: 'PIXELS',
    watermark: '03 PIXELS',
    narrative:
      'Your screen is a grid of tiny squares. The computer checks each one: if it lands inside a triangle, it gets painted in.',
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
    tmuxLabel: '4 light',
    bufferTab: 'light.py',
    bufferFile: 'light.py',
    lang: 'python',
    commandPrompt: '$ python light.py',
    headlineParts: ['ADD ', 'LIGHT'],
    headlineAccessible: 'ADD LIGHT',
    punchWord: 'LIGHT',
    watermark: '04 LIGHT',
    narrative:
      'A light swings around the shape. Sides facing it glow blue, edges catch an orange rim. About four milliseconds left.',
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
    tmuxLabel: '5 diamond',
    bufferTab: 'show.js',
    bufferFile: 'show.js',
    lang: 'javascript',
    commandPrompt: '$ node show.js',
    headlineParts: ['THE ', 'DIAMOND'],
    headlineAccessible: 'THE DIAMOND',
    punchWord: 'DIAMOND',
    watermark: '05 DIAMOND',
    narrative:
      'Done — right on time. What started as a list of numbers is now this diamond. Drag it to spin it, or change its light below.',
  },
] as const;

export const ASCII_RAMP = ' .:-=+*#%@';
