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

  const act0PointLines: SnippetLine[] = ico.uniqueVertices.slice(0, 4).map((rec) => ({
    text: `    (${fmt(rec.x)}, ${fmt(rec.y)}, ${fmt(rec.z)}),`,
    link: {
      kind: 'vertex',
      index: rec.index,
      label: `[point ${rec.index}]`,
    },
  }));

  const act0: ActSnippet = {
    liveLine: 8,
    lines: [
      { text: 'points = [' },
      ...act0PointLines,
      { text: '    # ...and 8 more' },
      { text: ']' },
      { text: 'for p in points:' },
      { text: '    print(p)' },
    ],
  };

  const act1: ActSnippet = {
    liveLine: 1,
    lines: [
      { text: 'const triangles = [];' },
      { text: 'for (let i = 0; i < 20; i++) {' },
      {
        text: '  const [a, b, c] = faces[i];',
        link: { kind: 'triangle', index: 'live', label: '[this triangle]' },
      },
      {
        text: '  drawLine(a, b);',
        link: { kind: 'triangle', index: 'live', label: '[this triangle]' },
      },
      {
        text: '  drawLine(b, c);',
        link: { kind: 'triangle', index: 'live', label: '[this triangle]' },
      },
      {
        text: '  drawLine(c, a);',
        link: { kind: 'triangle', index: 'live', label: '[this triangle]' },
      },
      { text: '  triangles.push([a, b, c]);' },
      { text: '}' },
      { text: 'console.log(triangles.length); // 20' },
    ],
  };

  const act2: ActSnippet = {
    liveLine: 9,
    lines: [
      { text: 'int count = 0;' },
      { text: 'for (int y = 0; y < height; y++) {' },
      { text: '  for (int x = 0; x < width; x++) {' },
      {
        text: '    if (inside_triangle(x, y)) {',
        link: { kind: 'triangle', index: 'live', label: '[painting here]' },
      },
      {
        text: '      paint(x, y);',
        link: { kind: 'triangle', index: 'live', label: '[painting here]' },
      },
      { text: '      count++;' },
      { text: '    }' },
      { text: '  }' },
      { text: '}' },
      { text: 'printf("%d pixels\\n", count);' },
    ],
  };

  const act3: ActSnippet = {
    liveLine: 5,
    lines: [
      { text: 'for side in diamond.sides:' },
      {
        text: '    facing = dot(side.normal, light)',
        link: { kind: 'shader-term', index: 3, label: '[which way it faces]' },
      },
      {
        text: '    brightness = max(0, facing)',
        link: { kind: 'shader-term', index: 1, label: '[brightness]' },
      },
      {
        text: '    edge = (1 - dot(side.normal, eye)) ** 3',
        link: { kind: 'shader-term', index: 2, label: '[edge glow]' },
      },
      { text: '    side.color = blue * brightness + orange * edge' },
      { text: 'print("lit", len(diamond.sides), "sides")' },
    ],
  };

  const act4: ActSnippet = {
    liveLine: -1,
    lines: [
      { text: 'const frame = render(diamond);' },
      { text: 'screen.show(frame); // on time ✓' },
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
