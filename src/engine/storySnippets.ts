import { getIcosahedronData } from '../lib/ieee754';

export interface SnippetLink {
  kind: 'vertex' | 'triangle' | 'shader-term';
  index: number | 'live';
  label: string;
}

export interface SnippetLine {
  text: string;
  link?: SnippetLink;
}

export interface ActSnippet {
  lines: readonly SnippetLine[];
  liveLine: number;
}

function fmt(n: number): string {
  return (n >= 0 ? ' ' : '') + n.toFixed(2);
}

let cachedSnippets: readonly ActSnippet[] | null = null;

function buildSnippets(): readonly ActSnippet[] {
  const ico = getIcosahedronData(1.65);
  const v0 = ico.uniqueVertices[0];
  const v1 = ico.uniqueVertices[1];

  const act0: ActSnippet = {
    liveLine: -1,
    lines: [
      { text: 'points = [' },
      {
        text: `  (${fmt(v0.x)}, ${fmt(v0.y)}, ${fmt(v0.z)}),`,
        link: { kind: 'vertex', index: 0, label: '[point 0]' },
      },
      {
        text: `  (${fmt(v1.x)}, ${fmt(v1.y)}, ${fmt(v1.z)}), # +10`,
        link: { kind: 'vertex', index: 1, label: '[point 1]' },
      },
      {
        text: ']; for p in points: print(p)',
        link: { kind: 'vertex', index: 'live', label: '[trace point]' },
      },
    ],
  };

  const act1: ActSnippet = {
    liveLine: -1,
    lines: [
      { text: 'for (let i = 0; i < 30; i++) {' },
      { text: '  const [a, b] = edges[i];' },
      {
        text: '  drawLine(a, b);',
        link: { kind: 'triangle', index: 'live', label: '[trace edge]' },
      },
      { text: '}' },
    ],
  };

  const act2: ActSnippet = {
    liveLine: -1,
    lines: [
      { text: 'for (int i = 0; i < 20; i++) {' },
      {
        text: '  lock_face(diamond, i);',
        link: { kind: 'triangle', index: 'live', label: '[pop crystal face]' },
      },
      { text: '}' },
      { text: 'printf("20 faces sealed\\n");' },
    ],
  };

  const act3: ActSnippet = {
    liveLine: -1,
    lines: [
      { text: 'for face in diamond:' },
      {
        text: '  glow = dot(face.normal, light)',
        link: { kind: 'shader-term', index: 1, label: '[blue glow]' },
      },
      {
        text: '  rim = edge_shine(face, eye)',
        link: { kind: 'shader-term', index: 2, label: '[gold rim]' },
      },
      {
        text: '  paint(blue * glow + gold * rim)',
        link: { kind: 'shader-term', index: 3, label: '[face angles]' },
      },
    ],
  };

  const act4: ActSnippet = {
    liveLine: -1,
    lines: [
      { text: 'const frame = render(diamond);' },
      { text: 'screen.show(frame);' },
    ],
  };

  return [act0, act1, act2, act3, act4];
}

export function getActSnippet(actIndex: number): ActSnippet {
  if (!cachedSnippets) {
    cachedSnippets = buildSnippets();
  }
  const idx = Math.max(0, Math.min(cachedSnippets.length - 1, actIndex));
  return cachedSnippets[idx];
}

export function snippetToPlainText(actIndex: number): string {
  return getActSnippet(actIndex)
    .lines.map((l) => l.text)
    .join('\n');
}
