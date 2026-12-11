import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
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
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const payloadRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const caretRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hoveredRowRef = useRef<number>(-1);

  const payloadStrings = useMemo(
    () =>
      ico.uniqueVertices.map(
        (rec) =>
          `${rec.hexX.slice(2)} ${rec.hexY.slice(2)} ${rec.hexZ.slice(2)}  (${rec.floatX.slice(0, 5)},${rec.floatY.slice(0, 5)})`,
      ),
    [ico],
  );

  // Seed initial text in self-closing spans before the first R3F tick
  useEffect(() => {
    for (let i = 0; i < payloadStrings.length; i += 1) {
      const span = payloadRefs.current[i];
      if (span) span.textContent = payloadStrings[i];
      const caret = caretRefs.current[i];
      if (caret) caret.textContent = i === 0 ? '|' : '';
    }
  }, [payloadStrings]);

  // Ref-driven macro optical line-focus bokeh + live typing caret (zero React rerenders)
  useFrame(() => {
    const pose = sceneState.panes.hexBuffer;
    if (pose.opacity <= 0.04) return;

    const total = payloadStrings.length;
    if (total === 0) return;

    const cursorPos = sceneState.cinematography.caretCharProgress * (total - 0.001);
    const activeRow = Math.min(total - 1, Math.max(0, Math.floor(cursorPos)));
    const rowFrac = cursorPos - activeRow;
    const bokeh = sceneState.cinematography.dofBokehScale;
    const hovered = hoveredRowRef.current;

    for (let i = 0; i < total; i += 1) {
      const isCur = i === activeRow;
      const isHovered = i === hovered;
      const row = rowRefs.current[i];
      const payload = payloadRefs.current[i];
      const caret = caretRefs.current[i];
      const full = payloadStrings[i];

      if (row) {
        row.classList.toggle(styles.codeRowActive, isCur);
        if (isCur || isHovered || bokeh < 0.15) {
          row.style.filter = 'none';
          row.style.opacity = '1';
        } else {
          const dist = Math.abs(i - activeRow);
          const blur = Math.min(2.5, dist * bokeh * 0.24);
          const op = Math.max(0.34, 1 - dist * bokeh * 0.065);
          row.style.filter = blur > 0.12 ? `blur(${blur.toFixed(2)}px)` : 'none';
          row.style.opacity = op.toFixed(2);
        }
      }

      if (payload) {
        if (isCur && !isHovered) {
          const chars = Math.max(8, Math.ceil((0.32 + 0.68 * rowFrac) * full.length));
          payload.textContent = full.slice(0, chars);
        } else {
          payload.textContent = full;
        }
      }

      if (caret) {
        caret.textContent = isCur && !isHovered ? '|' : '';
      }
    }
  });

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
        {ico.uniqueVertices.map((rec, idx) => (
          <button
            key={rec.index}
            ref={(el) => {
              rowRefs.current[idx] = el;
            }}
            type="button"
            className={styles.codeRow}
            onPointerEnter={() => {
              hoveredRowRef.current = idx;
              const p = sceneState.panes.hexBuffer;
              setCursorLink(
                'vertex',
                rec.index,
                `[TRACE v${rec.index}: ${rec.addressHex}]`,
                [p.x + 1.85, p.y + (5.5 - rec.index) * 0.16, p.z],
              );
            }}
            onPointerLeave={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
            onFocus={() => {
              hoveredRowRef.current = idx;
              const p = sceneState.panes.hexBuffer;
              setCursorLink(
                'vertex',
                rec.index,
                `[TRACE v${rec.index}: ${rec.addressHex}]`,
                [p.x + 1.85, p.y, p.z],
              );
            }}
            onBlur={() => {
              hoveredRowRef.current = -1;
              clearCursorLink();
            }}
          >
            <span className={styles.lineNum}>{String(rec.index).padStart(2, '0')}</span>
            <span className={styles.hexAddr}>{rec.addressHex}</span>
            <span
              ref={(el) => {
                payloadRefs.current[idx] = el;
              }}
              className={styles.hexWord}
            />
            <span
              ref={(el) => {
                caretRefs.current[idx] = el;
              }}
              className={styles.caretCursor}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </SpatialIdePane>
  );
}
