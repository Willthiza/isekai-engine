/* =====================================================================
   Isekai Engine v4.2.2 — image-router.js
   Cascata Multi-Provedor de Imagens (usada SOMENTE no Modo Jogo).
   Ordem padrão ("Automático"), em duas camadas:
     GRATUITOS (sempre primeiro): Pollinations Flux → AI Horde (anime) → Pollinations Turbo
     RESERVA (consome créditos):  Puter → Pollinations com chave → Hugging Face → Together → Runware
   A reserva só entra se o Diretor de Arte recusar 3 imagens gratuitas ou se nenhum gratuito responder.
   Com referência de estilo que não seja anime, a AI Horde vai para o fim dos gratuitos.
   Depende de globais definidas em app.js (C, $, toast, sleep, loadScript).
   Carregue ESTE arquivo ANTES de app.js (as funções só rodam depois do boot).
   ===================================================================== */
'use strict';

/* ---------- estado do Puter (trava de saldo por sessão) ---------- */
let puterEsgotado = false, lastPoll = 0;
try { puterEsgotado = sessionStorage.getItem('isekai_puter_off') === '1'; } catch (e) {}

const PUTER_MODEL = 'black-forest-labs/flux-schnell';
/* nomes de modelos anime da AI Horde; a Horde ignora os que nenhum worker atende */
const HORDE_MODELS = ['Animagine XL', 'Counterfeit', 'AAM XL', 'Anything Diffusion'];
const HORDE_MODELS_SAFE = ['Anything Diffusion', 'Counterfeit'];
const POLL_GAP = 4000; // intervalo mínimo entre chamadas ao Pollinations (evita 429)

function updPuterSt() {
  const e = $('#puterst'); if (!e) return;
  e.style.color = puterEsgotado ? 'var(--bad)' : 'var(--mut)';
  e.textContent = puterEsgotado
    ? '⛔ Puter pausado nesta sessão (saldo ou cota esgotados). Toque em resetar se trocou de conta ou recarregou créditos.'
    : '✅ Puter disponível (primeira opção no modo Automático; pausa sozinho se acabar o saldo).';
}
function marcarPuterEsgotado() {
  puterEsgotado = true;
  try { sessionStorage.setItem('isekai_puter_off', '1'); } catch (e) {}
  updPuterSt();
}
function resetPuter() {
  puterEsgotado = false;
  try { sessionStorage.removeItem('isekai_puter_off'); } catch (e) {}
  updPuterSt(); toast('Aviso de saldo do Puter resetado');
}
/* detecta erro de saldo/cota em qualquer formato de erro do Puter */
const erroSaldo = e => {
  let t = '';
  try { t = (e && e.message) || ''; if (e && typeof e === 'object') t += ' ' + JSON.stringify(e, Object.getOwnPropertyNames(e)); } catch (_) {}
  t += ' ' + String(e);
  return /low.?balance|insufficient|not enough|out of (credits|funds)|credits?|quota|limit.?reached|payment|funds|(^|\D)402(\D|$)/i.test(t);
};
const rKey = k => (typeof cleanKey === 'function' ? cleanKey(C[k]) : String(C[k] || '').trim());

/* ---------- motores (cada um devolve {blob}) ---------- */

/* 1) Puter.js */
async function enginePuter(prompt, sig) {
  if (puterEsgotado) throw new Error('Puter pausado (saldo esgotado)');
  try {
    if (!window.puter) await loadScript('https://js.puter.com/v2/');
    if (!window.puter || !puter.ai || !puter.ai.txt2img) throw new Error('Puter indisponível');
    const p = prompt.slice(0, 2000); let im;
    try { im = await puter.ai.txt2img(p, { model: PUTER_MODEL, width: 512, height: 768, steps: 4 }); }
    catch (e) { if (erroSaldo(e)) throw e; im = await puter.ai.txt2img(p, { model: PUTER_MODEL }); }
    const r = await fetch(im.src, { signal: sig });
    return { blob: await r.blob() };
  } catch (e) {
    if (erroSaldo(e)) { marcarPuterEsgotado(); toast('Puter sem saldo: pulado nas próximas ilustrações.'); }
    throw e;
  }
}

