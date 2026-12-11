import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { ACT_SPECS, PALETTE_LABELS } from '../engine/narrativeData';
import {
  clearCursorLink,
  interactiveUniforms,
  PALETTE_MODES,
  resetOrbitAndUniforms,
  sceneState,
  setCursorLink,
  subscribeActChange,
  subscribeUniforms,
  uiSettings,
  updateInteractiveUniforms,
} from '../engine/sceneState';
import { getActSnippet } from '../engine/storySnippets';
import { gsap } from '../lib/gsap';
import { renderCodeTokens } from './codeTokens';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

interface StoryCardProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

const ACT_ACCENTS = ['#ff9e00', '#00f0ff', '#ff3366', '#00f0ff', '#22ff66'] as const;

export function StoryCard({ portalRef }: StoryCardProps) {
  const [actIdx, setActIdx] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const [uniformRev, setUniformRev] = useState(0);

  const headlineVisualRef = useRef<HTMLSpanElement>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hoveredRowRef = useRef<number>(-1);

  useEffect(() => {
    const unsubAct = subscribeActChange((next) => setActIdx(next));
    const unsubUni = subscribeUniforms(() => setUniformRev((n) => n + 1));
    return () => {
      unsubAct();
      unsubUni();
    };
  }, []);

  const spec = ACT_SPECS[actIdx];
  const snippet = getActSnippet(actIdx);

  useEffect(() => {
    rowRefs.current.length = snippet.lines.length;
    hoveredRowRef.current = -1;
  }, [actIdx, snippet.lines.length]);

  // Decode act headline cleanly once on entering each act (self-closing span -> zero React conflict)
  useEffect(() => {
    const el = headlineVisualRef.current;
    if (!el) return;
    gsap.killTweensOf(el);
    if (uiSettings.reducedMotion) {
      el.textContent = spec.headlineAccessible;
      return;
    }
    if (!el.textContent) {
      el.textContent = spec.headlineAccessible;
    }
    const tween = gsap.to(el, {
      duration: 0.36,
      scrambleText: {
        text: spec.headlineAccessible,
        chars: '01ABCDEF_#>',
        speed: 0.7,
      },
      overwrite: true,
    });
    return () => {
      tween.kill();
    };
  }, [spec.headlineAccessible]);

  // Zero-reflow, zero-blur class stepping for code lines during scroll
  useFrame(() => {
    if (sceneState.panes.storyCard.opacity <= 0.04) return;

    const rows = snippet.lines.length;
    if (rows === 0) return;

    const caret = sceneState.cinematography.caretCharProgress;
    const hovered = hoveredRowRef.current;
    const exact = Math.min(rows - 0.0001, caret * rows);
    const active = Math.max(0, Math.min(rows - 1, Math.floor(exact)));
    const done = caret >= 0.999;

    for (let i = 0; i < rows; i += 1) {
      const row = rowRefs.current[i];
      if (!row) continue;
      const isActive = !done && i === active;
      const isDim = !done && i > active && hovered !== i;
      row.classList.toggle(styles.codeRowActive, isActive);
      row.classList.toggle(styles.codeRowDim, isDim);
    }
  });

  void uniformRev;

  return (
    <SpatialIdePane
      poseGetter={() => sceneState.panes.storyCard}
      portalRef={portalRef}
      bufIndex={spec.actNumber}
      fileName={spec.bufferFile}
      flags={spec.lang}
      widthPx={286}
      accentColor={ACT_ACCENTS[actIdx]}
      aboveBezel={
        <div className={styles.narrativeHeadlineWrap}>
          <span className={styles.actOverline}>
            {spec.actNumber} · {spec.msStart.toFixed(1)} ms
          </span>
          <h1 className={styles.headline} aria-label={spec.headlineAccessible}>
            <span ref={headlineVisualRef} aria-hidden="true" />
          </h1>
        </div>
      }
    >
      <p className={styles.narrativeCopy}>{spec.narrative}</p>

      <div className={styles.codeBlock}>
        {snippet.lines.map((line, i) => (
          <button
            key={`${actIdx}-${i}`}
            ref={(el) => {
              rowRefs.current[i] = el;
            }}
            type="button"
            className={styles.codeRow}
            onPointerEnter={() => {
              hoveredRowRef.current = i;
              if (!line.link) return;
              const caret = sceneState.cinematography.caretCharProgress;
              const resolvedIndex =
                line.link.index === 'live'
                  ? line.link.kind === 'vertex'
                    ? Math.min(11, Math.floor(caret * 12))
                    : Math.min(19, Math.floor(caret * 20))
                  : line.link.index;
              setCursorLink(line.link.kind, resolvedIndex, line.link.label);
            }}
            onPointerLeave={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
            onFocus={() => {
              hoveredRowRef.current = i;
              if (!line.link) return;
              const caret = sceneState.cinematography.caretCharProgress;
              const resolvedIndex =
                line.link.index === 'live'
                  ? line.link.kind === 'vertex'
                    ? Math.min(11, Math.floor(caret * 12))
                    : Math.min(19, Math.floor(caret * 20))
                  : line.link.index;
              setCursorLink(line.link.kind, resolvedIndex, line.link.label);
            }}
            onBlur={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
          >
            <span className={styles.lineNum}>{String(i + 1).padStart(2, '0')}</span>
            <span className={styles.codeText}>{renderCodeTokens(line.text)}</span>
          </button>
        ))}
      </div>

      {actIdx === 4 && (
        <div className={styles.deckControls}>
          <div className={styles.deckRow}>
            <span className={styles.deckLabel}>COLOR</span>
            <div className={styles.chipGroup}>
              {PALETTE_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`${styles.chipBtn} ${
                    interactiveUniforms.paletteMode === mode ? styles.chipBtnActive : ''
                  }`}
                  onClick={() => updateInteractiveUniforms({ paletteMode: mode })}
                >
                  {PALETTE_LABELS[mode]}
                </button>
              ))}
              <button
                type="button"
                className={styles.chipBtn}
                onClick={resetOrbitAndUniforms}
              >
                RESET
              </button>
            </div>
          </div>

          <div className={styles.deckRow}>
            <span className={styles.deckLabel}>LIGHT</span>
            <input
              type="range"
              aria-label="Adjust light angle"
              className={styles.rangeInput}
              min={-Math.PI}
              max={Math.PI}
              step={0.05}
              value={interactiveUniforms.lightAngleOffset}
              onChange={(e) =>
                updateInteractiveUniforms({ lightAngleOffset: Number(e.target.value) })
              }
            />
          </div>
        </div>
      )}
    </SpatialIdePane>
  );
}
