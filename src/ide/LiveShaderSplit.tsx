import { useFrame } from '@react-three/fiber';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearCursorLink,
  sceneState,
  setCursorLink,
} from '../engine/sceneState';
import vertRaw from '../scene/shaders/icosahedron.vert.glsl?raw';
import fragRaw from '../scene/shaders/surface.frag.glsl?raw';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

const KEYWORDS = new Set([
  'uniform',
  'varying',
  'attribute',
  'void',
  'if',
  'else',
  'return',
  'discard',
  'in',
  'out',
]);
const TYPES = new Set(['float', 'int', 'vec2', 'vec3', 'vec4', 'mat3', 'mat4', 'sampler2D']);
const BUILTINS = new Set([
  'normalize',
  'cross',
  'dFdx',
  'dFdy',
  'fwidth',
  'dot',
  'max',
  'min',
  'pow',
  'mix',
  'clamp',
  'smoothstep',
  'step',
  'abs',
  'reflect',
]);

function renderGlslTokens(line: string): ReactNode {
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/(\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (KEYWORDS.has(tok)) {
          return (
            <span key={i} className={styles.synKeyword}>
              {tok}
            </span>
          );
        }
        if (TYPES.has(tok)) {
          return (
            <span key={i} className={styles.synType}>
              {tok}
            </span>
          );
        }
        if (BUILTINS.has(tok)) {
          return (
            <span key={i} className={styles.synFn}>
              {tok}
            </span>
          );
        }
        if (tok.startsWith('u') && tok.length > 2 && tok[1] === tok[1].toUpperCase()) {
          return (
            <span key={i} className={styles.synUniform}>
              {tok}
            </span>
          );
        }
        if (/^\d+(?:\.\d+)?$/.test(tok)) {
          return (
            <span key={i} className={styles.synNumber}>
              {tok}
            </span>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
      {commentPart && <span className={styles.synComment}>{commentPart}</span>}
    </>
  );
}

function classifyShaderLineTerm(line: string): { term: number; tag: string } | null {
  if (line.includes('diffuse') || line.includes('dot(N, L)')) {
    return { term: 1, tag: '[ISOLATE: CYAN_DIFFUSE]' };
  }
  if (line.includes('fresnel') || line.includes('uRimPower')) {
    return { term: 2, tag: '[ISOLATE: AMBER_FRESNEL]' };
  }
  if (line.includes('dFdx(vWorldPos)') || line.includes('vec3 N =')) {
    return { term: 3, tag: '[ISOLATE: FACE_NORMALS]' };
  }
  return null;
}

interface LiveShaderSplitProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

export function LiveShaderSplit({ portalRef }: LiveShaderSplitProps) {
  const [activeTab, setActiveTab] = useState<'frag' | 'vert'>('frag');
  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const arrowRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const codeClipRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const caretRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hoveredRowRef = useRef<number>(-1);
  const pointerInsideRef = useRef<boolean>(false);

  const lines = useMemo(() => {
    const raw = activeTab === 'frag' ? fragRaw : vertRaw;
    return raw
      .split('\n')
      .map((text, idx) => ({
        lineNo: idx + 1,
        text,
        termInfo: activeTab === 'frag' ? classifyShaderLineTerm(text) : null,
      }))
      .filter((entry) => entry.text.trim().length > 0 && !entry.text.trim().startsWith('#include'));
  }, [activeTab]);

  useEffect(() => {
    rowRefs.current.length = lines.length;
    arrowRefs.current.length = lines.length;
    codeClipRefs.current.length = lines.length;
    caretRefs.current.length = lines.length;
  }, [lines.length]);

  // Continuously step active GLSL execution line with macro bokeh + live ch-accurate caret typing
  useFrame(() => {
    const pose = sceneState.panes.shaderEditor;
    if (pose.opacity <= 0.04) return;

    const total = lines.length;
    if (total === 0) return;

    const exactCursor = sceneState.cinematography.caretCharProgress * Math.max(1, total - 1);
    const activeIdx = Math.min(total - 1, Math.max(0, Math.floor(exactCursor)));
    const lineFrac = exactCursor - activeIdx;
    const bokeh = sceneState.cinematography.dofBokehScale;
    const hovered = hoveredRowRef.current;

    const scrollBox = scrollBoxRef.current;
    if (scrollBox && !pointerInsideRef.current) {
      const targetTop = Math.max(0, activeIdx * 20 - 88);
      scrollBox.scrollTop += (targetTop - scrollBox.scrollTop) * 0.18;
    }

    for (let i = 0; i < total; i += 1) {
      const isCur = i === activeIdx;
      const isHovered = i === hovered;
      const row = rowRefs.current[i];
      const arrow = arrowRefs.current[i];
      const clip = codeClipRefs.current[i];
      const caret = caretRefs.current[i];

      if (row) {
        row.classList.toggle(styles.codeRowActive, isCur);
        if (isCur || isHovered || bokeh < 0.15) {
          row.style.filter = 'none';
          row.style.opacity = '1';
        } else {
          const dist = Math.abs(i - activeIdx);
          const blur = Math.min(2.4, dist * bokeh * 0.22);
          const op = Math.max(0.32, 1 - dist * bokeh * 0.055);
          row.style.filter = blur > 0.12 ? `blur(${blur.toFixed(2)}px)` : 'none';
          row.style.opacity = op.toFixed(2);
        }
      }

      if (arrow) arrow.textContent = isCur ? '▶' : '';

      if (clip) {
        if (isCur && !isHovered) {
          const chars = Math.max(8, Math.ceil((0.28 + 0.72 * lineFrac) * lines[i].text.length));
          clip.style.maxWidth = `${chars}ch`;
        } else {
          clip.style.maxWidth = 'none';
        }
      }

      if (caret) {
        caret.textContent = isCur && !isHovered ? '|' : '';
      }
    }
  });

  return (
    <SpatialIdePane
      poseGetter={() => sceneState.panes.shaderEditor}
      portalRef={portalRef}
      bufIndex="buf 04"
      fileName={activeTab === 'frag' ? 'surface.frag.glsl' : 'icosahedron.vert.glsl'}
      flags="[LIVE ?raw]"
      widthPx={430}
      bezelWidth={4.36}
      bezelHeight={2.95}
      accentColor="#00f0ff"
      headerExtra={
        <div className={styles.shaderTabs}>
          <button
            type="button"
            className={`${styles.shaderTabBtn} ${activeTab === 'frag' ? styles.shaderTabActive : ''}`}
            onClick={() => setActiveTab('frag')}
          >
            FRAG
          </button>
          <button
            type="button"
            className={`${styles.shaderTabBtn} ${activeTab === 'vert' ? styles.shaderTabActive : ''}`}
            onClick={() => setActiveTab('vert')}
          >
            VERT
          </button>
        </div>
      }
    >
      <div
        ref={scrollBoxRef}
        className={styles.shaderScrollBox}
        onPointerEnter={() => {
          pointerInsideRef.current = true;
        }}
        onPointerLeave={() => {
          pointerInsideRef.current = false;
          hoveredRowRef.current = -1;
        }}
      >
        {lines.map((entry, idx) => (
          <button
            key={`${activeTab}-${entry.lineNo}`}
            ref={(el) => {
              rowRefs.current[idx] = el;
            }}
            type="button"
            className={styles.codeRow}
            onPointerEnter={() => {
              hoveredRowRef.current = idx;
              if (!entry.termInfo) return;
              const p = sceneState.panes.shaderEditor;
              setCursorLink('shader-term', entry.termInfo.term, entry.termInfo.tag, [
                p.x + 1.8,
                p.y,
                p.z,
              ]);
            }}
            onPointerLeave={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
            onFocus={() => {
              hoveredRowRef.current = idx;
              if (!entry.termInfo) return;
              const p = sceneState.panes.shaderEditor;
              setCursorLink('shader-term', entry.termInfo.term, entry.termInfo.tag, [
                p.x + 1.8,
                p.y,
                p.z,
              ]);
            }}
            onBlur={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
          >
            <span className={styles.lineNum}>{String(entry.lineNo).padStart(2, '0')}</span>
            <span
              ref={(el) => {
                arrowRefs.current[idx] = el;
              }}
              className={styles.execArrow}
              aria-hidden="true"
            />
            <span
              ref={(el) => {
                codeClipRefs.current[idx] = el;
              }}
              className={styles.glslCodeClip}
            >
              {renderGlslTokens(entry.text)}
            </span>
            <span
              ref={(el) => {
                caretRefs.current[idx] = el;
              }}
              className={styles.caretCursorCyan}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </SpatialIdePane>
  );
}
