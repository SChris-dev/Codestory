import { useCallback, useEffect, useRef } from 'react';
import {
  clearCursorReticle,
  pointerState,
  setCursorReticle,
  uiSettings,
} from '../engine/sceneState';
import { gsap } from '../lib/gsap';

export interface Magnetic3DOptions {
  tiltDeg?: number;
  pullPx?: number;
  liftZ?: number;
  cursorTag?: string;
  scrambleText?: string;
}

export function useMagnetic3D<T extends HTMLElement = HTMLButtonElement>(
  options: Magnetic3DOptions = {},
) {
  const {
    tiltDeg = 10,
    pullPx = 5,
    liftZ = 14,
    cursorTag = '[click]',
    scrambleText,
  } = options;

  const ref = useRef<T | null>(null);
  const quickRef = useRef<{
    rx: gsap.QuickToFunc;
    ry: gsap.QuickToFunc;
    x: gsap.QuickToFunc;
    y: gsap.QuickToFunc;
    z: gsap.QuickToFunc;
  } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    gsap.set(el, { transformPerspective: 750, transformStyle: 'preserve-3d' });
    quickRef.current = {
      rx: gsap.quickTo(el, 'rotationX', { duration: 0.24, ease: 'power3.out' }),
      ry: gsap.quickTo(el, 'rotationY', { duration: 0.24, ease: 'power3.out' }),
      x: gsap.quickTo(el, 'x', { duration: 0.24, ease: 'power3.out' }),
      y: gsap.quickTo(el, 'y', { duration: 0.24, ease: 'power3.out' }),
      z: gsap.quickTo(el, 'z', { duration: 0.24, ease: 'power3.out' }),
    };

    return () => {
      gsap.killTweensOf(el);
      quickRef.current = null;
    };
  }, []);

  const onPointerEnter = useCallback(
    (e: React.PointerEvent<T>) => {
      if (e.pointerType === 'touch' || pointerState.isFrozenMode) return;
      const el = ref.current;
      if (!el) return;

      setCursorReticle(cursorTag, el);

      if (scrambleText && !uiSettings.reducedMotion) {
        const target = el.querySelector<HTMLElement>('[data-scramble]');
        if (target) {
          gsap.to(target, {
            duration: 0.26,
            scrambleText: {
              text: scrambleText,
              chars: '01ABCDEFx:>_',
              speed: 0.6,
            },
            overwrite: true,
          });
        }
      }
    },
    [cursorTag, scrambleText],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<T>) => {
      if (e.pointerType === 'touch' || pointerState.isFrozenMode) return;
      const el = ref.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const px = (e.clientX - rect.left) / Math.max(1, rect.width);
      const py = (e.clientY - rect.top) / Math.max(1, rect.height);
      const nx = px * 2 - 1;
      const ny = py * 2 - 1;

      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);

      if (!uiSettings.tiltEnabled || uiSettings.reducedMotion || !quickRef.current) {
        return;
      }

      quickRef.current.rx(-ny * tiltDeg);
      quickRef.current.ry(nx * tiltDeg);
      quickRef.current.x(nx * pullPx);
      quickRef.current.y(ny * pullPx);
      quickRef.current.z(liftZ);
    },
    [liftZ, pullPx, tiltDeg],
  );

  const onPointerLeave = useCallback(() => {
    clearCursorReticle();
    if (!quickRef.current) return;
    quickRef.current.rx(0);
    quickRef.current.ry(0);
    quickRef.current.x(0);
    quickRef.current.y(0);
    quickRef.current.z(0);
  }, []);

  return {
    ref,
    magneticProps: {
      onPointerEnter,
      onPointerMove,
      onPointerLeave,
    },
  };
}
