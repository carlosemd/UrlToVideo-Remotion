# Gerador de vídeos com Remotion

URL ou texto → roteiro JSON gerado via OpenRouter → MP4 vertical 1080×1920 renderizado localmente, com legenda karaokê e 16 presets de cena.

## Requisitos

- Node 20+ (ambiente validado com Node 24 e npm 11)
- Chave de API do OpenRouter para gerar roteiros

## Setup

```powershell
npm install
Copy-Item .env.example .env
# edite .env e informe OPENROUTER_API_KEY
npm run browser:ensure
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3101

O `dotenv/config` carrega `.env` na inicialização. A porta `3101` foi escolhida porque a `3001` já está ocupada por outro projeto nesta máquina. Se mudar `PORT` no `.env`, ajuste também o proxy em `vite.config.ts`.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Sobe Vite + API (`tsx watch`) |
| `npm run studio` | Remotion Studio para ajustar a animação |
| `npm run render` | Renderiza o roteiro de exemplo via CLI |
| `npm run smoke` | Teste ponta a ponta do render (sem OpenRouter) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build:web` | Build de produção da interface |
| `npm run browser:ensure` | Garante o Chrome Headless Shell do Remotion |

## Fluxo na interface

1. Informe uma URL ou cole um texto e clique em **Gerar roteiro com IA**.
2. Escolha um **tema** (cores/tipografia). Cada cena tem seu próprio **preset** (layout/animação), sempre diferente das demais; use **Distribuir presets únicos** para gerar uma combinação automática. Ao escolher um preset já usado por outra cena, as duas trocam de preset. Marque ou desmarque **Legenda queimada no vídeo** para ligar/desligar a legenda no preview e no MP4. Marque **Gerar template visual por IA (React/CSS)** para que, depois do roteiro, uma segunda chamada crie o visual programático a partir da paleta escolhida.
3. Edite o JSON se quiser. Cada cena aceita `voiceover` (texto falado), `preset` (obrigatório e único), `durationSeconds` e os textos visuais; o campo global `showCaptions` reflete o checkbox. O campo global `aiTemplate` contém `{code, theme}` quando o template por IA foi gerado; **Remover template IA** volta aos presets. Trocar o tema também remove o template, pois ele foi escrito para a paleta anterior.
4. A seção **Legenda** mostra o texto falado pronto para **copiar** ou **baixar em `.srt`**, mesmo com a legenda queimada desativada.
5. Clique em **Renderizar MP4** e acompanhe o progresso no próprio botão (`Preparando render...` → `Renderizando 42%`); o download aparece quando o job termina.

Quando ativada (padrão), a legenda é queimada no vídeo karaokê: a palavra ativa é destacada na cor do tema. Ela é gerada deterministicamente a partir do `voiceover` de cada cena, usando `createTikTokStyleCaptions` de `@remotion/captions`. Desativar `showCaptions` apenas remove o overlay do vídeo: o texto e o `.srt` continuam disponíveis. Não há áudio/TTS nesta versão.

## Temas

Dez temas combinam paleta, tipografia e espaçamento. O tema `lime` usa exatamente as cores fornecidas: `#23ed1e` (destaque), `#ffffff` (texto), `#3f4a3c` (fundo) e `#a3af9e` (texto secundário).

| Tema | Nome na UI | Característica |
| --- | --- | --- |
| `editorial` | Editorial | Creme, tinta e vermelho; título condensado |
| `neon` | Neon | Azul-noite e verde-água; alto contraste |
| `minimal` | Minimal | Preto e dourado; tipografia limpa |
| `lime` | Lima | Musgo com verde-limão; paleta fornecida |
| `ember` | Brasa | Fundo âmbar escuro e laranja quente |
| `ocean` | Oceano | Azul profundo e ciano |
| `sunset` | Pôr do sol | Rosa claro e magenta; título leve |
| `cyber` | Cyber | Violeta profundo e magenta elétrico |
| `cobalt` | Cobalto | Azul claro e azul elétrico; título condensado |
| `matcha` | Matcha | Verde suave e claro; tipografia leve |

Os temas ficam em `src/remotion/themes.ts`; a lista é a mesma no seletor da interface e no prompt da IA (`src/remotion/schema.ts`).

## Presets

16 presets organizados em cinco grupos:

| Grupo | Presets |
| --- | --- |
| Texto | `kinetic`, `bounce`, `typewriter`, `glitch`, `slide`, `text-highlight` |
| Conteúdo | `quote-card`, `lower-third` |
| Dados | `stat-counter`, `bar-chart`, `progress-steps` |
| Cena | `card-flip`, `spotlight`, `letterbox`, `gradient-shift` |
| Final | `end-card` |

