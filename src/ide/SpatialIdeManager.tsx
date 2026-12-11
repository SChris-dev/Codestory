import { type RefObject, useEffect, useState } from 'react';
import { subscribeSettings, uiSettings } from '../engine/sceneState';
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
  const [compact, setCompact] = useState(() => uiSettings.isCompactViewport);

  useEffect(() => {
    return subscribeSettings(() => {
      setCompact(uiSettings.isCompactViewport);
    });
  }, []);

  // On compact viewports (<1024px), MobileSpatialDeck docks cleanly in the lower sheet
  // so 3D DOM panes never crowd or overlap the 3D icosahedron in the upper 56% viewport.
  if (compact) {
    return (
      <group>
        <LaserTraceLines />
      </group>
    );
  }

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
