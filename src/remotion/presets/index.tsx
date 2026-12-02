import React from 'react';
import {getSceneBars, getSceneMetric, getSceneSteps} from '../schema';
import type {PresetName, Scene} from '../schema';
import type {ThemeConfig} from '../themes';

export type PresetProps = {
  scene: Scene;
  theme: ThemeConfig;
  frame: number;
  durationInFrames: number;
  enter: number;
  bodyEnter: number;
  progress: number;
  // Chega a 1 antes do fade de saída, para o valor final ficar visível.
  settleProgress: number;
};

export type PresetComponent = React.FC<PresetProps>;

const stack: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 34,
  width: '100%',
};

const headlineStyle = (theme: ThemeConfig, fontSize = 108): React.CSSProperties => ({
  fontFamily: theme.headlineFont,
  fontSize,
  lineHeight: 1.04,
  letterSpacing: -3,
  color: theme.foreground,
});

const formatMetric = (value: number, target: number): string =>
  Number.isInteger(target) && Math.abs(target) < 10000
    ? Math.round(value).toLocaleString('pt-BR')
    : value.toFixed(1).replace('.', ',');

const Body: React.FC<{scene: Scene; theme: ThemeConfig; opacity: number; fontSize?: number}> = ({
  scene,
  theme,
  opacity,
  fontSize = 42,
}) =>
  scene.body ? (
    <div style={{fontSize, lineHeight: 1.35, color: theme.muted, maxWidth: 880, opacity}}>{scene.body}</div>
  ) : null;

const Highlight: React.FC<{scene: Scene; theme: ThemeConfig; opacity: number}> = ({scene, theme, opacity}) =>
  scene.highlight ? (
    <div
      style={{
        alignSelf: 'flex-start',
        padding: '16px 28px',
        borderRadius: 999,
        backgroundColor: theme.accent,
        color: theme.accentText,
        fontSize: 30,
        fontWeight: 800,
        opacity,
      }}
    >
      {scene.highlight}
    </div>
  ) : null;

const Kinetic: PresetComponent = ({scene, theme, enter, bodyEnter}) => {
  const chars = [...scene.headline];
  return (
    <div style={stack}>
      <div style={headlineStyle(theme, 104)}>
        {chars.map((char, index) => (
          <span
            key={`${char}-${index}`}
            style={{opacity: Math.min(1, Math.max(0, enter * chars.length - index)), whiteSpace: 'pre'}}
          >
            {char}
          </span>
        ))}
      </div>
      <Body scene={scene} theme={theme} opacity={bodyEnter} />
      <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
    </div>
  );
};

const Bounce: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    <div
      style={{
        ...headlineStyle(theme, 118),
        opacity: enter,
        transform: `translateY(${(1 - enter) * 100}px) scale(${0.88 + enter * 0.12})`,
      }}
    >
      {scene.headline}
    </div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

const Typewriter: PresetComponent = ({scene, theme, frame, settleProgress, bodyEnter}) => {
  const visible = Math.min(
    scene.headline.length,
    Math.max(scene.headline.length > 0 ? 1 : 0, Math.floor(settleProgress * scene.headline.length)),
  );
  return (
    <div style={stack}>
      <div style={headlineStyle(theme, 100)}>
        {scene.headline.slice(0, visible)}
        <span style={{color: theme.accent, opacity: frame % 20 < 10 ? 1 : 0}}>|</span>
      </div>
      <Body scene={scene} theme={theme} opacity={bodyEnter} />
    </div>
  );
};

const Glitch: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    <div style={{...headlineStyle(theme, 104), position: 'relative'}}>
      <span style={{color: theme.accent, opacity: (1 - enter) * 0.8, transform: `translateX(${(1 - enter) * 16}px)`}}>
        {scene.headline}
      </span>
      <span
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          color: '#31d9ff',
          opacity: (1 - enter) * 0.6,
          transform: `translateX(${(1 - enter) * -16}px)`,
        }}
      >
        {scene.headline}
      </span>
      <span style={{position: 'absolute', left: 0, top: 0, color: theme.foreground, opacity: enter}}>
        {scene.headline}
      </span>
    </div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

const Slide: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    <div
      style={{
        ...headlineStyle(theme, 112),
        opacity: enter,
        transform: `translateX(${(1 - enter) * 160}px)`,
      }}
    >
      {scene.headline}
    </div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

