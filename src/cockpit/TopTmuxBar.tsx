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
    cursorTag: `[JUMP_${spec.tmuxLabel}]`,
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
  const yawRef = useRef<HTMLSpanElement>(null);
  const pitchRef = useRef<HTMLSpanElement>(null);
  const distRef = useRef<HTMLSpanElement>(null);
  const velRef = useRef<HTMLSpanElement>(null);
  const fillRefs = useRef<(HTMLSpanElement | null)[]>([null, null, null, null, null]);

  useEffect(() => {
    const radToDeg = 180 / Math.PI;
    const updateTelemetry = () => {
      if (clockRef.current) {
        clockRef.current.textContent = `${sceneState.frameMs.toFixed(2)} / 16.67ms`;
      }
      if (yawRef.current) {
        const y = sceneState.camera.yaw * radToDeg;
        yawRef.current.textContent = `${y >= 0 ? '+' : ''}${y.toFixed(1)}°`;
      }
      if (pitchRef.current) {
        const pt = sceneState.camera.pitch * radToDeg;
        pitchRef.current.textContent = `${pt >= 0 ? '+' : ''}${pt.toFixed(1)}°`;
      }
      if (distRef.current) {
        distRef.current.textContent = `${sceneState.camera.distance.toFixed(1)}u`;
      }
      if (velRef.current) {
        const v = Math.abs(sceneState.scrollVelocity) * 100;
        velRef.current.textContent = `${v.toFixed(0)}%`;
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
    <header className={styles.topBar} aria-label="GPU Pipeline Navigation and Telemetry">
      <div className={styles.leftCluster}>
        <div className={styles.sessionBadge}>
          <span className={styles.sessionDot} aria-hidden="true" />
          <span>0x00→PIXEL // #04096</span>
        </div>
        <nav className={styles.tabList} role="tablist" aria-label="Pipeline Acts">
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
        <div className={styles.clockBlock} title="Illustrative timings inside a 60Hz 16.67ms budget">
          <span ref={clockRef} className={styles.clockValue}>
            0.00 / 16.67ms
          </span>
          <span className={styles.clockNote}>ILLUSTRATIVE</span>
        </div>
        <span className={`${styles.metric} ${styles.metricHideMd}`}>
          <span>YAW</span>
          <span ref={yawRef} className={styles.metricVal}>
            -8.0°
          </span>
        </span>
        <span className={`${styles.metric} ${styles.metricHideMd}`}>
          <span>PITCH</span>
          <span ref={pitchRef} className={styles.metricVal}>
            +4.0°
          </span>
        </span>
        <span className={styles.metric}>
          <span>Z</span>
          <span ref={distRef} className={styles.metricVal}>
            12.6u
          </span>
        </span>
        <span className={`${styles.metric} ${styles.metricHideMd}`}>
          <span>VEL</span>
          <span ref={velRef} className={styles.metricVal}>
            0%
          </span>
        </span>
      </div>
    </header>
  );
}
