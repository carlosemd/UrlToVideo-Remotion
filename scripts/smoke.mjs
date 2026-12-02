const base = process.env.SMOKE_URL ?? 'http://localhost:5173';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const makeScript = (showCaptions) => ({
  title: showCaptions ? 'Smoke com legenda' : 'Smoke sem legenda',
  theme: showCaptions ? 'neon' : 'lime',
  preset: 'kinetic',
  showCaptions,
  cta: 'Teste',
  language: 'pt-BR',
  scenes: [
    {
      eyebrow: 'TESTE',
      headline: 'Render local',
      body: 'Validando o pipeline.',
      highlight: 'OK',
      voiceover: 'Validando o pipeline com legenda karaoke.',
      durationSeconds: 2,
      preset: 'kinetic',
    },
    {
      eyebrow: 'DADOS',
      headline: 'Três mil acessos',
      body: 'Número retirado do material.',
      highlight: '3.000',
      voiceover: 'O material registra três mil acessos.',
      durationSeconds: 2,
      preset: 'stat-counter',
    },
    {
      eyebrow: 'ETAPAS',
      headline: 'Como funciona',
      body: 'Coleta → Roteiro → Render',
      highlight: 'Três etapas reais',
      voiceover: 'O processo tem coleta, roteiro e render.',
      steps: ['Coleta', 'Roteiro', 'Render'],
      durationSeconds: 2,
      preset: 'progress-steps',
    },
    {
      eyebrow: 'CANAIS',
      headline: 'Origem dos acessos',
      body: 'Distribuição real por canal.',
      highlight: 'Site, App e Redes',
      voiceover: 'Os acessos vêm de site, aplicativo e redes sociais.',
      bars: [
        {label: 'Site', value: 48},
        {label: 'App', value: 74},
        {label: 'Redes', value: 60},
      ],
      durationSeconds: 2,
      preset: 'bar-chart',
    },
    {
      eyebrow: 'FIM',
      headline: 'Vídeo gerado',
      body: 'MP4 vertical.',
      highlight: '1080x1920',
      voiceover: 'Vídeo gerado em mil oitenta por mil novecentos e vinte.',
      durationSeconds: 2,
      preset: 'end-card',
    },
  ],
});

let health = null;
for (let attempt = 0; attempt < 40; attempt++) {
  try {
    const response = await fetch(`${base}/api/health`);
    if (response.ok) {
      health = await response.json();
      break;
    }
  } catch {
    // A API ainda pode estar subindo.
  }
  await sleep(500);
}
if (!health) {
  throw new Error(`API não respondeu em ${base}`);
}
console.log('health', health);

const duplicated = makeScript(true);
duplicated.scenes[1].preset = duplicated.scenes[0].preset;
const rejected = await fetch(`${base}/api/render`, {
  method: 'POST',
  headers: {'content-type': 'application/json'},
  body: JSON.stringify({script: duplicated}),
});
if (rejected.ok) {
  throw new Error('Roteiro com presets repetidos foi aceito');
}
console.log('validação presets únicos', rejected.status);

const invalidTemplate = makeScript(true);
invalidTemplate.aiTemplate = {theme: 'neon', code: 'return process.exit(1);'};
const rejectedTemplate = await fetch(`${base}/api/render`, {
  method: 'POST',
  headers: {'content-type': 'application/json'},
  body: JSON.stringify({script: invalidTemplate}),
});
if (rejectedTemplate.ok) {
  throw new Error('Template IA inválido foi aceito');
}
console.log('validação template IA', rejectedTemplate.status);

const renderAndCheck = async (label, script) => {
  console.log('render', label);
  const started = await fetch(`${base}/api/render`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({script}),
  });
  const startedData = await started.json();
  if (!started.ok) {
    throw new Error(JSON.stringify(startedData));
  }
  console.log('job', startedData.jobId);

  for (let attempt = 0; attempt < 240; attempt++) {
    const response = await fetch(`${base}/api/render/${startedData.jobId}`);
    const job = await response.json();
    if (attempt % 10 === 0) {
      console.log('status', job.status, job.stage ?? '-', job.progress);
    }
    if (job.status === 'done') {
      const download = await fetch(`${base}/out/${job.file}`, {method: 'HEAD'});
      console.log('done', job.file, 'download', download.status, download.headers.get('content-length'));
      if (!download.ok) {
        throw new Error(`Download falhou: ${download.status}`);
      }
      return;
    }
    if (job.status === 'error') {
      throw new Error(job.error);
    }
    await sleep(1000);
  }

  throw new Error('Timeout no render');
};

const templateScript = makeScript(true);
templateScript.aiTemplate = {
  theme: templateScript.theme,
  code:
    "return React.createElement('div', {style:{display:'flex',flexDirection:'column',gap:24,width:'100%'}}, " +
    "React.createElement('div', {style:{fontSize:120,color:theme.accent,opacity:enter}}, scene.headline), " +
    "React.createElement('div', {style:{fontSize:42,color:theme.foreground,opacity:bodyEnter}}, scene.body));",
};

await renderAndCheck('com legenda', makeScript(true));
await renderAndCheck('sem legenda', makeScript(false));
await renderAndCheck('template IA', templateScript);
console.log('smoke ok');
