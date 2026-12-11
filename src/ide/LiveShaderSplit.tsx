import { useFrame } from '@react-three/fiber';
import { type ReactNode, type RefObject, useMemo, useRef, useState } from 'react';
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
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const arrowRefs = useRef<(HTMLSpanElement | null)[]>([]);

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

  // Continuously step the active GLSL execution cursor bar on scroll with zero React rerenders
  useFrame(() => {
    const pose = sceneState.panes.shaderEditor;
    if (pose.opacity <= 0.04) return;

    const total = lines.length;
    if (total === 0) return;

    const activeIdx = Math.min(
      total - 1,
      Math.max(0, Math.floor(((sceneState.pipeline.activeShaderLine - 1) / 25) * total)),
    );

    for (let i = 0; i < total; i += 1) {
      const isCur = i === activeIdx;
      const row = rowRefs.current[i];
      const arrow = arrowRefs.current[i];
      if (row) row.classList.toggle(styles.codeRowActive, isCur);
      if (arrow) arrow.textContent = isCur ? '▶' : '';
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
      bezelWidth={4.18}
      bezelHeight={2.88}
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
      <div className={styles.shaderScrollBox}>
        {lines.map((entry, idx) => (
          <button
            key={`${activeTab}-${entry.lineNo}`}
            ref={(el) => {
              rowRefs.current[idx] = el;
            }}
            type="button"
            className={styles.codeRow}
            onPointerEnter={() => {
              if (!entry.termInfo) return;
              const p = sceneState.panes.shaderEditor;
              setCursorLink('shader-term', entry.termInfo.term, entry.termInfo.tag, [
                p.x + 1.8,
                p.y,
                p.z,
              ]);
            }}
            onPointerLeave={clearCursorLink}
            onFocus={() => {
              if (!entry.termInfo) return;
              const p = sceneState.panes.shaderEditor;
              setCursorLink('shader-term', entry.termInfo.term, entry.termInfo.tag, [
                p.x + 1.8,
                p.y,
                p.z,
              ]);
            }}
            onBlur={clearCursorLink}
          >
            <span className={styles.lineNum}>{String(entry.lineNo).padStart(2, '0')}</span>
            <span
              ref={(el) => {
                arrowRefs.current[idx] = el;
              }}
              className={styles.execArrow}
              aria-hidden="true"
            />
            <span style={{ whiteSpace: 'pre', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {renderGlslTokens(entry.text)}
            </span>
          </button>
        ))}
      </div>
    </SpatialIdePane>
  );
}
