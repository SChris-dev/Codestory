import { useEffect, useMemo, useRef } from 'react';
import { CockpitHud } from './cockpit/CockpitHud';
import { MobileSpatialDeck } from './cockpit/MobileSpatialDeck';
import { StaticFallbackStory } from './cockpit/StaticFallbackStory';
import { TerminalCursor } from './cockpit/TerminalCursor';
import { WebGLErrorBoundary } from './cockpit/WebGLErrorBoundary';
import { scrollToAct, useMasterScrollEngine } from './engine/masterTimeline';
import { ACT_SPECS } from './engine/narrativeData';
import {
  resetOrbitAndUniforms,
  uiSettings,
  updateUiSettings,
} from './engine/sceneState';
import { useReducedMotion } from './hooks/useReducedMotion';
import { hasWebGL2, parseFrozenProgress } from './lib/webglDetect';
import { StageCanvas } from './scene/StageCanvas';

export default function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const frozenP = useMemo(() => parseFrozenProgress(), []);
  const webgl2Ready = useMemo(() => hasWebGL2(), []);

  useMasterScrollEngine(trackRef, frozenP, reducedMotion);

  // Neovim / Tmux keyboard shortcuts: 1-5 jump acts, t toggles 3D tilt, f toggles FX, r resets 3D orbit
  useEffect(() => {
    if (!webgl2Ready || frozenP !== null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1') scrollToAct(0);
      else if (e.key === '2') scrollToAct(1);
      else if (e.key === '3') scrollToAct(2);
      else if (e.key === '4') scrollToAct(3);
      else if (e.key === '5') scrollToAct(4);
      else if (e.key.toLowerCase() === 't') {
        updateUiSettings({ tiltEnabled: !uiSettings.tiltEnabled });
      } else if (e.key.toLowerCase() === 'f') {
        updateUiSettings({ postFxEnabled: !uiSettings.postFxEnabled });
      } else if (e.key.toLowerCase() === 'r') {
        resetOrbitAndUniforms();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [frozenP, webgl2Ready]);

  if (!webgl2Ready) {
    return <StaticFallbackStory />;
  }

  return (
    <WebGLErrorBoundary>
      <main>
        <div ref={trackRef} className="scroll-track" id="scroll-track">
          {ACT_SPECS.map((act) => (
            <section
              key={act.id}
              className="scroll-act-landmark sr-only"
              aria-label={`${act.actNumber} ${act.headlineAccessible}`}
            >
              <h2>{act.headlineAccessible}</h2>
              <p>{act.narrative}</p>
            </section>
          ))}
        </div>

        <StageCanvas />
        <MobileSpatialDeck />
        <CockpitHud />
        <TerminalCursor />
      </main>
    </WebGLErrorBoundary>
  );
}
