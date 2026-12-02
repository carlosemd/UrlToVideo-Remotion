import React from 'react';
import {AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame} from 'remotion';
import {AiTemplate} from './templateCode';
import {KaraokeCaptions} from './KaraokeCaptions';
import {presets} from './presets';
import {
  FPS,
  type AiTemplateData,
  getSceneCaptions,
  getScenePreset,
  type PresetName,
  type Scene,
  type ScriptCaption,
  type VideoScript,
} from './schema';
import {themes, type ThemeConfig} from './themes';
import './fonts.css';

const TRANSITION_FRAMES = 12;

type SceneCardProps = {
  scene: Scene;
  theme: ThemeConfig;
  index: number;
  total: number;
  durationInFrames: number;
  cta: string;
  presetId: PresetName;
  captions: ScriptCaption[];
  showCaptions: boolean;
  aiTemplate: AiTemplateData | null;
};

const pad = (value: number) => String(value).padStart(2, '0');

const SceneCard: React.FC<SceneCardProps> = ({
  scene,
  theme,
  index,
  total,
  durationInFrames,
  cta,
  presetId,
  captions,
  showCaptions,
  aiTemplate,
}) => {
  const frame = useCurrentFrame();
  const enter = spring({frame, fps: FPS, config: {damping: 20, mass: 0.9, stiffness: 110}});
  const bodyEnter = spring({frame: frame - 8, fps: FPS, config: {damping: 22, mass: 0.8}});
  const transition = Math.min(TRANSITION_FRAMES, Math.max(1, Math.floor(durationInFrames / 3)));
  const fadeIn = interpolate(frame, [0, transition], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [durationInFrames - transition, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const textOpacity = Math.min(fadeIn, fadeOut);
  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const settleFrame = Math.min(
    Math.max(1, durationInFrames - TRANSITION_FRAMES - 6),
    Math.max(1, Math.round(durationInFrames * 0.55)),
  );
  const settleProgress = interpolate(frame, [0, settleFrame], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const Preset = presets[presetId] ?? presets.kinetic;

  return (
    <AbsoluteFill style={{color: theme.foreground, fontFamily: theme.bodyFont}}>
      <AbsoluteFill style={{opacity: textOpacity}}>
        <div
          style={{
            position: 'absolute',
            top: 118,
            left: 92,
            right: 92,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: theme.kickerSpacing,
            color: theme.muted,
            textTransform: 'uppercase',
          }}
        >
          <span>{scene.eyebrow || theme.label}</span>
          <span style={{letterSpacing: 4}}>
            {pad(index + 1)} / {pad(total)}
          </span>
        </div>

        <div
          style={{
            position: 'absolute',
            top: 220,
            bottom: 470,
            left: 92,
            right: 92,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          {aiTemplate ? (
            <AiTemplate
              code={aiTemplate.code}
              scene={scene}
              theme={theme}
              frame={frame}
              durationInFrames={durationInFrames}
              enter={enter}
              bodyEnter={bodyEnter}
              progress={progress}
              settleProgress={settleProgress}
              captions={captions}
            />
          ) : (
            <Preset
              scene={scene}
              theme={theme}
              frame={frame}
              durationInFrames={durationInFrames}
              enter={enter}
              bodyEnter={bodyEnter}
              progress={progress}
              settleProgress={settleProgress}
            />
          )}
        </div>

        {showCaptions ? <KaraokeCaptions captions={captions} theme={theme} fps={FPS} /> : null}

        {cta ? (
          <div
            style={{
              position: 'absolute',
              bottom: 150,
              left: 92,
              right: 92,
              fontSize: 28,
              color: theme.muted,
              letterSpacing: 1,
            }}
          >
            {cta}
          </div>
        ) : null}
      </AbsoluteFill>

      <div style={{position: 'absolute', bottom: 116, left: 92, right: 92}}>
        <div style={{height: 9, borderRadius: 999, backgroundColor: theme.muted, opacity: 0.35}}>
          <div
            style={{
              width: `${progress * 100}%`,
              height: '100%',
              borderRadius: 999,
              backgroundColor: theme.accent,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const UrlToVideo: React.FC<VideoScript> = (script) => {
  const theme = themes[script.theme] ?? themes.editorial;
  const framesPerScene = script.scenes.map((scene) => Math.max(FPS, Math.round(scene.durationSeconds * FPS)));
  const offsets: number[] = [];
  let cursor = 0;
  for (const frames of framesPerScene) {
    offsets.push(cursor);
    cursor += frames;
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.background,
        backgroundImage: `radial-gradient(circle at 85% 15%, ${theme.backgroundAccent} 0%, transparent 55%), linear-gradient(155deg, ${theme.background} 0%, ${theme.backgroundAccent} 100%)`,
      }}
    >
      {script.scenes.map((scene, index) => (
        <Sequence key={index} from={offsets[index]} durationInFrames={framesPerScene[index]}>
          <SceneCard
            scene={scene}
            theme={theme}
            index={index}
            total={script.scenes.length}
            durationInFrames={framesPerScene[index]}
            cta={script.cta}
            presetId={getScenePreset(script, scene)}
            captions={getSceneCaptions(scene)}
            showCaptions={script.showCaptions}
            aiTemplate={script.aiTemplate}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
