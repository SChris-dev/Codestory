import { useEffect } from 'react';
import { ACT_SPECS } from '../engine/narrativeData';
import { snippetToPlainText } from '../engine/storySnippets';
import styles from './StaticFallbackStory.module.css';

interface StaticFallbackStoryProps {
  reason?: string;
}

export function StaticFallbackStory({
  reason = "3D isn't available in this browser, so here's the story as text.",
}: StaticFallbackStoryProps) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className={styles.fallbackPage}>
      <header className={styles.banner}>
        <h1 className={styles.bannerTitle}>Codestory — How Code Becomes a Diamond</h1>
        <p className={styles.bannerNote}>{reason}</p>
      </header>

      <div className={styles.actsGrid}>
        {ACT_SPECS.map((spec) => (
          <article key={spec.id} className={styles.actCard}>
            <div className={styles.cardTop}>
              <span className={styles.modeTag} style={{ background: spec.accentVar }}>
                {spec.actNumber} · {spec.vimMode}
              </span>
              <span>{spec.commandPrompt}</span>
              <span className={styles.clockTag}>
                {spec.msStart.toFixed(1)}–{spec.msEnd.toFixed(1)} ms
              </span>
            </div>

            <h2 className={styles.actHeading}>{spec.headlineAccessible}</h2>
            <p className={styles.actBody}>{spec.narrative}</p>
            <pre className={styles.codeBlock}>{snippetToPlainText(spec.index)}</pre>
          </article>
        ))}
      </div>
    </main>
  );
}
