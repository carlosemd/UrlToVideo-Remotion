import type {Caption} from '@remotion/captions';
import {z} from 'zod';

export const THEMES = [
  'editorial',
  'neon',
  'minimal',
  'lime',
  'ember',
  'ocean',
  'sunset',
  'cyber',
  'cobalt',
  'matcha',
] as const;
export const themeSchema = z.enum(THEMES);

export const PRESETS = [
  'kinetic',
  'bounce',
  'typewriter',
  'glitch',
  'slide',
  'text-highlight',
  'quote-card',
  'lower-third',
  'stat-counter',
  'bar-chart',
  'progress-steps',
  'card-flip',
  'spotlight',
  'letterbox',
  'gradient-shift',
  'end-card',
] as const;
export const presetSchema = z.enum(PRESETS);

export const captionSchema = z.object({
  text: z.string(),
  startMs: z.number().nonnegative(),
  endMs: z.number().nonnegative(),
  timestampMs: z.number().nullable().default(null),
  confidence: z.number().nullable().default(null),
  pageBreakAfter: z.boolean().default(false),
});

export const barSchema = z.object({
  label: z.string().trim().min(1).max(48),
  value: z.coerce.number(),
});

export const sceneSchema = z.object({
  eyebrow: z.string().trim().max(48).default(''),
  headline: z.string().trim().min(1).max(90),
  body: z.string().trim().max(240).default(''),
  highlight: z.string().trim().max(70).default(''),
  voiceover: z.string().trim().max(400).default(''),
  steps: z.array(z.string().trim().min(1).max(48)).max(8).default([]),
  bars: z.array(barSchema).max(8).default([]),
  durationSeconds: z.coerce.number().min(2).max(8).default(4),
  preset: presetSchema,
  captions: z.array(captionSchema).default([]),
});

export const aiTemplateSchema = z.object({
  code: z.string().min(1).max(8000),
  theme: themeSchema,
});

const scriptFields = {
  title: z.string().trim().min(1).max(140),
  theme: themeSchema.default('editorial'),
  preset: presetSchema.default('kinetic'),
  showCaptions: z.boolean().default(true),
  cta: z.string().trim().max(90).default(''),
  language: z.string().trim().max(20).default('pt-BR'),
  aiTemplate: aiTemplateSchema.nullable().default(null),
};

// Formato aceito da IA: o preset da cena pode vir ausente ou repetido e é normalizado depois.
export const videoScriptDraftSchema = z.object({
  ...scriptFields,
  scenes: z.array(sceneSchema.extend({preset: presetSchema.optional()})).min(1).max(PRESETS.length),
});

export const videoScriptSchema = z
  .object({
    ...scriptFields,
    scenes: z.array(sceneSchema).min(1).max(PRESETS.length),
  })
  .superRefine((script, ctx) => {
    const used = new Map<PresetName, number>();
    script.scenes.forEach((scene, index) => {
      const previous = used.get(scene.preset);
      if (previous !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'preset'],
          message: `Preset "${scene.preset}" já usado pela cena ${previous + 1}. Cada cena deve ter um preset diferente.`,
        });
      } else {
        used.set(scene.preset, index);
      }
    });
  });

export type VideoScript = z.infer<typeof videoScriptSchema>;
export type VideoScriptDraft = z.infer<typeof videoScriptDraftSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type ThemeName = z.infer<typeof themeSchema>;
export type PresetName = z.infer<typeof presetSchema>;
export type ScriptCaption = z.infer<typeof captionSchema>;
export type BarDatum = z.infer<typeof barSchema>;
export type AiTemplateData = z.infer<typeof aiTemplateSchema>;

export const FPS = 30;
export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;

export const buildCaptionsForScene = ({
  text,
  durationSeconds,
  fps = FPS,
}: {
  text: string;
  durationSeconds: number;
  fps?: number;
}): ScriptCaption[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }

  const totalMs = durationSeconds * 1000;
  const leadMs = Math.min(350, totalMs * 0.1);
  const usableMs = Math.max(totalMs - leadMs * 2, totalMs * 0.6);
  const step = usableMs / words.length;

  return words.map((word, index) => ({
    text: index === 0 ? word : ` ${word}`,
    startMs: Math.round(leadMs + index * step),
    endMs: Math.round(leadMs + (index + 1) * step),
    timestampMs: null,
    confidence: null,
    pageBreakAfter: /[.!?]$/.test(word) || (index + 1) % 4 === 0 || index === words.length - 1,
  }));
};

