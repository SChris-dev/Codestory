import { useEffect, useRef } from 'react';
import { ACT_SPECS } from '../engine/narrativeData';
import { sceneState, uiSettings } from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import styles from './AeMotionOverlay.module.css';

interface AeMotionOverlayProps {
  activeAct: 0 | 1 | 2 | 3 | 4;
}

const OUTER_R = 248;
const OUTER_CIRC = 2 * Math.PI * OUTER_R; // ~1558.23
const CHAPTER_TICKS = [0, 0.2, 0.45, 0.7, 0.9] as const;

export function AeMotionOverlay({ activeAct }: AeMotionOverlayProps) {
  const progressArcRef = useRef<SVGCircleElement>(null);
  const innerArcRef = useRef<SVGCircleElement>(null);
  const dialWrapRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<HTMLSpanElement>(null);
  const trRef = useRef<HTMLSpanElement>(null);
  const blRef = useRef<HTMLSpanElement>(null);
  const brRef = useRef<HTMLSpanElement>(null);
  const superTitleRef = useRef<HTMLSpanElement>(null);
  const trimRuleRef = useRef<HTMLSpanElement>(null);

  const spec = ACT_SPECS[activeAct];

  // After-Effects baseline-masked kinetic chapter wipe + horizontal trim-line reveal
  useEffect(() => {
    const titleEl = superTitleRef.current;
    const ruleEl = trimRuleRef.current;
    if (!titleEl || !ruleEl) return;

    gsap.killTweensOf([titleEl, ruleEl]);
    if (uiSettings.reducedMotion) {
      gsap.set(titleEl, { yPercent: 0, opacity: 1 });
      gsap.set(ruleEl, { scaleX: 1 });
      return;
    }

    gsap.fromTo(
      titleEl,
      { yPercent: 115, opacity: 0.2 },
      { yPercent: 0, opacity: 1, duration: 0.56, ease: 'power4.out' },
    );
    gsap.fromTo(
      ruleEl,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.62, ease: 'power3.out' },
    );
  }, [activeAct]);

  // Zero-blur GPU SVG Trim-Paths + velocity-reactive corner calipers
  useEffect(() => {
    const tick = () => {
      const p = sceneState.progress;
      const cut = sceneState.cinematography.cutPulse;
      const vel = Math.min(1, Math.abs(sceneState.scrollVelocity));

      if (progressArcRef.current) {
        progressArcRef.current.style.strokeDashoffset = (OUTER_CIRC * (1 - p)).toFixed(2);
      }

      if (innerArcRef.current) {
        innerArcRef.current.style.transform = `rotate(${(-p * 260).toFixed(2)}deg)`;
      }

      if (dialWrapRef.current) {
        const s = 1 + cut * 0.048 + vel * 0.018;
        dialWrapRef.current.style.transform = `scale3d(${s.toFixed(4)}, ${s.toFixed(4)}, 1)`;
      }

      const spread = uiSettings.reducedMotion ? 0 : vel * 14 + cut * 8;
      const px = spread.toFixed(1);
      if (tlRef.current) tlRef.current.style.transform = `translate3d(-${px}px, -${px}px, 0)`;
      if (trRef.current) trRef.current.style.transform = `translate3d(${px}px, -${px}px, 0)`;
      if (blRef.current) blRef.current.style.transform = `translate3d(-${px}px, ${px}px, 0)`;
      if (brRef.current) brRef.current.style.transform = `translate3d(${px}px, ${px}px, 0)`;
    };

    gsap.ticker.add(tick);
    tick();
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div className={styles.overlayStage} aria-hidden="true">
      {/* Centered Hairline SVG Trim-Path Calibration Astrolabe */}
      <div ref={dialWrapRef} className={styles.dialWrap}>
        <svg className={styles.dialSvg} viewBox="0 0 600 600" fill="none">
          {/* Subtle full guide circle */}
          <circle
            cx="300"
            cy="300"
            r={OUTER_R}
            stroke="rgba(0, 240, 255, 0.11)"
            strokeWidth="1"
          />

          {/* Live Trim-Path Progress Arc (0° -> 360° across 0.00ms -> 16.67ms) */}
          <circle
            ref={progressArcRef}
            cx="300"
            cy="300"
            r={OUTER_R}
            stroke="var(--cyan)"
            strokeWidth="1.6"
            strokeDasharray={OUTER_CIRC}
            strokeDashoffset={OUTER_CIRC}
            transform="rotate(-90 300 300)"
            opacity="0.58"
          />

          {/* Inner Counter-Rotating Dashed Trim-Arc */}
          <circle
            ref={innerArcRef}
            className={styles.innerArc}
            cx="300"
            cy="300"
            r="230"
            stroke="var(--amber)"
            strokeWidth="1"
            strokeDasharray="16 22 4 22"
            opacity="0.34"
          />

          {/* 5 Chapter Degree Calibration Ticks */}
          {CHAPTER_TICKS.map((t) => {
            const deg = t * 360 - 90;
            const rad = (deg * Math.PI) / 180;
            const x1 = 300 + Math.cos(rad) * (OUTER_R - 7);
            const y1 = 300 + Math.sin(rad) * (OUTER_R - 7);
            const x2 = 300 + Math.cos(rad) * (OUTER_R + 7);
            const y2 = 300 + Math.sin(rad) * (OUTER_R + 7);
            return (
              <line
                key={t}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(244, 246, 251, 0.36)"
                strokeWidth="1.2"
              />
            );
          })}
        </svg>
      </div>

      {/* Velocity-Reactive Precision Viewfinder Corner Calipers */}
      <span ref={tlRef} className={`${styles.caliper} ${styles.caliperTl}`} />
      <span ref={trRef} className={`${styles.caliper} ${styles.caliperTr}`} />
      <span ref={blRef} className={`${styles.caliper} ${styles.caliperBl}`} />
      <span ref={brRef} className={`${styles.caliper} ${styles.caliperBr}`} />

      {/* Top-Left Baseline-Masked Kinetic Chapter Callout (Editorial Safe Zone) */}
      <div className={styles.chapterSuper}>
        <div className={styles.maskClip}>
          <span
            ref={superTitleRef}
            className={styles.chapterTitle}
            style={{ color: spec.accentVar }}
          >
            {spec.actNumber} // {spec.punchWord}
          </span>
        </div>
        <span
          ref={trimRuleRef}
          className={styles.trimRule}
          style={{ background: spec.accentVar }}
        />
      </div>
    </div>
  );
}
