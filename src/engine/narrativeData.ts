import type { ActId, VimMode } from './sceneState';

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
  commandPrompt: string;
  headlineParts: string[];
  headlineAccessible: string;
  watermark: string;
  narrative: string;
}

export const ACT_SPECS: readonly ActNarrativeSpec[] = [
  {
    index: 0,
    id: 'RAW_BUFFER',
    actNumber: '01',
    vimMode: 'DMA_STREAM',
    accentVar: 'var(--amber)',
    scrollStart: 0.0,
    scrollEnd: 0.2,
    jumpProgress: 0.04,
    msStart: 0.0,
    msEnd: 3.4,
    tmuxLabel: '1:DMA',
    bufferTab: ':e --binary vbo_stream.bin',
    bufferFile: 'vbo_stream.bin',
    commandPrompt: ':dma_fetch --addr 0x7FFE0400 --bytes 144 --stride 12',
    headlineParts: ['0x00_RAW_', 'BUFFER'],
    headlineAccessible: '0x00_RAW_BUFFER',
    watermark: '01 // 0x00_DMA',
    narrative:
      '0.00 ms. The monitor beam is waiting, and your geometry does not exist yet—only 144 raw bytes sitting cold in VRAM. Each triplet of IEEE-754 hex words is a coordinate waiting for an instruction to give it space. Hover any memory address to trace its destination in the void.',
  },
  {
    index: 1,
    id: 'VERTEX_TRANSFORM',
    actNumber: '02',
    vimMode: 'VERT_EXEC',
    accentVar: 'var(--cyan)',
    scrollStart: 0.2,
    scrollEnd: 0.45,
    jumpProgress: 0.32,
    msStart: 3.4,
    msEnd: 7.8,
    tmuxLabel: '2:VERT',
    bufferTab: ':split icosahedron.vert.glsl',
    bufferFile: 'icosahedron.vert.glsl',
    commandPrompt: ':exec_stage VERTEX_SHADER --threads 12 --matrix MVP',
    headlineParts: ['VERTEX_', 'TRANSFORM'],
    headlineAccessible: 'VERTEX_TRANSFORM',
    watermark: '02 // VERT_MVP',
    narrative:
      '3.40 ms. Twelve parallel shader threads wake at once. Three live 4×4 matrices—Model, View, Projection—multiply every local vec3 out of flat memory, bending raw numbers into world space, camera perspective, and a living wireframe cage.',
  },
  {
    index: 2,
    id: 'RASTERIZE',
    actNumber: '03',
    vimMode: 'RAST_SWEEP',
    accentVar: 'var(--magenta)',
    scrollStart: 0.45,
    scrollEnd: 0.7,
    jumpProgress: 0.57,
    msStart: 7.8,
    msEnd: 12.1,
    tmuxLabel: '3:RAST',
    bufferTab: ':vsplit raster_watch.dbg',
    bufferFile: 'raster_watch.dbg',
    commandPrompt: ':raster_sweep --prim TRIANGLES --count 20 --sample_grid NEAREST',
    headlineParts: ['RASTER_', 'SCAN'],
    headlineAccessible: 'RASTER_SCAN',
    watermark: '03 // RAST_GRID',
    narrative:
      '7.80 ms. Continuous math collides with a finite screen grid. A hardware scan-plane slices across all twenty triangles, testing coverage cell by cell and spawning discrete 3D pixel fragments wherever geometry crosses a sample center.',
  },
  {
    index: 3,
    id: 'FRAGMENT_SHADE',
    actNumber: '04',
    vimMode: 'FRAG_ALU',
    accentVar: 'var(--cyan)',
    scrollStart: 0.7,
    scrollEnd: 0.9,
    jumpProgress: 0.8,
    msStart: 12.1,
    msEnd: 15.8,
    tmuxLabel: '4:FRAG',
    bufferTab: ':edit surface.frag.glsl',
    bufferFile: 'surface.frag.glsl',
    commandPrompt: ':alu_dispatch surface.frag.glsl --light_orbit -90..+90',
    headlineParts: ['FRAGMENT_', 'ALU'],
    headlineAccessible: 'FRAGMENT_ALU',
    watermark: '04 // FRAG_ALU',
    narrative:
      '12.10 ms. Every surviving fragment runs the exact GLSL buffer floating beside it. Surface normals meet the sweeping light vector: Cyan fires along direct lambertian alignment; Amber ignites at grazing Fresnel edges—four milliseconds left on the clock.',
  },
  {
    index: 4,
    id: 'FRAME_COMMITTED',
    actNumber: '05',
    vimMode: 'VSYNC_LOCK',
    accentVar: 'var(--emerald)',
    scrollStart: 0.9,
    scrollEnd: 1.0,
    jumpProgress: 0.985,
    msStart: 15.8,
    msEnd: 16.67,
    tmuxLabel: '5:VSYNC',
    bufferTab: ':w !vsync_present --lock 60hz',
    bufferFile: 'vsync_present.out',
    commandPrompt: ':swap_buffers FRONT <-> BACK // VSYNC_LOCKED @ 16.67ms',
    headlineParts: ['VSYNC_', 'COMMIT'],
    headlineAccessible: 'VSYNC_COMMIT',
    watermark: '05 // 60HZ_LOCK',
    narrative:
      '16.67 ms. Back-buffer swaps to display right on the VSync pulse—zero dropped frames. What began as raw hexadecimal is now a high-DPI 3D artifact under your command. Drag to orbit the mesh, patch live uniforms in the buffer, or jump tabs to replay the frame.',
  },
] as const;

export const ASCII_RAMP = ' .:-=+*#%@';
