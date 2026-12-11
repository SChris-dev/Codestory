import { useCallback, useEffect, useRef } from 'react';
import {
  clearCursorReticle,
  pointerState,
  sceneState,
  setCursorReticle,
} from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import styles from './MinimapScrubRail.module.css';

interface MinimapBar {
  widthPct: number;
  offsetPct: number;
  color: string;
}

const MINIMAP_BARS: readonly MinimapBar[] = Array.from({ length: 42 }, (_, i) => {
  const ratio = i / 41;
  const color =
    ratio < 0.2
      ? 'var(--amber)'
      : ratio < 0.45
        ? 'var(--cyan)'
        : ratio < 0.7
          ? 'var(--magenta)'
          : ratio < 0.9
            ? '#7ce8ff'
            : 'var(--emerald)';
  const widthPct = 36 + ((i * 29) % 58);
  const offsetPct = (i % 4) * 6;
  return { widthPct, offsetPct, color };
});

export function MinimapScrubRail() {
  const trackRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const draggingRef = useRef(false);

  const scrubFromClientY = useCallback((clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: ratio * maxScroll, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const syncLens = () => {
      const lens = lensRef.current;
      const track = trackRef.current;
      if (lens && track) {
        const travel = Math.max(0, track.clientHeight - lens.clientHeight);
        lens.style.transform = `translate3d(0, ${(sceneState.progress * travel).toFixed(1)}px, 0)`;
      }
      if (pctRef.current) {
        pctRef.current.textContent = `${Math.round(sceneState.progress * 100)}%`;
      }
    };
    gsap.ticker.add(syncLens);
    syncLens();
    return () => {
      gsap.ticker.remove(syncLens);
    };
  }, []);

  return (
    <aside
      className={styles.railWrap}
      aria-label="3D Timeline Minimap Scrubber"
      onPointerEnter={(e) => {
        if (!pointerState.isFrozenMode) {
          setCursorReticle('[SCRUB_MAP]', e.currentTarget);
        }
      }}
      onPointerLeave={() => {
        if (!draggingRef.current) clearCursorReticle();
      }}
      onPointerDown={(e) => {
        draggingRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        scrubFromClientY(e.clientY);
      }}
      onPointerMove={(e) => {
        if (draggingRef.current) {
          scrubFromClientY(e.clientY);
        }
      }}
      onPointerUp={(e) => {
        draggingRef.current = false;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }}
    >
      <span className={styles.railHeader}>MAP</span>
      <div ref={trackRef} className={styles.trackBody}>
        {MINIMAP_BARS.map((bar, idx) => (
          <span
            key={idx}
            className={styles.codeLine}
            style={{
              width: `${bar.widthPct}%`,
              marginLeft: `${bar.offsetPct}%`,
              backgroundColor: bar.color,
            }}
          />
        ))}
        <div ref={lensRef} className={styles.lens} aria-hidden="true" />
      </div>
      <span ref={pctRef} className={styles.percentReadout}>
        0%
      </span>
    </aside>
  );
}
