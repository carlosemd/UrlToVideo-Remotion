import {createTikTokStyleCaptions, type Caption} from '@remotion/captions';
import React, {useMemo} from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import type {ThemeConfig} from './themes';

type KaraokeCaptionsProps = {
  captions: Caption[];
  theme: ThemeConfig;
  fps: number;
};

export const KaraokeCaptions: React.FC<KaraokeCaptionsProps> = ({captions, theme, fps}) => {
  const frame = useCurrentFrame();
  const pages = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions,
        combineTokensWithinMilliseconds: 350,
      }).pages,
    [captions],
  );

  if (pages.length === 0) {
    return null;
  }

  const nowMs = (frame / fps) * 1000;
  const page = [...pages].reverse().find((candidate) => nowMs >= candidate.startMs) ?? pages[0];

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 210,
        left: 92,
        right: 92,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          maxWidth: 920,
          padding: '20px 32px',
          borderRadius: 20,
          backgroundColor: 'rgba(0, 0, 0, 0.62)',
          color: '#ffffff',
          fontFamily: theme.bodyFont,
          fontSize: 46,
          lineHeight: 1.25,
          textAlign: 'center',
          whiteSpace: 'pre-wrap',
        }}
      >
        {page.tokens.map((token, index) => {
          const active = nowMs >= token.fromMs && nowMs < token.toMs;
          const scale = active
            ? interpolate(nowMs, [token.fromMs, token.toMs], [1.06, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : 1;
          return (
            <span
              key={`${token.text}-${index}`}
              style={{
                display: 'inline-block',
                transform: `scale(${scale})`,
                color: active ? theme.accent : '#ffffff',
                textShadow: active ? `0 0 18px ${theme.accent}` : 'none',
              }}
            >
              {token.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
