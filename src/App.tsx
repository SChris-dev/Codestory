import { CYBER_EASE, gsap } from './lib/gsap';
import { hasWebGL2, parseFrozenProgress } from './lib/webglDetect';

export default function App() {
  const webgl2Ready = hasWebGL2();
  const frozenP = parseFrozenProgress();
  void CYBER_EASE;
  void gsap;

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--void)',
        color: 'var(--ink)',
        fontFamily: 'var(--font-mono)',
      }}
    >
      <div>
        <p style={{ color: 'var(--cyan)', margin: 0 }}>
          0x00 → PIXEL // THE 16.67ms DEADLINE
        </p>
        <p style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '0.5rem' }}>
          WEBGL2: {webgl2Ready ? 'READY' : 'FALLBACK'} · P: {frozenP ?? 'LIVE'}
        </p>
      </div>
    </main>
  );
}
