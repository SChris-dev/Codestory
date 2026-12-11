import { type RefObject, useMemo } from 'react';
import {
  clearCursorLink,
  sceneState,
  setCursorLink,
} from '../engine/sceneState';
import { getIcosahedronData } from '../lib/ieee754';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

interface HexBufferSplitProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

export function HexBufferSplit({ portalRef }: HexBufferSplitProps) {
  const ico = useMemo(() => getIcosahedronData(1.65), []);

  return (
    <SpatialIdePane
      poseGetter={() => sceneState.panes.hexBuffer}
      portalRef={portalRef}
      bufIndex="buf 01"
      fileName="vbo_stream.bin"
      flags="[xxd // 144B]"
      widthPx={430}
      bezelWidth={4.36}
      bezelHeight={3.05}
      accentColor="#ff9e00"
      headerExtra={<span className={styles.flags}>IEEE-754 BE</span>}
    >
      <div>
        {ico.uniqueVertices.map((rec) => (
          <button
            key={rec.index}
            type="button"
            className={styles.codeRow}
            onPointerEnter={() => {
              const p = sceneState.panes.hexBuffer;
              setCursorLink(
                'vertex',
                rec.index,
                `[TRACE v${rec.index}: ${rec.addressHex}]`,
                [p.x + 1.85, p.y + (5.5 - rec.index) * 0.16, p.z],
              );
            }}
            onPointerLeave={clearCursorLink}
            onFocus={() => {
              const p = sceneState.panes.hexBuffer;
              setCursorLink(
                'vertex',
                rec.index,
                `[TRACE v${rec.index}: ${rec.addressHex}]`,
                [p.x + 1.85, p.y, p.z],
              );
            }}
            onBlur={clearCursorLink}
          >
            <span className={styles.lineNum}>{String(rec.index).padStart(2, '0')}</span>
            <span className={styles.hexAddr}>{rec.addressHex}</span>
            <span className={styles.hexWord}>{rec.hexX.slice(2)}</span>
            <span className={styles.hexWord}>{rec.hexY.slice(2)}</span>
            <span className={styles.hexWord}>{rec.hexZ.slice(2)}</span>
            <span className={styles.floatCoord}>
              ({rec.floatX.slice(0, 5)},{rec.floatY.slice(0, 5)})
            </span>
          </button>
        ))}
      </div>
    </SpatialIdePane>
  );
}
