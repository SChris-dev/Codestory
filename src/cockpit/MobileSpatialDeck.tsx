import { useEffect, useMemo, useState } from 'react';
import { ACT_SPECS, ASCII_RAMP } from '../engine/narrativeData';
import {
  interactiveUniforms,
  PALETTE_MODES,
  resetOrbitAndUniforms,
  sceneState,
  subscribeActChange,
  subscribeUniforms,
  updateInteractiveUniforms,
} from '../engine/sceneState';
import { getIcosahedronData } from '../lib/ieee754';
import vertRaw from '../scene/shaders/icosahedron.vert.glsl?raw';
import fragRaw from '../scene/shaders/surface.frag.glsl?raw';
import styles from './MobileSpatialDeck.module.css';

export function MobileSpatialDeck() {
  const [actIdx, setActIdx] = useState<0 | 1 | 2 | 3 | 4>(() => sceneState.actIndex);
  const [tab, setTab] = useState<'story' | 'buffer'>('story');
  const [uniRev, setUniRev] = useState(0);
  const ico = useMemo(() => getIcosahedronData(1.65), []);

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

  const bufferSnippet = useMemo(() => {
    if (actIdx === 0) {
      return ico.uniqueVertices
        .slice(0, 6)
        .map((v) => `${v.addressHex}  ${v.hexX.slice(2)} ${v.hexY.slice(2)} ${v.hexZ.slice(2)}`)
        .join('\n');
    }
    if (actIdx === 1) return vertRaw.split('\n').slice(0, 14).join('\n');
    if (actIdx === 2) {
      return `PRIM: TRIANGLES (20)\nVOXELS: 560 INSTANCES\nASCII_LUT: "${ASCII_RAMP}"`;
    }
    return fragRaw.split('\n').slice(0, 16).join('\n');
  }, [actIdx, ico]);

  return (
    <section className={styles.mobileDeck} aria-label="Mobile GPU Pipeline Deck">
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
            className={`${styles.tabBtn} ${tab === 'buffer' ? styles.tabBtnActive : ''}`}
            onClick={() => setTab('buffer')}
          >
            BUFFER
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
                    {mode.toUpperCase()}
                  </button>
                ))}
                <button
                  type="button"
                  className={styles.chip}
                  onClick={resetOrbitAndUniforms}
                >
                  RESET_3D
                </button>
              </div>
            )}
          </>
        ) : (
          <pre className={styles.bufferPre}>{bufferSnippet}</pre>
        )}
      </div>
    </section>
  );
}