export const getSceneCaptions = (scene: Scene): ScriptCaption[] =>
  scene.captions.length > 0
    ? scene.captions
    : buildCaptionsForScene({
        text: scene.voiceover || scene.body || scene.headline,
        durationSeconds: scene.durationSeconds,
      });

export const getScenePreset = (script: VideoScript, scene: Scene): PresetName =>
  scene.preset ?? script.preset;

type SceneText = Pick<Scene, 'headline' | 'body' | 'highlight' | 'voiceover'>;

const parseNumber = (raw: string): number | null => {
  let normalized = raw;
  if (raw.includes(',')) {
    normalized = raw.replace(/\./g, '').replace(',', '.');
  } else if (/\.\d{3}$/.test(raw)) {
    // pt-BR: 1.080 significa mil e oitenta.
    normalized = raw.replace(/\./g, '');
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
};

const STOP_WORDS = new Set([
  'a', 'as', 'chegou', 'cresceu', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'foram', 'mil', 'na', 'no', 'os',
  'para', 'por', 'que', 'registra', 'registram', 'sao', 'são', 'tem', 'total', 'totalizou', 'um', 'uma', 'dois',
  'duas', 'tres', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'cem',
]);

const labelNearNumber = (text: string, startIndex: number, endIndex: number): string => {
  const before = [...(text.slice(0, startIndex).match(/[\p{L}][\p{L}\-]*/gu) ?? [])]
    .reverse()
    .find((word) => !STOP_WORDS.has(word.toLowerCase()));
  if (before) {
    return before;
  }
  const after = text.slice(endIndex).match(/[\p{L}][\p{L}\-]*/gu)?.slice(0, 4) ?? [];
  return after.find((word) => !STOP_WORDS.has(word.toLowerCase())) ?? '';
};

// Números reais do texto da cena; presets de dados nunca inventam valores.
export const getSceneNumbers = (scene: SceneText): Array<{value: number; suffix: string; label: string}> => {
  const found: Array<{value: number; suffix: string; label: string}> = [];
  for (const field of [scene.highlight, scene.headline, scene.body, scene.voiceover]) {
    for (const match of field.matchAll(/(\d[\d.,]*)\s*(%|milhões?|mil|X|px|anos?|vezes)?/gi)) {
      const value = parseNumber(match[1]);
      if (value === null) {
        continue;
      }
      const entry = {
        value,
        suffix: match[2] ? ` ${match[2]}` : '',
        label: labelNearNumber(field, match.index ?? 0, (match.index ?? 0) + match[0].length),
      };
      if (!found.some((item) => item.value === entry.value && item.suffix === entry.suffix)) {
        found.push(entry);
      }
    }
  }
  return found;
};

export const getSceneMetric = (scene: SceneText): {value: number; suffix: string; label: string} | null =>
  getSceneNumbers(scene)[0] ?? null;

// Barras vêm do JSON da cena; na falta delas, usamos os números e rótulos do próprio texto.
export const getSceneBars = (scene: Scene): BarDatum[] => {
  if (scene.bars.length > 0) {
    return scene.bars.slice(0, 5);
  }
  return getSceneNumbers(scene)
    .slice(0, 5)
    .map(({value, suffix, label}) => ({
      label: label || suffix.trim() || value.toLocaleString('pt-BR'),
      value,
    }));
};

// Etapas vêm do JSON da cena; na ausência delas, extraímos listas do próprio texto.
export const getSceneSteps = (scene: Pick<Scene, 'steps' | 'body' | 'highlight' | 'voiceover'>): string[] => {
  if (scene.steps.length > 0) {
    return scene.steps;
  }
  for (const text of [scene.body, scene.highlight, scene.voiceover]) {
    const parts = text
      .split(/[\n;→|]+|\s+-\s+|,\s+/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return parts.slice(0, 8);
    }
  }
  return [];
};

// Um contador sem número no material não faz sentido: troca para um preset de texto.
export const normalizeScenePresets = (script: VideoScriptDraft): VideoScriptDraft => ({
  ...script,
  scenes: script.scenes.map((scene) => {
    if (scene.preset === 'stat-counter' && getSceneMetric(scene) === null) {
      return {...scene, preset: undefined};
    }
    if (scene.preset === 'bar-chart' && scene.bars.length === 0 && getSceneNumbers(scene).length === 0) {
      return {...scene, preset: undefined};
    }
    return scene;
  }),
});

const presetPreference = (
  scene: Pick<Scene, 'headline' | 'body' | 'highlight'>,
  index: number,
  total: number,
): PresetName[] => {
  const text = `${scene.headline} ${scene.body} ${scene.highlight}`.toLowerCase();
  if (index === total - 1) {
    return ['end-card', ...PRESETS];
  }
  if (/[“"]/.test(scene.headline) || /citaç|disse|afirma/.test(text)) {
    return ['quote-card', ...PRESETS];
  }
  if (/\d/.test(text)) {
    return ['stat-counter', 'bar-chart', ...PRESETS];
  }
  return ['kinetic', 'text-highlight', 'bounce', 'slide', 'typewriter', 'letterbox', ...PRESETS];
};

// Preserva presets válidos e preenche os ausentes/repetidos sem duplicar nenhum.
export const withDistinctPresets = (script: VideoScriptDraft): VideoScript => {
  const used = new Set<PresetName>();
  const scenes = script.scenes.map((scene, index) => {
    if (scene.preset && !used.has(scene.preset)) {
      used.add(scene.preset);
      return {...scene, preset: scene.preset};
    }

    const candidate =
      presetPreference(scene, index, script.scenes.length).find((preset) => !used.has(preset)) ??
      PRESETS.find((preset) => !used.has(preset)) ??
      PRESETS[index % PRESETS.length];
    used.add(candidate);
    return {...scene, preset: candidate};
  });

  return {...script, scenes};
};

export const getDurationInFrames = (script: VideoScript): number => {
  const seconds = script.scenes.reduce((total, scene) => total + scene.durationSeconds, 0);
  return Math.max(FPS, Math.round(seconds * FPS));
};

export const getSceneOffsetsMs = (script: VideoScript): number[] => {
  const offsets: number[] = [];
  let cursor = 0;
  for (const scene of script.scenes) {
    offsets.push(cursor);
    cursor += scene.durationSeconds * 1000;
  }
  return offsets;
};

export const captionsToText = (script: VideoScript): string =>
  script.scenes
    .map((scene) =>
      getSceneCaptions(scene)
        .map((caption) => caption.text)
        .join('')
        .trim(),
    )
    .filter(Boolean)
    .join('\n\n');

export const captionsToSrtLines = (script: VideoScript): Caption[][] => {
  const offsets = getSceneOffsetsMs(script);
  const lines: Caption[][] = [];

  script.scenes.forEach((scene, sceneIndex) => {
    let current: Caption[] = [];
    for (const caption of getSceneCaptions(scene)) {
      current.push({
        ...caption,
        text: current.length === 0 ? caption.text.trimStart() : caption.text,
        startMs: caption.startMs + offsets[sceneIndex],
        endMs: caption.endMs + offsets[sceneIndex],
      });
      if (caption.pageBreakAfter) {
        lines.push(current);
        current = [];
      }
    }
    if (current.length > 0) {
      lines.push(current);
    }
  });

  return lines;
};

export const formatZodIssues = (error: z.ZodError): string =>
  error.issues.map((issue) => `${issue.path.join('.') || 'raiz'}: ${issue.message}`).join('; ');

const defaultScenes: Scene[] = [
  {
    eyebrow: 'EXEMPLO',
    headline: 'Do link ao vídeo',
    body: 'Cole uma URL, gere o roteiro e renderize o MP4.',
    highlight: 'Remotion',
    voiceover: 'Cole uma URL, gere o roteiro e renderize o MP4 vertical.',
    steps: [],
    bars: [],
    durationSeconds: 4,
    preset: 'kinetic',
    captions: [],
  },
  {
    eyebrow: 'ROTEIRO',
    headline: 'A IA escreve as cenas',
    body: 'Cada cena tem texto próprio e duração ajustável.',
    highlight: 'JSON validado',
    voiceover: 'A inteligência artificial escreve cada cena com sua duração.',
    steps: [],
    bars: [],
    durationSeconds: 4,
    preset: 'text-highlight',
    captions: [],
  },
  {
    eyebrow: 'RENDER',
    headline: 'Tudo acontece aqui',
    body: 'Preview e arquivo final usam exatamente a mesma composição.',
    highlight: '1080 × 1920',
    voiceover: 'O preview e o arquivo final usam a mesma composição.',
    steps: [],
    bars: [],
    durationSeconds: 4,
    preset: 'end-card',
    captions: [],
  },
];

export const defaultScript: VideoScript = {
  title: 'Exemplo de vídeo vertical',
  theme: 'editorial',
  preset: 'kinetic',
  showCaptions: true,
  cta: 'Saiba mais',
  language: 'pt-BR',
  aiTemplate: null,
  scenes: defaultScenes,
};
