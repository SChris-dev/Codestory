import { useRef } from 'react';
import { useMasterScrollEngine } from './engine/masterTimeline';
import { ACT_SPECS } from './engine/narrativeData';
import { getIcosahedronData } from './lib/ieee754';
import { hasWebGL2, parseFrozenProgress } from './lib/webglDetect';

export default function App() {
  const trackRef = useRef<HTMLDivElement>(null);
  const frozenP = parseFrozenProgress();
  const webgl2Ready = hasWebGL2();
  const ico = getIcosahedronData();

  useMasterScrollEngine(trackRef, frozenP, false);

  return (
    <main>
      <div ref={trackRef} className="scroll-track">
        {ACT_SPECS.map((act) => (
          <section key={act.id} className="scroll-act-landmark sr-only">
            <h2>{act.headlineAccessible}</h2>
            <p>{act.narrative}</p>
          </section>
        ))}
      </div>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <p style={{ color: 'var(--cyan)' }}>
          0x00 → PIXEL · {ico.uniqueVertices.length} VERTS · WEBGL2: {webgl2Ready ? 'ON' : 'OFF'}
        </p>
      </div>
    </main>
  );
}
