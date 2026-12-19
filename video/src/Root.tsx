import React from 'react';
import { Composition } from 'remotion';
import { KappaTeaser } from './KappaTeaser';
import { TOTAL_DURATION_FRAMES, VIDEO_FPS, VIDEO_HEIGHT, VIDEO_WIDTH } from './storyboard';

export const Root: React.FC = () => {
  return (
    <Composition
      id="KappaTeaser"
      component={KappaTeaser}
      durationInFrames={TOTAL_DURATION_FRAMES}
      fps={VIDEO_FPS}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
    />
  );
};
