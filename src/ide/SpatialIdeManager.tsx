import { type RefObject, useEffect, useState } from 'react';
import { subscribeSettings, uiSettings } from '../engine/sceneState';
import { LaserTraceLines } from '../scene/LaserTraceLines';
import { StoryCard } from './StoryCard';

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

  if (compact) {
    return (
      <group>
        <LaserTraceLines />
      </group>
    );
  }

  return (
    <group>
      <StoryCard portalRef={portalRef} />
      <LaserTraceLines />
    </group>
  );
}