const TextHighlight: PresetComponent = ({scene, theme, settleProgress, bodyEnter}) => {
  const words = scene.headline.split(' ');
  const active = Math.min(words.length - 1, Math.floor(settleProgress * words.length));
  return (
    <div style={stack}>
      <div style={{...headlineStyle(theme, 96), display: 'flex', flexWrap: 'wrap', gap: '0 18px'}}>
        {words.map((word, index) => (
          <span
            key={`${word}-${index}`}
            style={{
              padding: '0 10px',
              borderRadius: 10,
              backgroundColor: index === active ? theme.accent : 'transparent',
              color: index === active ? theme.accentText : theme.foreground,
            }}
          >
            {word}
          </span>
        ))}
      </div>
      <Body scene={scene} theme={theme} opacity={bodyEnter} />
    </div>
  );
};

const QuoteCard: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    <div style={{fontFamily: 'Georgia, serif', fontSize: 190, lineHeight: 0.6, color: theme.accent}}>“</div>
    <div style={{...headlineStyle(theme, 92), fontStyle: 'italic', opacity: enter}}>{scene.headline}</div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    {scene.eyebrow ? <div style={{fontSize: 30, color: theme.muted}}>— {scene.eyebrow}</div> : null}
  </div>
);

const LowerThird: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div
    style={{
      background: 'rgba(0, 0, 0, 0.55)',
      borderLeft: `12px solid ${theme.accent}`,
      borderRadius: 14,
      padding: '38px 44px',
      opacity: enter,
      transform: `translateX(${(1 - enter) * 140}px)`,
    }}
  >
    {scene.eyebrow ? (
      <div style={{fontSize: 28, letterSpacing: 5, color: theme.accent, marginBottom: 14}}>{scene.eyebrow}</div>
    ) : null}
    <div style={headlineStyle(theme, 74)}>{scene.headline}</div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} fontSize={34} />
  </div>
);

const StatCounter: PresetComponent = ({scene, theme, settleProgress, bodyEnter}) => {
  const metric = getSceneMetric(scene);
  return (
    <div style={stack}>
      {metric ? (
        <div style={{fontSize: 190, fontFamily: theme.headlineFont, color: theme.accent, lineHeight: 1}}>
          {`${formatMetric(metric.value * settleProgress, metric.value)}${metric.suffix}`}
        </div>
      ) : null}
      <div style={{...headlineStyle(theme, metric ? 68 : 96), color: theme.foreground}}>{scene.headline}</div>
      <Body scene={scene} theme={theme} opacity={bodyEnter} />
      <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
    </div>
  );
};

const BarChart: PresetComponent = ({scene, theme, settleProgress, bodyEnter}) => {
  const bars = getSceneBars(scene);
  if (bars.length === 0) {
    return (
      <div style={stack}>
        <div style={headlineStyle(theme, 88)}>{scene.headline}</div>
        <Body scene={scene} theme={theme} opacity={bodyEnter} />
        <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
      </div>
    );
  }

  const max = Math.max(...bars.map((bar) => Math.abs(bar.value)), 1);
  return (
    <div style={stack}>
      <div style={headlineStyle(theme, 78)}>{scene.headline}</div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 22, width: '100%'}}>
        {bars.map((bar, index) => (
          <div key={`${bar.label}-${index}`} style={{display: 'flex', alignItems: 'center', gap: 18}}>
            <span
              style={{
                width: 190,
                fontSize: 26,
                color: theme.muted,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {bar.label}
            </span>
            <div style={{flex: 1, height: 34, borderRadius: 99, backgroundColor: theme.muted, opacity: 0.3}}>
              <div
                style={{
                  width: `${(Math.abs(bar.value) / max) * settleProgress * 100}%`,
                  height: '100%',
                  borderRadius: 99,
                  backgroundColor: theme.accent,
                }}
              />
            </div>
            <span style={{width: 120, fontSize: 24, color: theme.foreground, textAlign: 'right'}}>
              {formatMetric(bar.value, bar.value)}
            </span>
          </div>
        ))}
      </div>
      <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
    </div>
  );
};

const ProgressSteps: PresetComponent = ({scene, theme, settleProgress, bodyEnter}) => {
  const steps = getSceneSteps(scene);
  if (steps.length === 0) {
    return (
      <div style={stack}>
        <div style={headlineStyle(theme, 88)}>{scene.headline}</div>
        <Body scene={scene} theme={theme} opacity={bodyEnter} />
        <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
      </div>
    );
  }
  return (
    <div style={stack}>
      <div style={headlineStyle(theme, 80)}>{scene.headline}</div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 20}}>
        {steps.map((step, index) => {
          const done = settleProgress * steps.length > index;
          return (
            <div key={`${step}-${index}`} style={{display: 'flex', alignItems: 'center', gap: 22, opacity: done ? 1 : 0.4}}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 99,
                  backgroundColor: done ? theme.accent : 'transparent',
                  border: `4px solid ${theme.accent}`,
                }}
              />
              <span style={{fontSize: 38, color: theme.foreground}}>{step}</span>
            </div>
          );
        })}
      </div>
      <Body scene={scene} theme={theme} opacity={bodyEnter} />
      <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
    </div>
  );
};

