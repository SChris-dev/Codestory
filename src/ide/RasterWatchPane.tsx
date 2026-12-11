import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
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

const DIAG_SAMPLE_INDICES = [0, 4, 8, 12, 16, 19] as const;

export function RasterWatchPane({ portalRef }: RasterWatchPaneProps) {
  const ico = useMemo(() => getIcosahedronData(1.65), []);

  // Pick 6 faces sorted left-to-right (-X -> +X) so diagnostics cascade sequentially with the scan laser
  const diagFaces = useMemo(() => {
    const sorted = [...ico.faces].sort((a, b) => a.center[0] - b.center[0]);
    return DIAG_SAMPLE_INDICES.map((i) => sorted[Math.min(sorted.length - 1, i)]);
  }, [ico.faces]);

  const scanValRef = useRef<HTMLSpanElement>(null);
  const coveredRef = useRef<HTMLSpanElement>(null);
  const fragsRef = useRef<HTMLSpanElement>(null);
  const gridRef = useRef<HTMLSpanElement>(null);
  const diagRowRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const diagDescRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>(Array(20).fill(null));

  // Seed initial text inside self-closing spans before first frame
  useEffect(() => {
    if (coveredRef.current) coveredRef.current.textContent = '00/20 Tris';
    if (fragsRef.current) fragsRef.current.textContent = '0 Frags';
    if (scanValRef.current) scanValRef.current.textContent = '-2.15u';
    if (gridRef.current) gridRef.current.textContent = '48px';
    for (let k = 0; k < diagFaces.length; k += 1) {
      const desc = diagDescRefs.current[k];
      if (desc) {
        const cx = diagFaces[k].center[0];
        desc.textContent = `queued @ x=${cx >= 0 ? '+' : ''}${cx.toFixed(2)}u`;
      }
    }
  }, [diagFaces]);

  useFrame(() => {
    const pose = sceneState.panes.rasterInspector;
    if (pose.opacity <= 0.04) return;

    const scanX = sceneState.pipeline.rasterScanPos * 2.15;
    const gridPx = Math.round(sceneState.pipeline.pixelGridSize);
    let covered = 0;

    for (let i = 0; i < ico.faces.length; i += 1) {
      const isCovered = ico.faces[i].center[0] <= scanX;
      if (isCovered) covered += 1;
      const btn = cellRefs.current[i];
      if (btn) {
        btn.classList.toggle(styles.triCellCovered, isCovered);
      }
    }

    // Identify the diagnostic row closest to the live scan-plane laser for active typing
    let activeDiagIdx = 0;
    let bestDist = Infinity;
    for (let k = 0; k < diagFaces.length; k += 1) {
      const d = Math.abs(diagFaces[k].center[0] - scanX);
      if (d < bestDist) {
        bestDist = d;
        activeDiagIdx = k;
      }
    }

    const typingFrac = 0.28 + 0.72 * ((sceneState.cinematography.caretCharProgress * 6) % 1);

    for (let k = 0; k < diagFaces.length; k += 1) {
      const face = diagFaces[k];
      const isCovered = face.center[0] <= scanX;
      const isActive = k === activeDiagIdx;
      const row = diagRowRefs.current[k];
      const desc = diagDescRefs.current[k];

      if (row) {
        row.classList.toggle(styles.diagRowActive, isActive);
        row.classList.toggle(styles.diagRowCovered, !isActive && isCovered);
      }
      if (desc) {
        if (isActive) {
          const full = `rasterizing 28 voxel frags [${gridPx}px]`;
          const chars = Math.max(8, Math.ceil(typingFrac * full.length));
          desc.textContent = `${full.slice(0, chars)} |`;
        } else if (isCovered) {
          desc.textContent = `✓ 28 frags committed (${gridPx}px grid)`;
        } else {
          const cx = face.center[0];
          desc.textContent = `queued @ x=${cx >= 0 ? '+' : ''}${cx.toFixed(2)}u`;
        }
      }
    }

    if (scanValRef.current) {
      scanValRef.current.textContent = `${scanX >= 0 ? '+' : ''}${scanX.toFixed(2)}u`;
    }
    if (coveredRef.current) {
      coveredRef.current.textContent = `${String(covered).padStart(2, '0')}/20 Tris`;
    }
    if (fragsRef.current) {
      fragsRef.current.textContent = `${covered * 28} Frags`;
    }
    if (gridRef.current) {
      gridRef.current.textContent = `${gridPx}px`;
    }
  });

  return (
    <SpatialIdePane
      poseGetter={() => sceneState.panes.rasterInspector}
      portalRef={portalRef}
      bufIndex="buf 03"
      fileName="raster_watch.dbg"
      flags="[DIAG // FBO]"
      widthPx={405}
      bezelWidth={4.12}
      bezelHeight={2.95}
      accentColor="#ff3366"
      headerExtra={<span className={styles.flags}>20 TRIS</span>}
    >
      {/* IDE Compiler/Raster Diagnostics Summary Bar */}
      <div className={styles.diagSummaryBar}>
        <span>Entire Frame</span>
        <span className={styles.diagZeroErr}>0 Errors</span>
        <span ref={coveredRef} className={styles.diagWarnCount} />
        <span ref={fragsRef} className={styles.diagFragCount} />
      </div>

      {/* Tabular Live Diagnostics Rows */}
      <div className={styles.diagTableHead} aria-hidden="true">
        <span>CODE</span>
        <span>TRI</span>
        <span>DIAGNOSTIC</span>
      </div>
      <div className={styles.diagTableBody} role="group" aria-label="Raster Diagnostics">
        {diagFaces.map((face, k) => {
          const pad2 = String(face.faceIndex).padStart(2, '0');
          return (
            <button
              key={face.faceIndex}
              ref={(el) => {
                diagRowRefs.current[k] = el;
              }}
              type="button"
              className={styles.diagRow}
              onPointerEnter={() => {
                const p = sceneState.panes.rasterInspector;
                setCursorLink(
                  'triangle',
                  face.faceIndex,
                  `[DIAG RAST${pad2}: v${face.vertexIds.join(',')}]`,
                  [p.x + 1.65, p.y, p.z],
                );
              }}
              onPointerLeave={clearCursorLink}
              onFocus={() => {
                const p = sceneState.panes.rasterInspector;
                setCursorLink(
                  'triangle',
                  face.faceIndex,
                  `[DIAG RAST${pad2}: v${face.vertexIds.join(',')}]`,
                  [p.x + 1.65, p.y, p.z],
                );
              }}
              onBlur={clearCursorLink}
            >
              <span className={styles.diagCode}>RAST{pad2}</span>
              <span className={styles.diagTri}>T{pad2}</span>
              <span
                ref={(el) => {
                  diagDescRefs.current[k] = el;
                }}
                className={styles.diagDesc}
              />
            </button>
          );
        })}
      </div>

      {/* Compact 2x10 Interactive Triangle Coverage Matrix */}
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
                [p.x + 1.65, p.y, p.z],
              );
            }}
            onPointerLeave={clearCursorLink}
            onFocus={() => {
              const p = sceneState.panes.rasterInspector;
              setCursorLink(
                'triangle',
                face.faceIndex,
                `[TRI #${String(face.faceIndex).padStart(2, '0')}]`,
                [p.x + 1.65, p.y, p.z],
              );
            }}
            onBlur={clearCursorLink}
          >
            {String(face.faceIndex).padStart(2, '0')}
          </button>
        ))}
      </div>

      {/* Slim Scan Telemetry + ASCII Luminance LUT */}
      <div className={styles.asciiBar} title="Scan-Plane & ASCII Luminance Density Ramp">
        <span>
          SCAN:<span ref={scanValRef} />
        </span>
        <span>
          GRID:<span ref={gridRef} />
        </span>
        <span className={styles.asciiLut}>{ASCII_RAMP}</span>
      </div>
    </SpatialIdePane>
  );
}
