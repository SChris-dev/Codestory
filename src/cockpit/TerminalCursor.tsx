import { useEffect, useRef } from 'react';
import {
  cursorLinkTarget,
  cursorReticleState,
  pointerState,
  uiSettings,
} from '../engine/sceneState';
import { gsap } from '../lib/gsap';
import styles from './TerminalCursor.module.css';

export function TerminalCursor() {
  const reticleRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);
  const tagRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFine = window.matchMedia('(pointer: fine)').matches;
    if (!isFine || pointerState.isFrozenMode) {
      return;
    }

    document.body.classList.add('custom-cursor-active');

    const reticle = reticleRef.current;
    const core = coreRef.current;
    const tag = tagRef.current;
    if (!reticle || !core || !tag) {
      return () => {
        document.body.classList.remove('custom-cursor-active');
      };
    }

    const qRetX = gsap.quickTo(reticle, 'x', { duration: 0.14, ease: 'power3.out' });
    const qRetY = gsap.quickTo(reticle, 'y', { duration: 0.14, ease: 'power3.out' });
    const qCoreX = gsap.quickTo(core, 'x', { duration: 0.04, ease: 'none' });
    const qCoreY = gsap.quickTo(core, 'y', { duration: 0.04, ease: 'none' });
    const qTagX = gsap.quickTo(tag, 'x', { duration: 0.16, ease: 'power3.out' });
    const qTagY = gsap.quickTo(tag, 'y', { duration: 0.16, ease: 'power3.out' });

    let lastTag = '';
    let lastSnapped = false;

    const tick = () => {
      if (uiSettings.reducedMotion || pointerState.isTouch || pointerState.isFrozenMode) {
        reticle.style.opacity = '0';
        core.style.opacity = '0';
        tag.style.opacity = '0';
        return;
      }

      reticle.style.opacity = '1';
      core.style.opacity = '1';

      const cx = pointerState.clientX;
      const cy = pointerState.clientY;
      qCoreX(cx);
      qCoreY(cy);

      const snapped = cursorReticleState.snapped && cursorReticleState.targetRect !== null;
      if (snapped && cursorReticleState.targetRect) {
        const r = cursorReticleState.targetRect;
        const w = Math.min(260, Math.max(28, r.width + 10));
        const h = Math.min(84, Math.max(24, r.height + 8));
        reticle.style.width = `${w}px`;
        reticle.style.height = `${h}px`;
        reticle.style.marginLeft = `${-w * 0.5}px`;
        reticle.style.marginTop = `${-h * 0.5}px`;
        qRetX(r.left + r.width * 0.5);
        qRetY(r.top + r.height * 0.5);
      } else {
        reticle.style.width = '28px';
        reticle.style.height = '28px';
        reticle.style.marginLeft = '-14px';
        reticle.style.marginTop = '-14px';
        qRetX(cx);
        qRetY(cy);
      }

      if (snapped !== lastSnapped) {
        lastSnapped = snapped;
        reticle.classList.toggle(styles.reticleSnapped, snapped);
      }

      const activeTag =
        cursorLinkTarget.label ||
        cursorReticleState.tag ||
        (pointerState.isDraggingOrbit ? '[spinning]' : '');

      if (activeTag !== lastTag) {
        lastTag = activeTag;
        tag.textContent = activeTag;
        tag.classList.toggle(styles.tagVisible, activeTag.length > 0);
      }
      if (activeTag.length > 0) {
        qTagX(cx + 18);
        qTagY(cy + 16);
      }
    };

    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      document.body.classList.remove('custom-cursor-active');
    };
  }, []);

  if (typeof window !== 'undefined' && pointerState.isFrozenMode) {
    return null;
  }

  return (
    <div className={styles.cursorLayer} aria-hidden="true">
      <div ref={reticleRef} className={styles.reticle} />
      <div ref={coreRef} className={styles.core} />
      <div ref={tagRef} className={styles.tag} />
    </div>
  );
}
