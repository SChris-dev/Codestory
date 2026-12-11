import { useEffect, useRef } from 'react';
import { scrollToAct } from '../engine/masterTimeline';
import { ACT_SPECS, type ActNarrativeSpec } from '../engine/narrativeData';
import { sceneState } from '../engine/sceneState';
import { useMagnetic3D } from '../hooks/useMagnetic3D';
import { gsap } from '../lib/gsap';
import styles from './TopTmuxBar.module.css';

interface TmuxTabButtonProps {
  spec: ActNarrativeSpec;
  isActive: boolean;
  fillRef: (el: HTMLSpanElement | null) => void;
}

function TmuxTabButton({ spec, isActive, fillRef }: TmuxTabButtonProps) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const { ref, magneticProps } = useMagnetic3D<HTMLButtonElement>({
    tiltDeg: 11,
    pullPx: 4,
    liftZ: 12,
    cursorTag: `[go to ${spec.punchWord.toLowerCase()}]`,
    scrambleText: spec.tmuxLabel,
  });

  useEffect(() => {
    const el = labelRef.current;
    if (!el) return;
    gsap.killTweensOf(el);
    el.textContent = spec.tmuxLabel;
  }, [spec.tmuxLabel]);

  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      aria-label={spec.tmuxLabel}
      aria-selected={isActive}
      className={`${styles.tmuxTab} ${isActive ? styles.tmuxTabActive : ''}`}
      onClick={() => scrollToAct(spec.index)}
      {...magneticProps}
    >
      <span ref={labelRef} data-scramble aria-hidden="true" />
      <span ref={fillRef} className={styles.tabFill} aria-hidden="true" />
    </button>
  );
}

interface TopTmuxBarProps {
  activeAct: 0 | 1 | 2 | 3 | 4;
}

export function TopTmuxBar({ activeAct }: TopTmuxBarProps) {
  const clockRef = useRef<HTMLSpanElement>(null);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([null, null, null, null, null]);

  useEffect(() => {
    const updateTelemetry = () => {
      if (clockRef.current) {
        clockRef.current.textContent = `${sceneState.frameMs.toFixed(2)} ms / 16.67`;
      }

      const p = sceneState.progress;
      for (let i = 0; i < ACT_SPECS.length; i += 1) {
        const fill = fillRefs.current[i];
        if (!fill) continue;
        const spec = ACT_SPECS[i];
        const ratio = Math.max(
          0,
          Math.min(1, (p - spec.scrollStart) / (spec.scrollEnd - spec.scrollStart)),
        );
        fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    };

    gsap.ticker.add(updateTelemetry);
    updateTelemetry();
    return () => {
      gsap.ticker.remove(updateTelemetry);
    };
  }, []);

  return (
    <header className={styles.topBar} aria-label="Story steps">
      <div className={styles.leftCluster}>
        <div className={styles.sessionBadge}>
          <span className={styles.sessionDot} aria-hidden="true" />
          <span>~/codestory</span>
        </div>
        <nav className={styles.tabList} role="tablist" aria-label="Story steps">
          {ACT_SPECS.map((spec, idx) => (
            <TmuxTabButton
              key={spec.id}
              spec={spec}
              isActive={activeAct === spec.index}
              fillRef={(el) => {
                fillRefs.current[idx] = el;
              }}
            />
          ))}
        </nav>
      </div>

      <div className={styles.telemetryCluster}>
        <div className={styles.clockBlock} title="One frame inside a 60Hz 16.67ms budget">
          <span ref={clockRef} className={styles.clockValue}>
            0.00 ms / 16.67
          </span>
          <span className={styles.clockNote}>ONE FRAME</span>
        </div>
      </div>
    </header>
  );
}
