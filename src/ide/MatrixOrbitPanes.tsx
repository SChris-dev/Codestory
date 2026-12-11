import { useFrame } from '@react-three/fiber';
import { type RefObject, useRef } from 'react';
import {
  clearCursorLink,
  liveMatricesRef,
  sceneState,
  setCursorLink,
  type SpatialPanePose,
} from '../engine/sceneState';
import { formatMatrix4Rows } from '../lib/ieee754';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

const ROW_META = [
  { tag: 'X_R0', color: 'var(--cyan)', axis: 0 },
  { tag: 'Y_R1', color: 'var(--amber)', axis: 1 },
  { tag: 'Z_R2', color: 'var(--magenta)', axis: 2 },
  { tag: 'W_R3', color: 'var(--muted)', axis: 0 },
] as const;

interface SingleMatrixPaneProps {
  portalRef: RefObject<HTMLDivElement | null>;
  poseGetter: () => SpatialPanePose;
  bufIndex: string;
  fileName: string;
  accentColor: string;
  sourceGetter: () => Float32Array;
}

function SingleMatrixPane({
  portalRef,
  poseGetter,
  bufIndex,
  fileName,
  accentColor,
  sourceGetter,
}: SingleMatrixPaneProps) {
  const cellRefs = useRef<(HTMLSpanElement | null)[]>(Array(16).fill(null));
  const frameAccumRef = useRef(0);

  // Direct DOM text mutation at ~30Hz (zero React rerenders while live matrices update!)
  useFrame((_state, delta) => {
    const pose = poseGetter();
    if (pose.opacity <= 0.04) return;
    frameAccumRef.current += delta;
    if (frameAccumRef.current < 0.032) return;
    frameAccumRef.current = 0;

    const rows = formatMatrix4Rows(sourceGetter());
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        const el = cellRefs.current[r * 4 + c];
        if (el) {
          el.textContent = rows[r][c];
        }
      }
    }
  });

  return (
    <SpatialIdePane
      poseGetter={poseGetter}
      portalRef={portalRef}
      bufIndex={bufIndex}
      fileName={fileName}
      flags="[LIVE MAT4]"
      widthPx={292}
      bezelWidth={2.95}
      bezelHeight={1.42}
      accentColor={accentColor}
    >
      <div className={styles.matrixGrid}>
        {ROW_META.map((rowInfo, r) => (
          <button
            key={rowInfo.tag}
            type="button"
            className={styles.matrixRow}
            onPointerEnter={() => {
              const p = poseGetter();
              setCursorLink(
                'matrix-axis',
                rowInfo.axis,
                `[${fileName} // ${rowInfo.tag}]`,
                [p.x + 1.35, p.y, p.z],
              );
            }}
            onPointerLeave={clearCursorLink}
            onFocus={() => {
              const p = poseGetter();
              setCursorLink(
                'matrix-axis',
                rowInfo.axis,
                `[${fileName} // ${rowInfo.tag}]`,
                [p.x + 1.35, p.y, p.z],
              );
            }}
            onBlur={clearCursorLink}
          >
            <span className={styles.axisTag} style={{ color: rowInfo.color }}>
              {rowInfo.tag}
            </span>
            {[0, 1, 2, 3].map((c) => (
              <span
                key={c}
                ref={(el) => {
                  cellRefs.current[r * 4 + c] = el;
                }}
                className={styles.matCell}
              >
                0.00
              </span>
            ))}
          </button>
        ))}
      </div>
    </SpatialIdePane>
  );
}

interface MatrixOrbitPanesProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

export function MatrixOrbitPanes({ portalRef }: MatrixOrbitPanesProps) {
  return (
    <group>
      <SingleMatrixPane
        portalRef={portalRef}
        poseGetter={() => sceneState.panes.modelMatrix}
        bufIndex="m01"
        fileName="MODEL_4x4"
        accentColor="#00f0ff"
        sourceGetter={() => liveMatricesRef.modelElements}
      />
      <SingleMatrixPane
        portalRef={portalRef}
        poseGetter={() => sceneState.panes.viewMatrix}
        bufIndex="m02"
        fileName="VIEW_4x4"
        accentColor="#ff9e00"
        sourceGetter={() => liveMatricesRef.viewElements}
      />
      <SingleMatrixPane
        portalRef={portalRef}
        poseGetter={() => sceneState.panes.projMatrix}
        bufIndex="m03"
        fileName="PROJ_4x4"
        accentColor="#ff3366"
        sourceGetter={() => liveMatricesRef.projElements}
      />
    </group>
  );
}
