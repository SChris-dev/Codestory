import { useMemo, useRef } from 'react';
import { CockpitHud } from './cockpit/CockpitHud';
import { TerminalCursor } from './cockpit/TerminalCursor';
import { useMasterScrollEngine } from './engine/masterTimeline';
import { ACT_SPECS } from './engine/narrativeData';
import { useReducedMotion } from './hooks/useReducedMotion';
import { hasWebGL2, parseFrozenProgress } from './lib/webglDetect';
import { StageCanvas } from './scene/StageCanvas';

export default function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const frozenP = useMemo(() => parseFrozenProgress(), []);
  const webgl2Ready = useMemo(() => hasWebGL2(), []);

  useMasterScrollEngine(trackRef, frozenP, reducedMotion);

  return (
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

      {webgl2Ready && (
        <>
          <StageCanvas />
          <CockpitHud />
        </>
      )}
      <TerminalCursor />
    </main>
  );
}
