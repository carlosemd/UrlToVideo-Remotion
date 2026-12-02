export const TEMPLATE_ARGUMENT_NAMES = [
  'React',
  'scene',
  'theme',
  'frame',
  'durationInFrames',
  'progress',
  'settleProgress',
  'enter',
  'bodyEnter',
  'captions',
] as const;

const FORBIDDEN =
  /\b(import|require|export|eval|Function|process|globalThis|window|document|fetch|XMLHttpRequest|localStorage|sessionStorage|setTimeout|setInterval|queueMicrotask|constructor|__proto__|prototype|dangerouslySetInnerHTML|innerHTML|outerHTML|setAttribute|ref|while|for)\b|javascript:|data:text\/html/i;

export const validateTemplateCode = (code: string): string | null => {
  if (!code.trim()) {
    return 'código vazio';
  }
  if (code.length > 8000) {
    return 'código muito longo';
  }
  if (!/React\.createElement/.test(code)) {
    return 'o código deve usar React.createElement';
  }
  if (!/\breturn\b/.test(code)) {
    return 'o código deve retornar um elemento';
  }
  if (FORBIDDEN.test(code)) {
    return 'código contém uma construção não permitida';
  }
  try {
    // Compila apenas para validar a sintaxe; a execução acontece no componente.
    new Function(...TEMPLATE_ARGUMENT_NAMES, `"use strict";\n${code}`);
  } catch (error) {
    return `erro de sintaxe: ${error instanceof Error ? error.message : String(error)}`;
  }
  return null;
};