/* 2) Pollinations — gratuito, sem chave (endereço antigo) */
const enginePoll = model => async (prompt, sig) => {
  const gap = lastPoll + POLL_GAP - Date.now(); if (gap > 0) await sleep(gap);
  lastPoll = Date.now();
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 2000))}?model=${model}&width=768&height=1024&nologo=true&seed=${Math.floor(Math.random() * 1e9)}`;
  const r = await fetch(url, { signal: sig });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return { blob: await r.blob() };
};

/* 2b) Pollinations com chave (endereço atual) — consome Pollen */
async function enginePollKey(prompt, sig) {
  const tk = rKey('pollKey'); if (!tk) throw new Error('sem chave Pollinations');
  const r = await fetch(`https://gen.pollinations.ai/image/${encodeURIComponent(prompt.slice(0, 2000))}?model=${encodeURIComponent('black-forest-labs/flux.1-schnell')}&width=768&height=1024&seed=${Math.floor(Math.random() * 1e9)}`, { signal: sig, headers: { Authorization: 'Bearer ' + tk } });
  if (!r.ok) throw new Error('Pollinations HTTP ' + r.status);
  return { blob: await r.blob() };
}

/* há referência de estilo ativa que não é anime? (refsAtivas vem do app.js) */
const estiloNaoAnime = () => {
  try { const e = typeof refsAtivas === 'function' && refsAtivas().estilo; return !!e && !/anime|manga|cel.?shad/i.test(e.desc); }
  catch (_) { return false; }
};

/* 3) Hugging Face Inference (FLUX.1-schnell) — exige token */
async function engineHF(prompt, sig) {
  const tk = rKey('hfKey'); if (!tk) throw new Error('sem token Hugging Face');
  const model = (C.hfModel || 'black-forest-labs/FLUX.1-schnell').trim();
  const r = await fetch('https://router.huggingface.co/hf-inference/models/' + model, {
    method: 'POST', signal: sig,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk, Accept: 'image/png' },
    body: JSON.stringify({ inputs: prompt.slice(0, 2000) })
  });
  if (!r.ok) throw new Error('HF HTTP ' + r.status);
  return { blob: await r.blob() };
}

/* 4a) Together AI — exige chave */
async function engineTogether(prompt, sig) {
  const tk = rKey('togKey'); if (!tk) throw new Error('sem chave Together');
  const r = await fetch('https://api.together.xyz/v1/images/generations', {
    method: 'POST', signal: sig,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk },
    body: JSON.stringify({ model: (C.togImgModel || 'black-forest-labs/FLUX.1-schnell-Free').trim(), prompt: prompt.slice(0, 2000), width: 768, height: 1024, steps: 4, n: 1, response_format: 'b64_json' })
  });
  if (!r.ok) throw new Error('Together HTTP ' + r.status);
  const j = await r.json(), d = j.data && j.data[0];
  if (!d) throw new Error('Together sem imagem');
  if (d.b64_json) return { blob: b64ToBlob(d.b64_json, 'image/png') };
  if (d.url) return { blob: await (await fetch(d.url, { signal: sig })).blob() };
  throw new Error('Together sem imagem');
}

/* 4b) Runware — exige chave */
async function engineRunware(prompt, sig) {
  const tk = rKey('rwKey'); if (!tk) throw new Error('sem chave Runware');
  const r = await fetch('https://api.runware.ai/v1', {
    method: 'POST', signal: sig,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk },
    body: JSON.stringify([{ taskType: 'imageInference', taskUUID: crypto.randomUUID(), model: (C.rwModel || 'runware:100@1').trim(), positivePrompt: prompt.slice(0, 2000), width: 640, height: 896, steps: 4, numberResults: 1, outputType: 'URL', outputFormat: 'JPG' }])
  });
  if (!r.ok) throw new Error('Runware HTTP ' + r.status);
  const j = await r.json(), d = j.data && j.data[0];
  if (!d || !d.imageURL) throw new Error('Runware sem imagem');
  return { blob: await (await fetch(d.imageURL, { signal: sig })).blob() };
}

