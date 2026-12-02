import {
  formatZodIssues,
  themeSchema,
  videoScriptDraftSchema,
  videoScriptSchema,
  normalizeScenePresets,
  withDistinctPresets,
  type ThemeName,
  type VideoScript,
} from '../remotion/schema';
import {errorMessage, parseJsonContent, requestCompletion, requestWithJsonFallback, type ChatMessage} from './openRouter';

const SYSTEM_PROMPT = `Você transforma material de texto em um roteiro para vídeo vertical (9:16) do Remotion.
Devolva APENAS um objeto JSON válido, sem markdown, sem comentários e sem explicações, com exatamente esta forma:
{
  "title": "título curto do vídeo",
  "theme": "editorial",
  "preset": "kinetic",
  "showCaptions": true,
  "cta": "chamada final curta",
  "language": "pt-BR",
  "scenes": [
    {
      "eyebrow": "rótulo curto",
      "headline": "frase principal curta",
      "body": "explicação curta",
      "highlight": "destaque opcional",
      "voiceover": "frase falada curta, diferente do texto visual",
      "durationSeconds": 4,
      "preset": "text-highlight"
    }
  ]
}
Regras obrigatórias:
- Escreva em português do Brasil, com tom direto e informativo.
- Gere de 6 a 10 cenas; cada durationSeconds deve estar entre 3 e 6.
- eyebrow até 30 caracteres, headline até 60, body até 160, highlight até 40, voiceover até 240, title até 100, cta até 60.
- "voiceover" é o texto falado que vira legenda karaokê: escreva uma frase curta e natural, distinta de headline e body. Não inclua essa frase no body.
- Não use markdown, emojis nem invente fatos que não estejam no material.
- Cada cena deve apresentar uma ideia única e objetiva.
- O campo theme deve ser exatamente um destes valores: editorial, neon, minimal, lime, ember, ocean, sunset, cyber, cobalt ou matcha.
- O campo preset deve ser um destes: kinetic, bounce, typewriter, glitch, slide, text-highlight, quote-card, lower-third, stat-counter, bar-chart, progress-steps, card-flip, spotlight, letterbox, gradient-shift, end-card.
- O campo showCaptions controla a legenda queimada no vídeo; devolva sempre true (a interface permite desativá-la).
- Cada cena deve ter um preset diferente: não repita nenhum preset entre cenas.
- Escolha o preset de cada cena de acordo com o conteúdo: números usem stat-counter ou bar-chart; citações usem quote-card; cenas finais usem end-card; demais cenas usem presets de texto.
- Use "stat-counter" ou "bar-chart" apenas quando houver números reais no material; nunca invente um valor (como 100) só para preencher um gráfico ou contador.
- Para cenas com preset "progress-steps", preencha o campo opcional "steps" com as etapas reais do conteúdo (2 a 8 itens). Nunca use etapas genéricas como "Ideia, Roteiro, Cena, Render".
- Para cenas com preset "bar-chart", preencha o campo opcional "bars" com objetos {label, value} reais do material (2 a 5 itens). Nunca use rótulos genéricos como "1", "2", "3".`;

type GenerateInput = {text: string; source: string; theme?: unknown};

export const generateScript = async ({text, source, theme}: GenerateInput): Promise<VideoScript> => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY não está configurada no servidor (.env).');
  }

  const model = process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini';
  const referer = process.env.APP_URL || 'http://localhost:5173';
  const preferredTheme = themeSchema.safeParse(theme);
  const chosenTheme = preferredTheme.success ? (preferredTheme.data as ThemeName) : undefined;
  const themeInstruction = chosenTheme
    ? `Use exatamente o tema "${chosenTheme}".`
    : 'Escolha o tema que melhor combina com o material.';

  const messages: ChatMessage[] = [
    {role: 'system', content: SYSTEM_PROMPT},
    {role: 'user', content: `Fonte: ${source}\n${themeInstruction}\n\nMATERIAL:\n${text}`},
  ];

  const firstContent = await requestWithJsonFallback({apiKey, model, messages, referer});

  const parseAttempt = (raw: string): VideoScript => {
    // O template visual é gerado em uma segunda chamada, nunca pelo roteiro.
    const json = parseJsonContent(raw) as Record<string, unknown>;
    const draft = videoScriptDraftSchema.safeParse({...json, aiTemplate: null});
    if (!draft.success) {
      throw new Error(`Roteiro inválido: ${formatZodIssues(draft.error)}`);
    }
    const normalized = withDistinctPresets(normalizeScenePresets(draft.data));
    const parsed = videoScriptSchema.safeParse(normalized);
    if (!parsed.success) {
      throw new Error(`Roteiro inválido: ${formatZodIssues(parsed.error)}`);
    }
    return parsed.data;
  };

  const finalize = (script: VideoScript): VideoScript =>
    chosenTheme ? {...script, theme: chosenTheme} : script;

  try {
    return finalize(parseAttempt(firstContent));
  } catch (firstError) {
    const repairMessages: ChatMessage[] = [
      ...messages,
      {role: 'assistant', content: firstContent},
      {
        role: 'user',
        content: `O JSON acima falhou na validação: ${errorMessage(firstError)}. Corrija e devolva somente o JSON válido, sem markdown.`,
      },
    ];
    const repairedContent = await requestCompletion({
      apiKey,
      model,
      messages: repairMessages,
      useJsonMode: false,
      referer,
    });

    try {
      return finalize(parseAttempt(repairedContent));
    } catch (secondError) {
      throw new Error(`Não foi possível gerar um roteiro válido. ${errorMessage(secondError)}`);
    }
  }
};