const CardFlip: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div
    style={{
      ...stack,
      padding: '46px 48px',
      borderRadius: 24,
      background: theme.backgroundAccent,
      border: `2px solid ${theme.accent}`,
      opacity: enter,
      transform: `perspective(1200px) rotateY(${(1 - enter) * 88}deg)`,
    }}
  >
    <div style={headlineStyle(theme, 88)}>{scene.headline}</div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

const Spotlight: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    <div
      style={{
        padding: '44px 48px',
        borderRadius: 26,
        backgroundColor: theme.accent,
        color: theme.accentText,
        clipPath: `circle(${Math.max(12, enter * 150)}% at 50% 50%)`,
      }}
    >
      <div style={{...headlineStyle(theme, 92), color: theme.accentText}}>{scene.headline}</div>
    </div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

const Letterbox: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    <div style={{height: (1 - enter) * 80, backgroundColor: '#000', borderRadius: 8}} />
    <div style={headlineStyle(theme, 100)}>{scene.headline}</div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    <div style={{height: (1 - enter) * 80, backgroundColor: '#000', borderRadius: 8}} />
  </div>
);

const GradientShift: PresetComponent = ({scene, theme, frame, bodyEnter}) => (
  <div
    style={{
      ...stack,
      padding: '48px',
      borderRadius: 28,
      background: `linear-gradient(${120 + frame * 0.6}deg, ${theme.backgroundAccent}, ${theme.accent}33)`,
      border: `2px solid ${theme.accent}55`,
    }}
  >
    <div style={{...headlineStyle(theme, 92), transform: `translateX(${Math.sin(frame / 22) * 18}px)`}}>
      {scene.headline}
    </div>
    <Body scene={scene} theme={theme} opacity={bodyEnter} />
    <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

const EndCard: PresetComponent = ({scene, theme, enter, bodyEnter}) => (
  <div style={stack}>
    {scene.eyebrow ? (
      <div style={{fontSize: 34, letterSpacing: 8, color: theme.accent, opacity: enter}}>{scene.eyebrow}</div>
    ) : null}
    <div style={headlineStyle(theme, 118)}>{scene.headline}</div>
    <Highlight scene={scene} theme={theme} opacity={bodyEnter} />
  </div>
);

export const presets: Record<PresetName, PresetComponent> = {
  kinetic: Kinetic,
  bounce: Bounce,
  typewriter: Typewriter,
  glitch: Glitch,
  slide: Slide,
  'text-highlight': TextHighlight,
  'quote-card': QuoteCard,
  'lower-third': LowerThird,
  'stat-counter': StatCounter,
  'bar-chart': BarChart,
  'progress-steps': ProgressSteps,
  'card-flip': CardFlip,
  spotlight: Spotlight,
  letterbox: Letterbox,
  'gradient-shift': GradientShift,
  'end-card': EndCard,
};

export const presetLabels: Record<PresetName, string> = {
  kinetic: 'Texto letra a letra',
  bounce: 'Título com bounce',
  typewriter: 'Máquina de escrever',
  glitch: 'Glitch RGB',
  slide: 'Deslizamento lateral',
  'text-highlight': 'Destaque por palavra',
  'quote-card': 'Cartão de citação',
  'lower-third': 'Lower third',
  'stat-counter': 'Contador de número',
  'bar-chart': 'Barras animadas',
  'progress-steps': 'Etapas progressivas',
  'card-flip': 'Cartão 3D',
  spotlight: 'Revelação por luz',
  letterbox: 'Cinematográfico',
  'gradient-shift': 'Gradiente em movimento',
  'end-card': 'Cartão final',
};

export const presetCategories: Record<PresetName, string> = {
  kinetic: 'Texto',
  bounce: 'Texto',
  typewriter: 'Texto',
  glitch: 'Texto',
  slide: 'Texto',
  'text-highlight': 'Texto',
  'quote-card': 'Conteúdo',
  'lower-third': 'Conteúdo',
  'stat-counter': 'Dados',
  'bar-chart': 'Dados',
  'progress-steps': 'Dados',
  'card-flip': 'Cena',
  spotlight: 'Cena',
  letterbox: 'Cena',
  'gradient-shift': 'Cena',
  'end-card': 'Final',
};

export const presetNames = Object.keys(presets) as PresetName[];
