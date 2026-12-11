import { useEffect, useRef, useState } from 'react';
import { sceneState, subscribeActChange } from '../engine/sceneState';
import { AeMotionOverlay } from './AeMotionOverlay';
import { BottomLualine } from './BottomLualine';
import styles from './CockpitHud.module.css';
import { TopTmuxBar } from './TopTmuxBar';

export function CockpitHud() {
  const [activeAct, setActiveAct] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const hintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeActChange((next) => setActiveAct(next));
  }, []);

  // Zero-ticker passive scroll listener to hide initial scroll prompt
  useEffect(() => {
    const syncHint = () => {
      if (!hintRef.current) return;
      const hide = window.scrollY > 40 || sceneState.progress > 0.03;
      hintRef.current.classList.toggle(styles.scrollHintHidden, hide);
    };
    syncHint();
    window.addEventListener('scroll', syncHint, { passive: true });
    return () => window.removeEventListener('scroll', syncHint);
  }, []);

  return (
    <>
      <AeMotionOverlay activeAct={activeAct} />
      <div className={styles.cockpitStage}>
        <div className={styles.cockpitPlane}>
          <div className={styles.topSlot}>
            <TopTmuxBar activeAct={activeAct} />
          </div>

          <div ref={hintRef} className={styles.scrollHint} aria-hidden="true">
            ↓ scroll to build the diamond ↓
          </div>

          <div className={styles.bottomSlot}>
            <BottomLualine activeAct={activeAct} />
          </div>
        </div>
      </div>
    </>
  );
}
