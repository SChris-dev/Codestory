import { useEffect, useMemo } from 'react';
import { ACT_SPECS, ASCII_RAMP } from '../engine/narrativeData';
import { getIcosahedronData } from '../lib/ieee754';
import fragRaw from '../scene/shaders/surface.frag.glsl?raw';
import styles from './StaticFallbackStory.module.css';

interface StaticFallbackStoryProps {
  reason?: string;
}

export function StaticFallbackStory({
  reason = 'WebGL2 context unavailable — rendering accessible static terminal debugger transcript.',
}: StaticFallbackStoryProps) {
  const ico = useMemo(() => getIcosahedronData(1.65), []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className={styles.fallbackPage}>
      <header className={styles.banner}>
        <h1 className={styles.bannerTitle}>0x00 → PIXEL // THE 16.67ms DEADLINE</h1>
        <p className={styles.bannerNote}>[STATIC_TERMINAL_MODE] {reason}</p>
      </header>

      <div className={styles.actsGrid}>
        {ACT_SPECS.map((spec) => (
          <article key={spec.id} className={styles.actCard}>
            <div className={styles.cardTop}>
              <span className={styles.modeTag} style={{ background: spec.accentVar }}>
                {spec.actNumber} // {spec.vimMode}
              </span>
              <span>{spec.commandPrompt}</span>
              <span className={styles.clockTag}>
                {spec.msStart.toFixed(2)} → {spec.msEnd.toFixed(2)} ms [ILLUSTRATIVE]
              </span>
            </div>

            <h2 className={styles.actHeading}>{spec.headlineAccessible}</h2>
            <p className={styles.actBody}>{spec.narrative}</p>

            {spec.index === 0 && (
              <pre className={styles.codeBlock}>
                {ico.uniqueVertices
                  .map(
                    (v) =>
                      `${v.addressHex}  ${v.hexX} ${v.hexY} ${v.hexZ}  | vec3(${v.floatX}, ${v.floatY}, ${v.floatZ})`,
                  )
                  .join('\n')}
              </pre>
            )}

            {spec.index === 2 && (
              <pre className={styles.codeBlock}>
                {`PRIMITIVES: 20 TRIANGLES · SAMPLE_GRID: NEAREST\nASCII_LUMINANCE_LUT: "${ASCII_RAMP}"`}
              </pre>
            )}

            {spec.index === 3 && <pre className={styles.codeBlock}>{fragRaw}</pre>}
          </article>
        ))}
      </div>
    </main>
  );
}
