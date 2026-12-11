import { useEffect, useRef } from 'react';
import { sceneState } from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import styles from './WarningCascadeStack.module.css';

const ALERTS = [
  {
    code: 'DEADLINE_WARN',
    text: '4.57ms BUDGET REMAINING — DISPATCHING 560 FRAGMENT ALU THREADS',
    zBase: -110,
    rotZ: -4.2,
    dir: -1,
    amber: false,
  },
  {
    code: 'ALU_PRESSURE',
    text: 'INTERPOLATING BARYCENTRIC FACE NORMALS & GRAZING FRESNEL RIM',
    zBase: 0,
    rotZ: 2.1,
    dir: 1,
    amber: true,
  },
  {
    code: 'VSYNC_LOCK_IN',
    text: '60.0Hz DISPLAY BEAM REFRESH IMMINENT — ZERO DROPPED FRAMES',
    zBase: 110,
    rotZ: -3.1,
    dir: -1,
    amber: false,
  },
] as const;

export function WarningCascadeStack() {
  const stageRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);

  useEffect(() => {
    const tick = () => {
      const stage = stageRef.current;
      if (!stage) return;

      const c = sceneState.cinematography.warningCascade;
      if (c <= 0.015) {
        if (stage.style.visibility !== 'hidden') {
          stage.style.visibility = 'hidden';
          stage.style.opacity = '0';
        }
        return;
      }

      stage.style.visibility = 'visible';
      stage.style.opacity = Math.min(1, c * 1.15).toFixed(3);

      const pRel = (sceneState.progress - 0.675) / (0.745 - 0.675) - 0.5;
      for (let i = 0; i < ALERTS.length; i += 1) {
        const el = itemRefs.current[i];
        if (!el) continue;
        const a = ALERTS[i];
        const slideX = a.dir * pRel * 320;
        const z = a.zBase + c * 40;
        el.style.transform = `translate3d(${slideX.toFixed(1)}px, 0, ${z.toFixed(1)}px) rotateZ(${a.rotZ}deg)`;
      }
    };

    gsap.ticker.add(tick);
    tick();
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div ref={stageRef} className={styles.cascadeStage} aria-hidden="true">
      {ALERTS.map((alert, idx) => (
        <div
          key={alert.code}
          ref={(el) => {
            itemRefs.current[idx] = el;
          }}
          className={`${styles.banner} ${alert.amber ? styles.bannerAmber : ''}`}
        >
          <span className={`${styles.badge} ${alert.amber ? styles.badgeAmber : ''}`}>
            ⚠ {alert.code}
          </span>
          <span>{alert.text}</span>
        </div>
      ))}
    </div>
  );
}
