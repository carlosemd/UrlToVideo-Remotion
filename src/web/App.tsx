import {serializeSrt} from '@remotion/captions';
import {Player} from '@remotion/player';
import React, {useEffect, useRef, useState} from 'react';
import {presetCategories, presetLabels, presetNames} from '../remotion/presets';
import {
  captionsToSrtLines,
  captionsToText,
  defaultScript,
  FPS,
  getDurationInFrames,
  THEMES,
  videoScriptSchema,
  withDistinctPresets,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
  type PresetName,
  type ThemeName,
  type VideoScript,
} from '../remotion/schema';
import {themes} from '../remotion/themes';
import {UrlToVideo} from '../remotion/UrlToVideo';

type JobStatus = {
  id: string;
  status: 'queued' | 'rendering' | 'done' | 'error';
  progress: number;
  stage?: 'preparando' | 'renderizando';
  file?: string;
  error?: string;
};

const stringify = (script: VideoScript): string => JSON.stringify(script, null, 2);
const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const presetGroups = [...new Set(presetNames.map((name) => presetCategories[name]))];

const presetOptions = (group?: string) =>
  presetNames
    .filter((name) => (group ? presetCategories[name] === group : true))
    .map((name) => (
      <option key={name} value={name}>
        {presetLabels[name]}
      </option>
    ));

