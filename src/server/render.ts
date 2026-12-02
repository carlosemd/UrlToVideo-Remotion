import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {ensureBrowser, getCompositions, renderMedia} from '@remotion/renderer';
import type {VideoScript} from '../remotion/schema';

export type RenderJob = {
  id: string;
  status: 'queued' | 'rendering' | 'done' | 'error';
  progress: number;
  stage?: 'preparando' | 'renderizando';
  file?: string;
  error?: string;
  createdAt: number;
};

const jobs = new Map<string, RenderJob>();
const root = process.cwd();
const entryPoint = path.join(root, 'src/remotion/index.ts');
const publicDir = path.join(root, 'public');
const outDir = path.join(root, 'out');

let bundlePromise: Promise<string> | null = null;
let queue: Promise<void> = Promise.resolve();

const getServeUrl = async (): Promise<string> => {
  if (!bundlePromise) {
    bundlePromise = bundle({
      entryPoint,
      publicDir,
      outDir: null,
      onProgress: (progress) => console.log(`[bundle] ${Math.round(progress)}%`),
    });
  }
  return bundlePromise;
};

const slugify = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'video';

const runRender = async (job: RenderJob, script: VideoScript): Promise<void> => {
  job.status = 'rendering';
  job.stage = 'preparando';
  await fs.mkdir(outDir, {recursive: true});
  await ensureBrowser();

  const serveUrl = await getServeUrl();
  const compositions = await getCompositions({serveUrl, inputProps: script});
  const composition = compositions.find((item) => item.id === 'UrlToVideo');
  if (!composition) {
    throw new Error('Composição "UrlToVideo" não encontrada no bundle.');
  }

  const file = `${slugify(script.title)}-${Date.now()}.mp4`;
  job.stage = 'renderizando';
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: path.join(outDir, file),
    inputProps: script,
    overwrite: true,
    logLevel: 'error',
    onProgress: ({progress}) => {
      job.progress = Math.round(progress * 100);
    },
  });

  job.progress = 100;
  job.status = 'done';
  job.file = file;
};

export const enqueueRender = (script: VideoScript): RenderJob => {
  const job: RenderJob = {
    id: randomUUID(),
    status: 'queued',
    progress: 0,
    stage: 'preparando',
    createdAt: Date.now(),
  };
  jobs.set(job.id, job);

  queue = queue.then(async () => {
    try {
      await runRender(job, script);
    } catch (error) {
      job.status = 'error';
      job.error = error instanceof Error ? error.message : String(error);
      console.error(`[render ${job.id}]`, error);
    }
  });

  return job;
};

export const getRenderJob = (id: string): RenderJob | undefined => jobs.get(id);
