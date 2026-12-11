import { useEffect, useRef } from 'react';
import { ACT_SPECS } from '../engine/narrativeData';
import { sceneState } from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import styles from './ZPunchTitleOverlay.module.css';

export function ZPunchTitleOverlay() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const kickerRef = useRef<HTMLSpanElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let lastAct = -1;

    const tick = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;

      const { zPunchOpacity, zPunchProgress, zPunchActIndex } = sceneState.cinematography;
      if (zPunchOpacity <= 0.015) {
        if (wrap.style.visibility !== 'hidden') {
          wrap.style.visibility = 'hidden';
          wrap.style.opacity = '0';
        }
        return;
      }

      if (zPunchActIndex !== lastAct) {
        lastAct = zPunchActIndex;
        const spec = ACT_SPECS[zPunchActIndex];
        if (kickerRef.current) {
          kickerRef.current.textContent = `STAGE ${spec.actNumber} // ${spec.vimMode}`;
        }
        if (titleRef.current) {
          titleRef.current.textContent = spec.headlineAccessible;
          titleRef.current.style.color =
            zPunchActIndex === 4
              ? 'var(--phosphor)'
              : zPunchActIndex === 2
                ? 'var(--magenta)'
                : zPunchActIndex === 3
                  ? 'var(--cyan)'
                  : 'var(--amber)';
        }
      }

      // Slam forward past the camera along Z (-440px -> +260px) with motion stretch
      const zPx = -440 + zPunchProgress * 700;
      const scale = 0.45 + zPunchProgress * 1.45;
      const stretchX = 1 + Math.sin(zPunchProgress * Math.PI) * 0.14;
      const blurPx = (1 - zPunchOpacity) * 9;

      wrap.style.visibility = 'visible';
      wrap.style.opacity = Math.min(0.95, zPunchOpacity * 1.15).toFixed(3);
      wrap.style.transform = `translate3d(0, 0, ${zPx.toFixed(1)}px) scale3d(${(scale * stretchX).toFixed(3)}, ${scale.toFixed(3)}, 1)`;
      wrap.style.filter = blurPx > 0.3 ? `blur(${blurPx.toFixed(1)}px)` : 'none';
    };

    gsap.ticker.add(tick);
    tick();
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div className={styles.punchStage} aria-hidden="true">
      <div ref={wrapRef} className={styles.punchWordWrap}>
        <span ref={kickerRef} className={styles.punchKicker} />
        <span ref={titleRef} className={styles.punchTitle} />
      </div>
    </div>
  );
}
