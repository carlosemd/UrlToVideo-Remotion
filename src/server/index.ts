import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import {formatZodIssues, themeSchema, videoScriptSchema, type VideoScript} from '../remotion/schema';
import {validateTemplateCode} from '../remotion/templateValidation';
import {fetchSourceText} from './fetchPage';
import {generateScript} from './generateScript';
import {generateTemplate} from './generateTemplate';
import {enqueueRender, getRenderJob} from './render';

const app = express();
app.use(express.json({limit: '1mb'}));

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));

app.get('/api/health', (_req, res) => {
  res.json({ok: true});
});

app.post('/api/script', async (req, res) => {
  try {
    const body = req.body ?? {};
    const url = typeof body.url === 'string' ? body.url : undefined;
    const text = typeof body.text === 'string' ? body.text : undefined;
    const themeResult = themeSchema.safeParse(body.theme);

    const source = await fetchSourceText({url, text});
    let script = await generateScript({
      text: source.text,
      source: source.source,
      theme: themeResult.success ? themeResult.data : undefined,
    });

    let templateError: string | undefined;
    if (body.generateTemplates === true) {
      const apiKey = process.env.OPENROUTER_API_KEY;
      if (!apiKey) {
        templateError = 'OPENROUTER_API_KEY não está configurada no servidor (.env).';
      } else {
        try {
          const code = await generateTemplate({
            script,
            apiKey,
            model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
            referer: process.env.APP_URL || 'http://localhost:5173',
          });
          script = {...script, aiTemplate: {code, theme: script.theme}};
        } catch (error) {
          // O roteiro continua utilizável: o template é um extra opcional.
          templateError = errorMessage(error);
        }
      }
    }

    res.json({
      script,
      source: source.source,
      ...(templateError ? {templateError} : {}),
    });
  } catch (error) {
    res.status(400).json({error: errorMessage(error)});
  }
});

app.post('/api/render', (req, res) => {
  const candidate = req.body?.script ?? req.body;
  const parsed = videoScriptSchema.safeParse(candidate);
  if (!parsed.success) {
    res.status(400).json({error: 'Roteiro inválido.', details: formatZodIssues(parsed.error)});
    return;
  }

  if (parsed.data.aiTemplate) {
    const invalid = validateTemplateCode(parsed.data.aiTemplate.code);
    if (invalid) {
      res.status(400).json({error: 'Template IA inválido.', details: invalid});
      return;
    }
  }

  const job = enqueueRender(parsed.data as VideoScript);
  res.json({jobId: job.id});
});

app.get('/api/render/:id', (req, res) => {
  const job = getRenderJob(req.params.id);
  if (!job) {
    res.status(404).json({error: 'Job não encontrado.'});
    return;
  }
  res.json(job);
});

app.use('/out', express.static(path.join(process.cwd(), 'out')));

app.use(
  (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = typeof error === 'object' && error !== null && 'status' in error ? Number(error.status) : 500;
    res.status(Number.isFinite(status) ? status : 500).json({error: errorMessage(error)});
  },
);

const port = Number(process.env.PORT ?? 3101);
app.listen(port, () => {
  console.log(`API pronta em http://localhost:${port}`);
});