export const App: React.FC = () => {
  const [url, setUrl] = useState('');
  const [material, setMaterial] = useState('');
  const [theme, setTheme] = useState<ThemeName>(defaultScript.theme);
  const [showCaptions, setShowCaptions] = useState(defaultScript.showCaptions);
  const [generateTemplates, setGenerateTemplates] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [scriptText, setScriptText] = useState(() => stringify(defaultScript));
  const [script, setScript] = useState<VideoScript>(defaultScript);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState('');
  const [generating, setGenerating] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [job, setJob] = useState<JobStatus | null>(null);
  const pollingRef = useRef(false);

  useEffect(() => {
    try {
      const parsed = videoScriptSchema.parse(JSON.parse(scriptText));
      setScript(parsed);
      setShowCaptions(parsed.showCaptions);
      setScriptError(null);
    } catch (error) {
      setScriptError(messageOf(error));
    }
  }, [scriptText]);

  useEffect(() => {
    if (sceneIndex >= script.scenes.length) {
      setSceneIndex(0);
    }
  }, [sceneIndex, script.scenes.length]);

  const jobId = job?.id;
  const jobActive = job?.status === 'queued' || job?.status === 'rendering';

  useEffect(() => {
    if (!jobId || !jobActive) {
      return;
    }
    let cancelled = false;

    const poll = async () => {
      if (pollingRef.current) {
        return;
      }
      pollingRef.current = true;
      try {
        const response = await fetch(`/api/render/${jobId}`);
        const data = (await response.json()) as JobStatus & {error?: string};
        if (!response.ok) {
          throw new Error(data.error ?? 'Falha ao consultar o render.');
        }
        if (!cancelled) {
          setJob(data);
        }
      } catch (error) {
        if (!cancelled) {
          setJob((current) => (current ? {...current, status: 'error', error: messageOf(error)} : current));
        }
      } finally {
        pollingRef.current = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), 800);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [jobId, jobActive]);

  const updateScript = (change: (current: VideoScript) => VideoScript) => {
    const next = change(script);
    setScript(next);
    setScriptText(stringify(next));
    setScriptError(null);
  };

  const applyTheme = (nextTheme: ThemeName) => {
    setTheme(nextTheme);
    // O template IA foi escrito para a paleta anterior; trocar tema exige nova geração.
    updateScript((current) => ({...current, theme: nextTheme, aiTemplate: null}));
    setTemplateError(null);
  };

  const clearAiTemplate = () => {
    updateScript((current) => ({...current, aiTemplate: null}));
    setTemplateError(null);
  };

  const applyScenePreset = (nextPreset: PresetName) => {
    updateScript((current) => {
      const currentPreset = current.scenes[sceneIndex]?.preset ?? defaultScript.preset;
      const otherIndex = current.scenes.findIndex(
        (scene, index) => index !== sceneIndex && scene.preset === nextPreset,
      );
      return {
        ...current,
        scenes: current.scenes.map((scene, index) => {
          if (index === sceneIndex) {
            return {...scene, preset: nextPreset};
          }
          if (index === otherIndex) {
            return {...scene, preset: currentPreset};
          }
          return scene;
        }),
      };
    });
  };

  const applyDistinctPresets = () => {
    updateScript((current) => withDistinctPresets(current));
  };

  const applyShowCaptions = (enabled: boolean) => {
    setShowCaptions(enabled);
    updateScript((current) => ({...current, showCaptions: enabled}));
  };

  const generate = async () => {
    setGenerating(true);
    setApiError(null);
    setJob(null);
    try {
      const response = await fetch('/api/script', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({
          url: url.trim() || undefined,
          text: material.trim() || undefined,
          theme,
          generateTemplates,
        }),
      });
      const data = (await response.json()) as {
        script?: unknown;
        source?: string;
        templateError?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error ?? 'Falha ao gerar o roteiro.');
      }
      const parsed = videoScriptSchema.parse(data.script);
      const next = {...parsed, showCaptions};
      setScriptText(stringify(next));
      setScript(next);
      setTheme(next.theme);
      setSceneIndex(0);
      setSource(data.source ?? null);
      setTemplateError(data.templateError ?? null);
    } catch (error) {
      setApiError(messageOf(error));
    } finally {
      setGenerating(false);
    }
  };

  const copyCaptions = async () => {
    const text = captionsToText(script);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        helper.remove();
      }
      setCopyState('Legenda copiada!');
    } catch (error) {
      setCopyState(`Não foi possível copiar: ${messageOf(error)}`);
    }
    window.setTimeout(() => setCopyState(''), 2500);
  };

  const downloadSrt = () => {
    const srt = serializeSrt({lines: captionsToSrtLines(script)});
    const href = URL.createObjectURL(new Blob([srt], {type: 'application/x-subrip;charset=utf-8'}));
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = 'legenda.srt';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  const startRender = async () => {
    if (scriptError) {
      return;
    }
    setApiError(null);
    try {
      const response = await fetch('/api/render', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({script}),
      });
      const data = (await response.json()) as {jobId?: string; error?: string};
      if (!response.ok || !data.jobId) {
        throw new Error(data.error ?? 'Falha ao iniciar o render.');
      }
      setJob({id: data.jobId, status: 'queued', progress: 0, stage: 'preparando'});
    } catch (error) {
      setApiError(messageOf(error));
    }
  };

  const rendering = job?.status === 'queued' || job?.status === 'rendering';
  const preparing = job?.status === 'queued' || job?.stage === 'preparando' || (job?.progress ?? 0) === 0;
  const renderLabel = rendering
    ? preparing
      ? 'Preparando render...'
      : `Renderizando ${job?.progress ?? 0}%`
    : 'Renderizar MP4';
  const seconds = (getDurationInFrames(script) / FPS).toFixed(1);
  const activeScene = script.scenes[sceneIndex];

  return (
    <main className="app">
      <header className="header">
        <div>
          <p className="eyebrow">REMOTION · OPENROUTER</p>
          <h1>Gerador de vídeos verticais</h1>
          <p className="subtitle">URL ou texto → roteiro com IA → MP4 1080 × 1920 renderizado localmente.</p>
        </div>
        <div className="badge">9:16 · {FPS} fps</div>
      </header>

      <div className="layout">
        <section className="panel">
          <h2>1. Material</h2>
          <label htmlFor="url">URL</label>
          <input
            id="url"
            type="url"
            placeholder="https://exemplo.com/artigo"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />

          <label htmlFor="material">Ou cole o texto</label>
          <textarea
            id="material"
            rows={5}
            placeholder="Cole aqui o conteúdo que será transformado em roteiro..."
            value={material}
            onChange={(event) => setMaterial(event.target.value)}
          />

          <label htmlFor="theme">Tema</label>
          <select
            id="theme"
            value={theme}
            onChange={(event) => applyTheme(event.target.value as ThemeName)}
          >
            {THEMES.map((name) => (
              <option key={name} value={name}>
                {themes[name].label}
              </option>
            ))}
          </select>

          <label className="toggle" htmlFor="show-captions">
            <input
              id="show-captions"
              type="checkbox"
              checked={showCaptions}
              onChange={(event) => applyShowCaptions(event.target.checked)}
            />
            <span>Legenda queimada no vídeo</span>
          </label>

          <label className="toggle" htmlFor="generate-templates">
            <input
              id="generate-templates"
              type="checkbox"
              checked={generateTemplates}
              onChange={(event) => setGenerateTemplates(event.target.checked)}
            />
            <span>Gerar template visual por IA (React/CSS)</span>
          </label>
          <p className="hint">
            Quando marcado, uma segunda chamada à IA cria o visual programático a partir da paleta escolhida, após o
            roteiro.
          </p>

          <button type="button" onClick={generate} disabled={generating}>
            {generating
              ? generateTemplates
                ? 'Gerando roteiro e template...'
                : 'Gerando roteiro...'
              : 'Gerar roteiro com IA'}
          </button>

          {source ? <p className="hint">Fonte lida: {source}</p> : null}

          <h2>2. Roteiro</h2>
          <p className="hint">
            Edite o JSON livremente; o preview acompanha as mudanças válidas. Cada cena tem um <code>preset</code>{' '}
            próprio e diferente das demais.
          </p>
          <div className="inline-controls">
            <div>
              <label htmlFor="scene">Cena</label>
              <select
                id="scene"
                value={sceneIndex}
                onChange={(event) => setSceneIndex(Number(event.target.value))}
              >
                {script.scenes.map((_, index) => (
                  <option key={index} value={index}>
                    Cena {index + 1}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="scene-preset">Preset desta cena</label>
              <select
                id="scene-preset"
                value={activeScene?.preset ?? defaultScript.preset}
                onChange={(event) => applyScenePreset(event.target.value as PresetName)}
                disabled={!activeScene}
              >
                {presetGroups.map((group) => (
                  <optgroup key={group} label={group}>
                    {presetOptions(group)}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
          <button type="button" onClick={applyDistinctPresets}>
            Distribuir presets únicos
          </button>
          <p className="hint">
            Ao escolher um preset já usado por outra cena, as duas cenas trocam de preset.
          </p>
          {script.aiTemplate ? (
            <div className="template-status">
              <span>Template IA ativo · {script.aiTemplate.theme}</span>
              <button type="button" className="small" onClick={clearAiTemplate}>
                Remover template IA
              </button>
            </div>
          ) : null}
          <textarea
            className="json"
            spellCheck={false}
            value={scriptText}
            onChange={(event) => setScriptText(event.target.value)}
            aria-label="JSON do roteiro"
          />
          {scriptError ? <p className="error">JSON inválido: {scriptError}</p> : null}
          {apiError ? <p className="error">{apiError}</p> : null}
          {templateError ? <p className="error">Template IA: {templateError}</p> : null}

          <h2>3. Legenda</h2>
          <p className="hint">Texto falado de cada cena. Edite <code>voiceover</code> no JSON para alterá-lo.</p>
          <textarea className="captions" readOnly rows={6} value={captionsToText(script)} aria-label="Legenda" />
          <div className="button-row">
            <button type="button" onClick={copyCaptions} disabled={!captionsToText(script)}>
              Copiar legenda
            </button>
            <button type="button" onClick={downloadSrt} disabled={!captionsToText(script)}>
              Baixar .srt
            </button>
          </div>
          {copyState ? <p className="hint">{copyState}</p> : null}

          <h2>4. Render</h2>
          <button
            type="button"
            className="primary"
            onClick={startRender}
            disabled={rendering || Boolean(scriptError)}
            aria-live="polite"
          >
            {renderLabel}
          </button>

          {job ? (
            <div className="job">
              <div className="job-line">
                <span>
                  {job.status === 'done'
                    ? 'Concluído'
                    : job.status === 'error'
                      ? 'Erro'
                      : job.status === 'queued'
                        ? 'Na fila'
                        : job.stage === 'preparando' || job.progress === 0
                          ? 'Preparando...'
                          : `Renderizando ${job.progress}%`}
                </span>
                <span>{job.id.slice(0, 8)}</span>
              </div>
              <div className="track">
                <div className="fill" style={{width: `${job.status === 'done' ? 100 : job.progress}%`}} />
              </div>
              {job.status === 'done' && job.file ? (
                <a href={`/out/${job.file}`} download>
                  Baixar {job.file}
                </a>
              ) : null}
              {job.error ? <p className="error">{job.error}</p> : null}
            </div>
          ) : null}
        </section>

        <section className="panel preview-panel">
          <div className="preview-heading">
            <h2>Preview</h2>
            <span>
              {script.scenes.length} cenas · {seconds}s
            </span>
          </div>
          <div className="preview-frame">
            <Player
              component={UrlToVideo}
              inputProps={script}
              schema={videoScriptSchema}
              durationInFrames={getDurationInFrames(script)}
              fps={FPS}
              compositionWidth={VIDEO_WIDTH}
              compositionHeight={VIDEO_HEIGHT}
              controls
              loop
              acknowledgeRemotionLicense
              style={{width: '100%', borderRadius: 16, overflow: 'hidden'}}
            />
          </div>
          <p className="hint">O arquivo final usa esta mesma composição e estas mesmas props.</p>
        </section>
      </div>
    </main>
  );
};
