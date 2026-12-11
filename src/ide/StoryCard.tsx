import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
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
import { getIcosahedronData } from '../lib/ieee754';
import { renderCodeTokens } from './codeTokens';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

interface StoryCardProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

const ACT_ACCENTS = ['#ff9e00', '#00f0ff', '#ff3366', '#00f0ff', '#22ff66'] as const;
const PHOSPHOR_COMMIT_MSG = '> done in 16.67 ms · 0 frames dropped';

const GLOW_OPTIONS = [
  { label: 'WIDE', val: 1.4 },
  { label: 'MID', val: 2.6 },
  { label: 'THIN', val: 4.2 },
] as const;

const LINE_OPTIONS = [
  { label: 'OFF', val: 0 },
  { label: 'SOME', val: 0.35 },
  { label: 'ALL', val: 1.0 },
] as const;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function StoryCard({ portalRef }: StoryCardProps) {
  const ico = useMemo(() => getIcosahedronData(1.65), []);
  const [actIdx, setActIdx] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const [uniformRev, setUniformRev] = useState(0);

  const headlineVisualRef = useRef<HTMLSpanElement>(null);
  const phosphorTextRef = useRef<HTMLSpanElement>(null);
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const clipRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const caretRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const liveRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const liveCacheRef = useRef<string[]>([]);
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

  // Reset per-line ref arrays whenever the act switches
  useEffect(() => {
    const len = snippet.lines.length;
    rowRefs.current.length = len;
    clipRefs.current.length = len;
    caretRefs.current.length = len;
    liveRefs.current.length = len;
    liveCacheRef.current = Array(len).fill('');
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
      duration: 0.44,
      scrambleText: {
        text: spec.headlineAccessible,
        chars: '01ABCDEF_#>',
        speed: 0.65,
      },
      overwrite: true,
    });
    return () => {
      tween.kill();
    };
  }, [spec.headlineAccessible]);

  useEffect(() => {
    if (actIdx === 4 && phosphorTextRef.current) {
      const frac = 0.25 + 0.75 * sceneState.cinematography.caretCharProgress;
      const chars = Math.max(10, Math.ceil(frac * PHOSPHOR_COMMIT_MSG.length));
      phosphorTextRef.current.textContent = PHOSPHOR_COMMIT_MSG.slice(0, chars);
    }
  }, [actIdx]);

  // Ref-driven line typing, bokeh focus, live output comment, and Act V phosphor CRT readout
  useFrame(() => {
    if (sceneState.panes.storyCard.opacity <= 0.04) return;

    const lines = snippet.lines;
    const rows = lines.length;
    const caret = sceneState.cinematography.caretCharProgress;
    const bokeh = sceneState.cinematography.dofBokehScale;
    const hovered = hoveredRowRef.current;

    const exact = Math.min(rows - 0.0001, caret * rows);
    const active = Math.max(0, Math.min(rows - 1, Math.floor(exact)));
    const frac = exact - active;
    const done = caret >= 0.999;

    for (let i = 0; i < rows; i += 1) {
      const row = rowRefs.current[i];
      const clip = clipRefs.current[i];
      const caretEl = caretRefs.current[i];
      const liveEl = liveRefs.current[i];

      const isActive = !done && i === active;
      const isTyped = i < active || done;
      const isHovered = i === hovered;

      if (row) {
        row.classList.toggle(styles.codeRowActive, isActive);
        if (isHovered || isTyped || isActive) {
          row.style.opacity = '1';
          row.style.filter = 'none';
        } else {
          row.style.opacity = '0.22';
          row.style.filter = bokeh > 0.15 ? 'blur(1.2px)' : 'none';
        }
      }

      if (clip) {
        if (isActive && !isHovered) {
          const chars = Math.max(4, Math.ceil((0.25 + 0.75 * frac) * lines[i].text.length));
          clip.style.maxWidth = `${chars}ch`;
        } else {
          clip.style.maxWidth = 'none';
        }
      }

      if (caretEl) {
        caretEl.textContent = isActive && !isHovered ? '|' : '';
      }

      if (liveEl) {
        let nextLive = '';
        if (i === snippet.liveLine && isTyped) {
          if (actIdx === 0) {
            const k = Math.min(11, Math.floor(caret * 12));
            const v = ico.uniqueVertices[k];
            nextLive = `  # (${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;
          } else if (actIdx === 1) {
            nextLive = `  // i = ${Math.min(19, Math.floor(caret * 20))}`;
          } else if (actIdx === 2) {
            const painted = Math.round(clamp01((sceneState.progress - 0.45) / 0.25) * 9600);
            nextLive = `  // ${painted.toLocaleString('en-US')} painted`;
          } else if (actIdx === 3) {
            const deg = Math.round(
              ((sceneState.pipeline.lightAzimuth + interactiveUniforms.lightAngleOffset) * 180) /
                Math.PI,
            );
            const sign = deg >= 0 ? '+' : '';
            nextLive = `  # light at ${sign}${deg}°`;
          }
        }
        if (liveCacheRef.current[i] !== nextLive) {
          liveCacheRef.current[i] = nextLive;
          liveEl.textContent = nextLive;
        }
      }
    }

    if (actIdx === 4 && phosphorTextRef.current) {
      const pFrac = 0.25 + 0.75 * caret;
      const chars = Math.max(10, Math.ceil(pFrac * PHOSPHOR_COMMIT_MSG.length));
      phosphorTextRef.current.textContent = PHOSPHOR_COMMIT_MSG.slice(0, chars);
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
      widthPx={400}
      accentColor={ACT_ACCENTS[actIdx]}
      aboveBezel={
        <div className={styles.narrativeHeadlineWrap}>
          <span className={styles.actOverline}>
            STEP {spec.actNumber} · {spec.msStart.toFixed(1)} ms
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
              const resolvedIndex =
                line.link.index === 'live'
                  ? Math.min(19, Math.floor(sceneState.cinematography.caretCharProgress * 20))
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
              const resolvedIndex =
                line.link.index === 'live'
                  ? Math.min(19, Math.floor(sceneState.cinematography.caretCharProgress * 20))
                  : line.link.index;
              setCursorLink(line.link.kind, resolvedIndex, line.link.label);
            }}
            onBlur={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
          >
            <span className={styles.lineNum}>{String(i + 1).padStart(2, '0')}</span>
            <span
              ref={(el) => {
                clipRefs.current[i] = el;
              }}
              className={styles.glslCodeClip}
            >
              {renderCodeTokens(line.text)}
            </span>
            <span
              ref={(el) => {
                caretRefs.current[i] = el;
              }}
              className={styles.caretCursorCyan}
              aria-hidden="true"
            />
            <span
              ref={(el) => {
                liveRefs.current[i] = el;
              }}
              className={styles.liveComment}
            />
          </button>
        ))}
      </div>

      {actIdx === 4 && (
        <>
          <div className={styles.phosphorCrtCard}>
            <div className={styles.phosphorTypeLine}>
              <span ref={phosphorTextRef} />
              <span className={styles.caretCursorPhosphor} aria-hidden="true">
                |
              </span>
            </div>

            <div className={styles.vsyncSealRow}>
              <svg
                className={styles.vsyncEmblemSvg}
                viewBox="0 0 40 40"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="20"
                  cy="20"
                  r="17.5"
                  stroke="#22ff66"
                  strokeWidth="1.2"
                  strokeDasharray="3 2"
                  opacity="0.72"
                />
                <polygon
                  points="20,5 32,16 20,35 8,16"
                  stroke="#00f0ff"
                  strokeWidth="1.5"
                  fill="rgba(0, 240, 255, 0.12)"
                />
                <polyline
                  points="8,16 20,19 32,16"
                  stroke="#22ff66"
                  strokeWidth="1.1"
                />
                <line
                  x1="20"
                  y1="5"
                  x2="20"
                  y2="35"
                  stroke="#22ff66"
                  strokeWidth="1"
                  opacity="0.85"
                />
                <circle cx="20" cy="19" r="2.2" fill="#22ff66" />
              </svg>
              <div className={styles.vsyncSealMeta}>
                <span className={styles.vsyncSealTitle}>FRAME DONE · 60 PER SECOND</span>
                <span className={styles.vsyncSealSub}>DRAG THE DIAMOND TO SPIN IT</span>
              </div>
            </div>
          </div>

          <div className={styles.deckControls}>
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

            <div className={styles.deckRow}>
              <span className={styles.deckLabel}>GLOW</span>
              <div className={styles.chipGroup}>
                {GLOW_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`${styles.chipBtn} ${
                      Math.abs(interactiveUniforms.rimPower - opt.val) < 0.1
                        ? styles.chipBtnActive
                        : ''
                    }`}
                    onClick={() => updateInteractiveUniforms({ rimPower: opt.val })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.deckRow}>
              <span className={styles.deckLabel}>LINES</span>
              <div className={styles.chipGroup}>
                {LINE_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className={`${styles.chipBtn} ${
                      Math.abs(interactiveUniforms.wireOverlay - opt.val) < 0.05
                        ? styles.chipBtnActive
                        : ''
                    }`}
                    onClick={() => updateInteractiveUniforms({ wireOverlay: opt.val })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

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
          </div>
        </>
      )}
    </SpatialIdePane>
  );
}
