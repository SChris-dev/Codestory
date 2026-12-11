import { type RefObject, useEffect, useRef, useState } from 'react';
import { ACT_SPECS } from '../engine/narrativeData';
import {
  interactiveUniforms,
  PALETTE_MODES,
  resetOrbitAndUniforms,
  sceneState,
  subscribeActChange,
  subscribeUniforms,
  uiSettings,
  updateInteractiveUniforms,
} from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

interface NarrativeTerminalPaneProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

export function NarrativeTerminalPane({ portalRef }: NarrativeTerminalPaneProps) {
  const [actIdx, setActIdx] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const [uniformRev, setUniformRev] = useState(0);
  const headlineVisualRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const unsubAct = subscribeActChange((next) => setActIdx(next));
    const unsubUni = subscribeUniforms(() => setUniformRev((n) => n + 1));
    return () => {
      unsubAct();
      unsubUni();
    };
  }, []);

  const spec = ACT_SPECS[actIdx];

  // Decode act headline cleanly once on entering each act (< 520ms, SR gets final text only)
  // Span has zero React children so GSAP ScrambleText DOM mutations never conflict with React reconciliation.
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
      duration: 0.48,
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

  void uniformRev;

  return (
    <SpatialIdePane
      poseGetter={() => sceneState.panes.narrativeTerminal}
      portalRef={portalRef}
      bufIndex={`ACT ${spec.actNumber}`}
      fileName={spec.bufferTab}
      flags={`[${spec.vimMode}]`}
      widthPx={410}
      bezelWidth={4.2}
      bezelHeight={actIdx === 4 ? 2.85 : 1.85}
      accentColor={actIdx === 4 ? '#10f5a0' : actIdx === 0 ? '#ff9e00' : '#00f0ff'}
      aboveBezel={
        <div className={styles.narrativeHeadlineWrap}>
          <span className={styles.actOverline}>
            {spec.actNumber} // {spec.msStart.toFixed(2)} → {spec.msEnd.toFixed(2)} MS
          </span>
          <h1 className={styles.headline} aria-label={spec.headlineAccessible}>
            <span ref={headlineVisualRef} aria-hidden="true" />
          </h1>
        </div>
      }
    >
      <p className={styles.narrativeCopy}>{spec.narrative}</p>

      {/* Act V Interactive 3D Command Deck */}
      {actIdx === 4 && (
        <div className={styles.deckControls}>
          <div className={styles.deckRow}>
            <span className={styles.deckLabel}>uLightAzimuth</span>
            <input
              type="range"
              aria-label="Adjust light azimuth angle"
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
            <span className={styles.deckLabel}>uRimPower</span>
            <div className={styles.chipGroup}>
              {[1.4, 2.6, 4.2].map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`${styles.chipBtn} ${
                    Math.abs(interactiveUniforms.rimPower - val) < 0.1 ? styles.chipBtnActive : ''
                  }`}
                  onClick={() => updateInteractiveUniforms({ rimPower: val })}
                >
                  {val.toFixed(1)}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.deckRow}>
            <span className={styles.deckLabel}>uWireOverlay</span>
            <div className={styles.chipGroup}>
              {[
                { label: 'OFF', val: 0 },
                { label: 'MID', val: 0.35 },
                { label: 'MAX', val: 1.0 },
              ].map((opt) => (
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
            <span className={styles.deckLabel}>PALETTE</span>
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
                  {mode.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                className={styles.chipBtn}
                onClick={resetOrbitAndUniforms}
              >
                RST
              </button>
            </div>
          </div>
        </div>
      )}
    </SpatialIdePane>
  );
}
