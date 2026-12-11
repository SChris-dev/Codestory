import { useEffect, useState } from 'react';
import { ACT_SPECS, PALETTE_LABELS } from '../engine/narrativeData';
import {
  interactiveUniforms,
  PALETTE_MODES,
  resetOrbitAndUniforms,
  sceneState,
  subscribeActChange,
  subscribeUniforms,
  updateInteractiveUniforms,
} from '../engine/sceneState';
import { snippetToPlainText } from '../engine/storySnippets';
import styles from './MobileSpatialDeck.module.css';

export function MobileSpatialDeck() {
  const [actIdx, setActIdx] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const [tab, setTab] = useState<'story' | 'code'>('story');
  const [uniRev, setUniRev] = useState(0);

  useEffect(() => {
    const u1 = subscribeActChange((next) => setActIdx(next));
    const u2 = subscribeUniforms(() => setUniRev((n) => n + 1));
    return () => {
      u1();
      u2();
    };
  }, []);

  void uniRev;
  const spec = ACT_SPECS[actIdx];

  return (
    <section className={styles.mobileDeck} aria-label="Story panel">
      <div className={styles.deckHeader}>
        <span className={styles.deckTitle}>
          [{spec.actNumber}] {spec.bufferFile}
        </span>
        <div className={styles.tabGroup}>
          <button
            type="button"
            className={`${styles.tabBtn} ${tab === 'story' ? styles.tabBtnActive : ''}`}
            onClick={() => setTab('story')}
          >
            STORY
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${tab === 'code' ? styles.tabBtnActive : ''}`}
            onClick={() => setTab('code')}
          >
            CODE
          </button>
        </div>
      </div>

      <div className={styles.deckBody}>
        {tab === 'story' ? (
          <>
            <h2 className={styles.mobileHeadline}>{spec.headlineAccessible}</h2>
            <p className={styles.mobileCopy}>{spec.narrative}</p>
            {actIdx === 4 && (
              <div className={styles.uniformStrip}>
                {PALETTE_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`${styles.chip} ${
                      interactiveUniforms.paletteMode === mode ? styles.chipActive : ''
                    }`}
                    onClick={() => updateInteractiveUniforms({ paletteMode: mode })}
                  >
                    {PALETTE_LABELS[mode]}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.chip}
                  onClick={resetOrbitAndUniforms}
                >
                  RESET
                </button>
              </div>
            )}
          </>
        ) : (
          <pre className={styles.bufferPre}>{snippetToPlainText(actIdx)}</pre>
        )}
      </div>
    </section>
  );
}
