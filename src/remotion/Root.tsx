import React from 'react';
import {Composition} from 'remotion';
import {
  defaultScript,
  FPS,
  getDurationInFrames,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  videoScriptSchema,
} from './schema';
import {UrlToVideo} from './UrlToVideo';

export const RemotionRoot: React.FC = () => (
  <Composition
    id="UrlToVideo"
    component={UrlToVideo}
    schema={videoScriptSchema}
    defaultProps={defaultScript}
    width={VIDEO_WIDTH}
    height={VIDEO_HEIGHT}
    fps={FPS}
    durationInFrames={getDurationInFrames(defaultScript)}
    calculateMetadata={({props}) => ({durationInFrames: getDurationInFrames(props)})}
  />
);
