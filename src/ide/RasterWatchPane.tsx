import { useFrame } from '@react-three/fiber';
import { type RefObject, useMemo, useRef } from 'react';
import { ASCII_RAMP } from '../engine/narrativeData';
import {
  clearCursorLink,
  sceneState,
  setCursorLink,
} from '../engine/sceneState';
import { getIcosahedronData } from '../lib/ieee754';
import { SpatialIdePane } from './SpatialIdePane';
import styles from './SpatialIdePane.module.css';

interface RasterWatchPaneProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

export function RasterWatchPane({ portalRef }: RasterWatchPaneProps) {
  const ico = useMemo(() => getIcosahedronData(1.65), []);
  const scanValRef = useRef<HTMLSpanElement>(null);
  const coveredRef = useRef<HTMLSpanElement>(null);
  const fragsRef = useRef<HTMLSpanElement>(null);
  const gridRef = useRef<HTMLSpanElement>(null);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>(Array(20).fill(null));

  useFrame(() => {
    const pose = sceneState.panes.rasterInspector;
    if (pose.opacity <= 0.04) return;

    const scanX = sceneState.pipeline.rasterScanPos * 2.15;
    let covered = 0;

    for (let i = 0; i < ico.faces.length; i += 1) {
      const isCovered = ico.faces[i].center[0] <= scanX;
      if (isCovered) covered += 1;
      const btn = cellRefs.current[i];
      if (btn) {
        btn.classList.toggle(styles.triCellCovered, isCovered);
      }
    }

    if (scanValRef.current) {
      scanValRef.current.textContent = `${scanX >= 0 ? '+' : ''}${scanX.toFixed(2)}u`;
    }
    if (coveredRef.current) {
      coveredRef.current.textContent = `${String(covered).padStart(2, '0')} / 20`;
    }
    if (fragsRef.current) {
      fragsRef.current.textContent = `${covered * 28}`;
    }
    if (gridRef.current) {
      gridRef.current.textContent = `${Math.round(sceneState.pipeline.pixelGridSize)}px`;
    }
  });

  return (
    <SpatialIdePane
      poseGetter={() => sceneState.panes.rasterInspector}
      portalRef={portalRef}
      bufIndex="buf 03"
      fileName="raster_watch.dbg"
      flags="[NEAREST // FBO]"
      widthPx={370}
      bezelWidth={3.65}
      bezelHeight={2.65}
      accentColor="#ff3366"
      headerExtra={<span className={styles.flags}>20 TRIS</span>}
    >
      <div className={styles.rasterStats}>
        <div className={styles.statBox}>
          <span className={styles.statLabel}>SCAN_PLANE_X</span>
          <span ref={scanValRef} className={styles.statVal}>
            -2.15u
          </span>
        </div>
        <div className={styles.statBox}>
          <span className={styles.statLabel}>TRIS_COVERED</span>
          <span ref={coveredRef} className={styles.statVal}>
            00 / 20
          </span>
        </div>
        <div className={styles.statBox}>
          <span className={styles.statLabel}>VOXEL_FRAGS</span>
          <span ref={fragsRef} className={styles.statVal}>
            0
          </span>
        </div>
        <div className={styles.statBox}>
          <span className={styles.statLabel}>SAMPLE_GRID</span>
          <span ref={gridRef} className={styles.statVal}>
            48px
          </span>
        </div>
      </div>

      <div className={styles.triGrid} role="group" aria-label="Triangle Coverage Cells">
        {ico.faces.map((face) => (
          <button
            key={face.faceIndex}
            ref={(el) => {
              cellRefs.current[face.faceIndex] = el;
            }}
            type="button"
            className={styles.triCell}
            onPointerEnter={() => {
              const p = sceneState.panes.rasterInspector;
              setCursorLink(
                'triangle',
                face.faceIndex,
                `[TRI #${String(face.faceIndex).padStart(2, '0')} // v${face.vertexIds.join(',')}]`,
                [p.x + 1.55, p.y, p.z],
              );
            }}
            onPointerLeave={clearCursorLink}
            onFocus={() => {
              const p = sceneState.panes.rasterInspector;
              setCursorLink(
                'triangle',
                face.faceIndex,
                `[TRI #${String(face.faceIndex).padStart(2, '0')}]`,
                [p.x + 1.55, p.y, p.z],
              );
            }}
            onBlur={clearCursorLink}
          >
            T{String(face.faceIndex).padStart(2, '0')}
          </button>
        ))}
      </div>

      <div className={styles.asciiBar} title="ASCII Luminance Density Ramp">
        <span>ASCII_LUT:</span>
        <span>{ASCII_RAMP}</span>
      </div>
    </SpatialIdePane>
  );
}
