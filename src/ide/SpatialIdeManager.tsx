import type { RefObject } from 'react';
import { LaserTraceLines } from '../scene/LaserTraceLines';
import { HexBufferSplit } from './HexBufferSplit';
import { LiveShaderSplit } from './LiveShaderSplit';
import { MatrixOrbitPanes } from './MatrixOrbitPanes';
import { NarrativeTerminalPane } from './NarrativeTerminalPane';
import { RasterWatchPane } from './RasterWatchPane';

interface SpatialIdeManagerProps {
  portalRef: RefObject<HTMLDivElement | null>;
}

export function SpatialIdeManager({ portalRef }: SpatialIdeManagerProps) {
  return (
    <group>
      <HexBufferSplit portalRef={portalRef} />
      <MatrixOrbitPanes portalRef={portalRef} />
      <RasterWatchPane portalRef={portalRef} />
      <LiveShaderSplit portalRef={portalRef} />
      <NarrativeTerminalPane portalRef={portalRef} />
      <LaserTraceLines />
    </group>
  );
}
