# AGENTS.md

## Entrypoints e portas
- Não é git repo; cada projeto em `E:\.Codigo\*` é independente.
- Remotion: `src/remotion/index.ts` → `Root.tsx` → `UrlToVideo.tsx`. API: `src/server/index.ts`. Web: `src/web/main.tsx` → `App.tsx`.
- API em **3101**; Vite em **5173** faz proxy de `/api` e `/out` via `vite.config.ts`. A porta 3001 pertence a outro projeto nesta máquina: não encerrar processos alheios. Se mudar `PORT`, ajustar o proxy.

## Comandos que não são óbvios
- Setup: `npm install`, `Copy-Item .env.example .env`, `npm run browser:ensure`, `npm run dev`.
- `npm run smoke` pressupõe a API já no ar; usa `http://localhost:5173` por padrão (`SMOKE_URL` para trocar), faz POST direto em `/api/render` com 2 cenas curtas e checa o MP4 servido. Não precisa de OpenRouter.
- `npm run render` usa `defaultScript` do `Root.tsx`, não o JSON editado na UI. Para renderizar um roteiro específico, use `POST /api/render`.
- Não há lint nem test runner. Verificação prática: `npm run typecheck` → `npm run build:web` → `npm run smoke` com `npm run dev` ativo.

## Gotchas operacionais
- `dotenv/config` carrega `.env`, não `.env.local`. `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` ficam só no servidor.
- O modelo precisa aceitar `/chat/completions`; modelo de embedding retorna HTTP 400. `.env` usa `nvidia/nemotron-3.5-lightning:free`.
- Se `npm run dev` falhar com “Found another Vite dev process”, há processo órfão na 5173. Encerrar apenas processos deste repo (`vite --port 5173`, `tsx watch src/server/index.ts`, `concurrently` com caminho `E:\.Codigo\ReMotion`).
- `tsx watch` reinicia a API ao alterar `src/server`; o `bundlePromise` em memória é recriado nesse caso.

## Decisões de arquitetura
- `src/remotion/schema.ts` (Zod) é o contrato único entre IA, UI, Player e render; `calculateMetadata` em `Root.tsx` deriva a duração das cenas.
- Preview (`@remotion/player`) e render final (`@remotion/renderer`) usam o mesmo `UrlToVideo` e as mesmas props.
- `voiceover` gera as legendas karaokê via `createTikTokStyleCaptions`; a IA/server não gravam `captions` no JSON — `getSceneCaptions` deriva tudo. UI de cópia e `.srt` reusam `captionsToText`/`captionsToSrtLines`. Não há TTS.
- `showCaptions` (boolean global, padrão `true`) controla apenas o overlay queimado no vídeo; com `false`, `KaraokeCaptions` não renderiza, mas cópia/`.srt` continuam disponíveis. O checkbox da UI preserva a preferência ao gerar um novo roteiro.
- `theme` controla cores/fonte (10 temas em `src/remotion/themes.ts`; `lime` usa a paleta #23ed1e/#ffffff/#3f4a3c/#a3af9e); `preset` controla layout/animação. `sceneSchema.preset` é obrigatório e `videoScriptSchema` exige presets únicos entre cenas (máx. 16 cenas); `withDistinctPresets` normaliza a saída da IA e o botão da UI distribui presets sem repetição. Registry em `src/remotion/presets/index.tsx`.
- Em `UrlToVideo.tsx`, o fundo fica no `AbsoluteFill` externo e é estável; o fade é de 12 frames apenas no texto/legenda. A barra de progresso fica fora desse fade. `settleProgress` chega a 1 antes desse fade para contadores/barras/etapas terminarem visíveis.
- Presets de dados usam `getSceneNumbers`/`getSceneMetric`, barras usam `getSceneBars` (`scene.bars` com label/value) e etapas usam `getSceneSteps` (`scene.steps` ou lista extraída do texto); não reintroduzir valores fixos (100, barras), rótulos `01/02/03` nem a lista genérica "Ideia, Roteiro, Cena, Render". `settleProgress` fecha em ~55% da cena para contador, barras, etapas e typewriter terminarem antes da troca.
- `src/server/render.ts` faz bundle uma vez e serializa os renders (fila de 1 job). `GET /api/render/:id` expõe `stage` (`preparando`/`renderizando`) e `progress`; a UI faz polling com `setInterval` — não voltar a `setTimeout` dependente só de `status`.
- `src/server/fetchPage.ts` bloqueia localhost/IPs privados, segue redirecionamentos manualmente e limita tamanho/timeout; não remover essas checagens.
- `generateScript.ts`: em HTTP 400 repete sem `response_format`; se Zod falhar, faz uma correção extra. O tema escolhido na UI é forçado no resultado. Helpers HTTP compartilhados ficam em `openRouter.ts`.
- Feature opcional `generateTemplates`: com a checkbox marcada, `/api/script` faz uma **segunda chamada** (`generateTemplate.ts`) após o roteiro, enviando a paleta real do tema e um resumo das cenas. A IA devolve `{"code": "..."}` com JavaScript que retorna `React.createElement(...)`; o código vira `script.aiTemplate` (`{code, theme}`) e substitui os presets no `UrlToVideo` (preview e MP4 iguais). Falha da 2ª IA gera `templateError` na resposta, mas o roteiro continua válido.
- `templateValidation.ts` é a barreira de segurança: valida sintaxe/tamanho, exige `React.createElement` + `return` e proíbe imports, globais, `Function`, `process`, loops, `dangerouslySetInnerHTML`, `ref`, etc. `/api/render` revalida `aiTemplate.code` e responde 400 se inválido. Não executar código fora de `templateCode.tsx`/`new Function` controlado. Trocar tema na UI limpa `aiTemplate` (o código foi escrito para a paleta anterior).
