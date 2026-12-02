import {load} from 'cheerio';

const MAX_SOURCE_BYTES = 2_000_000;
const MAX_TEXT_CHARS = 24_000;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 4;
const PRIVATE_IPV4 = /^(10|127|0)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./;

const assertPublicUrl = (url: URL): void => {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('A URL deve usar http ou https.');
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Não é possível buscar endereços locais ou internos.');
  }
  if (host.includes(':')) {
    throw new Error('URLs com IP IPv6 literal não são aceitas.');
  }
  if (PRIVATE_IPV4.test(host)) {
    throw new Error('Não é possível buscar IPs privados.');
  }
};

export const extractTextFromHtml = (html: string): string => {
  const $ = load(html);
  $('script, style, noscript, svg, nav, footer, header, aside, form, iframe').remove();
  const main = $('article, main, [role="main"]').first();
  const root = main.length ? main : $('body');
  const blocks = root
    .find('p, h1, h2, h3, li, blockquote')
    .map((_index, element) => $(element).text().trim())
    .get()
    .filter(Boolean);
  const text = (blocks.length > 0 ? blocks.join('\n') : root.text()).replace(/\s+/g, ' ').trim();
  return text.slice(0, MAX_TEXT_CHARS);
};

export type SourceInput = {url?: string; text?: string};
export type SourceResult = {text: string; source: string};

export const fetchSourceText = async ({url, text}: SourceInput): Promise<SourceResult> => {
  const directText = typeof text === 'string' ? text.trim() : '';
  if (directText) {
    if (directText.length < 40) {
      throw new Error('Cole pelo menos 40 caracteres de texto.');
    }
    return {text: directText.slice(0, MAX_TEXT_CHARS), source: 'texto informado'};
  }

  if (!url?.trim()) {
    throw new Error('Informe uma URL ou cole o texto do material.');
  }

  let current = new URL(url.trim());
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    assertPublicUrl(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(current, {
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; ReMotionVideoGenerator/1.0)',
          accept: 'text/html,text/plain;q=0.9,*/*;q=0.5',
        },
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location) {
          throw new Error('Redirecionamento sem destino.');
        }
        current = new URL(location, current);
        continue;
      }

      if (!response.ok) {
        throw new Error(`Falha ao acessar a URL: HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
        throw new Error('A URL precisa apontar para HTML ou texto simples.');
      }

      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > MAX_SOURCE_BYTES) {
        throw new Error('Página muito grande (limite: 2 MB).');
      }

      const body = Buffer.from(buffer).toString('utf8');
      const extracted = contentType.includes('text/plain')
        ? body.replace(/\s+/g, ' ').trim()
        : extractTextFromHtml(body);

      if (extracted.length < 40) {
        throw new Error('Não foi possível extrair texto suficiente da página.');
      }

      return {text: extracted.slice(0, MAX_TEXT_CHARS), source: current.hostname};
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Muitos redirecionamentos.');
};
