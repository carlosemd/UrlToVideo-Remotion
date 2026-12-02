import {themes} from '../remotion/themes';
import {validateTemplateCode} from '../remotion/templateValidation';
import type {VideoScript} from '../remotion/schema';
import {errorMessage, parseJsonContent, requestWithJsonFallback, type ChatMessage} from './openRouter';

const SYSTEM_PROMPT = `Você escreve a parte visual programática de um vídeo vertical Remotion (1080x1920, 9:16).
Devolva APENAS um objeto JSON válido, sem markdown, sem comentários e sem explicações, com esta forma exata:
{"code": "return React.createElement(...)"}

O campo "code" deve ser um trecho de JavaScript que termina com return React.createElement(...).
Variáveis já disponíveis (não declare nem importe): React, scene, theme, frame, durationInFrames, progress, settleProgress, enter, bodyEnter, captions.
O objeto "theme" contém: label, background, backgroundAccent, foreground, muted, accent, accentText, headlineFont, bodyFont, kickerSpacing.
A cena "scene" contém: eyebrow, headline, body, highlight, voiceover, steps, bars, durationSeconds, preset.

Regras obrigatórias:
- Crie UM template único que sirva para todas as cenas, adaptando-se aos dados de "scene". Nunca use textos, números ou rótulos fixos.
- Use as cores e fontes da paleta recebida em "theme" (principalmente accent, foreground, muted e backgroundAccent). Use accentText para texto sobre fundo accent.
- Use apenas React.createElement com objetos de estilo CSS em camelCase. Não use JSX.
- Use enter, bodyEnter, settleProgress ou frame para animar. Todo valor final deve estar visível quando settleProgress chegar a 1, antes do fade de saída.
- Os elementos ficam dentro de uma área central de cerca de 890x1230 px; use width: '100%' e layout flexível.
- Não desenhe legendas: o aplicativo já aplica o karaokê e o CTA fica fora do template.
- Se "scene.bars" ou "scene.steps" existirem, você pode usá-los com .map; nunca invente dados.
- Não use import, require, export, eval, Function, process, globalThis, window, document, fetch, setTimeout, setInterval, constructor, __proto__, dangerouslySetInnerHTML, innerHTML, ref, "javascript:" ou "data:text/html".
- Não use laços for/while. Métodos como .map são permitidos.
- Máximo 6000 caracteres no campo "code".`;

export const generateTemplate = async ({
  script,
  apiKey,
  model,
  referer,
}: {
  script: VideoScript;
  apiKey: string;
  model: string;
  referer: string;
}): Promise<string> => {
  const palette = themes[script.theme];
  const sceneSummary = script.scenes.map((scene) => ({
    eyebrow: scene.eyebrow,
    headline: scene.headline,
    body: scene.body,
    highlight: scene.highlight,
    preset: scene.preset,
    steps: scene.steps,
    bars: scene.bars,
  }));

  const messages: ChatMessage[] = [
    {role: 'system', content: SYSTEM_PROMPT},
    {
      role: 'user',
      content: [
        `Tema escolhido: ${script.theme}`,
        `Paleta: ${JSON.stringify(palette)}`,
        `Título: ${script.title}`,
        `CTA: ${script.cta}`,
        `Cenas: ${JSON.stringify(sceneSummary)}`,
      ].join('\n'),
    },
  ];

  let lastRaw = '';
  const attempt = async (history: ChatMessage[]): Promise<string> => {
    const raw = await requestWithJsonFallback({apiKey, model, messages: history, referer});
    lastRaw = raw;
    const parsed = parseJsonContent(raw) as {code?: unknown};
    if (typeof parsed.code !== 'string') {
      throw new Error('O modelo não devolveu o campo "code".');
    }
    const invalid = validateTemplateCode(parsed.code);
    if (invalid) {
      throw new Error(`Template visual inválido: ${invalid}`);
    }
    return parsed.code;
  };

  try {
    return await attempt(messages);
  } catch (firstError) {
    const repair: ChatMessage[] = [
      ...messages,
      ...(lastRaw ? [{role: 'assistant' as const, content: lastRaw}] : []),
      {
        role: 'user',
        content: `O template acima falhou na validação: ${errorMessage(firstError)}. Corrija e devolva somente {"code": "..."} válido, usando React.createElement.`,
      },
    ];
    try {
      return await attempt(repair);
    } catch (secondError) {
      throw new Error(`Não foi possível gerar o template visual. ${errorMessage(secondError)}`);
    }
  }
};
