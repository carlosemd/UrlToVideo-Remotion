const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

export type ChatMessage = {role: 'system' | 'user' | 'assistant'; content: string};

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export const parseJsonContent = (content: string): unknown => {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] ?? content;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('O modelo não retornou um JSON.');
  }
  return JSON.parse(candidate.slice(start, end + 1));
};

export const requestCompletion = async ({
  apiKey,
  model,
  messages,
  useJsonMode,
  referer,
}: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  useJsonMode: boolean;
  referer: string;
}): Promise<string> => {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
      'http-referer': referer,
      'x-title': 'ReMotion',
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.6,
      ...(useJsonMode ? {response_format: {type: 'json_object'}} : {}),
    }),
  });

  const bodyText = await response.text();
  if (!response.ok) {
    throw new OpenRouterError(`OpenRouter HTTP ${response.status}: ${bodyText.slice(0, 300)}`, response.status);
  }

  let body: {choices?: Array<{message?: {content?: unknown}}>};
  try {
    body = JSON.parse(bodyText) as typeof body;
  } catch {
    throw new Error('Resposta inválida do OpenRouter.');
  }

  const content = body.choices?.[0]?.message?.content;
  if (typeof content !== 'string') {
    throw new Error('O modelo não devolveu conteúdo de texto.');
  }
  return content;
};

// Alguns modelos rejeitam response_format; repetir sem ele mantém a geração funcionando.
export const requestWithJsonFallback = async (params: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  referer: string;
}): Promise<string> => {
  try {
    return await requestCompletion({...params, useJsonMode: true});
  } catch (error) {
    if (!(error instanceof OpenRouterError) || error.status !== 400) {
      throw error;
    }
    return requestCompletion({...params, useJsonMode: false});
  }
};