Cada cena deve usar um preset diferente, então o roteiro aceita no máximo 16 cenas. A IA recebe essa regra no prompt e o servidor normaliza presets ausentes ou repetidos antes de validar; o JSON com duplicatas é rejeitado (tanto na edição quanto em `POST /api/render`).

`stat-counter` e `bar-chart` usam somente números reais da cena — não há valor padrão inventado. `bar-chart` lê o campo opcional `bars` (`label`/`value`); sem ele, extrai números e rótulos do próprio texto, nunca mostrando `1, 2, 3, 4`. Se não houver dados, o gerador troca o preset por um de texto. `progress-steps` lê o campo opcional `steps` da cena; na ausência dele, extrai uma lista do texto. Nunca são usadas etapas genéricas como "Ideia → Roteiro → Cena → Render".

Contadores, barras, etapas e a máquina de escrever terminam por volta de 55% da cena (e sempre antes do fade de saída), ficando visíveis até a troca de slide. Os demais presets usam apenas textos da cena, sem rótulos ou valores reservas.

Eles são implementados de forma original em `src/remotion/presets/index.tsx` e combinam livremente com os temas. Veja `src/remotion/presets/ATTRIBUTION.md` para procedência.

## Template visual por IA

Com a opção **Gerar template visual por IA** marcada, `POST /api/script` faz uma **segunda requisição** ao OpenRouter depois de validar o roteiro. A segunda IA recebe a paleta real do tema escolhido e um resumo das cenas, e devolve um JSON `{"code": "..."}` com um trecho de JavaScript que retorna `React.createElement(...)`. Esse código recebe `React`, `scene`, `theme`, `frame`, `durationInFrames`, `progress`, `settleProgress`, `enter`, `bodyEnter` e `captions`, e substitui os presets no preview e no MP4.

O código é validado antes de ser aceito (`src/remotion/templateValidation.ts`): sintaxe, tamanho máximo, uso de `React.createElement` e uma lista de construções proibidas (`import`, `require`, `eval`, `Function`, `process`, `window`, `document`, `fetch`, loops, `dangerouslySetInnerHTML`, `ref` etc.). O render também valida o `aiTemplate.code` recebido em `POST /api/render` e rejeita código inválido com HTTP 400. Se a geração falhar, o roteiro volta normalmente e o erro aparece na interface — o template é um extra opcional.

Por ser código executável, use apenas com um modelo/provedor de confiança e revise o campo `aiTemplate.code` no JSON antes de renderizar. Legenda karaokê e barra de progresso continuam sendo desenhadas pelo aplicativo, fora do template.

## Como funciona

1. `POST /api/script` busca a URL (ou usa o texto colado), extrai o conteúdo e pede ao OpenRouter um roteiro no schema de `src/remotion/schema.ts`.
2. O JSON é validado com Zod; se o modelo errar, há um retry com o erro e, se ainda falhar, o roteiro fica editável na interface.
3. Se `generateTemplates` for `true`, `src/server/generateTemplate.ts` faz outra chamada ao OpenRouter para gerar e validar `aiTemplate.code`; falhas são reportadas em `templateError` sem descartar o roteiro.
4. `POST /api/render` valida roteiro e template, e enfileira o render. `src/server/render.ts` faz o bundle uma vez e renderiza um job por vez com `@remotion/renderer`.
5. `GET /api/render/:id` reporta progresso; o MP4 fica em `out/` e é servido em `/out/<arquivo>`.

O preview no navegador usa `@remotion/player` com o mesmo componente e as mesmas props do render final. A duração do vídeo é calculada a partir das cenas via `calculateMetadata`.

## Variáveis de ambiente

| Variável | Padrão | Uso |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | — | Obrigatória apenas para `POST /api/script` |
| `OPENROUTER_MODEL` | `nvidia/nemotron-3.5-lightning:free` | Modelo de chat usado para o roteiro e para o template visual |
| `APP_URL` | `http://localhost:5173` | Header `HTTP-Referer` enviado ao OpenRouter |
| `PORT` | `3101` | Porta da API |

Use um modelo de **chat/completions**. Modelos de embedding (por exemplo, `nvidia/nemotron-3.5-embed-1b:free`) retornam HTTP 400.

A busca de URL aceita apenas `http`/`https`, bloqueia localhost e IPs privados, segue no máximo 4 redirecionamentos e limita a página a 2 MB / 24 mil caracteres de texto.
