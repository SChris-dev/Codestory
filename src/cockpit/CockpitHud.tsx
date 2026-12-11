import { useEffect, useRef, useState } from 'react';
import {
  pointerState,
  sceneState,
  subscribeActChange,
  uiSettings,
} from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import { BottomLualine } from './BottomLualine';
import styles from './CockpitHud.module.css';
import { MinimapScrubRail } from './MinimapScrubRail';
import { TopTmuxBar } from './TopTmuxBar';
import { WarningCascadeStack } from './WarningCascadeStack';
import { ZPunchTitleOverlay } from './ZPunchTitleOverlay';

export function CockpitHud() {
  const [activeAct, setActiveAct] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const planeRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeActChange((next) => setActiveAct(next));
  }, []);

  // 3D perspective cockpit tilt tracks pointer NDC + scroll velocity pitch via gsap.quickTo
  useEffect(() => {
    const plane = planeRef.current;
    if (!plane) return;

    const qRotX = gsap.quickTo(plane, 'rotationX', { duration: 0.35, ease: 'power3.out' });
    const qRotY = gsap.quickTo(plane, 'rotationY', { duration: 0.35, ease: 'power3.out' });

    const tick = () => {
      if (
        !uiSettings.tiltEnabled ||
        uiSettings.reducedMotion ||
        pointerState.isTouch ||
        pointerState.isFrozenMode
      ) {
        qRotX(0);
        qRotY(0);
      } else {
        const velPitch = sceneState.scrollVelocity * -2.2;
        qRotX(pointerState.ndcY * 2.2 + velPitch);
        qRotY(pointerState.ndcX * 2.6);
      }

      if (hintRef.current) {
        const hide = sceneState.progress > 0.035;
        hintRef.current.classList.toggle(styles.scrollHintHidden, hide);
      }
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <>
      <ZPunchTitleOverlay />
      <WarningCascadeStack />
      <div className={styles.cockpitStage}>
        <div ref={planeRef} className={styles.cockpitPlane}>
          <div className={styles.topSlot}>
            <TopTmuxBar activeAct={activeAct} />
          </div>

          <div className={styles.middleSlot}>
            <div className={styles.minimapSlot}>
              <MinimapScrubRail />
            </div>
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