/* 5) AI Horde — fila gratuita, só modelos anime; chave anônima ou do usuário */
async function engineHorde(prompt, sig) {
  const key = rKey('hordeKey') || '0000000000';
  const H = { 'Content-Type': 'application/json', apikey: key, 'Client-Agent': 'IsekaiEngine:4.2:user' };
  const B = 'https://stablehorde.net/api/v2/generate';
  const pedir = models => fetch(B + '/async', {
    method: 'POST', headers: H, signal: sig,
    body: JSON.stringify({
      prompt: prompt.slice(0, 2000) + ' ### blurry, ' + (estiloNaoAnime() ? '' : '3d render, photorealistic, ') + 'text, watermark, deformed hands, extra limbs',
      params: { width: 512, height: 768, steps: 24, n: 1, sampler_name: 'k_euler_a', cfg_scale: 7 },
      models, nsfw: false, censor_nsfw: true, r2: true, slow_workers: true
    })
  });
  let r = await pedir(HORDE_MODELS);
  if (r.status === 400) r = await pedir(HORDE_MODELS_SAFE); // nome de modelo recusado: usa lista segura
  if (!r.ok) throw new Error('Horde HTTP ' + r.status);
  const { id } = await r.json(); if (!id) throw new Error('Horde sem id');
  let done = false;
  try {
    while (true) {
      await sleep(3000); if (sig.aborted) throw new Error('abort');
      const c = await (await fetch(`${B}/check/${id}`, { signal: sig })).json();
      if (c.faulted) throw new Error('Horde falhou');
      if (c.done) { done = true; break; }
    }
    const s = await (await fetch(`${B}/status/${id}`, { signal: sig })).json();
    const g = s.generations && s.generations[0];
    if (!g || !g.img) throw new Error('Horde sem imagem');
    let src = g.img; if (!/^https?:/.test(src)) src = 'data:image/webp;base64,' + src;
    return { blob: await (await fetch(src, { signal: sig })).blob() };
  } finally {
    if (!done) fetch(`${B}/status/${id}`, { method: 'DELETE', headers: H }).catch(() => {});
  }
}

/* ---------- catálogo de motores ---------- */
const ENGINES = {
  poll_flux:  { nome: 'Pollinations Flux', fn: enginePoll('flux'), to: 22000 },
  horde:      { nome: 'AI Horde (anime)', fn: engineHorde, to: 75000 }, // fila gratuita é lenta: prazo maior
  poll_turbo: { nome: 'Pollinations Turbo', fn: enginePoll('turbo'), to: 22000 },
  puter:      { nome: 'Puter.js (flux-schnell)', fn: enginePuter, to: 25000, pago: true },
  poll_key:   { nome: 'Pollinations com chave', fn: enginePollKey, to: 30000, need: 'pollKey', pago: true },
  hf:         { nome: 'Hugging Face FLUX', fn: engineHF, to: 30000, need: 'hfKey', pago: true },
  together:   { nome: 'Together AI', fn: engineTogether, to: 30000, need: 'togKey', pago: true },
  runware:    { nome: 'Runware', fn: engineRunware, to: 30000, need: 'rwKey', pago: true }
};
/* Camadas conforme ⚙️ Config → Prioridade do motor:
   base    = tentados normalmente;
   reserva = consomem créditos, só entram como backup.
   Motores que exigem chave só entram se houver chave; o Puter sai enquanto o saldo estiver esgotado. */
function motoresCamadas() {
  const p = C.imgPri;
  const gratis = p === 'horde' ? ['horde', 'poll_flux', 'poll_turbo'] : ['poll_flux', 'horde', 'poll_turbo'];
  /* estilo não-anime: a Horde (só modelos anime) vira o último gratuito, salvo se o jogador a forçou */
  if (p !== 'horde' && estiloNaoAnime()) gratis.push(...gratis.splice(gratis.indexOf('horde'), 1));
  let base = gratis, reserva = ['puter', 'poll_key', 'hf', 'together', 'runware'];
  if (p === 'puter') { base = ['puter', ...gratis]; reserva = reserva.filter(k => k !== 'puter'); }
  if (p === 'free') reserva = [];
  const prontos = l => l
    .filter(k => k !== 'puter' || !puterEsgotado)
    .filter(k => !ENGINES[k].need || rKey(ENGINES[k].need))
    .map(k => ENGINES[k]);
  return { base: prontos(base), reserva: prontos(reserva) };
}
/* lista única, na ordem de chamada */
function motoresOrdem() { const c = motoresCamadas(); return [...c.base, ...c.reserva]; }

/* ---------- teste rápido da cascata (botão em ⚙️ Roteador Multi-IA) ---------- */
async function routerTest() {
  const e = $('#routerst'); if (!e) return;
  e.style.color = 'var(--mut)';
  e.textContent = 'Ordem atual: ' + motoresOrdem().map(x => x.nome).join(' → ');
  try {
    const r = await cascade('1girl, adult, anime style, simple portrait, white background', 0, t => { e.textContent = t; });
    e.style.color = 'var(--ok)'; e.textContent = `✅ ${r.motor} respondeu (${r.w}×${r.h}).`;
  } catch (err) { e.style.color = 'var(--bad)'; e.textContent = '❌ ' + err.message; }
}
