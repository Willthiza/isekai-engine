/* =====================================================================
   Isekai Engine v4.21.0 — creator-studio.js
   MODO CREATOR / ESTÚDIO: criação guiada de storylines para o Isekai Zero e OOC.
   - Formulário, validação e gerador de texto; IA só quando você pede: revisão (4.17), importação OOC (4.18) e 🧭 Guia por campo (4.20), sempre com aprovação.
   - Duas plataformas por projeto (targetPlatform): Isekai Zero ou OOC.
   - Abas de criação + aba Projeto (pastas locais, importar/exportar).
   - Persistência: localStorage (rascunhos) + File System Access API (pastas no celular)
     com fallback de download de um único .json.
   Carregar DEPOIS de app.js (usa helpers globais: $, $$, esc, toast, copyText,
   uiModal/uiConfirm/uiAlert, deliverFile, openSheet, closeSheet).
   Tudo fica dentro de uma IIFE para não colidir com nomes do app.js.
   ===================================================================== */
(function () {
'use strict';

/* ---------------------------------------------------------------
   1. UTILIDADES
   --------------------------------------------------------------- */
const LS_PROJ = 'isekai_creator_v1';       // { ativo, projetos:{id:proj} }
const LS_MODE = 'isekai_mode';             // 'game' | 'creator'
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const tok = t => Math.ceil(String(t || '').length / 4);            // estimativa grosseira de tokens
const clean = t => String(t || '').replace(/\r/g, '').trim();
const lines = t => clean(t).split('\n').map(s => s.trim()).filter(Boolean);
const safeName = n => (String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60)) || 'Projeto';
const getP = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const setP = (o, p, v) => { const ks = p.split('.'), l = ks.pop(); const t = ks.reduce((a, k) => a[k], o); t[l] = v; };
const W = s => { try { return $(s); } catch (e) { return null; } };
const USER_TAG = /\{\{\s*user\s*\}\}/i;

/* conta frases (para o limite rígido do AI Reminder) */
function countSentences(t) {
  t = clean(t); if (!t) return 0;
  const m = t.replace(/\b(Dr|Sr|Sra|Mr|Mrs|Ms|etc|vs)\./gi, '$1').match(/[^.!?…\n]+[.!?…]+|[^.!?…\n]+$/g) || [];
  return m.filter(s => /[\p{L}\p{N}]/u.test(s)).length;
}
/* conta regras numeradas / com marcador */
function countRules(t) {
  const L = lines(t); if (!L.length) return 0;
  const num = L.filter(s => /^\d+[.)]\s+/.test(s)).length;
  const marked = num || L.filter(s => /^[-*•]\s+/.test(s)).length;
  return marked || L.length;
}

/* ---------------------------------------------------------------
   2. MODELO DE DADOS E PERSISTÊNCIA
   --------------------------------------------------------------- */
/* atributos no padrão do Stat Schema oficial do Isekai Zero (LVL, HP, MP, STR, DEX, CON, INT, WIS, CHA, ATK, AC) */
const ATR = [['str', 'STR'], ['dex', 'DEX'], ['con', 'CON'], ['int', 'INT'], ['wis', 'WIS'], ['cha', 'CHA']];

const novoChar = tipo => ({
  id: uid(), tipo, nome: '', idade: '', genero: 'o', papel: '', aparencia: '', visual_en: '',
  personalidade: '', contradicao: '', falas: '',
  ficha: { nivel: 1, classe: '', raca: '', hp: 100, hpMod: '', mp: 50, mpMod: '', atk: 10, atkMod: '', ac: 10,
    atr: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    mod: { str: '', dex: '', con: '', int: '', wis: '', cha: '' },
    inventario: '', habilidades: '', regras: '' }
});
const novoProj = nome => ({
  id: uid(), nome: nome || 'Novo Projeto', criado: Date.now(), atualizado: Date.now(),
  targetPlatform: 'isekai_zero', ooc: novoOOC(),
  plot: '', guidelines: '', reminder: '', opening: '', hooks: '',
  modulos: [], npcs: [], player: Object.assign(novoChar('player'), { nome: '{{user}}' }),
  vis: { charId: 'player', estilo: 'anime', enquad: 'full', cena: '', clima: '', musica: '', instr: '', bpm: '', movimento: '' },
  assets: { imagens: [], trilhas: [], animacoes: [] }
});

let S = { ativo: null, projetos: {} };
function loadS() {
  try { const j = JSON.parse(localStorage.getItem(LS_PROJ) || 'null'); if (j && j.projetos) S = j; } catch (e) {}
  if (!Object.keys(S.projetos).length) { const p = novoProj('Minha Storyline'); S.projetos[p.id] = p; S.ativo = p.id; }
  if (!S.projetos[S.ativo]) S.ativo = Object.keys(S.projetos)[0];
}
let saveT;
function persist(now) {
  const run = () => { try { P().atualizado = Date.now(); localStorage.setItem(LS_PROJ, JSON.stringify(S)); } catch (e) { toast('⚠️ Sem espaço para salvar o rascunho'); } };
  clearTimeout(saveT); if (now) run(); else saveT = setTimeout(run, 350);
}
const P = () => S.projetos[S.ativo];
/* garante campos novos em projetos antigos / importados */
function normalizar(p) {
  const b = novoProj(p && p.nome);
  const o = Object.assign(b, p || {});
  const d = novoProj();   // padrões novos (b e o são o mesmo objeto)
  o.vis = Object.assign(d.vis, o.vis || {}); o.assets = Object.assign(d.assets, o.assets || {});
  o.targetPlatform = o.targetPlatform === 'ooc' ? 'ooc' : 'isekai_zero';
  o.ooc = normalizarOOC(o.ooc);
  o.modulos = Array.isArray(o.modulos) ? o.modulos : []; o.npcs = Array.isArray(o.npcs) ? o.npcs : [];
  const fixC = c => { const n = Object.assign(novoChar(c.tipo || 'story'), c); n.ficha = Object.assign(novoChar().ficha, c.ficha || {}); const old = { forca: 'str', agilidade: 'dex', vigor: 'con', inteligencia: 'int', sabedoria: 'wis', carisma: 'cha' }, src = (c.ficha || {}).atr || {};
    n.ficha.atr = Object.assign(novoChar().ficha.atr); Object.keys(src).forEach(k => { n.ficha.atr[old[k] || k] = src[k]; });
    n.ficha.mod = Object.assign(novoChar().ficha.mod, (c.ficha || {}).mod || {}); return n; };
  o.npcs = o.npcs.map(fixC); o.player = fixC(Object.assign({ tipo: 'player' }, o.player || {}));
  return o;
}

/* ---------------------------------------------------------------
   3. MODO (Jogo / Creator)
   --------------------------------------------------------------- */
let tab = 'story';
function setMode(m) {
  document.body.classList.toggle('mode-creator', m === 'creator');
  $$('[data-mode]').forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  try { localStorage.setItem(LS_MODE, m); } catch (e) {}
  const sub = W('#sub'); if (sub && m === 'creator') sub.textContent = '🛠️ Modo Creator · ' + (P().nome || '');
  if (m === 'creator') renderAll(); else if (typeof renderHead === 'function') { try { renderHead(); } catch (e) {} }
}

/* ---------------------------------------------------------------
   4. RENDER — ESQUELETO E ABAS
   --------------------------------------------------------------- */
const TABS = [['story', '📖 Storyline'], ['mods', '🎬 Módulos'], ['cast', '🎭 Elenco'], ['vis', '🎨 Visual/Áudio'], ['proj', '📁 Projeto']];
const TABS_OOC = [['perfil', '🪪 Perfil/Publicar'], ['basico', '⚙️ Básico'], ['intros', '🚪 Intros'], ['stats', '📊 Stats'], ['kw', '🔑 Keywords'], ['cmd', '⌨️ Comandos'], ['finais', '🏁 Finais'], ['proj', '📁 Projeto']];
const PLATAFORMAS = [['isekai_zero', '🔮 Isekai Zero'], ['ooc', '📜 OOC (Oficial)']];
const ehOOC = () => P().targetPlatform === 'ooc';
const abas = () => ehOOC() ? TABS_OOC : TABS;
function renderAll() {
  const root = W('#creator'); if (!root) return;
  if (!abas().some(t => t[0] === tab)) tab = abas()[0][0];
  root.innerHTML = `<div id="cs-top"><div class="seg" role="group" aria-label="Plataforma alvo">${PLATAFORMAS.map(([v, l]) => `<button class="btn ${P().targetPlatform === v ? 'pri' : ''}" aria-pressed="${P().targetPlatform === v}" data-cs-act="platform" data-v="${v}">${l}</button>`).join('')}</div>
  <div id="cs-tabs" style="overflow-x:auto">${abas().map(([id, l]) => `<button class="tb ${id === tab ? 'on' : ''}" data-cs-act="tab" data-v="${id}"${ehOOC() ? ' style="flex:0 0 auto;padding-left:.7rem;padding-right:.7rem"' : ''}>${l}</button>`).join('')}</div></div>
  <div id="cs-body" class="sb"></div>
  <div id="cs-bar"><button class="btn" data-cs-act="saveFolder">💾 Salvar</button><button class="btn pri" data-cs-act="export">📤 Exportar / Publicar</button></div>`;
  renderTab();
}
function renderTab(manterRolagem) {
  const b = W('#cs-body'); if (!b) return;
  const y = b.scrollTop;
  $$('#cs-tabs .tb').forEach(x => x.classList.toggle('on', x.dataset.v === tab));
  const views = ehOOC() ? { perfil: oPerfil, basico: oBasico, intros: oIntros, stats: oStats, kw: oKeywords, cmd: oComandos, finais: oFinais, proj: tProj }
    : { story: tStory, mods: tMods, cast: tCast, vis: tVis, proj: tProj };
  b.innerHTML = (views[tab] || views[abas()[0][0]])();
  b.scrollTop = manterRolagem === true ? y : 0;
  if (tab === 'story') meters();
  if (tab === 'vis') renderVisOut();
  if (tab === 'proj') refreshFsStatus();
}
const F = (label, path, o = {}) => {
  const v = esc(getP(P(), path) ?? '');
  const id = o.id ? ` id="${o.id}"` : '';
  const ctl = o.ta === false
    ? `<input${id} data-cs="${path}" value="${v}" placeholder="${esc(o.ph || '')}" ${o.type ? `type="${o.type}" inputmode="numeric"` : ''} autocomplete="off">`
    : `<textarea${id} data-cs="${path}" rows="${o.rows || 4}" placeholder="${esc(o.ph || '')}" class="${o.big ? 'big' : ''}">${v}</textarea>`;
  return `<label>${label}</label>${ctl}${o.meter ? `<div class="meter" id="${o.meter}"></div>` : ''}${o.hint ? `<p class="hint">${o.hint}</p>` : ''}`;
};

/* ---- Aba 1: Storyline (3 camadas) ---- */
function tStory() {
  return `<div class="row" style="margin-top:0"><button class="btn sm" data-cs-act="importHist" style="width:100%">⬇️ Importar história completa da campanha ativa</button></div>
  <p class="hint">Traz o que monta a história inicial: premissa, ambientação, regras, finais, eventos, Keyword Book, abertura, ficha e NPCs. Fatos de partida, crônica, rascunhos e inimigos ficam de fora.</p>
  <p class="hint">Arquitetura de 3 camadas: o <b>Plot</b> diz O QUÊ, as <b>Guidelines</b> dizem COMO e o <b>AI Reminder</b> repete o PORQUÊ no fim do contexto. Quanto mais curto o texto, mais peso ele ganha.</p>
  <div class="card"><span class="tag">Peso baixo</span> <b>1 · Prompt Plot — O QUÊ</b>
  ${F('Mundo, conflito e situação inicial (use {{user}} para o protagonista)', 'plot', { id: 'cs-plot', rows: 7, big: 1, ph: 'Mundo, facção, conflito central. Ex.: Em Valdoria, {{user}} acorda sem memória enquanto…', meter: 'm-plot' })}
  ${botoesCamada('plot')}${guia('plot', '')}</div>
  <div class="card"><span class="tag">Peso médio-alto</span> <b>2 · Prompt Guidelines — O COMO</b>
  ${F('5 a 6 regras claras', 'guidelines', { id: 'cs-gl', rows: 8, big: 1, ph: '1. Player Agency is Sacred…', meter: 'm-gl' })}
  <div class="row"><button class="btn sm" data-cs-act="baseRules">✨ Inserir regras-base</button></div>
  ${botoesCamada('guidelines')}${guia('gl', '')}
  <div class="row"><button class="btn sm" data-cs-act="copyMods">📋 Copiar módulos (cole no fim das Guidelines)</button></div></div>
  <div class="card"><span class="tag">Peso altíssimo</span> <b>3 · AI Reminder — O PORQUÊ</b>
  ${F('No máximo 2 frases', 'reminder', { id: 'cs-rm', rows: 3, ph: 'Ex.: Conduza uma tragédia sombria em que cada escolha de {{user}} cobra um preço. Nunca decida pelo jogador.', meter: 'm-rm' })}
  ${botoesCamada('reminder')}${guia('rm', '')}</div>
  <div class="card"><b>4 · Opening / Prologue</b>
  ${F('Primeira mensagem (não escreva ações nem falas de {{user}})', 'opening', { id: 'cs-op', rows: 7, big: 1, ph: 'Cena de abertura…', meter: 'm-op' })}
  ${botoesCamada('opening')}
  ${F('Ganchos de resposta iniciais (um por linha)', 'hooks', { rows: 4, ph: 'Examinar o estranho amuleto\nPerguntar onde estou\nSair em silêncio da sala' })}${guia('op', '')}</div>
  <div class="row"><button class="btn pri" data-cs-act="validate" style="width:100%">✅ Validar Checklist</button><button class="btn" data-cs-act="revIA" style="width:100%">✨ Revisar e Otimizar com IA (Guia Isekai Zero)</button></div>
  <p class="hint">A revisão usa a IA já configurada em ⚙️ Config e só altera o projeto se você aplicar.</p>
  <div id="cs-rev">${revHTML()}</div>
  <div id="cs-check"></div>`;
}
function meters() {
  const p = P(), set = (id, html) => { const e = W('#' + id); if (e) e.innerHTML = html; };
  const u = USER_TAG.test(p.plot);
  set('m-plot', `~${tok(p.plot)} tokens · {{user}} ${u ? '<b style="color:var(--ok)">✓</b>' : '<b style="color:var(--bad)">✗ obrigatório</b>'}`);
  const r = countRules(p.guidelines);
  set('m-gl', `~${tok(p.guidelines)} tokens · ${r} regra(s) ${r >= 5 && r <= 6 ? '<b style="color:var(--ok)">✓</b>' : '<b style="color:var(--bad)">(ideal: 5 a 6)</b>'}`);
  const s = countSentences(p.reminder), bad = s > 2;
  set('m-rm', `<b style="color:${bad ? 'var(--bad)' : s ? 'var(--ok)' : 'var(--mut)'}">${s}/2 frases</b>${bad ? ' — ⛔ reduza: acima de 2 frases o reminder perde força' : ''} · ~${tok(p.reminder)} tokens`);
  set('m-op', `~${tok(p.opening)} tokens`);
}
const REGRAS_BASE = `1. Player Agency is Sacred: never write {{user}}'s actions, words, thoughts or decisions. End every turn by handing control back.
2. No plot armor: {{user}}, allies and enemies can be hurt, fail or die. Consequences are real and persistent.
3. NPCs have their own goals, flaws and contradictions; they never exist only to serve {{user}}.
4. Show, don't tell: use concrete senses and actions instead of summaries and exposition dumps.
5. Always move the scene forward with a new detail, complication or choice; never stall.
6. Keep continuity: remember names, wounds, promises and facts already established.`;

function validar() {
  const p = P(), R = [];
  const add = (st, txt) => R.push({ st, txt });
  add(clean(p.plot) ? (USER_TAG.test(p.plot) ? 'ok' : 'bad') : 'bad', clean(p.plot) ? (USER_TAG.test(p.plot) ? 'Plot usa a tag {{user}}.' : 'Plot não usa {{user}} (obrigatório).') : 'Plot está vazio.');
  if (tok(p.plot) > 700) add('warn', `Plot longo (~${tok(p.plot)} tokens). Camada de peso baixo: enxugue o que não for essencial.`);
  const rc = countRules(p.guidelines);
  add(rc >= 5 && rc <= 6 ? 'ok' : (rc < 5 ? 'bad' : 'warn'), `Guidelines com ${rc} regra(s) (ideal 5 a 6).`);
  add(/player\s+agency\s+is\s+sacred/i.test(p.guidelines) ? 'ok' : 'bad', /player\s+agency\s+is\s+sacred/i.test(p.guidelines) ? 'Regra "Player Agency is Sacred" presente.' : 'Falta a regra "Player Agency is Sacred".');
  add(/plot\s+armor/i.test(p.guidelines) ? 'ok' : 'bad', /plot\s+armor/i.test(p.guidelines) ? 'Proibição de plot armor presente.' : 'Falta proibir "plot armor" nas Guidelines.');
  const s = countSentences(p.reminder);
  add(!clean(p.reminder) ? 'bad' : s <= 2 ? 'ok' : 'bad', !clean(p.reminder) ? 'AI Reminder está vazio.' : s <= 2 ? `AI Reminder com ${s} frase(s) (limite 2).` : `AI Reminder tem ${s} frases — o limite é 2.`);
  if (clean(p.reminder) && tok(p.reminder) >= tok(p.guidelines)) add('warn', 'O Reminder deveria ser bem menor que as Guidelines.');
  add(clean(p.opening) ? 'ok' : 'bad', clean(p.opening) ? 'Opening preenchido.' : 'Opening / Prologue está vazio.');
  if (lines(p.hooks).length < 2) add('warn', 'Inclua ao menos 2 ganchos de resposta iniciais.');
  if (!p.modulos.some(m => m.tipo === 'core')) add('warn', 'Nenhum módulo Core Plot cadastrado.');
  p.modulos.filter(m => !clean(m.gatilho)).forEach(m => add('warn', `Módulo "${m.nome || '(sem nome)'}" sem gatilho (trigger).`));
  if (!p.npcs.length) add('warn', 'Nenhum NPC no elenco.');
  [p.player].concat(p.npcs).forEach(c => {
    if (c === p.player && !clean(c.aparencia) && !clean(c.visual_en)) return;
    const a = parseInt(c.idade, 10);
    if (!(a >= 18)) add('warn', `${c.nome || '(sem nome)'}: declare idade adulta (18+). A plataforma recusa personagens que pareçam menores.`);
  });
  const bad = R.filter(r => r.st === 'bad').length, warn = R.filter(r => r.st === 'warn').length;
  const ic = { ok: '✅', bad: '❌', warn: '⚠️' };
  return `<div class="card"><b>${bad ? '❌ ' + bad + ' item(ns) a corrigir' : '✅ Checklist básico OK'}${warn ? ' · ⚠️ ' + warn + ' aviso(s)' : ''}</b>
    ${R.map(r => `<div class="ck ${r.st}">${ic[r.st]} ${esc(r.txt)}</div>`).join('')}
    <p class="hint">Este checklist confere a estrutura; a aprovação final é da moderação da plataforma.</p></div>`;
}

/* ---- Aba 2: Módulos de cena ---- */
const MOD_TIPOS = [['core', 'Core Plot'], ['side', 'Side Quest'], ['romance', 'Romance/Bonding']];
function tMods() {
  const L = P().modulos;
  return `<p class="hint">Módulos são blocos de história que a IA só ativa quando o gatilho acontece. Mantenha cada um curto.</p>
  <div class="row"><button class="btn pri" data-cs-act="addMod" style="width:100%">➕ Novo módulo de cena</button></div>
  ${L.map((m, i) => `<div class="card"><div class="row" style="margin:0"><select data-cs="modulos.${i}.tipo">${MOD_TIPOS.map(([v, n]) => `<option value="${v}" ${m.tipo === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <label>Nome</label><input data-cs="modulos.${i}.nome" value="${esc(m.nome)}" autocomplete="off">
    <label>O que acontece</label><textarea data-cs="modulos.${i}.acontece" rows="4">${esc(m.acontece)}</textarea>
    <label>Gatilho (Trigger)</label><textarea data-cs="modulos.${i}.gatilho" rows="2" placeholder="Quando/por que este módulo entra em cena">${esc(m.gatilho)}</textarea>
    ${guia('mod', 'modulos.' + i)}
    <div class="row"><button class="btn sm" data-cs-act="upMod" data-i="${i}">⬆️</button><button class="btn sm" data-cs-act="dnMod" data-i="${i}">⬇️</button><button class="btn sm" data-cs-act="delMod" data-i="${i}" style="border-color:var(--bad);color:var(--bad)">🗑️ Remover</button></div></div>`).join('') || '<p class="mut">Nenhum módulo ainda.</p>'}`;
}

/* ---- Aba 3: Elenco + Fichas ---- */
function fichaForm(pre, c) {
  const f = c.ficha, n = (path, v, ph) => `<input type="number" inputmode="numeric" data-cs="${pre}.ficha.${path}" data-num value="${esc(v)}" placeholder="${ph || ''}">`;
  return `<details><summary>📊 Ficha / Stat Schema</summary>
    <div class="grid3">${[['nivel', 'LVL'], ['ac', 'AC']].map(([k, nm]) => `<div><label>${nm}</label>${n(k, f[k])}</div>`).join('')}<div></div>
      <div><label>HP base</label>${n('hp', f.hp)}</div><div><label>HP mod.</label>${n('hpMod', f.hpMod, '—')}</div><div></div>
      <div><label>MP base</label>${n('mp', f.mp)}</div><div><label>MP mod.</label>${n('mpMod', f.mpMod, '—')}</div><div></div>
      <div><label>ATK base</label>${n('atk', f.atk)}</div><div><label>ATK mod.</label>${n('atkMod', f.atkMod, '—')}</div><div></div></div>
    <p class="hint">Atributos (base | modificador opcional)</p>
    <div class="grid3">${ATR.map(([k, ab]) => `<div><label>${ab}</label>${n('atr.' + k, f.atr[k])}${n('mod.' + k, f.mod[k], 'mod')}</div>`).join('')}</div>
    <div class="row"><button class="btn sm" data-cs-act="calc" data-p="${pre}">🧮 Calcular HP/MP (80+CON×4 · 30+(INT+WIS)×2)</button></div>
    <label>Classe</label><input data-cs="${pre}.ficha.classe" value="${esc(f.classe)}" autocomplete="off">
    <label>Raça</label><input data-cs="${pre}.ficha.raca" value="${esc(f.raca)}" autocomplete="off">
    <label>Inventário (um por linha: nome | quantidade | equipado s/n | descrição — use \\n para quebra de linha)</label><textarea data-cs="${pre}.ficha.inventario" rows="4" placeholder="Katana de Aço-Sombra | 1 | s | Ataque +2 (DEX)">${esc(f.inventario)}</textarea>
    <label>Habilidades (um por linha: nome | tipo | descrição)</label><textarea data-cs="${pre}.ficha.habilidades" rows="4" placeholder="Mente Desperta | Ativa / Passiva | Telepatia e imunidade mental">${esc(f.habilidades)}</textarea>
    <label>Regras da ficha — campo "custom" (uma por linha)</label><textarea data-cs="${pre}.ficha.regras" rows="4" placeholder="Todo XP ganho é dobrado&#10;Sempre que o jogador digitar &quot;Janela de status&quot;, exiba a ficha completa">${esc(f.regras)}</textarea>${guia('ficha', pre)}</details>`;
}
function charForm(pre, c, isNpc, i) {
  return `<label>Nome</label><input data-cs="${pre}.nome" value="${esc(c.nome)}" autocomplete="off">
  <div class="grid3"><div><label>Idade (18+)</label><input data-cs="${pre}.idade" value="${esc(c.idade)}" inputmode="numeric" autocomplete="off"></div>
  <div><label>Gênero</label><select data-cs="${pre}.genero"><option value="f" ${c.genero === 'f' ? 'selected' : ''}>Fem.</option><option value="m" ${c.genero === 'm' ? 'selected' : ''}>Masc.</option><option value="o" ${c.genero === 'o' ? 'selected' : ''}>Outro</option></select></div>
  <div><label>Papel</label><input data-cs="${pre}.papel" value="${esc(c.papel)}" autocomplete="off"></div></div>
  <label>Aparência (PT)</label><textarea data-cs="${pre}.aparencia" rows="2">${esc(c.aparencia)}</textarea>
  <label>Visual EN (usado nos prompts de imagem)</label><textarea data-cs="${pre}.visual_en" rows="2" placeholder="silver hair, red eyes, black coat…">${esc(c.visual_en)}</textarea>
  <label>Personalidade</label><textarea data-cs="${pre}.personalidade" rows="2">${esc(c.personalidade)}</textarea>
  <label>Contradição interna</label><textarea data-cs="${pre}.contradicao" rows="2" placeholder="Ex.: protege os fracos, mas despreza a própria fraqueza">${esc(c.contradicao)}</textarea>
  <label>Exemplos de fala (um por linha)</label><textarea data-cs="${pre}.falas" rows="3">${esc(c.falas)}</textarea>
  ${guia('char', pre)}
  ${fichaForm(pre, c)}
  <div class="row"><button class="btn sm pri" data-cs-act="copyJson" data-p="${pre}">📋 Copiar Paste Schema JSON</button>${isNpc ? `<button class="btn sm" data-cs-act="delNpc" data-i="${i}" style="border-color:var(--bad);color:var(--bad)">🗑️ Remover</button>` : ''}</div>`;
}
function tCast() {
  const p = P();
  return `<div class="card"><b>🧑 Ficha do Jogador ({{user}})</b>${charForm('player', p.player, false)}</div>
  <h3 class="lh">🎭 Elenco (${p.npcs.length})</h3>
  <div class="row"><button class="btn pri" data-cs-act="addNpc" data-t="story" style="flex:1">➕ Story Character</button><button class="btn" data-cs-act="addNpc" data-t="standalone" style="flex:1">➕ Standalone</button></div>
  <p class="hint"><b>Story Character</b>: vive só dentro desta storyline. <b>Standalone</b>: personagem independente, reutilizável em outras histórias.</p>
  ${p.npcs.map((n, i) => `<div class="card"><span class="tag">${n.tipo === 'standalone' ? 'Standalone' : 'Story Character'}</span>
    <select data-cs="npcs.${i}.tipo" style="margin-top:.4rem"><option value="story" ${n.tipo !== 'standalone' ? 'selected' : ''}>Story Character</option><option value="standalone" ${n.tipo === 'standalone' ? 'selected' : ''}>Standalone</option></select>
    ${charForm('npcs.' + i, n, true, i)}</div>`).join('')}
  <div class="row"><button class="btn sm" data-cs-act="importCampanha" style="width:100%">⬇️ Importar personagem e NPCs da campanha ativa</button></div>
  ${p.npcs.length ? '<div class="row"><button class="btn pri" data-cs-act="copyCast" style="width:100%">📋 Copiar elenco completo (JSON)</button></div>' : ''}
  <div class="row"><button class="btn sm" data-cs-act="castFile" style="width:100%">⬇️ Baixar .json (jogador + NPCs)</button></div>`;
}

/* Paste Schema JSON — formato oficial do Isekai Zero:
   {"isekaiStatSchema":1,"stats":[{name,base,modifier?}],"inventory":[{name,quantity,description,equipped}],
    "skills":[{name,description}],"custom":"texto livre"} */
const numOrNull = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
const stat = (name, base, mod) => { const o = { name, base: +base || 0 }, m = numOrNull(mod); if (m) o.modifier = m; return o; };
const nl = t => String(t || '').replace(/\\n/g, '\n');
function charJson(c) {
  const f = c.ficha, parts = s => lines(s).map(l => l.split('|').map(x => x.trim()));
  const regras = lines(f.regras).map(l => (/^[-\[]/.test(l) ? l : '- ' + l));
  const ident = (c.nome || f.classe || f.raca) ? [`- Identidade: ${c.nome || '—'}${(d => d.length ? ' (' + d.join(', ') + ')' : '')([c.idade ? c.idade + ' anos' : '', f.classe ? 'Classe: ' + f.classe : '', f.raca ? 'Raça: ' + f.raca : ''].filter(Boolean))}.`] : [];
  return {
    isekaiStatSchema: 1,
    stats: [stat('LVL', f.nivel), stat('HP', f.hp, f.hpMod), stat('MP', f.mp, f.mpMod)]
      .concat(ATR.map(([k, ab]) => stat(ab, f.atr[k], f.mod[k])), [stat('ATK', f.atk, f.atkMod), stat('AC', f.ac)]),
    inventory: parts(f.inventario).map(a => ({ name: a[0], quantity: Math.max(1, parseInt(a[1], 10) || 1), description: nl(a.slice(3).join(' | ')), equipped: /^(s|sim|y|yes|true|1|x)$/i.test(a[2] || '') })),
    skills: parts(f.habilidades).map(a => ({ name: a[0], description: nl(a.length > 2 ? a[1] + '\n' + a.slice(2).join(' | ') : (a[1] || '')) })),
    custom: ident.concat(regras).join('\n') + (ident.length || regras.length ? '\n' : '')
  };
}
/* versão completa (texto da ficha de personagem + schema) usada em npcs_elenco.json e no comando MCP */
function charFull(c) {
  return { type: c.tipo === 'player' ? 'player' : (c.tipo === 'standalone' ? 'standalone_character' : 'story_character'),
    name: c.nome, age: parseInt(c.idade, 10) || null, gender: ({ f: 'female', m: 'male', o: 'other' })[c.genero], role: c.papel,
    appearance: c.aparencia, visual_prompt_en: c.visual_en, personality: c.personalidade, internal_contradiction: c.contradicao,
    speech_examples: lines(c.falas), paste_schema: charJson(c) };
}

/* ---- Aba 4: Estúdio Visual & Áudio (zero tokens) ---- */
const OUT = {};   // id -> texto (para os botões Copiar)
function tVis() {
  const p = P(), v = p.vis, all = [['player', '🧑 Jogador']].concat(p.npcs.map(n => [n.id, '🎭 ' + (n.nome || 'NPC sem nome')]));
  const sel = (path, opts, cur) => `<select data-cs="${path}">${opts.map(([a, b]) => `<option value="${a}" ${cur === a ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
  return `<p class="hint">🪙 Zero tokens: os prompts são gerados sem IA (só o 🧭 Guia chama a IA, quando você pede). Copie o prompt, gere a arte/áudio na ferramenta externa e salve o arquivo na pasta do projeto.</p>
  <div class="card">${guia('vis', 'vis')}</div>
  <div class="card"><b>Personagem e estilo</b>
  <label>Personagem</label>${sel('vis.charId', all, v.charId)}
  <label>Estilo</label>${sel('vis.estilo', [['anime', 'Anime key visual'], ['semi', 'Semi-realista'], ['paint', 'Pintura de fantasia']], v.estilo)}
  <label>Enquadramento</label>${sel('vis.enquad', [['full', 'Corpo inteiro'], ['waist', 'Da cintura para cima'], ['bust', 'Busto / retrato']], v.enquad)}
  <label>Cenário / ambiente (EN, opcional)</label><input data-cs="vis.cena" value="${esc(v.cena)}" placeholder="ruined temple at dusk" autocomplete="off"></div>
  <div class="card"><b>Áudio e vídeo</b>
  <label>Clima da trilha (EN)</label><input data-cs="vis.clima" value="${esc(v.clima)}" placeholder="melancholic, mysterious" autocomplete="off">
  <label>Gênero musical (EN)</label><input data-cs="vis.musica" value="${esc(v.musica)}" placeholder="orchestral fantasy ambient" autocomplete="off">
  <label>Instrumentos (EN)</label><input data-cs="vis.instr" value="${esc(v.instr)}" placeholder="solo piano, soft strings, harp" autocomplete="off">
  <label>BPM (opcional)</label><input data-cs="vis.bpm" value="${esc(v.bpm)}" inputmode="numeric" autocomplete="off">
  <label>Movimento do vídeo (EN, opcional)</label><input data-cs="vis.movimento" value="${esc(v.movimento)}" placeholder="hair and cloak sway in the wind, drifting embers" autocomplete="off"></div>
  <div id="cs-visout"></div>
  <details><summary>🖼️ Imagens locais do projeto</summary><div id="cs-gal"></div>
  <div class="row"><button class="btn sm" data-cs-act="linkImages">🔗 Vincular / atualizar da pasta</button><button class="btn sm" data-cs-act="addImages">➕ Adicionar imagens</button></div>
  <input type="file" id="cs-imgin" accept="image/*" multiple hidden></details>`;
}
const outCard = (id, titulo, txt, extra = '') => { OUT[id] = txt; return `<div class="card"><b>${titulo}</b><pre class="pre">${esc(txt)}</pre><div class="row"><button class="btn sm pri" data-cs-act="copy" data-v="${id}">📋 Copiar</button>${extra}</div></div>`; };
function charForVis() { const p = P(); return p.vis.charId === 'player' ? p.player : (p.npcs.find(n => n.id === p.vis.charId) || p.player); }
function renderVisOut() {
  const el = W('#cs-visout'); if (!el) return;
  const p = P(), v = p.vis, c = charForVis();
  const nome = c.nome && c.nome !== '{{user}}' ? c.nome : 'the protagonist';
  const look = clean(c.visual_en || c.aparencia) || 'distinctive outfit and hairstyle (describe in Visual EN)';
  const style = { anime: 'anime key visual, crisp lineart, cel shading', semi: 'semi-realistic digital painting, detailed lighting', paint: 'fantasy concept art painting, rich brushwork' }[v.estilo];
  const frame = { full: 'full-body standing pose, vertical 2:3 composition', waist: 'waist-up portrait, vertical 3:4 composition', bust: 'bust-up portrait, centered, vertical 3:4 composition' }[v.enquad];
  const age = parseInt(c.idade, 10) >= 18 ? `an adult (${parseInt(c.idade, 10)} years old)` : 'an adult';
  const g = { f: '1girl', m: '1boy', o: '1other' }[c.genero];
  const tagsRaw = look.split(/[,.;]+/).map(s => s.trim()).filter(Boolean);
  const tags = tagsRaw.map((t, i) => i < 3 ? `(${t}:1.15)` : t).join(', ');
  const scene = clean(v.cena);
  const natural = `Create a high-quality ${style} illustration of ${nome}, ${age}. ${look}. ${scene ? 'Setting: ' + scene + '. ' : ''}${frame}. Consistent character design, clean composition, soft cinematic lighting, no text, no watermark, safe for work.`;
  const tagP = `masterpiece, best quality, ${g}, solo, adult, ${tags}${scene ? ', ' + scene : ''}, looking at viewer, (detailed eyes:1.1), (clean lineart:1.1), ${v.estilo === 'anime' ? 'cel shading, anime style' : v.estilo === 'semi' ? 'semi-realistic, detailed shading' : 'fantasy art, painterly'}, ${v.enquad === 'full' ? 'full body' : v.enquad === 'waist' ? 'upper body' : 'portrait'}`;
  const neg = 'lowres, worst quality, low quality, bad anatomy, bad hands, extra fingers, missing fingers, extra limbs, deformed, blurry, jpeg artifacts, watermark, text, signature, cropped, child, underage, young';
  const exprs = [['neutral', 'neutral calm expression, mouth closed'], ['smiling', 'warm gentle smile, eyes slightly curved'], ['angry', 'angry expression, furrowed brows, sharp glare'], ['surprised', 'surprised expression, wide eyes, mouth slightly open']];
  const spBase = `Visual novel character sprite of ${nome}, ${age}. ${look}. Same face, same hairstyle and same outfit in every variation, front-facing bust-up, centered, plain flat light-gray background, ${style}, no text, safe for work.`;
  let h = outCard('nat', '🗣️ Linguagem Natural <small class="mut">(Meta AI · Gemini · Bing Image Creator)</small>', natural)
    + outCard('tag', '🏷️ Tags & Pesos <small class="mut">(PixAI · SeaArt · Perchance)</small>', tagP)
    + outCard('neg', '🚫 Negative Prompt', neg)
    + `<h3 class="lh">🎭 Pacote de Sprites (Visual Novel)</h3><p class="hint">Gere o neutro primeiro; nas demais, peça "mesmo personagem da imagem anterior" para manter o rosto.</p>`;
  exprs.forEach(([k, d]) => {
    const nat = `${spBase} Expression: ${d}.`;
    const tg = `masterpiece, best quality, ${g}, solo, adult, ${tags}, ${d}, upper body, simple background, flat gray background, front view, ${v.estilo === 'anime' ? 'anime style' : 'detailed'}`;
    OUT['sp-' + k + '-t'] = tg;
    h += outCard('sp-' + k, '🙂 Sprite · ' + k, nat, `<button class="btn sm" data-cs-act="copy" data-v="sp-${k}-t">📋 Copiar (tags)</button>`);
  });
  const bpm = parseInt(v.bpm, 10);
  const suno = `${v.musica || 'orchestral fantasy ambient'}, ${v.clima || 'atmospheric, emotional'}, ${v.instr || 'soft strings, piano'}${bpm ? ', ' + bpm + ' BPM' : ''}, instrumental, no vocals, seamless loop, steady dynamics, no fade-out, no abrupt ending, background music for a visual novel`;
  const sunoLy = `[Instrumental]\n[Loopable ambient theme — constant energy, no final cadence, ends where it begins]`;
  const mov = clean(v.movimento) || 'gentle hair and clothing sway in a soft breeze, floating light particles, subtle ambient light flicker, slow natural breathing';
  const vid = `Animate the provided illustration of ${nome} as a short seamless loop. Subtle ambient motion only: ${mov}. Static camera, no cuts, no scene change, character stays in the same pose, consistent face and outfit, 5 seconds, safe for work.`;
  const vneg = 'camera shake, zoom, morphing, face distortion, extra limbs, flicker artifacts, text, watermark, nudity, gore';
  h += `<h3 class="lh">🎵 Áudio & 🎬 Vídeo Loop</h3>`
    + outCard('suno', '🎵 Suno / Udio — estilo', suno) + outCard('sunoly', '🎵 Suno / Udio — letra/meta', sunoLy)
    + outCard('vid', '🎬 Kling / PixVerse — Video Cover SFW', vid) + outCard('vneg', '🎬 Negative do vídeo', vneg)
    + `<p class="hint">Salve a trilha em <code>04_trilha_sonora/</code> e o vídeo em <code>05_animacoes/video_cover.mp4</code>.</p>`;
  el.innerHTML = h;
}

/* ---- Aba 5: Projeto ---- */
function tProj() {
  const p = P();
  return `<div class="card"><b>Projeto ativo</b>
  <select data-cs-sel="proj">${Object.values(S.projetos).map(x => `<option value="${x.id}" ${x.id === S.ativo ? 'selected' : ''}>${esc(x.nome || '(sem nome)')}</option>`).join('')}</select>
  <label>Nome do projeto (vira o nome da pasta)</label><input data-cs="nome" value="${esc(p.nome)}" autocomplete="off">
  <div class="row"><button class="btn sm pri" data-cs-act="newProj">➕ Novo</button><button class="btn sm" data-cs-act="delProj" style="border-color:var(--bad);color:var(--bad)">🗑️ Excluir</button></div></div>
  <div class="card"><b>📂 Pasta no celular</b>
  <p class="hint" id="cs-fsst"></p>
  <div class="row"><button class="btn sm" data-cs-act="pickBase">📁 Escolher pasta base</button><button class="btn sm pri" data-cs-act="saveFolder">💾 Salvar projeto na pasta</button></div>
  <div class="row"><button class="btn sm" data-cs-act="loadFolder">📂 Carregar da pasta</button></div><div id="cs-projlist"></div>
  <p class="hint">Estrutura criada: <code>${esc(safeName(p.nome))}/01_prompts · 02_fichas_json · 03_imagens · 04_trilha_sonora · 05_animacoes · projeto_mestre.json</code></p></div>
  <div class="card"><b>⬇️ Plano B (sem acesso a pastas)</b>
  <div class="row"><button class="btn sm" data-cs-act="dlMaster">⬇️ Baixar projeto (.json único)</button><button class="btn sm" data-cs-act="openMaster">⬆️ Abrir projeto_mestre.json</button></div>
  <input type="file" id="cs-mastin" accept=".json,application/json" hidden></div>`;
}

/* ---------------------------------------------------------------
   5. PASTAS LOCAIS (File System Access API)
   --------------------------------------------------------------- */
const FS = { ok: () => typeof window.showDirectoryPicker === 'function' && window.isSecureContext, base: null };
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('isekai-creator', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbSet(k, v) { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('h', 'readwrite'); t.objectStore('h').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function idbGet(k) { const d = await idb(); return new Promise((res, rej) => { const q = d.transaction('h').objectStore('h').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
async function perm(h) { const o = { mode: 'readwrite' }; try { if ((await h.queryPermission(o)) === 'granted') return true; return (await h.requestPermission(o)) === 'granted'; } catch (e) { return false; } }
async function getBase(forcePick) {
  if (!FS.ok()) return null;
  if (!FS.base && !forcePick) { try { FS.base = (await idbGet('base')) || null; } catch (e) {} }
  if (FS.base && !forcePick && (await perm(FS.base))) return FS.base;
  try { FS.base = await window.showDirectoryPicker({ id: 'isekaiStudio', mode: 'readwrite', startIn: 'documents' }); }
  catch (e) { if (e && e.name === 'AbortError') return null; throw e; }
  try { await idbSet('base', FS.base); } catch (e) {}
  return FS.base;
}
async function wr(dir, name, content) { const fh = await dir.getFileHandle(name, { create: true }); const w = await fh.createWritable(); await w.write(content); await w.close(); }
async function sub(dir, name) { return dir.getDirectoryHandle(name, { create: true }); }
async function readText(dir, name) { const f = await (await dir.getFileHandle(name)).getFile(); return f.text(); }
function refreshFsStatus() {
  const e = W('#cs-fsst'); if (!e) return;
  e.textContent = !FS.ok() ? '⚠️ Este navegador não libera acesso a pastas — use o Plano B (download .json).'
    : FS.base ? `✅ Pasta base: "${FS.base.name}"` : 'Nenhuma pasta base escolhida ainda. Toque em "Escolher pasta base" (ex.: Documents/IsekaiStudio).';
  if (FS.ok() && !FS.base) idbGet('base').then(h => { if (h) { FS.base = h; refreshFsStatus(); } }).catch(() => {});
}

const LEIA_IMG = `PASTA 03_imagens
Salve aqui as artes geradas fora do app (Meta AI, Gemini, Bing, PixAI, SeaArt, Perchance...).
Sugestão de nomes: capa.png, retrato_<nome>.png, sprite_<nome>_neutro.png, _sorrindo.png, _irritado.png, _surpreso.png.
No app: aba Visual/Áudio > Imagens locais > "Vincular / atualizar da pasta".
No Isekai Zero, suba estes arquivos manualmente na tela de rascunho da storyline.`;

function arquivos(p) {
  const mods = p.modulos.map((m, i) => `[${i + 1}] ${(MOD_TIPOS.find(t => t[0] === m.tipo) || [0, m.tipo])[1]} — ${m.nome}\nO que acontece: ${m.acontece}\nGatilho: ${m.gatilho}`).join('\n\n');
  return {
    '01_prompts/prompt_plot.txt': p.plot, '01_prompts/guidelines.txt': p.guidelines, '01_prompts/ai_reminder.txt': p.reminder,
    '01_prompts/opening.txt': p.opening + (clean(p.hooks) ? '\n\n--- Ganchos de resposta ---\n' + lines(p.hooks).map(h => '- ' + h).join('\n') : ''),
    '01_prompts/modulos.txt': mods,
    '02_fichas_json/player_schema.json': JSON.stringify(charJson(p.player), null, 2),
    '02_fichas_json/npcs_elenco.json': JSON.stringify(p.npcs.map(charFull), null, 2),
    'exportar_isekai_zero_mcp.txt': compilarMCP(p), 'exportar_ooc.txt': compilarOOC(p)
  };
}
async function salvarPasta() {
  const p = P();
  if (!FS.ok()) return baixarMestre('API de pastas indisponível — baixei o .json único.');
  const base = await getBase(false); if (!base) return;
  const root = await sub(base, safeName(p.nome));
  const files = arquivos(p);
  for (const [path, txt] of Object.entries(files)) {
    const [a, b] = path.includes('/') ? path.split('/') : [null, path];
    await wr(a ? await sub(root, a) : root, b, txt || '');
  }
  const d3 = await sub(root, '03_imagens'); await wr(d3, 'LEIA-ME.txt', LEIA_IMG);
  const d4 = await sub(root, '04_trilha_sonora'); await wr(d4, 'LEIA-ME.txt', 'Salve aqui as trilhas .mp3 / .ogg (loopáveis) geradas no Suno/Udio.');
  const d5 = await sub(root, '05_animacoes'); await wr(d5, 'LEIA-ME.txt', 'Salve aqui o video_cover.mp4 (loop SFW) gerado no Kling/PixVerse.');
  await scanAssets(root);
  await wr(root, 'projeto_mestre.json', JSON.stringify({ app: 'isekai-engine-creator', versao: '4.21.0', projeto: p }, null, 2));
  persist(true);
  toast(`💾 Salvo em "${base.name}/${safeName(p.nome)}"`);
}
async function scanAssets(root) {
  const p = P(), ls = async d => { const o = []; try { for await (const [n, h] of (await root.getDirectoryHandle(d)).entries()) if (h.kind === 'file' && n !== 'LEIA-ME.txt') o.push(n); } catch (e) {} return o.sort(); };
  p.assets.imagens = await ls('03_imagens'); p.assets.trilhas = await ls('04_trilha_sonora'); p.assets.animacoes = await ls('05_animacoes');
}
async function projRoot() { const base = await getBase(false); if (!base) return null; return base.getDirectoryHandle(safeName(P().nome), { create: true }); }
let galUrls = [];
async function mostrarGaleria() {
  const g = W('#cs-gal'); if (!g) return;
  galUrls.forEach(u => URL.revokeObjectURL(u)); galUrls = [];
  const root = FS.ok() && FS.base ? await projRoot().catch(() => null) : null;
  if (!root) { g.innerHTML = `<p class="hint">Sem pasta vinculada: ${esc(String(P().assets.imagens.length))} imagem(ns) registrada(s). Escolha a pasta base na aba Projeto.</p>`; return; }
  let h = '';
  try {
    const d = await root.getDirectoryHandle('03_imagens', { create: true });
    for await (const [n, fh] of d.entries()) {
      if (fh.kind !== 'file' || !/\.(png|jpe?g|webp|gif)$/i.test(n)) continue;
      const u = URL.createObjectURL(await fh.getFile()); galUrls.push(u);
      h += `<a class="gi" href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="${esc(n)}"><span>${esc(n)}</span></a>`;
    }
    await scanAssets(root); persist();
  } catch (e) { h = '<p class="hint">Não consegui ler a pasta 03_imagens.</p>'; }
  g.innerHTML = h ? `<div class="gal">${h}</div>` : '<p class="hint">A pasta 03_imagens ainda está vazia.</p>';
}
async function addImagens(files) {
  const root = FS.ok() && FS.base ? await projRoot().catch(() => null) : null;
  const g = W('#cs-gal');
  if (!root) { // sem pasta: só pré-visualiza nesta sessão
    [...files].forEach(f => { const u = URL.createObjectURL(f); galUrls.push(u); if (g) g.insertAdjacentHTML('beforeend', `<div class="gal"><a class="gi" href="${u}" target="_blank"><img src="${u}"><span>${esc(f.name)}</span></a></div>`); });
    return toast('Pré-visualização apenas (sem pasta vinculada)');
  }
  const d = await root.getDirectoryHandle('03_imagens', { create: true });
  for (const f of files) await wr(d, f.name.replace(/[\\/:*?"<>|]/g, '_'), f);
  toast(`${files.length} imagem(ns) copiada(s) para 03_imagens`); mostrarGaleria();
}
async function listarProjetos() {
  const box = W('#cs-projlist'); if (!box) return;
  const base = await getBase(false); if (!base) return;
  const found = [];
  for await (const [n, h] of base.entries()) { if (h.kind === 'directory') { try { await h.getFileHandle('projeto_mestre.json'); found.push(n); } catch (e) {} } }
  box.innerHTML = found.length ? found.map(n => `<div class="row"><button class="btn sm" data-cs-act="openFolderProj" data-v="${esc(n)}">📂 ${esc(n)}</button></div>`).join('') : '<p class="hint">Nenhum projeto encontrado nesta pasta base.</p>';
}
async function abrirDaPasta(nome) {
  const base = await getBase(false); if (!base) return;
  const txt = await readText(await base.getDirectoryHandle(nome), 'projeto_mestre.json');
  importar(JSON.parse(txt));
}
function importar(j) {
  const raw = j && j.projeto ? j.projeto : j;
  if (!raw || typeof raw !== 'object' || (!('plot' in raw) && !('modulos' in raw))) throw new Error('Arquivo não parece um projeto_mestre.json');
  const p = normalizar(raw); p.id = uid();
  S.projetos[p.id] = p; S.ativo = p.id; persist(true); tab = 'story'; renderAll(); toast('Projeto carregado: ' + p.nome);
}
async function baixarMestre(msg) {
  const p = P(), blob = new Blob([JSON.stringify({ app: 'isekai-engine-creator', versao: '4.21.0', projeto: p }, null, 2)], { type: 'application/json' });
  const r = await deliverFile(blob, safeName(p.nome) + '_projeto_mestre.json');
  if (r !== 'cancelado') toast(msg || '⬇️ Projeto exportado');
}

/* ---------------------------------------------------------------
   OOC (ooc.ai) — modelo, interface, checklist e exportação
   Limites conferidos em help.ooc.ai (tutorial de Story).
   Stats e Finais pertencem a cada cenário inicial (Intro).
   --------------------------------------------------------------- */
const LIM = { titMin: 2, tit: 50, linha: 50, desc: 2000, cena: 2000, hashtags: 10, exemplos: 3, introNome: 25, sug: 3,
  stats: 7, statNome: 20, num: 99999, unit: 6, niveis: 4, nivelNome: 20, nivelPrompt: 200,
  finais: 10, finalTit: 40, turnos: 10, regras: 7, kwAtivas: 3, prompt: 8000,
  condicao: 1000, epilogo: 2000, dica: 40, statDesc: 1000, sugTxt: 400, comandos: 20, cmdNome: 20, cmdDesc: 60, cmdCorpo: 800 };
const OPS = { '=': '=', '>': '>', '>=': '≥', '≥': '≥', '<': '<', '<=': '≤', '≤': '≤', '!=': '≠', '≠': '≠' };
/* "Afinidade >= 80" -> { stat, op, valor }; null se o site não aceitaria */
const lerRegra = l => { const m = String(l).trim().match(/^(.+?)\s*(>=|<=|!=|≥|≤|≠|=|>|<)\s*(-?\d+)$/); return m ? { stat: m[1].trim(), op: OPS[m[2]], valor: +m[3] } : null; };
const novoComando = () => ({ nome: '', desc: '', corpo: '' });
/* Comandos que já existem no site: aqui só se escolhe o nome; o texto fica na plataforma. [nome, o que faz] */
const CMD_MEUS = [['Recap', 'Resume a história até agora'], ['Continue', 'Avança a cena sem falar por você'], ['Advance', 'Coloca um evento novo quando a cena parar'],
  ['Inner', 'Mostra os pensamentos do personagem'], ['Diary', 'Escreve a entrada de diário do dia'], ['Relations', 'Mapa de quem sente o quê por você'],
  ['Reputation', 'Como cada grupo vê você'], ['Forum', 'Fórum anônimo comentando'], ['LuckyRoll', 'A sorte (dados) decide o que acontece'],
  ['Ending', 'Encerra com o final que suas escolhas levaram'], ['POVSwitch', 'Reconta a cena por outro ponto de vista'], ['Audience', 'Plateia imaginária reage à cena'],
  ['Daydream', 'Fantasia particular do personagem sobre você'], ['Admirer', 'Surge alguém novo interessado'], ['Transform', 'Transforma um personagem em outra coisa']];
const CMD_HUB = [['MemoryContinuity', 'Mantém eventos, laços e tramas passadas'], ['Memory_recovery', 'Para quando a IA começa a esquecer'], ['retcon', 'Procura erros de continuidade'],
  ['Timeskip', 'Pula um tempo definido'], ['Skip', 'Pula para a próxima cena interessante'], ['Meanwhile', 'Mostra o que outros fazem agora'],
  ['NPCThoughts', 'Revela o que os NPCs pensam'], ['OOC', 'Fala com a IA fora do personagem'], ['Anti-Impersonation', 'Impede a IA de agir pelo seu personagem (a escolha é sua)']];
const CMD_KIT = ['Recap', 'Continue', 'Inner'];
const noCatalogo = n => CMD_MEUS.concat(CMD_HUB).some(c => c[0] === n);
const totalCmds = o => o.comandos.length + o.cmdCatalogo.length;
const nomeCmd = t => String(t || '').trim().replace(/^\/+/, '').replace(/\s+/g, '');
const OOC_GENEROS = ['Romance', 'Fantasy', 'Sci-Fi', 'Boys Love', 'Girls Love', 'History', 'Horror', 'Slice of Life', 'Oriental Fantasy', 'Fan Fiction', 'Utility', 'Others'];
const OOC_PUBLICOS = ['Male-oriented', 'Female-oriented', 'All'];
const tagsDe = t => String(t || '').split(/[\s,]+/).map(x => x.replace(/^#+/, '')).filter(Boolean);
const RARIDADES = ['N', 'R', 'SR', 'SSR'];
const limRaridade = n => n <= 2 ? { SR: 0, SSR: 0 } : n <= 5 ? { SR: 1, SSR: 0 } : n <= 8 ? { SR: 2, SSR: 1 } : { SR: 2, SSR: 2 };

const novoIntro = () => ({ id: uid(), nome: '', prologo: '', situacao: '', playGuide: '', sugestoes: ['', '', ''], stats: [], endings: [] });
const novoStat = () => ({ id: uid(), nome: '', icone: '', cor: '', min: 0, max: 100, def: 0, unidade: '', regra: '', niveis: [] });
const novoNivel = () => ({ id: uid(), levelName: '', min: '', max: '', levelPrompt: '' });
const novoFinal = () => ({ id: uid(), titulo: '', raridade: 'N', turnos_min: LIM.turnos, condicao: '', regras: '', epilogo: '', dica: '' });
const novaNota = () => ({ id: uid(), keyword: '', body: '', introScope: 'all', ativa: true });
const novoExemplo = () => ({ usuario: '', resposta: '' });
const novoOOC = () => ({ titulo: '', linha: '', descricao: '', genero: '', publico: '', modo: 'Superb', faixa: 'General', hashtags: '',
  visibilidade: 'Private', comentarios: 'on', template: 'Default', detalhes: '', exemplos: [], intros: [novoIntro()], keywords: [], comandos: [], cmdCatalogo: [] });

/* completa o que faltar sem apagar nem cortar nada do que já existe */
function normalizarOOC(src) {
  const o = Object.assign(novoOOC(), src || {});
  const lista = (a, fab) => (Array.isArray(a) ? a : []).map(x => Object.assign(fab(), x));
  o.exemplos = lista(o.exemplos, novoExemplo);
  o.keywords = lista(o.keywords, novaNota);
  o.comandos = lista(o.comandos, novoComando);
  o.cmdCatalogo = (Array.isArray(o.cmdCatalogo) ? o.cmdCatalogo : []).filter(noCatalogo);
  o.intros = lista(o.intros, novoIntro);
  if (!o.intros.length) o.intros = [novoIntro()];
  o.faixa = 'General';   // o site só permite história adequada a menores de 18
  o.intros.forEach(i => {
    i.sugestoes = Array.isArray(i.sugestoes) ? i.sugestoes.slice() : [];
    while (i.sugestoes.length < LIM.sug) i.sugestoes.push('');
    i.stats = lista(i.stats, novoStat);
    i.stats.forEach(s => { s.niveis = lista(s.niveis, novoNivel);
      /* até a 4.18 o nível era "≥ valor" ou "≤ valor"; o site usa mínimo e máximo */
      s.niveis.forEach(n => { if (n.op === undefined) return; if (n.op === '<=') n.max = n.valor; else n.min = n.valor; delete n.op; delete n.valor; }); });
    i.endings = lista(i.endings, novoFinal);
  });
  return o;
}

/* título do OOC: só letras (com acento), números e espaços */
const limparTitulo = t => String(t || '').normalize('NFC').replace(/[︀-️⃣]/g, '').replace(/[^\p{L}\p{M}\p{N} ]/gu, '');
const nomeIntro = (i, n) => clean(i.nome) || 'Cenário ' + (n + 1);

/* ---- campos de formulário ---- */
const contador = (v, max) => `<span style="color:${String(v).length > max ? 'var(--bad)' : 'var(--mut)'}">${String(v).length}/${max}</span>`;
function C(label, path, o = {}) {
  const v = String(getP(P(), path) ?? '');
  const attrs = `data-cs="${path}" placeholder="${esc(o.ph || '')}"${o.max ? ` data-count="${o.max}"` : ''}${o.max && !o.soft ? ` maxlength="${o.max}"` : ''}${o.titulo ? ' data-titulo' : ''}`;
  const ctl = o.rows ? `<textarea ${attrs} rows="${o.rows}">${esc(v)}</textarea>` : `<input ${attrs} value="${esc(v)}" autocomplete="off">`;
  return `<label>${label}</label>${ctl}${o.max ? `<div class="meter">${contador(v, o.max)}</div>` : ''}${o.hint ? `<p class="hint">${o.hint}</p>` : ''}`;
}
const N = (label, path, min, max) => `<div><label>${label}</label><input type="number" data-cs="${path}" data-num min="${min}" max="${max}" value="${esc(getP(P(), path) ?? '')}"></div>`;
const Sel = (label, path, opts, extra = '') => { const cur = String(getP(P(), path) ?? ''); return `<label>${label}</label><select data-cs="${path}" ${extra}>${opts.map(([v, t, off]) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''} ${off ? 'disabled' : ''}>${esc(t)}</option>`).join('')}</select>`; };
const botoesLista = (path, i, ordena) => `<div class="row">${ordena ? `<button class="btn sm" data-cs-act="oocMv" data-p="${path}" data-i="${i}" data-d="-1" aria-label="Subir">⬆️</button><button class="btn sm" data-cs-act="oocMv" data-p="${path}" data-i="${i}" data-d="1" aria-label="Descer">⬇️</button>` : ''}<button class="btn sm" data-cs-act="oocRm" data-p="${path}" data-i="${i}" style="border-color:var(--bad);color:var(--bad)">🗑️ Remover</button></div>`;
const botaoAdd = (txt, path, kind, cheio) => `<div class="row"><button class="btn pri" data-cs-act="oocAdd" data-p="${path}" data-k="${kind}" style="width:100%" ${cheio ? 'disabled' : ''}>➕ ${txt}</button></div>`;
const rodapeOOC = () => `<div class="row"><button class="btn pri" data-cs-act="validate" style="width:100%">✅ Validar Checklist OOC</button></div><div id="cs-check"></div>`;

/* lista fechada do site; um valor antigo fora da lista continua visível até ser trocado */
function Lista(label, path, opts) {
  const cur = String(getP(P(), path) ?? '');
  return Sel(label, path, [['', 'Selecione…']].concat(opts.map(o => [o, o]), cur && !opts.includes(cur) ? [[cur, cur + ' (não existe no site)']] : []));
}
const btUser = path => `<div class="row"><button class="btn sm" data-cs-act="toUserOOC" data-p="${path}">🏷️ Converter nome/você → {{user}}</button></div>`;
const btImport = () => `<div class="row" style="margin-top:0"><button class="btn pri" data-cs-act="oocCampanha" style="width:100%">⬇️ Importar campanha ativa para o OOC</button></div><div id="cs-imp">${impHTML()}</div>`;

/* ---- abas ---- */
function oPerfil() {
  return `${btImport()}<div class="card">${guia('operfil', '')}</div><div class="card"><b>1 · Profile Settings</b>
  ${C('Título da história (2 a 50; sem emojis nem símbolos)', 'ooc.titulo', { max: LIM.tit, titulo: 1 })}
  ${C('Introdução de 1 linha', 'ooc.linha', { max: LIM.linha, hint: 'Aparece para os jogadores; não é enviada à IA.' })}
  <p class="hint">A imagem de capa é obrigatória e você envia direto no site.</p></div>
  <div class="card"><b>7 · Publish</b>
  ${C('Descrição detalhada', 'ooc.descricao', { max: LIM.desc, rows: 6, soft: 1 })}${btUser('ooc.descricao')}
  ${Lista('Gênero', 'ooc.genero', OOC_GENEROS)}
  ${Lista('Público-alvo (Target Audience)', 'ooc.publico', OOC_PUBLICOS)}
  ${C('Modo recomendado', 'ooc.modo')}
  ${Sel('Faixa etária', 'ooc.faixa', [['General', 'Suitable for minors under 18']])}
  <p class="hint">⚠️ O site não aceita conteúdo sexual, violento, criminal, de drogas ou abusivo. Fora disso a história pode ser reclassificada ou removida.</p>
  ${C('Hashtags (até ' + LIM.hashtags + ')', 'ooc.hashtags', { ph: '#fantasia #isekai', hint: 'Separe com espaço. No site, digite uma e aperte Enter.' })}
  ${Sel('Visibilidade', 'ooc.visibilidade', [['Public', 'Public'], ['Link Only', 'Link Only'], ['Private', 'Private']])}
  ${Sel('Comentários', 'ooc.comentarios', [['on', 'Permitidos'], ['off', 'Desativados']])}</div>${rodapeOOC()}`;
}
function oBasico() {
  const o = P().ooc;
  return `${btImport()}<div class="row"><button class="btn sm" data-cs-act="oocImport" style="width:100%">⬇️ Aproveitar o texto do Isekai Zero (só preenche vazios)</button></div>
  <div class="card"><b>2 · Basic Settings</b>
  ${Sel('Prompt Template', 'ooc.template', [['Default', 'Default'], ['Custom', 'Custom']])}
  ${C('Story Details', 'ooc.detalhes', { rows: 12, max: LIM.prompt, soft: 1, ph: 'Mundo, personagens, aparência, personalidade, tom de voz… Pode usar {{user}}.', hint: 'Universo, personagens, cenário, missão e conflitos.' })}${btUser('ooc.detalhes')}${guia('odet', '')}</div>
  <h3 class="lh">💬 Plot Examples (${o.exemplos.length}/${LIM.exemplos})</h3>
  ${o.exemplos.map((x, i) => `<div class="card"><b>Exemplo ${i + 1}</b>${C('Fala do jogador', `ooc.exemplos.${i}.usuario`, { rows: 2 })}${C('Resposta da história', `ooc.exemplos.${i}.resposta`, { rows: 4 })}${btUser(`ooc.exemplos.${i}.resposta`)}${guia('oex', 'ooc.exemplos.' + i)}${botoesLista('ooc.exemplos', i)}</div>`).join('')}
  ${botaoAdd('Exemplo de diálogo', 'ooc.exemplos', 'exemplo', o.exemplos.length >= LIM.exemplos)}${rodapeOOC()}`;
}
function oIntros() {
  const L = P().ooc.intros;
  return `<p class="hint">Pelo menos 1 cenário inicial. Cada um tem seus próprios Stats e Finais.</p>
  ${L.map((it, i) => { const b = 'ooc.intros.' + i; return `<div class="card"><span class="tag">Cenário ${i + 1}</span>
    ${C('Nome', b + '.nome', { max: LIM.introNome })}
    ${C('Prólogo', b + '.prologo', { rows: 7, max: LIM.cena, soft: 1, ph: 'Texto de abertura. Use {{user}} e *ações* entre asteriscos.', hint: 'Códigos de imagem valem pelas imagens do primeiro cenário.' })}${btUser(b + '.prologo')}
    ${C('Opening Scene / situação inicial (opcional)', b + '.situacao', { rows: 3, max: LIM.cena, soft: 1 })}${btUser(b + '.situacao')}
    ${C('Play Guide (só o jogador vê; a IA não lê)', b + '.playGuide', { rows: 3 })}
    ${it.sugestoes.slice(0, LIM.sug).map((s, k) => C('Sugestão de resposta ' + (k + 1), `${b}.sugestoes.${k}`, { rows: 2, max: LIM.sugTxt, soft: 1 })).join('')}
    ${guia('ointro', b)}${botoesLista('ooc.intros', i, 1)}<div class="row"><button class="btn sm" data-cs-act="oocDup" data-i="${i}">📑 Duplicar (com Stats e Finais)</button></div></div>`; }).join('')}
  ${botaoAdd('Novo cenário inicial', 'ooc.intros', 'intro')}${rodapeOOC()}`;
}
let oocIntro = null;
function introAtual() { const L = P().ooc.intros; let i = L.findIndex(x => x.id === oocIntro); if (i < 0) { i = 0; oocIntro = L[0].id; } return i; }
function seletorIntro(campo) {
  const L = P().ooc.intros, i = introAtual();
  const outros = L[i][campo].length ? [] : L.map((x, k) => [x, k]).filter(([x, k]) => k !== i && x[campo].length);
  return `<label>Cenário inicial</label><select data-cs-ooc="intro">${L.map((x, k) => `<option value="${x.id}" ${k === i ? 'selected' : ''}>${esc(nomeIntro(x, k))}</option>`).join('')}</select>
  ${outros.map(([x, k]) => `<div class="row"><button class="btn sm" data-cs-act="oocCopiarDe" data-i="${k}" data-k="${campo}">📋 Copiar de "${esc(nomeIntro(x, k))}"</button></div>`).join('')}`;
}
function oStats() {
  const seletor = seletorIntro('stats'), i = introAtual(), L = P().ooc.intros[i].stats, base = `ooc.intros.${i}.stats`;
  return `${seletor}
  ${L.map((s, k) => { const b = `${base}.${k}`; return `<div class="card"><span class="tag">Stat ${k + 1}/${LIM.stats}</span>
    ${C('Nome', b + '.nome', { max: LIM.statNome })}
    <div class="grid3">${N('Mín.', b + '.min', -LIM.num, LIM.num)}${N('Máx.', b + '.max', -LIM.num, LIM.num)}${N('Default', b + '.def', -LIM.num, LIM.num)}</div>
    ${C('Unidade', b + '.unidade', { max: LIM.unit, ph: 'pts, %' })}
    ${C('Ícone (obrigatório no site; anote o que escolher)', b + '.icone')}${C('Cor (obrigatória no site; anote a escolha)', b + '.cor')}
    ${C('Stat Description (quando sobe e desce)', b + '.regra', { rows: 4, max: LIM.statDesc, soft: 1, ph: 'Se {{user}} for atingido, diminui de 8 a 12…' })}
    <details ${s.niveis.length ? 'open' : ''}><summary>📶 Stat Levels (${s.niveis.length}/${LIM.niveis})</summary>
    ${s.niveis.map((n, j) => { const q = `${b}.niveis.${j}`; return `<div class="card">${C('Level name', q + '.levelName', { max: LIM.nivelNome })}
      <div class="grid3">${N('Min Value (ou acima)', q + '.min', -LIM.num, LIM.num)}${N('Max Value (ou abaixo)', q + '.max', -LIM.num, LIM.num)}</div>
      ${C('Level prompt', q + '.levelPrompt', { max: LIM.nivelPrompt, rows: 3 })}${botoesLista(b + '.niveis', j, 1)}</div>`; }).join('')}
    ${botaoAdd('Faixa de nível', b + '.niveis', 'nivel', s.niveis.length >= LIM.niveis)}</details>
    ${guia('ostat', b)}${botoesLista(base, k, 1)}</div>`; }).join('')}
  ${botaoAdd('Novo stat', base, 'stat', L.length >= LIM.stats)}${rodapeOOC()}`;
}
function oKeywords() {
  const o = P().ooc, escopos = [['all', 'Todos os cenários']].concat(o.intros.map((x, k) => [x.id, nomeIntro(x, k)]));
  let ativas = 0;
  const cards = o.keywords.map((n, i) => { const b = 'ooc.keywords.' + i, pos = n.ativa ? ++ativas : 0;
    const selo = !n.ativa ? '⏸️ Inativa' : pos <= LIM.kwAtivas ? `⭐ Prioridade ${pos}` : `⚠️ ${pos}ª ativa · fica de fora se 3 acima dispararem`;
    return `<div class="card"><span class="tag" ${pos > LIM.kwAtivas ? 'style="color:var(--bad)"' : ''}>${selo}</span>
    ${C('Keyword', b + '.keyword')}${C('Body (informação lembrada)', b + '.body', { rows: 4 })}
    ${Sel('Intro scope', b + '.introScope', escopos)}
    ${Sel('Estado (neste rascunho)', b + '.ativa', [['true', 'Ativa'], ['false', 'Inativa (não exportar)']], 'data-bool')}
    ${guia('okw', b)}${botoesLista('ooc.keywords', i, 1)}</div>`; }).join('');
  return `<div class="card"><b>⚠️ Máximo de 3 notas ativas ao mesmo tempo</b><p class="hint">Quando várias disparam juntas, vale a ordem da lista. Deixe as mais importantes no topo.</p></div>
  ${cards || '<p class="mut">Nenhuma nota ainda (opcional).</p>'}${botaoAdd('Nova nota', 'ooc.keywords', 'nota')}${rodapeOOC()}`;
}
function oComandos() {
  const o = P().ooc, L = o.comandos, tot = totalCmds(o), cheio = tot >= LIM.comandos;
  const marcar = lista => lista.map(([n, d]) => { const on = o.cmdCatalogo.includes(n);
    return `<label class="chk"><input type="checkbox" data-cs-cat="${esc(n)}" ${on ? 'checked' : ''} ${!on && cheio ? 'disabled' : ''}> <span><b>/${esc(n)}</b> · ${esc(d)}</span></label>`; }).join('');
  return `<p class="hint">Atalhos que o jogador chama com "/". Opcional, até ${LIM.comandos} por história. <b>Usados: ${tot}/${LIM.comandos}</b>.</p>
  <p class="hint">Nada vem marcado: escolha só o que a sua história usa. Os que já existem no site você importa lá (o texto fica na plataforma); crie aqui apenas o que for próprio da história.</p>
  <div class="row"><button class="btn sm" data-cs-act="cmdKit" style="width:100%">Marcar kit básico (${CMD_KIT.map(n => '/' + n).join(', ')})</button></div>
  <details class="card" data-cmd="meus" ${UI_CMD.meus ? 'open' : ''}><summary><b>Meus comandos no site</b> (Import from my slash commands)</summary>${marcar(CMD_MEUS)}</details>
  <details class="card" data-cmd="hub" ${UI_CMD.hub ? 'open' : ''}><summary><b>Do Hub</b> (busque pelo nome no site)</summary>${marcar(CMD_HUB)}<p class="hint">São feitos por outros usuários: leia o texto no site antes de importar.</p></details>
  <h3 class="lh">Comandos próprios (${L.length})</h3>
  ${L.map((c, i) => { const b = 'ooc.comandos.' + i; return `<div class="card"><span class="tag">Comando próprio ${i + 1}</span>
    ${C('Nome (sem a barra e sem espaços)', b + '.nome', { max: LIM.cmdNome, ph: 'loja' })}
    ${C('Descrição', b + '.desc', { max: LIM.cmdDesc })}
    ${C('Prompt Body (o que a IA recebe)', b + '.corpo', { max: LIM.cmdCorpo, rows: 6, soft: 1 })}${guia('ocmd', b)}${botoesLista('ooc.comandos', i, 1)}</div>`; }).join('')}
  ${botaoAdd('Novo comando', 'ooc.comandos', 'comando', cheio)}${rodapeOOC()}`;
}
const UI_CMD = { meus: false, hub: false };
function oFinais() {
  const seletor = seletorIntro('endings'), i = introAtual(), L = P().ooc.intros[i].endings, base = `ooc.intros.${i}.endings`;
  const lim = limRaridade(L.length), qt = r => L.filter(f => f.raridade === r).length;
  return `${seletor}
  <p class="hint">Cada final exige uma imagem (card 1005 × 1490 px, até 5 MB), enviada no site. O site confere os finais a cada 5 turnos e entrega só o primeiro que cumprir as condições.</p>
  <p class="hint">Com ${L.length} final(is): SR ${qt('SR')}/${lim.SR} · SSR ${qt('SSR')}/${lim.SSR}. N e R livres. Máximo de ${LIM.finais} por cenário.</p>
  ${L.map((f, k) => { const b = `${base}.${k}`; return `<div class="card"><span class="tag">Final ${k + 1} · ${esc(f.raridade)}</span>
    ${C('Título', b + '.titulo', { max: LIM.finalTit })}
    ${Sel('Raridade', b + '.raridade', RARIDADES.map(r => [r, r, r in lim && f.raridade !== r && qt(r) >= lim[r]]))}
    <div class="grid3">${N('Turnos mín.', b + '.turnos_min', LIM.turnos, 9999)}</div>
    ${C('Regras de stat (opcional, uma por linha, máx. 7)', b + '.regras', { rows: 2, ph: 'Afinidade >= 80', hint: 'Formato: nome do stat, sinal (= > >= < <= !=) e número.' })}
    ${C('Prompt (condições do final)', b + '.condicao', { rows: 4, max: LIM.condicao, soft: 1 })}
    ${C('Epilogue (opcional, serve de exemplo para a IA)', b + '.epilogo', { rows: 5, max: LIM.epilogo, soft: 1 })}${C('Ending hint (dica para o jogador)', b + '.dica', { max: LIM.dica })}
    ${guia('ofinal', b)}${botoesLista(base, k, 1)}</div>`; }).join('')}
  ${botaoAdd('Novo final', base, 'final', L.length >= LIM.finais)}${rodapeOOC()}`;
}

/* ---- checklist ---- */
function validarOOC() {
  const o = P().ooc, R = [];
  const bad = t => R.push({ st: 'bad', txt: t }), warn = t => R.push({ st: 'warn', txt: t });
  const req = (v, nome) => { if (!clean(v)) bad(nome + ': obrigatório.'); };
  const max = (v, n, nome) => { if (String(v || '').length > n) bad(`${nome}: passa de ${n} caracteres.`); };
  const t = clean(o.titulo);
  if (t.length < LIM.titMin || t.length > LIM.tit) bad('Título precisa ter de 2 a 50 caracteres.');
  if (t !== limparTitulo(t).trim()) bad('Título contém emoji ou caractere especial.');
  req(o.linha, 'Introdução de 1 linha'); max(o.linha, LIM.linha, 'Introdução de 1 linha');
  if (/\n/.test(o.linha)) bad('Introdução deve ter uma única linha.');
  req(o.descricao, 'Descrição detalhada'); max(o.descricao, LIM.desc, 'Descrição detalhada');
  req(o.genero, 'Gênero'); req(o.publico, 'Público-alvo'); req(o.modo, 'Modo recomendado');
  if (clean(o.genero) && !OOC_GENEROS.includes(o.genero)) bad('Gênero não existe na lista do site.');
  if (clean(o.publico) && !OOC_PUBLICOS.includes(o.publico)) bad('Público-alvo não existe na lista do site.');
  if (tagsDe(o.hashtags).length > LIM.hashtags) bad(`Máximo de ${LIM.hashtags} hashtags.`);
  if (!clean(o.hashtags)) warn('Sem hashtags (opcional, ajuda na busca).');
  req(o.detalhes, 'Story Details'); max(o.detalhes, LIM.prompt, 'Story Details');
  if (o.exemplos.length > LIM.exemplos) bad('Máximo de 3 Plot Examples.');
  if (!o.intros.length) bad('Crie ao menos 1 cenário inicial.');
  const rep = (a, f) => { const n = a.map(x => clean(x[f]).toLowerCase()).filter(Boolean); return new Set(n).size !== n.length; };
  if (rep(o.intros, 'nome')) bad('Há cenários com o mesmo nome.');
  o.intros.forEach((it, i) => {
    const c = nomeIntro(it, i);
    req(it.nome, c + ' · nome'); max(it.nome, LIM.introNome, c + ' · nome'); req(it.prologo, c + ' · prólogo'); max(it.prologo, LIM.cena, c + ' · prólogo'); max(it.situacao, LIM.cena, c + ' · Opening Scene');
    if (it.sugestoes.filter(clean).length > LIM.sug) bad(c + ': máximo de 3 sugestões.');
    it.sugestoes.forEach((x, k) => max(x, LIM.sugTxt, `${c} · sugestão ${k + 1}`));
    if (it.stats.length > LIM.stats) bad(c + ': máximo de 7 stats.');
    if (rep(it.stats, 'nome')) warn(c + ': há stats com o mesmo nome.');
    it.stats.forEach((s, k) => {
      const q = `${c} · stat ${clean(s.nome) || k + 1}`, num = v => v !== '' && v != null && Number.isFinite(+v);
      req(s.nome, q + ' · nome'); max(s.nome, LIM.statNome, q + ' · nome'); max(s.unidade, LIM.unit, q + ' · unidade');
      if (![s.min, s.max, s.def].every(num)) bad(q + ': preencha mín., máx. e default.');
      else {
        if ([s.min, s.max, s.def].some(v => Math.abs(+v) > LIM.num)) bad(q + ': valores devem ficar entre -99999 e 99999.');
        if (+s.min >= +s.max) bad(q + ': mín. deve ser menor que máx.');
        else if (+s.def < +s.min || +s.def > +s.max) bad(q + ': default fora do intervalo.');
      }
      req(s.regra, q + ' · Stat Description'); max(s.regra, LIM.statDesc, q + ' · Stat Description');
      if (!clean(s.icone) || !clean(s.cor)) warn(q + ': escolha ícone e cor no site (obrigatórios).');
      if (s.niveis.length > LIM.niveis) bad(q + ': máximo de 4 faixas.');
      s.niveis.forEach((n, j) => { const z = `${q} · nível ${j + 1}`, tem = v => v !== '' && v != null;
        req(n.levelName, z + ' · nome'); max(n.levelName, LIM.nivelNome, z + ' · nome'); max(n.levelPrompt, LIM.nivelPrompt, z + ' · prompt');
        const vals = [n.min, n.max].filter(tem).map(Number);
        if (!vals.length) bad(z + ': preencha Min Value ou Max Value.');
        else if (vals.some(v => !num(v) || v < +s.min || v > +s.max)) bad(z + ': valor fora do intervalo do stat.');
        else if (vals.length > 1 && vals[0] > vals[1]) bad(z + ': mínimo maior que o máximo.'); });
    });
    const F_ = it.endings, lim = limRaridade(F_.length), qt = r => F_.filter(f => f.raridade === r).length;
    if (F_.length > LIM.finais) bad(c + ': máximo de 10 finais.');
    ['SR', 'SSR'].forEach(r => { if (qt(r) > lim[r]) bad(`${c}: ${qt(r)} final(is) ${r}, mas com ${F_.length} finais o limite é ${lim[r]}.`); });
    if (qt('SSR') > qt('SR') || qt('SR') > qt('R') + qt('N')) warn(c + ': raridades altas devem ser menos numerosas que as baixas.');
    F_.forEach((f, k) => { const q = `${c} · final ${k + 1}`;
      req(f.titulo, q + ' · título'); max(f.titulo, LIM.finalTit, q + ' · título'); req(f.condicao, q + ' · prompt'); max(f.condicao, LIM.condicao, q + ' · prompt'); max(f.epilogo, LIM.epilogo, q + ' · epílogo'); max(f.dica, LIM.dica, q + ' · dica');
      if (!(+f.turnos_min >= LIM.turnos)) bad(q + ': turnos mínimos devem ser 10 ou mais.');
      if (lines(f.regras).length > LIM.regras) bad(q + ': máximo de 7 regras de stat.');
      lines(f.regras).forEach(l => { const x = lerRegra(l); if (!x) bad(`${q}: regra "${l}" fora do formato (ex.: Afinidade >= 80).`); else if (!it.stats.some(s => clean(s.nome).toLowerCase() === x.stat.toLowerCase())) bad(`${q}: a regra cita "${x.stat}", que não é um stat deste cenário.`); });
      if (!clean(f.dica)) warn(q + ': sem dica.'); });
  });
  const ativas = o.keywords.filter(n => n.ativa);
  ativas.forEach((n, i) => { if (!clean(n.keyword) || !clean(n.body)) bad(`Nota ativa ${i + 1}: preencha keyword e body.`); });
  if (ativas.length > LIM.kwAtivas) warn(`${ativas.length} notas ativas: só 3 funcionam ao mesmo tempo, na ordem da lista.`);
  if (totalCmds(o) > LIM.comandos) bad(`Máximo de ${LIM.comandos} slash commands.`);
  o.comandos.forEach((x, i) => { const q = 'Comando ' + (i + 1);
    req(x.nome, q + ' · nome'); req(x.desc, q + ' · descrição'); req(x.corpo, q + ' · Prompt Body');
    max(nomeCmd(x.nome), LIM.cmdNome, q + ' · nome'); max(x.desc, LIM.cmdDesc, q + ' · descrição'); max(x.corpo, LIM.cmdCorpo, q + ' · Prompt Body');
    if (/\s/.test(clean(x.nome))) bad(q + ': o nome não pode ter espaços.'); });
  if (rep(o.comandos, 'nome')) bad('Há slash commands com o mesmo nome.');
  o.comandos.forEach(x => { if (o.cmdCatalogo.some(n => n.toLowerCase() === nomeCmd(x.nome).toLowerCase())) bad(`/${nomeCmd(x.nome)} está marcado no catálogo e também criado como próprio.`); });
  const nb = R.filter(r => r.st === 'bad').length, nw = R.length - nb;
  return `<div class="card"><b>${nb ? '❌ ' + nb + ' item(ns) a corrigir' : '✅ Checklist OOC OK'}${nw ? ' · ⚠️ ' + nw + ' aviso(s)' : ''}</b>
    ${R.map(r => `<div class="ck ${r.st}">${r.st === 'bad' ? '❌' : '⚠️'} ${esc(r.txt)}</div>`).join('')}
    <p class="hint">Confira no site: imagem de capa e imagens citadas no prólogo. A aprovação final é da moderação.</p></div>`;
}

/* ---- aproveitar conteúdo do Isekai Zero (nunca sobrescreve) ---- */
function importarDoIZ(p) {
  const o = p.ooc; let n = 0;
  const set = (obj, k, v) => { if (!clean(obj[k]) && clean(v)) { obj[k] = clean(v); n++; } };
  set(o, 'titulo', limparTitulo(p.nome).trim().slice(0, LIM.tit));
  const mods = p.modulos.map(m => `- ${m.nome}: ${m.acontece} (quando: ${m.gatilho})`).join('\n');
  set(o, 'detalhes', [p.plot, p.guidelines, p.reminder, mods && 'Eventos:\n' + mods].map(clean).filter(Boolean).join('\n\n'));
  set(o.intros[0], 'prologo', p.opening);
  lines(p.hooks).slice(0, LIM.sug).forEach((h, k) => set(o.intros[0].sugestoes, k, h));
  if (!o.keywords.length) p.npcs.filter(c => clean(c.nome)).forEach(c => {
    o.keywords.push(Object.assign(novaNota(), { keyword: c.nome, body: [c.papel, c.aparencia, c.personalidade, c.contradicao, lines(c.falas).join(' | ')].map(clean).filter(Boolean).join('\n') })); n++;
  });
  return n;
}

/* ---- exportação: uma única fonte para o .txt e para os botões Copiar ---- */
function secoesOOC(p) {
  const o = p.ooc || novoOOC(), S_ = [];
  const sec = titulo => { const s = { titulo, campos: [] }; S_.push(s); return (label, valor) => s.campos.push({ label, valor: clean(valor == null ? '' : String(valor)) }); };
  let f = sec('1. Profile Settings'); f('Story Name', String(o.titulo || '').replace(/ {2,}/g, ' ')); f('One-line Introduction', o.linha);
  f = sec('2. Basic Settings'); f('Prompt Template', o.template); f('Story Details', o.detalhes);
  o.exemplos.forEach((x, i) => { f(`Plot Example ${i + 1} · jogador`, x.usuario); f(`Plot Example ${i + 1} · resposta`, x.resposta); });
  f = sec('3. Intros');
  o.intros.forEach((it, i) => { const c = `[${nomeIntro(it, i)}] `;
    f(c + 'Starting Scenario Name', it.nome); f(c + 'Prologue', it.prologo);
    if (clean(it.situacao)) f(c + 'Opening Scene', it.situacao);
    if (clean(it.playGuide)) f(c + 'Play Guide', it.playGuide);
    it.sugestoes.filter(clean).forEach((s, k) => f(c + 'Response Suggestion ' + (k + 1), s)); });
  f = sec('4. Stat Settings');
  o.intros.forEach((it, i) => it.stats.forEach((s, k) => { const c = `[${nomeIntro(it, i)}] Stat ${k + 1} · `;
    f(c + 'Name', s.nome); if (clean(s.icone)) f(c + 'Icon', s.icone); if (clean(s.cor)) f(c + 'Color', s.cor);
    f(c + 'Min', s.min); f(c + 'Max', s.max); f(c + 'Default', s.def); if (clean(s.unidade)) f(c + 'Unit', s.unidade); f(c + 'Description', s.regra);
    s.niveis.forEach((n, j) => { const z = c + `Level ${j + 1} `; f(z + 'Name', n.levelName); f(z + 'Min Value', n.min); f(z + 'Max Value', n.max); f(z + 'Prompt', n.levelPrompt); }); }));
  f = sec('5. Keyword Book');
  o.keywords.filter(n => n.ativa).forEach((n, i) => { const c = `Nota ${i + 1} · `, k = o.intros.findIndex(x => x.id === n.introScope);
    f(c + 'Keyword', n.keyword); f(c + 'Body', n.body); f(c + 'Intro Scope', k < 0 ? 'All Intros' : nomeIntro(o.intros[k], k)); });
  f = sec('6. Slash Commands');
  [['Importar no site (Import from my slash commands)', CMD_MEUS], ['Importar do Hub (Import from the Hub)', CMD_HUB]].forEach(([r, L]) => {
    const n = L.map(c => c[0]).filter(x => o.cmdCatalogo.includes(x)); if (n.length) f(r, n.map(x => '/' + x).join(', ')); });
  o.comandos.forEach((x, i) => { const c = `Comando ${i + 1} · `; f(c + 'Name', nomeCmd(x.nome)); f(c + 'Description', x.desc); f(c + 'Prompt Body', x.corpo); });
  f = sec('7. Endings');
  o.intros.forEach((it, i) => it.endings.forEach((e, k) => { const c = `[${nomeIntro(it, i)}] Final ${k + 1} · `;
    f(c + 'Name', e.titulo); f(c + 'Rarity', e.raridade); f(c + 'Turn Count', e.turnos_min); if (clean(e.regras)) f(c + 'Stat Rules', e.regras);
    f(c + 'Prompt', e.condicao); f(c + 'Epilogue', e.epilogo); f(c + 'Hint', e.dica); }));
  f = sec('8. Publish'); f('Detailed Description', o.descricao); f('Genre', o.genero); f('Target Audience', o.publico); f('Recommended Mode', o.modo);
  f('Age Restriction', o.faixa); f('Hashtags', o.hashtags); f('Visibility', o.visibilidade); f('Disable Comments', o.comentarios === 'off' ? 'Yes' : 'No');
  return S_;
}
function compilarOOC(p) {
  return secoesOOC(p).map(s => `══════════ ${s.titulo} ══════════\n\n` + (s.campos.map(c => `▸ ${c.label}\n${c.valor || '(vazio)'}\n`).join('\n') || '(nada cadastrado)\n')).join('\n');
}

const novoItem = { intro: novoIntro, stat: novoStat, nivel: novoNivel, final: novoFinal, nota: novaNota, exemplo: novoExemplo, comando: novoComando };
const mudou = () => { persist(); renderTab(true); };
const ACT_OOC = {
  platform: b => { if (P().targetPlatform === b.dataset.v) return; P().targetPlatform = b.dataset.v; persist(true); if (tab !== 'proj') tab = ''; renderAll(); },
  oocAdd: b => { const x = novoItem[b.dataset.k](); getP(P(), b.dataset.p).push(x); if (b.dataset.k === 'intro') oocIntro = x.id; mudou(); },
  oocMv: b => { const L = getP(P(), b.dataset.p), i = +b.dataset.i, j = i + +b.dataset.d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; guiaLimpar(b.dataset.p); mudou(); },
  oocRm: async b => {
    const path = b.dataset.p, L = getP(P(), path), item = L[+b.dataset.i];
    if (path === 'ooc.intros' && L.length < 2) return toast('Mantenha ao menos 1 cenário');
    if (!(await uiConfirm(path === 'ooc.intros' ? 'Remover o cenário com seus Stats e Finais? Notas ligadas a ele ficam inativas.' : 'Remover este item?', 'Remover'))) return;
    const i = L.indexOf(item); if (i < 0) return; L.splice(i, 1);
    if (path === 'ooc.intros') P().ooc.keywords.forEach(n => { if (n.introScope === item.id) { n.introScope = 'all'; n.ativa = false; } });
    guiaLimpar(path); mudou();
  },
  oocDup: b => {
    const L = P().ooc.intros, c = JSON.parse(JSON.stringify(L[+b.dataset.i]));
    c.id = uid(); c.nome = (c.nome + ' 2').trim().slice(0, LIM.introNome); L.splice(+b.dataset.i + 1, 0, c); mudou();
  },
  oocCopiarDe: b => { const L = P().ooc.intros, k = b.dataset.k; L[introAtual()][k] = JSON.parse(JSON.stringify(L[+b.dataset.i][k])); mudou(); },
  oocCampanha: b => importarOOC(b), impNovo: () => aplicarImp('novo'), impAtual: () => aplicarImp('atual'), impNo: () => { imp = null; mostrarImp(); }, impUndo: () => desfazerImp(),
  toUserOOC: b => converterUser(b.dataset.p),
  oocImport: () => { const n = importarDoIZ(P()); persist(true); renderTab(true); toast(n ? `${n} campo(s) preenchido(s)` : 'Nada novo para aproveitar'); }
};

/* ---------------------------------------------------------------
   6. EXPORTADORES (Isekai Zero via MCP)
   --------------------------------------------------------------- */
const tipoNome = t => (MOD_TIPOS.find(x => x[0] === t) || [0, t])[1];
function compilarMCP(p) {
  const A = p.assets, L = (a, fb) => a.length ? a.map(x => '- ' + x).join('\n') : fb;
  const sec = (t, c) => `\n### ${t}\n\`\`\`\n${clean(c) || '(vazio)'}\n\`\`\`\n`;
  const mods = textoModulos(p.modulos);
  const cast = p.npcs.map(n => `• ${n.nome} (${n.tipo === 'standalone' ? 'Standalone' : 'Story Character'}, ${n.idade || '?'} anos) — ${n.papel}\n  Aparência: ${n.aparencia}\n  Personalidade: ${n.personalidade}\n  Contradição interna: ${n.contradicao}\n  Falas de exemplo:\n${lines(n.falas).map(f => '    - ' + f).join('\n')}`).join('\n\n');
  return `# TAREFA — Criar a storyline "${p.nome}" no ISEKAI ZERO como RASCUNHO

Você (Claude) está conectado ao servidor MCP do ISEKAI ZERO, na conta do usuário. Objetivo: montar a storyline abaixo como RASCUNHO (nunca publicar), preencher os campos, cadastrar o elenco e aplicar os Stat Schemas.

## Como proceder
1. Confirme a conta (whoami) e liste as storylines existentes (list_my_storylines) para não duplicar um rascunho com o mesmo título.
2. Leia a política de conteúdo (get_content_policy) e confira o material abaixo contra o texto real da política. Todos os personagens precisam ser adultos (18+). Aponte qualquer trecho problemático ANTES de criar e sugira a reescrita; não prometa aprovação.
3. Se o servidor oferecer ferramentas para criar/editar storyline e personagem, use-as para criar tudo como rascunho. Se oferecer só leitura, NÃO invente chamadas: devolva cada campo em um bloco separado, rotulado com o nome exato do campo do editor, pronto para colar. Quando o usuário avisar que colou, use get_my_storyline / get_my_character para conferir e relate divergências.
4. Copie os textos literalmente (mantenha {{user}}, idioma e formatação). Não resuma nem "melhore" o conteúdo sem avisar.
5. Os JSON abaixo já estão no formato oficial de colagem (isekaiStatSchema 1: stats, inventory, skills, custom). Aplique-os sem alterar a estrutura; se algum campo não couber, avise.

## STORYLINE — 3 camadas
${sec('Prompt Plot (O QUÊ · peso baixo)', p.plot)}${sec('Prompt Guidelines (O COMO · peso médio-alto)', p.guidelines)}${sec('AI Reminder (O PORQUÊ · peso altíssimo · máx. 2 frases)', p.reminder)}${sec('Opening / Prologue', p.opening)}${sec('Ganchos de resposta iniciais', lines(p.hooks).map(h => '- ' + h).join('\n'))}
## MÓDULOS DE CENA
${sec('Módulos', mods)}
## ELENCO (NPCs)
${sec('Resumo do elenco', cast)}
## STAT SCHEMAS (formato oficial "isekaiStatSchema": 1 — um JSON por personagem, pronto para colar)
### Jogador
\`\`\`json
${JSON.stringify(charJson(p.player))}
\`\`\`
${p.npcs.map(n => `### ${n.nome || 'NPC'}\n\`\`\`json\n${JSON.stringify(charJson(n))}\n\`\`\``).join('\n')}

## ARQUIVOS PARA SUBIR MANUALMENTE (tela de rascunho)
Ao terminar, liste estes itens e lembre o usuário de enviá-los (não consigo ler as pastas do celular):
- Imagens (pasta 03_imagens):
${L(A.imagens, '  - capa / retratos / sprites (ainda não vinculados no app)')}
- Trilha sonora (pasta 04_trilha_sonora):
${L(A.trilhas, '  - trilha .mp3 / .ogg loopável (ainda não vinculada)')}
- Animação (pasta 05_animacoes):
${L(A.animacoes, '  - video_cover.mp4 (loop SFW, ainda não vinculado)')}
`;
}
function renderExport() {
  const p = P(), ooc = ehOOC(), txt = ooc ? compilarOOC(p) : compilarMCP(p);
  OUT.export = txt;
  const b = W('#exportbody'); if (!b) return;
  let corpo;
  if (ooc) {
    let n = 0;
    corpo = `<p class="hint">Copie campo por campo e cole no site do OOC, na ordem das etapas. Rode o "Validar Checklist" antes.</p>`
      + secoesOOC(p).map(s => `<h3 class="lh">${esc(s.titulo)}</h3>` + (s.campos.map(c => {
        const id = 'ooc' + (n++); OUT[id] = c.valor;
        return `<div class="card"><b>${esc(c.label)}</b>${c.valor ? `<pre class="pre" style="max-height:9rem;overflow:auto;white-space:pre-wrap">${esc(c.valor)}</pre><div class="row"><button class="btn sm pri" data-cs-act="copy" data-v="${id}">📋 Copiar</button></div>` : '<p class="hint">(vazio)</p>'}</div>`;
      }).join('') || '<p class="mut">Nada cadastrado.</p>')).join('');
  } else {
    corpo = `<p class="hint">Cole este comando no Claude conectado ao servidor MCP do Isekai Zero. Ele cria o rascunho (ou devolve os campos prontos para colar, se a conta for só leitura) e lista os arquivos que você sobe à mão.</p>
  <textarea id="cs-exp" class="big" readonly style="min-height:40vh">${esc(txt)}</textarea>`;
  }
  b.innerHTML = `${corpo}
  <p class="hint">${txt.length} caracteres · ~${tok(txt)} tokens</p>
  <div class="row"><button class="btn pri" data-cs-act="copy" data-v="export">📋 Copiar tudo</button><button class="btn" data-cs-act="expDl">⬇️ Baixar .txt</button></div>`;
}

/* ---------------------------------------------------------------
   7. EVENTOS
   --------------------------------------------------------------- */
/* ---------------------------------------------------------------
   Ponte Modo Jogo -> Modo Creator (personagem e NPCs da campanha ativa)
   Usa globais do app.js: G, calcularStatusTotais, modD, MODK, ATRS, modsTexto.
   --------------------------------------------------------------- */
const flat = t => String(t == null ? '' : t).replace(/\|/g, '/').replace(/\r/g, '').replace(/\n/g, '\\n').trim();
function gameCharToCS(c, tipo) {
  const t = calcularStatusTotais(c), prof = 2 + Math.floor((Math.max(1, c.nivel) - 1) / 4), m = k => t.mods[k] || '';
  const habLinha = (h, origem) => `${flat(h.nome)} | ${flat((h.tipo || 'Ativa') + (h.custo_mp ? ' · ' + h.custo_mp + ' MP' : '') + (h.nivel_minimo > 1 ? ' · Nível mín. ' + h.nivel_minimo : '') + (origem ? ' · Item: ' + origem : ''))} | ${flat(h.descricao)}`;
  const inv = c.inventario.map(i => {
    const mods = MODK.filter(k => i.modificadores && i.modificadores[k]).map(k => ATR_LBL(k) + ' ' + sinal(i.modificadores[k])).join(', ');
    const hs = (i.habilidades || []).map(h => `\nHabilidade: ${h.nome} (${h.tipo}${h.custo_mp ? ', ' + h.custo_mp + ' MP' : ''}) — ${h.descricao}`).join('');
    return `${flat(i.nome)} | 1 | ${i.equipado ? 's' : 'n'} | ${flat(i.descricao + (mods ? '\nModificadores: ' + mods : '') + hs)}`;
  });
  const habs = c.habilidades.map(h => habLinha(h)).concat(c.inventario.filter(i => i.equipado).flatMap(i => (i.habilidades || []).map(h => habLinha(h, i.nome))));
  const o = novoChar(tipo);
  o.nome = c.nome || ''; o.aparencia = c.descricao_pt || ''; o.visual_en = c.visual_en || '';
  Object.assign(o.ficha, {
    nivel: c.nivel, classe: c.classe || '', hp: c.hp_max, hpMod: m('hp_max'), mp: c.mp_max, mpMod: m('mp_max'),
    atk: prof + Math.max(modD(t.forca), modD(t.agilidade)), ac: 10 + modD(t.agilidade),
    atr: { str: c.atributos_base.forca, dex: c.atributos_base.agilidade, con: c.atributos_base.vigor, int: c.atributos_base.inteligencia, wis: c.atributos_base.foco, cha: c.atributos_base.carisma },
    mod: { str: m('forca'), dex: m('agilidade'), con: m('vigor'), int: m('inteligencia'), wis: m('foco'), cha: m('carisma') },
    inventario: inv.join('\n'), habilidades: habs.join('\n'),
    regras: [`XP atual: ${c.xp}`, c.modo_isekai ? 'Modo Isekai: habilidades liberadas desde o nível 1' : ''].filter(Boolean).join('\n')
  });
  return o;
}
function gameNpcToCS(n) {
  const o = gameCharToCS(n, 'story');   // NPC do jogo tem a mesma ficha completa do jogador (V4.0)
  Object.assign(o, { nome: n.nome, papel: n.papel || '', aparencia: n.descricao_pt || '', visual_en: n.visual_en || '', personalidade: n.personalidade || '', contradicao: n.motivacao_ou_trauma || '', falas: n.falas || '' });
  return o;
}
/* arquivo único com o jogador e os NPCs; cada item leva o paste_schema do Isekai Zero */
function baixarElenco(jogador, npcs, titulo) {
  const chars = [jogador].concat(npcs).filter(c => c && (c.nome || '').trim()).map(charFull);
  if (!chars.length) return toast('Nenhum personagem com nome para exportar');
  const slug = String(titulo || 'historia').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'historia';
  baixar(new File([JSON.stringify({ formato: 'isekai_engine_elenco', versao: 1, personagens: chars }, null, 2)], `Personagens_${slug}.json`, { type: 'application/json' }));
  toast(`Arquivo com ${chars.length} personagem(ns) gerado`);
}
const emCampanha = () => { if (typeof G === 'undefined' || !G || G.kind === 'guide') { toast('Abra uma campanha (não o Guia) para usar isto'); return false; } return true; };
async function irParaElenco() {
  ['char', 'studio'].forEach(id => { const e = W('#sh-' + id); if (e && e.classList.contains('open')) closeSheet(id, true); });
  P().targetPlatform = 'isekai_zero'; persist(true);   // elenco e Paste Schema são do Isekai Zero
  tab = 'cast'; setMode('creator');
}
async function enviarChar(c) {
  const p = P(), pl = p.player;
  if ((pl.nome && pl.nome !== '{{user}}' && pl.nome !== c.nome) && !(await uiConfirm(`Substituir a ficha do jogador "${pl.nome}" por "${c.nome || 'sem nome'}"?`, 'Substituir'))) return;
  const novo = gameCharToCS(c, 'player'); novo.id = pl.id; novo.idade = pl.idade; novo.genero = pl.genero; p.player = novo;
  persist(true); toast('Ficha enviada ao Modo Creator — preencha a idade (18+)'); await irParaElenco();
}
async function enviarNpc(n) {
  const p = P(), novo = gameNpcToCS(n), i = p.npcs.findIndex(x => x.nome.trim().toLowerCase() === n.nome.trim().toLowerCase());
  if (i >= 0) { if (!(await uiConfirm(`"${n.nome}" já está no elenco do Creator. Atualizar com os dados da campanha?`, 'Atualizar'))) return; if (!novo.falas) novo.falas = p.npcs[i].falas; novo.id = p.npcs[i].id; novo.ficha = p.npcs[i].ficha; novo.idade = p.npcs[i].idade; novo.genero = p.npcs[i].genero; p.npcs[i] = novo; }
  else p.npcs.push(novo);
  persist(true); toast(`NPC "${n.nome}" enviado — complete idade (18+) e ficha`); await irParaElenco();
}

/* V4.17 — importa da campanha ativa só o que constrói a storyline inicial (sem fatos, crônica ou inimigos) */
const escRe = t => String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const palavra = (t, f) => new RegExp('(?<![\\p{L}\\p{N}])(?:' + t + ')(?![\\p{L}\\p{N}])', f || 'gu');
/* troca nome, "o jogador"/"o protagonista" e "você" por {{user}}. "você" dentro de falas entre aspas é preservado */
function paraUser(texto, nome) {
  let t = String(texto == null ? '' : texto), n = 0;
  const troca = (s, re, f) => s.replace(re, (...a) => { n++; return f(...a); });
  nome = String(nome || '').trim();
  if (nome.length >= 2 && !USER_TAG.test(nome)) {
    const partes = [nome], primeiro = nome.split(/\s+/)[0];
    if (primeiro !== nome && primeiro.length >= 4) partes.push(primeiro);
    partes.forEach(x => { t = troca(t, palavra(escRe(x)), () => '{{user}}'); });
  }
  const PREP = { do: 'de ', da: 'de ', ao: 'a ', 'à': 'a ', no: 'em ', na: 'em ', pelo: 'por ', pela: 'por ', o: '', a: '' };
  t = troca(t, palavra('(do|da|ao|à|no|na|pelo|pela|o|a)\\s+(?:jogador(?:a|\\(a\\))?|protagonista)', 'giu'), (m, art) => PREP[art.toLowerCase()] + '{{user}}');
  t = t.split(/("[^"\n]*"|“[^”\n]*”|«[^»\n]*»)/).map((s, i) => i % 2 ? s : troca(s, palavra('você', 'giu'), () => '{{user}}')).join('');
  return { t, n };
}
const duasFrases = t => {
  const s = clean(t).replace(/\s*\n\s*/g, ' ');
  if (countSentences(s) <= 2) return s;
  const m = s.replace(/\b(Dr|Sr|Sra|Mr|Mrs|Ms|etc|vs)\./gi, '$1\u0001').match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || [];
  return m.slice(0, 2).join('').replace(/\u0001/g, '.').trim();
};
const TOM = { fantasia: 'fantasia livre e sobrenatural, com coerência interna', hibrido: 'isekai: mundo físico somado a magia e tecnologia com custo e limites', realismo: 'realismo estrito, com limites humanos reais e sem magia', historico: 'simulação histórica fiel, sem anacronismos' };
const RE_ROMANCE = /romance|rom[aâ]ntic|namor|paix[aã]o|apaixon|beij|amor|afeto|afinidade|v[ií]nculo|casamento/i;
const curto = (t, n) => { t = clean(t).replace(/\s*\n\s*/g, ' '); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; };
const marcantes = () => (G.npcs || []).filter(n => n.cat !== 'inimigo' && n.cat !== 'apoio' && !n.rascunho);
const elencoJogo = () => (G.npcs || []).filter(n => n.cat !== 'inimigo' && n.cat !== 'apoio');

function montarGuidelines(s, sub) {
  const npcs = marcantes().slice(0, 8).map(n => '→ ' + n.nome + (n.papel ? ' (' + curto(n.papel, 60) + ')' : '') + ': ' + [curto(n.personalidade, 160), n.motivacao_ou_trauma && 'Motivação/contradição: ' + curto(n.motivacao_ou_trauma, 160)].filter(Boolean).join(' '));
  const ritmo = { calmo: 'Ritmo contemplativo: dê espaço a diálogos e exploração; conflitos são raros e pesam.', intenso: 'Ritmo intenso: ação e complicações frequentes, com pausas curtas.' }[s.temp === 'on' ? s.tempPerfil : ''] || 'Alterne tensão e respiro.';
  const fim = s.endMode === 'campaign' || s.endMode === 'postgame' ? 'A história caminha para um final definido pelas escolhas de {{user}}.' : 'História aberta: siga o interesse de {{user}} sem forçar uma linha única.';
  const mec = lines(s.rules).map(l => '→ ' + l.replace(/^(\d+[.)]|[-*•])\s*/, ''));
  if (s.mode === 'rpg' || s.mode === 'dnd') mec.push('→ Ações arriscadas têm chance real de falha; respeite HP, MP e o custo das habilidades.');
  (s.attrs || []).filter(a => a.nome).forEach(a => mec.push('→ Acompanhe ' + a.nome + ' (' + a.min + ' a ' + a.max + ')' + (a.regra ? ': ' + curto(a.regra, 160) : '') + '.'));
  if (!mec.length) mec.push('→ Magia e habilidades têm custo, alcance e limites coerentes com o mundo.');
  return [
    '1. Narrative Perspective & Tone:\nNarre em 2ª pessoa, falando diretamente com {{user}}. Tom: ' + (TOM[s.reality] || TOM.hibrido) + '.',
    '2. Player Agency is Sacred:\nNunca fale, pense, sinta ou aja por {{user}}. Descreva o mundo e as consequências e devolva a decisão a cada turno.',
    '3. Pacing & Structure:\n' + ritmo + ' ' + fim + ' Ofereça ganchos (um rumor, um convite, um acontecimento) e use os módulos quando o gatilho ocorrer.',
    '4. Core Dynamics:\nOs personagens têm objetivos próprios e não existem só para servir {{user}}.' + (npcs.length ? '\n' + npcs.join('\n') : ''),
    '5. Agency and Consequences:\nAs escolhas têm consequências permanentes. Não há plot armor: {{user}}, aliados e inimigos podem se ferir, falhar ou morrer.',
    '6. Key Mechanic Guidelines:\n' + mec.join('\n')
  ].map(sub).join('\n\n');
}
function montarModulos(s, sub) {
  const M = [], add = (tipo, nome, acontece, gatilho) => { if (clean(nome) || clean(acontece)) M.push({ id: uid(), tipo, nome: sub(nome), acontece: sub(acontece), gatilho: sub(gatilho) }); };
  const lado = t => RE_ROMANCE.test(t) ? 'romance' : 'side';
  (s.endings || []).forEach(e => add('core', 'Final: ' + (e.titulo || 'sem título'), e.epilogo || e.condicao, e.condicao || 'No clímax da história.'));
  (s.events || []).forEach(e => add(lado(e.nome + ' ' + e.acontece), e.nome || 'Evento', e.acontece, e.gatilho));
  lines(s.statRules).forEach(l => { const i = l.indexOf(':'); if (i > 0) add(lado(l), 'Reação: ' + l.slice(0, i).trim(), l.slice(i + 1).trim(), l.slice(0, i).trim()); });
  const nomes = new Set();
  lines(s.codex).forEach(l => { const i = l.indexOf(':'); if (i < 1) return; const ch = l.slice(0, i).trim(), k = ch.split(',')[0].trim(); nomes.add(k.toLowerCase()); add(lado(l), k, l.slice(i + 1).trim(), 'Quando a cena citar: ' + ch); });
  (G.livro || []).filter(e => e.origem === 'manual' || (e.editado && !e.rascunho)).forEach(e => {
    if (!clean(e.resumo) || nomes.has(String(e.nome).toLowerCase())) return;
    add(lado(e.nome + ' ' + e.resumo), e.nome, e.resumo, 'Quando a cena citar: ' + e.nome);
  });
  const ordem = { core: 0, side: 1, romance: 2 };
  return M.sort((a, b) => ordem[a.tipo] - ordem[b.tipo]);
}
async function importarHistoria() {
  if (!emCampanha()) return;
  const s = G.studio || {}, meta = (IDX.meta && IDX.meta[IDX.active]) || {};
  const tit = (limparTitulo(meta.title || '').trim() || 'Historia importada').slice(0, 60);
  const p0 = P(), cheio = [p0.plot, p0.guidelines, p0.reminder, p0.opening].some(clean);
  let alvo = 'novo';
  if (cheio) {
    alvo = await uiModal({ msg: `Importar "${tit}" do Modo Jogo. O projeto atual ("${p0.nome}") já tem textos. Onde colocar?`, buttons: [{ t: 'Cancelar', v: false, cancel: 1 }, { t: 'Substituir o atual', v: 'atual' }, { t: 'Novo projeto', v: 'novo', pri: 1 }] });
    if (!alvo) return;
  }
  const eu = String(G.char.nome || '').trim();
  const sub = t => paraUser(t, eu).t.trim();
  /* personagem como era na criação (se o app guardou), sem XP nem itens ganhos em jogo */
  const kit = G.ini && G.ini.kit;
  const base = Object.assign({}, G.char, kit || {}, kit ? { nivel: 1 } : {}, { xp: 0 });
  const papel = '{{user}}' + (base.classe ? ' começa como ' + base.classe : ' é o protagonista') + '.';
  const bloco = (t, l) => { const c = l.map(sub).filter(Boolean).join('\n\n'); return c ? t + '\n' + c : ''; };
  const p = alvo === 'novo' ? novoProj(tit) : p0;
  if (alvo === 'novo') p.targetPlatform = p0.targetPlatform;
  p.plot = [bloco('SITUAÇÃO INICIAL', [papel, s.premise]), bloco('MUNDO, MAGIA E SISTEMA', [s.lore, s.plot])].filter(Boolean).join('\n\n');
  p.guidelines = montarGuidelines(s, sub);
  p.reminder = duasFrases(sub(s.reminder) || 'Mantenha o tom de ' + (TOM[s.reality] || TOM.hibrido) + ', com consequências reais para cada escolha. Nunca fale, pense ou aja por {{user}}.');
  /* depois de um NG+ a primeira mensagem é do ciclo novo: aí vale a Cena 1 do Estúdio */
  const m0 = G.ng && G.ng.ciclo ? null : (G.msgs || []).find(m => m.role === 'ai');
  p.opening = sub(m0 ? m0.text : (s.scene1 || s.premise));
  p.hooks = (m0 && Array.isArray(m0.sugestoes) ? m0.sugestoes : []).map(sub).filter(Boolean).join('\n');
  p.modulos = montarModulos(s, sub);
  const pl = gameCharToCS(base, 'player'); pl.id = p.player.id; pl.idade = p.player.idade; pl.genero = p.player.genero; pl.nome = '{{user}}';
  pl.aparencia = sub(pl.aparencia);
  const attrs = (s.attrs || []).filter(a => a.nome).map(a => 'Atributo personalizado ' + flat(a.nome) + ' (' + a.min + ' a ' + a.max + ', inicia em ' + a.inicial + ')' + (a.regra ? ': ' + flat(a.regra) : '') + (a.faixas ? ' | faixas: ' + String(a.faixas).split('\n').map(x => x.trim()).filter(Boolean).join(' / ') : ''));
  pl.ficha.regras = [base.modo_isekai ? 'Modo Isekai: habilidades liberadas desde o nível 1' : ''].concat(attrs).filter(Boolean).join('\n');
  p.player = pl;
  p.npcs = marcantes().map(n => { const o = gameNpcToCS(n); ['papel', 'aparencia', 'personalidade', 'contradicao', 'falas'].forEach(k => { o[k] = sub(o[k]); }); return o; });
  if (alvo === 'novo') { S.projetos[p.id] = p; S.ativo = p.id; }
  rev = null;
  persist(true);
  ['char', 'studio', 'wiz', 'list'].forEach(id => { const e = W('#sh-' + id); if (e && e.classList.contains('open')) closeSheet(id, true); });
  tab = 'story'; setMode('creator'); renderAll();
  toast(`Importado: ${p.npcs.length} NPC(s), ${p.modulos.length} módulo(s). Preencha a idade (18+) das fichas.`);
}

/* ---- V4.18: importar a campanha direto para o OOC (nada é gravado sem aprovação) ---- */
let imp = null;   // { proj, tit, ooc, mudancas, avisos, semIA, aplicado, volta }
const txt = v => typeof v === 'string' ? clean(v) : '';
/* corta no fim de uma frase para caber no limite do site */
function aparar(t, max) {
  t = clean(t); if (t.length <= max) return t;
  const c = t.slice(0, max), i = Math.max(...['. ', '! ', '? ', '.\n', '!\n', '?\n', '."', '”', '\n'].map(x => c.lastIndexOf(x)));
  return (i > max * 0.5 ? c.slice(0, i + 1) : c.slice(0, max - 1) + '…').trim();
}
const inteiro = (v, d) => Number.isFinite(+v) && v !== '' && v != null ? Math.max(-LIM.num, Math.min(LIM.num, Math.round(+v))) : d;
function statDe(x) {
  const min = inteiro(x.min, 0); let max = inteiro(x.max, 100); if (max <= min) max = min + 100;
  const dentro = v => v === '' || v == null || !Number.isFinite(+v) ? '' : Math.max(min, Math.min(max, Math.round(+v)));
  const niveis = (Array.isArray(x.niveis) ? x.niveis : []).filter(n => n && txt(n.levelName) && (dentro(n.min) !== '' || dentro(n.max) !== '')).slice(0, LIM.niveis)
    .map(n => Object.assign(novoNivel(), { levelName: txt(n.levelName).slice(0, LIM.nivelNome), min: dentro(n.min), max: dentro(n.max), levelPrompt: aparar(txt(n.levelPrompt), LIM.nivelPrompt) }));
  return Object.assign(novoStat(), { nome: txt(x.nome).slice(0, LIM.statNome), min, max, def: Math.max(min, Math.min(max, inteiro(x.def, max))), unidade: txt(x.unidade).slice(0, LIM.unit), regra: aparar(txt(x.regra) || `Muda conforme as ações de {{user}} afetam ${txt(x.nome)}.`, LIM.statDesc), niveis });
}
/* só entram regras que o site aceita e que citam um stat importado */
const regrasDe = (r, stats) => (Array.isArray(r) ? r : lines(r)).map(x => lerRegra(typeof x === 'string' ? x : `${x && x.stat} ${x && x.op} ${x && x.valor}`))
  .map(x => { const s = x && stats.find(s => s.nome.toLowerCase() === x.stat.toLowerCase()); return s ? `${s.nome} ${x.op} ${x.valor}` : ''; }).filter(Boolean).slice(0, LIM.regras).join('\n');
const finalDe = (e, stats) => Object.assign(novoFinal(), { titulo: txt(e.titulo).slice(0, LIM.finalTit) || 'Final', condicao: aparar(txt(e.condicao) || txt(e.titulo), LIM.condicao), regras: regrasDe(e.regras, stats), epilogo: aparar(txt(e.epilogo), LIM.epilogo), dica: aparar(txt(e.dica), LIM.dica) });
const notaDe = n => Object.assign(novaNota(), { keyword: txt(n.keyword), body: txt(n.body) });
const comandoDe = c => Object.assign(novoComando(), { nome: nomeCmd(txt(c.nome)).slice(0, LIM.cmdNome), desc: aparar(txt(c.desc), LIM.cmdDesc), corpo: aparar(txt(c.corpo), LIM.cmdCorpo) });

/* material da campanha, só com o que monta a história inicial */
function materialOOC() {
  const s = G.studio || {}, meta = (IDX.meta && IDX.meta[IDX.active]) || {};
  const eu = String(G.char.nome || '').trim(), sub = t => paraUser(t, eu).t.trim();
  const kit = G.ini && G.ini.kit, base = Object.assign({}, G.char, kit || {}, kit ? { nivel: 1 } : {}, { xp: 0 });
  const m0 = G.ng && G.ng.ciclo ? null : (G.msgs || []).find(m => m.role === 'ai');
  const notas = [], vistos = new Set(), nota = (nome, corpo) => { const k = clean(nome).toLowerCase(); if (!k || !clean(corpo) || vistos.has(k)) return; vistos.add(k); notas.push({ keyword: clean(nome), body: sub(corpo) }); };
  marcantes().forEach(n => nota(n.nome, [n.papel, n.descricao_pt, n.personalidade, n.motivacao_ou_trauma].map(clean).filter(Boolean).join('\n')));
  lines(s.codex).forEach(l => { const i = l.indexOf(':'); if (i > 0) nota(l.slice(0, i).split(',')[0], l.slice(i + 1)); });
  (G.facs || []).filter(f => f.origem === 'manual').forEach(f => nota(f.nome, f.notas));
  (G.livro || []).filter(e => e.origem === 'manual' || (e.editado && !e.rascunho)).forEach(e => nota(e.nome, e.resumo));
  const stats = [];
  if (s.mode === 'rpg' || s.mode === 'dnd') stats.push({ nome: 'HP', min: 0, max: base.hp_max, def: base.hp_max, regra: 'Diminui quando {{user}} se machuca e volta com descanso ou cura.' },
    { nome: 'MP', min: 0, max: base.mp_max, def: base.mp_max, regra: 'Diminui ao usar habilidades e volta com descanso.' });
  (s.attrs || []).filter(a => a.nome).forEach(a => stats.push({ nome: a.nome, min: a.min, max: a.max, def: a.inicial, regra: sub(a.regra || '') }));
  return {
    titulo: (limparTitulo(meta.title || '').replace(/ {2,}/g, ' ').trim() || 'Historia importada').slice(0, LIM.tit),
    jogador: '{{user}}' + (base.classe ? ' começa como ' + base.classe : ' é o protagonista') + '.' + (base.descricao_pt ? ' ' + sub(base.descricao_pt) : ''),
    premissa: sub(s.premise || ''), ambientacao: sub([s.lore, s.plot].filter(Boolean).join('\n\n')), regras: montarGuidelines(s, sub),
    lembrete: sub(s.reminder || ''),
    eventos: montarModulos(s, sub).filter(m => !m.nome.startsWith('Final: ')).map(m => `- ${m.nome}: ${m.acontece} (quando: ${m.gatilho})`).join('\n'),
    abertura: sub(m0 ? m0.text : (s.scene1 || s.premise || '')),
    sugestoes: (m0 && Array.isArray(m0.sugestoes) ? m0.sugestoes : []).map(sub).filter(Boolean).slice(0, LIM.sug),
    stats: stats.slice(0, LIM.stats), notas: notas.slice(0, 30),
    finais: (s.endings || []).slice(0, LIM.finais).map(e => ({ titulo: e.titulo, condicao: sub(e.condicao || ''), epilogo: sub(e.epilogo || ''), dica: '' }))
  };
}

const SYS_OOC = `Você adapta uma campanha de RPG para o editor de Story do OOC. Devolva os campos prontos, no idioma do material, usando {{user}} para o protagonista.
CONTEÚDO (obrigatório): o site só aceita histórias adequadas para menores de 18. Nada sexual, nada de violência gráfica, crime ensinado ou glorificado, drogas ou abuso. Conflitos e perigos continuam, contados sem gore. Romance só leve e apenas entre adultos; havendo dúvida sobre idade, sem romance. Cada vez que mudar algo por esse motivo, registre em "mudancas" o campo, o que saiu e como ficou.
LIMITES DO SITE (respeite sem cortar frases): sugestao 400; descrição de stat (regra) 1000; cada stat com até 4 niveis (levelName 20, levelPrompt 200, min e max dentro do stat, sem sobrepor faixas); condicao do final 1000; epilogo 2000; dica 40; regras do final só com stats que você listou, op um de = > >= < <= !=, máximo 7; até 3 comandos úteis (nome sem barra e sem espaços, até 20; desc até 60; corpo até 800); até 3 exemplos de diálogo curtos.
LIMITES: titulo 2 a 50 (só letras, números e espaços); linha até 50, uma linha; descricao até 2000, pública e sem revelar finais; detalhes até 8000 (universo, personagens, cenário, missão, conflitos e as regras de narração, incluindo nunca decidir nem falar por {{user}}); prologo até 2000, termina num gancho e não decide nada por {{user}}; situacao até 2000; 3 sugestoes curtas; até 7 stats com nome de até 20 caracteres; até 10 finais com titulo de até 40.
Preserve nomes, fatos e o mundo; não invente tramas. Keywords: as mais importantes primeiro.
genero: exatamente um de ${OOC_GENEROS.join(' | ')}. publico: um de ${OOC_PUBLICOS.join(' | ')}.
Responda SOMENTE JSON puro: {"titulo":"","linha":"","descricao":"","genero":"","publico":"","hashtags":["até 10"],"detalhes":"","prologo":"","situacao":"","playGuide":"","sugestoes":["","",""],"stats":[{"nome":"","min":0,"max":100,"def":0,"unidade":"","regra":"","niveis":[{"levelName":"","min":0,"max":30,"levelPrompt":""}]}],"comandos":[{"nome":"","desc":"","corpo":""}],"exemplos":[{"usuario":"","resposta":""}],"keywords":[{"keyword":"","body":""}],"finais":[{"titulo":"","condicao":"","regras":[{"stat":"","op":">=","valor":0}],"epilogo":"","dica":""}],"mudancas":["campo: o que mudou"]}`;

/* monta o objeto OOC; o que a IA não devolver vem do material, com aviso */
function montarOOC(m, j) {
  const avisos = [], o = novoOOC(), it = o.intros[0], semIA = !j; j = j || {};
  const campo = (v, reserva, max, nome) => {
    let t = txt(v);
    if (!t) { t = clean(reserva); if (t && !semIA) avisos.push(nome + ': a IA não devolveu; usei o texto da campanha, sem revisão de conteúdo.'); }
    if (t.length > max) { avisos.push(`${nome}: cortado de ${t.length} para caber em ${max} caracteres.`); t = aparar(t, max); }
    return t;
  };
  o.titulo = limparTitulo(txt(j.titulo) || m.titulo).replace(/ {2,}/g, ' ').trim().slice(0, LIM.tit);
  o.linha = campo(txt(j.linha).replace(/\s*\n\s*/g, ' '), m.premissa.replace(/\s*\n\s*/g, ' '), LIM.linha, 'Introdução de 1 linha');
  o.descricao = campo(j.descricao, m.premissa, LIM.desc, 'Descrição');
  o.genero = OOC_GENEROS.includes(j.genero) ? j.genero : ''; o.publico = OOC_PUBLICOS.includes(j.publico) ? j.publico : '';
  o.hashtags = tagsDe(Array.isArray(j.hashtags) ? j.hashtags.join(' ') : j.hashtags).slice(0, LIM.hashtags).map(t => '#' + t).join(' ');
  const bruto = [m.jogador, m.premissa, m.ambientacao, m.regras, m.lembrete, m.eventos && 'Eventos:\n' + m.eventos].map(clean).filter(Boolean).join('\n\n');
  o.detalhes = campo(j.detalhes, bruto, LIM.prompt, 'Story Details');
  it.nome = 'Início';
  it.prologo = campo(j.prologo, m.abertura, LIM.cena, 'Prólogo');
  it.situacao = campo(j.situacao, m.jogador + (m.premissa ? '\n' + m.premissa : ''), LIM.cena, 'Opening Scene');
  it.playGuide = txt(j.playGuide);
  const sug = (Array.isArray(j.sugestoes) ? j.sugestoes : []).map(txt).filter(Boolean);
  (sug.length ? sug : m.sugestoes).slice(0, LIM.sug).forEach((x, k) => { it.sugestoes[k] = aparar(x, LIM.sugTxt); });
  const lista = (ia, reserva, filtro, nome) => { const a = (Array.isArray(ia) ? ia : []).filter(x => x && typeof x === 'object' && filtro(x)); if (a.length) return a; if (reserva.length && !semIA) avisos.push(nome + ': usei os da campanha, sem revisão de conteúdo.'); return reserva; };
  it.stats = lista(j.stats, m.stats, x => txt(x.nome), 'Stats').slice(0, LIM.stats).map(statDe);
  o.keywords = lista(j.keywords, m.notas, x => txt(x.keyword) && txt(x.body), 'Keyword Book').map(notaDe);
  it.endings = lista(j.finais, m.finais, x => txt(x.titulo) || txt(x.condicao), 'Finais').slice(0, LIM.finais).map(e => finalDe(e, it.stats));
  const objs = a => (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object');
  o.comandos = objs(j.comandos).filter(x => txt(x.nome) && txt(x.corpo)).slice(0, 3).map(comandoDe);
  o.exemplos = objs(j.exemplos).filter(x => txt(x.usuario) && txt(x.resposta)).slice(0, LIM.exemplos).map(x => ({ usuario: txt(x.usuario), resposta: txt(x.resposta) }));
  const mudancas = (Array.isArray(j.mudancas) ? j.mudancas : []).map(txt).filter(Boolean).slice(0, 20);
  return { ooc: o, avisos, mudancas, semIA };
}

async function importarOOC(b) {
  if (!emCampanha() || b.disabled) return;
  const proj = P().id, m = materialOOC(), rot = b.textContent;
  b.disabled = true; b.textContent = '⏳ Montando a história… (pode levar um minuto)';
  let j = null, erro = '';
  try {
    j = await textAI(SYS_OOC, JSON.stringify(m), { json: true, temp: 0.4 });
    if (!j || !(txt(j.detalhes) || txt(j.prologo))) { j = null; erro = 'resposta incompleta'; }
  } catch (e) { j = null; erro = (e && e.message) || String(e); }
  b.disabled = false; b.textContent = rot;
  imp = Object.assign({ proj, tit: m.titulo, erro }, montarOOC(m, j));
  mostrarImp();
}
function impHTML() {
  if (!imp || imp.proj !== P().id) return '';
  if (imp.aplicado) return `<div class="card"><b>✅ Campanha importada.</b><p class="hint">Rode o "Validar Checklist OOC" e leia os textos antes de publicar.</p><div class="row">${imp.volta ? '<button class="btn sm" data-cs-act="impUndo">↩️ Desfazer</button>' : ''}<button class="btn sm" data-cs-act="impNo">✕ Fechar</button></div></div>`;
  const o = imp.ooc, it = o.intros[0];
  const ver = (t, c) => clean(c) ? `<details><summary>${t}</summary><pre class="pre" style="white-space:pre-wrap">${esc(c)}</pre></details>` : '';
  return `<div class="card"><b>👀 Prévia da importação</b>
    ${imp.semIA ? `<div class="ck">⚠️ IA indisponível (${esc(imp.erro)}). Os textos vieram direto da campanha, SEM revisão de conteúdo.</div>` : ''}
    ${imp.avisos.map(a => `<div class="ck">⚠️ ${esc(a)}</div>`).join('')}
    ${imp.mudancas.length ? '<p class="mut">Suavizado para a faixa etária:</p>' + imp.mudancas.map(a => `<div class="ck">• ${esc(a)}</div>`).join('') : ''}
    ${ver('Perfil', [o.titulo, o.linha, o.genero, o.publico, o.hashtags].filter(Boolean).join('\n'))}
    ${ver('Descrição', o.descricao)}${ver(`Story Details (${o.detalhes.length})`, o.detalhes)}${ver(`Prólogo (${it.prologo.length})`, it.prologo)}${ver('Opening Scene', it.situacao)}${ver('Sugestões e Play Guide', it.sugestoes.filter(clean).concat(it.playGuide || []).join('\n'))}
    ${ver(`Stats (${it.stats.length})`, it.stats.map(s => `${s.nome}: ${s.min} a ${s.max}, inicia em ${s.def}\n${s.regra}${s.niveis.map(n => `\n· ${n.levelName} (${n.min} a ${n.max}): ${n.levelPrompt}`).join('')}`).join('\n\n'))}
    ${ver(`Plot Examples (${o.exemplos.length})`, o.exemplos.map(x => 'Jogador: ' + x.usuario + '\nHistória: ' + x.resposta).join('\n\n'))}
    ${ver(`Slash Commands (${o.comandos.length})`, o.comandos.map(c => '/' + c.nome + ' — ' + c.desc + '\n' + c.corpo).join('\n\n'))}
    ${ver(`Keyword Book (${o.keywords.length})`, o.keywords.map(n => n.keyword + ': ' + n.body).join('\n\n'))}
    ${ver(`Finais (${it.endings.length})`, it.endings.map(f => `${f.titulo}\nCondição: ${f.condicao}\nRegras: ${f.regras || '(nenhuma)'}\nEpílogo: ${f.epilogo}\nDica: ${f.dica}`).join('\n\n'))}
    <div class="row"><button class="btn pri" data-cs-act="impNovo">✅ Criar projeto novo</button><button class="btn" data-cs-act="impAtual">Substituir o OOC atual</button><button class="btn" data-cs-act="impNo">✕ Descartar</button></div></div>`;
}
function mostrarImp() { const e = W('#cs-imp'); if (e) { e.innerHTML = impHTML(); if (e.innerHTML) e.scrollIntoView({ block: 'start' }); } }
async function aplicarImp(onde) {
  if (!imp || imp.aplicado || imp.proj !== P().id) return;
  if (onde === 'novo') {
    const p = novoProj(imp.tit); p.targetPlatform = 'ooc'; p.ooc = imp.ooc; S.projetos[p.id] = p; S.ativo = p.id; imp.proj = p.id;
  } else {
    if (!(await uiConfirm('Substituir todos os campos OOC deste projeto pelos da campanha? Dá para desfazer logo em seguida.', 'Substituir'))) return;
    imp.volta = P().ooc; P().ooc = imp.ooc;
  }
  imp.aplicado = true; oocIntro = null; persist(true); tab = 'perfil'; renderAll(); mostrarImp(); toast('Campanha importada para o OOC');
}
function desfazerImp() {
  if (!imp || imp.proj !== P().id || !imp.volta) return;
  P().ooc = imp.volta; imp = null; oocIntro = null; persist(true); renderTab(true); toast('Voltei aos campos anteriores');
}

/* ---- V4.17: revisão com IA pelo guia do Isekai Zero (nada é gravado sem aprovação) ---- */
let rev = null;   // { proj, antes, novo, diag, aplicado }
const CAMPOS_REV = [['plot', 'Prompt Plot'], ['guidelines', 'Prompt Guidelines'], ['reminder', 'AI Reminder'], ['opening', 'Opening']];
const retrato = p => JSON.stringify([p.plot, p.guidelines, p.reminder, p.opening, p.modulos]);
const SYS_REV = `Você é o revisor de storylines do Isekai Zero. Revise e otimize o projeto recebido seguindo o Guia Prático:
1. Use {{user}} para o protagonista no Plot e nas instruções; nunca "você" ou "o jogador" nas regras.
2. O Prompt Plot precisa de um conflito ou decisão imediata logo nas primeiras frases.
3. O Prompt Guidelines tem 5 a 6 regras numeradas ("1. ", "2. "...), com os títulos EM INGLÊS (Narrative Perspective & Tone, Player Agency is Sacred, Pacing & Structure, Core Dynamics, Agency and Consequences, Key Mechanic Guidelines) e o texto detalhado em português. Dentro de uma regra, use "→ " para sublinhas. A regra 5 deve proibir "plot armor".
4. O AI Reminder tem no máximo 2 frases curtas de alto impacto.
5. Todo módulo precisa de gatilho claro. Finais e arcos principais (core) dão direção sem forçar o jogador. Devolva TODOS os módulos recebidos, sem remover nenhum.
6. O Opening termina em um gancho de ação e nunca decide falas, pensamentos ou ações de {{user}}.
REGRAS: preserve nomes próprios, fatos, o mundo e o idioma do criador; não invente tramas novas; não resuma a ambientação a ponto de perder informação; personagens são adultos.
Responda SOMENTE JSON puro: {"diagnostico":["lista curta do que foi melhorado"],"plot":"","guidelines":"","reminder":"","opening":"","modulos":[{"tipo":"core|side|romance","nome":"","acontece":"","gatilho":""}]}`;
async function revisarIA(b) {
  const p = P();
  if (![p.plot, p.guidelines, p.opening].some(clean)) return toast('Preencha ou importe a storyline antes de revisar');
  if (b.disabled) return;
  b.disabled = true; const rot = b.textContent; b.textContent = '⏳ Revisando… (pode levar um minuto)';
  const antes = retrato(p);
  try {
    const user = JSON.stringify({ plot: p.plot, guidelines: p.guidelines, reminder: p.reminder, opening: p.opening,
      modulos: p.modulos.map(m => ({ tipo: m.tipo, nome: m.nome, acontece: m.acontece, gatilho: m.gatilho })),
      npcs: p.npcs.map(n => ({ nome: n.nome, papel: n.papel, personalidade: n.personalidade, contradicao: n.contradicao })) });
    const j = await textAI(SYS_REV, user, { json: true, temp: 0.4 }) || {};
    const novo = {};
    CAMPOS_REV.forEach(([k]) => { const v = typeof j[k] === 'string' ? clean(j[k]) : ''; if (v && v !== clean(p[k])) novo[k] = k === 'reminder' ? duasFrases(v) : v; });
    if (Array.isArray(j.modulos)) {
      const M = j.modulos.filter(m => m && typeof m === 'object' && (clean(m.nome) || clean(m.acontece))).map(m => ({ id: uid(), tipo: MOD_TIPOS.some(t => t[0] === m.tipo) ? m.tipo : 'side', nome: clean(m.nome).replace(/^M\d+\s*:\s*/i, ''), acontece: clean(m.acontece), gatilho: clean(m.gatilho) }));
      const chave = l => JSON.stringify(l.map(m => [m.tipo, m.nome, m.acontece, m.gatilho]));
      if (M.length && chave(M) !== chave(p.modulos)) novo.modulos = M;
    }
    rev = { proj: p.id, antes, novo, diag: (Array.isArray(j.diagnostico) ? j.diagnostico : []).map(x => clean(x)).filter(Boolean).slice(0, 12) };
    if (!Object.keys(novo).length && !rev.diag.length) { rev = null; uiAlert('A IA não devolveu nenhuma melhoria. Tente de novo.'); }
  } catch (e) { uiAlert('Não foi possível revisar: ' + ((e && e.message) || e)); }
  finally { b.disabled = false; b.textContent = rot; mostrarRev(); }
}
function revHTML() {
  const p = P(); if (!rev || rev.proj !== p.id) return '';
  if (rev.aplicado) return `<div class="card"><b>✅ Otimizações aplicadas.</b><div class="row"><button class="btn sm" data-cs-act="revUndo">↩️ Desfazer</button><button class="btn sm" data-cs-act="revNo">✕ Fechar</button></div></div>`;
  const n = rev.novo, avisos = [];
  CAMPOS_REV.forEach(([k, nome]) => { if (n[k] && clean(p[k]).length > 300 && n[k].length < clean(p[k]).length * 0.6 && k !== 'reminder') avisos.push(`${nome} ficou bem menor (${clean(p[k]).length} → ${n[k].length} caracteres). Leia antes de aplicar.`); });
  if (n.modulos && n.modulos.length < p.modulos.length) avisos.push(`Os módulos caem de ${p.modulos.length} para ${n.modulos.length}.`);
  if (n.plot && !USER_TAG.test(n.plot)) avisos.push('O novo Plot não usa {{user}}.');
  const ver = (t, c) => `<details><summary>Ver ${t}</summary><pre class="pre">${esc(c)}</pre></details>`;
  const corpo = CAMPOS_REV.map(([k, nome]) => n[k] ? ver('novo ' + nome, n[k]) : '').join('') + (n.modulos ? ver(`módulos (${n.modulos.length})`, textoModulos(n.modulos)) : '');
  return `<div class="card"><b>✨ Diagnóstico da IA</b>${rev.diag.map(d => `<div class="ck">• ${esc(d)}</div>`).join('')}${avisos.map(a => `<div class="ck">⚠️ ${esc(a)}</div>`).join('')}${corpo || '<p class="mut">Nenhum texto muda.</p>'}
    <div class="row">${corpo ? '<button class="btn pri" data-cs-act="revOk">✅ Aplicar Otimizações</button>' : ''}<button class="btn" data-cs-act="revNo">✕ Descartar</button></div></div>`;
}
function mostrarRev() { const e = W('#cs-rev'); if (e) { e.innerHTML = revHTML(); if (e.innerHTML) e.scrollIntoView({ block: 'start' }); } }
async function aplicarRev() {
  const p = P(); if (!rev || rev.proj !== p.id || rev.aplicado) return;
  if (retrato(p) !== rev.antes && !(await uiConfirm('Você editou a storyline depois de pedir a revisão. Aplicar mesmo assim substitui essas edições.', 'Aplicar'))) return;
  const volta = {}; Object.keys(rev.novo).forEach(k => { volta[k] = p[k]; p[k] = rev.novo[k]; });
  rev.volta = volta; rev.aplicado = true; persist(true); renderTab(true); toast('Otimizações aplicadas');
}
function desfazerRev() {
  const p = P(); if (!rev || rev.proj !== p.id || !rev.volta) return;
  Object.assign(p, rev.volta); rev = null; persist(true); renderTab(true); toast('Voltei ao texto anterior');
}
const textoModulos = L => L.map((m, i) => `M${i + 1}: ${m.nome}\n(${tipoNome(m.tipo)})\nO que acontece: ${m.acontece}\nGatilho: ${m.gatilho}`).join('\n\n');
function converterUser(campo) {
  const p = P(), pl = clean(p.player.nome);
  let nome = pl && !USER_TAG.test(pl) ? pl : '';
  if (!nome && typeof G !== 'undefined' && G && G.kind !== 'guide') nome = G.char.nome;
  const r = paraUser(getP(p, campo), nome);
  if (!r.n) return toast('Nada para converter neste campo');
  setP(p, campo, r.t); persist(true); renderTab(true); toast(`${r.n} substituição(ões) por {{user}}`);
}
const botoesCamada = k => `<div class="row"><button class="btn sm" data-cs-act="copyLayer" data-v="${k}">📋 Copiar</button><button class="btn sm" data-cs-act="toUser" data-v="${k}">🏷️ Converter nome/você → {{user}}</button></div>`;

const ACT = {
  tab: b => { tab = b.dataset.v; renderTab(); },
  baseRules: async () => { const p = P(); if (clean(p.guidelines) && !(await uiConfirm('Substituir as Guidelines atuais pelas regras-base?', 'Substituir'))) return; p.guidelines = REGRAS_BASE; persist(); renderTab(); },
  validate: () => { const e = W('#cs-check'); if (e) { e.innerHTML = ehOOC() ? validarOOC() : validar(); e.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } },
  addMod: () => { P().modulos.push({ id: uid(), tipo: 'core', nome: '', acontece: '', gatilho: '' }); persist(); renderTab(); },
  delMod: b => { P().modulos.splice(+b.dataset.i, 1); persist(); renderTab(); },
  upMod: b => mv(+b.dataset.i, -1), dnMod: b => mv(+b.dataset.i, 1),
  izCharCopy: async () => { if (!emCampanha()) return; const ok = await copyText(JSON.stringify(charJson(gameCharToCS(G.char, 'player')))); toast(ok ? 'JSON do Isekai Zero copiado' : 'Falha ao copiar'); },
  izCharSend: async () => { if (emCampanha()) await enviarChar(G.char); },
  izNpcCopy: async b => { if (!emCampanha()) return; const n = G.npcs.find(x => x.id === b.dataset.id); if (!n) return; const ok = await copyText(JSON.stringify(charJson(gameNpcToCS(n)))); toast(ok ? 'JSON do NPC copiado' : 'Falha ao copiar'); },
  izNpcSend: async b => { if (!emCampanha()) return; const n = G.npcs.find(x => x.id === b.dataset.id); if (n) await enviarNpc(n); },
  importHist: () => importarHistoria(),
  revIA: b => revisarIA(b), revOk: () => aplicarRev(), revUndo: () => desfazerRev(), revNo: () => { rev = null; mostrarRev(); },
  toUser: b => converterUser(b.dataset.v),
  copyLayer: async b => { const t = clean(P()[b.dataset.v]); if (!t) return toast('Campo vazio'); toast((await copyText(t)) ? 'Copiado ✓' : 'Falha ao copiar'); },
  copyMods: async () => { if (!P().modulos.length) return toast('Nenhum módulo ainda'); toast((await copyText(textoModulos(P().modulos))) ? 'Módulos copiados ✓' : 'Falha ao copiar'); },
  importCampanha: async () => { if (!emCampanha()) return; await enviarChar(G.char); for (const n of elencoJogo()) await enviarNpc(n); },
  addNpc: b => { P().npcs.push(novoChar(b.dataset.t)); persist(); renderTab(); },
  delNpc: async b => { if (await uiConfirm('Remover este personagem?', 'Remover')) { P().npcs.splice(+b.dataset.i, 1); persist(); renderTab(); } },
  calc: b => { const c = getP(P(), b.dataset.p), f = c.ficha; f.hp = 80 + (+f.atr.con || 0) * 4; f.mp = 30 + ((+f.atr.int || 0) + (+f.atr.wis || 0)) * 2; persist(); renderTab(); },
  copyJson: async b => { const ok = await copyText(JSON.stringify(charJson(getP(P(), b.dataset.p)), null, 2)); toast(ok ? 'Paste Schema JSON copiado' : 'Falha ao copiar'); },
  copyCast: async () => { const ok = await copyText(JSON.stringify(P().npcs.map(charFull), null, 2)); toast(ok ? 'Elenco copiado' : 'Falha ao copiar'); },
  cmdKit: () => { const o = P().ooc; CMD_KIT.forEach(n => { if (!o.cmdCatalogo.includes(n) && totalCmds(o) < LIM.comandos) o.cmdCatalogo.push(n); }); UI_CMD.meus = true; mudou(); },
  castFile: () => baixarElenco(P().player, P().npcs, P().nome),
  izFile: () => { if (!emCampanha()) return; baixarElenco(gameCharToCS(G.char, 'player'), elencoJogo().map(gameNpcToCS), G.char.nome); },
  copy: async b => { const ok = await copyText(OUT[b.dataset.v] || ''); toast(ok ? 'Copiado ✓' : 'Falha ao copiar'); },
  newProj: async () => { const n = await uiModal({ msg: 'Nome do novo projeto:', input: true, def: '', buttons: [{ t: 'Cancelar', v: false, cancel: 1 }, { t: 'Criar', v: true, pri: 1 }] }); if (!n || !String(n).trim()) return; const p = novoProj(String(n).trim()); p.targetPlatform = P().targetPlatform; S.projetos[p.id] = p; S.ativo = p.id; persist(true); tab = 'story'; renderAll(); },
  delProj: async () => { if (Object.keys(S.projetos).length < 2) return toast('Mantenha ao menos um projeto'); if (!(await uiConfirm(`Excluir o rascunho "${P().nome}" deste aparelho? (A pasta no celular não é apagada.)`, 'Excluir'))) return; delete S.projetos[S.ativo]; S.ativo = Object.keys(S.projetos)[0]; persist(true); renderAll(); },
  pickBase: async () => { try { const h = await getBase(true); if (h) toast('Pasta base: ' + h.name); } catch (e) { toast('Não foi possível acessar a pasta'); } refreshFsStatus(); },
  saveFolder: async () => { try { await salvarPasta(); } catch (e) { console.warn(e); await baixarMestre('Pasta bloqueada (' + ((e && e.message) || e) + ') — baixei o .json único.'); } refreshFsStatus(); },
  loadFolder: async () => { try { await listarProjetos(); } catch (e) { toast('Não foi possível ler a pasta'); } },
  openFolderProj: async b => { try { await abrirDaPasta(b.dataset.v); } catch (e) { uiAlert('Erro ao abrir: ' + ((e && e.message) || e)); } },
  dlMaster: () => baixarMestre(),
  openMaster: () => W('#cs-mastin').click(),
  linkImages: async () => { try { if (FS.ok() && !FS.base) await getBase(false); } catch (e) {} mostrarGaleria(); },
  addImages: () => W('#cs-imgin').click(),
  export: () => { renderExport(); openSheet('export'); },
  expDl: async () => { const r = await deliverFile(new Blob([OUT.export || ''], { type: 'text/plain;charset=utf-8' }), safeName(P().nome) + (ehOOC() ? '_ooc.txt' : '_comando_mcp.txt')); if (r !== 'cancelado') toast('⬇️ Arquivo gerado'); }
};
Object.assign(ACT, ACT_OOC);
function mv(i, d) { const L = P().modulos, j = i + d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; persist(); renderTab(); }

function bind() {
  document.addEventListener('click', e => {
    const m = e.target.closest('[data-mode]'); if (m) { setMode(m.dataset.mode); return; }
    const b = e.target.closest('[data-cs-act]'); if (b && ACT[b.dataset.csAct]) { Promise.resolve(ACT[b.dataset.csAct](b)).catch(err => { console.warn(err); toast('Erro: ' + ((err && err.message) || err)); }); }
  });
  document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.cmd) UI_CMD[d.dataset.cmd] = d.open; }, true);
  document.addEventListener('input', e => {
    const el = e.target; if (!el.dataset || !el.dataset.cs) return;
    if (el.dataset.titulo !== undefined && !e.isComposing) filtrarTitulo(el);
    let v = el.value; if (el.dataset.num !== undefined) v = v === '' ? '' : Number(v);
    if (el.dataset.bool !== undefined) v = v === 'true';
    setP(P(), el.dataset.cs, v); persist();
    if (el.dataset.count) { const m = el.nextElementSibling; if (m && m.classList.contains('meter')) m.innerHTML = contador(el.value, +el.dataset.count); }
    if (tab === 'story') meters();
    if (/^vis\./.test(el.dataset.cs)) renderVisOut();
    if (el.dataset.cs === 'nome') { const s = W('#sub'); if (s) s.textContent = '🛠️ Modo Creator · ' + v; }
  });
  const filtrarTitulo = el => { const v = limparTitulo(el.value); if (v !== el.value) { el.value = v; toast('Título: use só letras, números e espaços'); } };
  document.addEventListener('compositionend', e => { const el = e.target; if (el.dataset && el.dataset.titulo !== undefined) { filtrarTitulo(el); setP(P(), el.dataset.cs, el.value); persist(); } });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.titulo !== undefined) { filtrarTitulo(el); setP(P(), el.dataset.cs, el.value); persist(); }
    if (el.dataset && el.dataset.csOoc === 'intro') { oocIntro = el.value; renderTab(); }
    if (el.dataset && /^ooc\..*\.(raridade|ativa)$/.test(el.dataset.cs || '')) { if (el.dataset.bool !== undefined) setP(P(), el.dataset.cs, el.value === 'true'); else setP(P(), el.dataset.cs, el.value); mudou(); }
    if (el.dataset && el.dataset.csSel === 'proj') { S.ativo = el.value; persist(true); renderAll(); }
    if (el.dataset && el.dataset.csCat !== undefined) { const o = P().ooc, n = el.dataset.csCat; o.cmdCatalogo = o.cmdCatalogo.filter(x => x !== n); if (el.checked && totalCmds(o) < LIM.comandos) o.cmdCatalogo.push(n); mudou(); }
    if (el.id === 'cs-imgin' && el.files.length) { addImagens(el.files).catch(err => toast('Erro: ' + err.message)); el.value = ''; }
    if (el.id === 'cs-mastin' && el.files[0]) { el.files[0].text().then(t => importar(JSON.parse(t))).catch(err => uiAlert('Arquivo inválido: ' + err.message)); el.value = ''; }
    if (el.dataset && /^(npcs\.\d+\.tipo|vis\.charId)$/.test(el.dataset.cs || '') ) { if (tab === 'cast') renderTab(); }
  });
}

/* ---------------------------------------------------------------
   V4.20 — 🧭 GUIA DE IA EM CADA CAMPO DO CREATOR
   Conversa que PROPÕE, do jeito que os guias mandam (Guia Isekai Zero e limites do OOC).
   Nada é gravado sem o criador marcar os campos e tocar em Aplicar (com Desfazer).
   Cada painel é um "bloco": um conjunto de campos que a IA pode propor juntos (GK).
   --------------------------------------------------------------- */
{
  const s = document.createElement('style'); s.id = 'cs-guia-css';
  s.textContent = '.csg{margin-top:.7rem}.csg>details{border:1px solid var(--mut,#888);border-radius:.6rem;padding:.45rem .65rem;background:rgba(127,127,127,.07)}'
    + '.csg summary{cursor:pointer;font-weight:600}.csg-t{width:100%;box-sizing:border-box;min-height:7rem;max-height:40vh;field-sizing:content;font-size:1rem;margin-top:.4rem}'
    + '.csg-q{font-size:.8rem;opacity:.75;margin-top:.55rem;overflow-wrap:anywhere}'
    + '.csg-resp{margin-top:.3rem;padding:.7rem .8rem;border:2px solid var(--ok,#4a4);border-radius:.6rem;font-size:1rem;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;background:rgba(127,127,127,.08)}'
    + '.csg-prop{margin-top:.6rem;padding:.6rem;border:1px dashed var(--mut,#888);border-radius:.6rem}.csg-prop pre{white-space:pre-wrap;overflow-wrap:anywhere;margin:.25rem 0;max-height:none}'
    + '.csg-ant{opacity:.85}.csg .chk{display:flex;gap:.5rem;align-items:flex-start;margin:.5rem 0}.csg .chk>span{min-width:0;flex:1}';
  if (!document.getElementById('cs-guia-css')) document.head.appendChild(s);
}

const GU = {};   // chave -> { key, kind, s, open, txt, msgs[{q,a}], prop, undo, run, semId }
const fd = (k, path, nome, t, o) => Object.assign({ k, path, nome, t }, o || {});
const introDe = s => { const m = /^ooc\.intros\.(\d+)/.exec(s || ''); return m ? P().ooc.intros[+m[1]] || null : null; };
const GEN_RAP = [
  ['✨ Preencher / melhorar pelo guia', 'Preencha o que está vazio e melhore o que já escrevi seguindo o guia, preservando minhas ideias, nomes e fatos. Se faltar informação importante, pergunte antes de inventar.'],
  ['✅ Só conferir (sem mudar)', 'Confira estes campos contra o checklist do guia e diga, em poucas linhas, o que está certo e o que falta. Só proponha mudança se for um erro claro.']
];

const SYS_GUIA = [
  'Você é o 🧭 Guia do Modo Creator do Isekai Engine. Ajuda o criador a preencher UM bloco de campos da storyline conversando e propondo textos prontos, do jeito que o guia da plataforma manda. Você SÓ propõe: nada é gravado até o criador marcar e aplicar.',
  'COMO AGIR: (1) Se o criador deu uma ideia, transforme-a em campos prontos. (2) Se o campo já tem texto, preserve as ideias, nomes e fatos dele e melhore só a forma e o que o guia pede; nunca apague informação. (3) Se faltar algo essencial, faça no máximo 2 perguntas objetivas na "resposta" (pode propor o que for possível e perguntar o resto). (4) Se ele só pedir conferência, diga o que está certo e o que falta; proponha mudança apenas para erro claro.',
  'REGRAS GERAIS: idioma do criador (português do Brasil), salvo campos marcados em inglês; não invente tramas, personagens ou fatos que ele não pediu (se pedir "crie" ou "sugira", crie algo coerente com o contexto); seja direto e concreto, sem linguagem vaga (em vez de "o rei é um pouco tirano": "o rei é paranoico, cruel e executa conselheiros que trazem más notícias"); use {{user}} para o protagonista; nos textos de narração NUNCA decida falas, pensamentos, sentimentos ou ações de {{user}}; personagens SEMPRE adultos (18+); respeite os limites de cada campo sem cortar frases ao meio.',
  'FORMATO: responda SOMENTE JSON puro: {"resposta":"...","campos":{"chave":valor}}. "resposta": português, direta, até ~900 caracteres: o que você propôs e por quê (cite a regra do guia em poucas palavras) e as perguntas, se houver. "campos": só as chaves que devem MUDAR, com o valor final COMPLETO (nunca "...", "[mantém]" ou placeholders); números como número; listas de "uma por linha" como texto com \\n. Só conversa ou falta de informação: "campos":{}.'
].join('\n');
const SYS_GUIA_IZ = 'PLATAFORMA: ISEKAI ZERO. O sistema divide as instruções em 3 camadas: Prompt Plot (O QUÊ, peso baixo), Prompt Guidelines (O COMO, peso médio-alto) e AI Reminder (O PORQUÊ, 1-2 frases, peso altíssimo). Dicas oficiais: seja direto; comece com uma decisão, não com uma descrição; se o criador sabe o final, conte à IA (histórias com objetivo escrevem em direção a algo); formate com marcadores e títulos claros (blocos enormes de texto confundem a IA). Checklist final: {{user}} no lugar de "você"/"o jogador"; Plot com crise ou decisão imediata; 5 a 6 regras nas Guidelines; regra "Player Agency is Sacred" explícita; Reminder com no máximo 2 frases; módulos com gatilho; tom claro.';
const SYS_GUIA_OOC = 'PLATAFORMA: OOC (editor de Story). O site só aceita histórias adequadas para menores de 18: nada de conteúdo sexual, violência gráfica, crime ensinado ou glorificado, drogas ou abuso; conflito e perigo continuam, contados sem gore; romance só leve e entre adultos. Se o pedido do criador exigir algo fora disso, suavize e avise na "resposta". Os limites de caracteres do site são rígidos. Gênero e público-alvo são listas fechadas. As dicas do Guia Isekai Zero valem aqui também: seja direto, comece com uma decisão, nunca decida por {{user}}, sem plot armor.';

/* ---- blocos ---- */
const GK = {
  plot: {
    titulo: 'Prompt Plot (O QUÊ)', dica: 'O QUÊ, peso baixo: papel de {{user}} em 1 frase, conflito já na 2ª frase e regras do mundo com limite.',
    ph: 'Conte o mundo, quem é {{user}} e o conflito — ou peça para ajustar o que já escreveu.',
    regras: ['CAMPO: Prompt Plot = O QUÊ (mundo, personagens, conflito e o papel do jogador). Camada de peso baixo (contexto); até ~700 tokens (~2800 caracteres). Use títulos e marcadores, nunca blocos enormes.',
      'SITUAÇÃO INICIAL — (1) papel do jogador em uma frase simples com {{user}} (ex.: "{{user}} é um detetive psíquico em uma cidade noir."); (2) premissa e conflito imediato: já na 2ª frase coloque {{user}} em perigo ou diante de uma decisão, sem lição de história (ex.: "A cidade está sendo engolida por uma névoa que apaga memórias. {{user}} acorda em um beco sem lembranças, com um bilhete na mão: Não confie em ninguém.").',
      'MUNDO, MAGIA E SISTEMA — regras do mundo só se houver magia ou sistema; diretas e com limite (ex.: "Magia custa vitalidade. Cada feitiço envelhece o usuário em 1 ano. Não há exceções.").',
      'Se o criador já sabe o final, registre o destino. Tom, ritmo e comportamento da IA NÃO entram aqui (vão nas Guidelines) e o porquê vai no Reminder.'].join('\n'),
    campos: () => [fd('plot', 'plot', 'Prompt Plot', 'text', { max: 3000, desc: 'texto completo do Plot' })],
    av: fin => { const a = []; if (!USER_TAG.test(fin.plot)) a.push('O Plot proposto não usa {{user}}.'); if (tok(fin.plot) > 700) a.push(`Plot longo (~${tok(fin.plot)} tokens; ideal até 700).`); return a; }
  },
  gl: {
    titulo: 'Prompt Guidelines (O COMO)', dica: 'O COMO, peso médio-alto: 5 a 6 regras fortes (tom, Player Agency is Sacred, ritmo, dinâmica, consequências, mecânica).',
    ph: 'Diga o tom, o ritmo e como os personagens agem — ou peça para montar as 6 regras.',
    regras: ['CAMPO: Prompt Guidelines = O COMO (tom, ritmo e regras de comportamento da IA). Peso médio-alto. O guia oficial manda ter 5 a 6 regras fortes e claras.',
      'FORMATO (igual ao do app): regras numeradas "1. ", "2. "...; título da regra EM INGLÊS seguido de dois-pontos e quebra de linha, texto detalhado em PORTUGUÊS; use "→ " para sublinhas dentro de uma regra.',
      '1. Narrative Perspective & Tone (sempre): diga como escrever de forma explícita: 2ª pessoa ("Você vê..."), tom (sombrio / cômico / romântico / melancólico...) e estilo das descrições (viscerais / poéticas / diretas).',
      '2. Player Agency is Sacred (a mais importante): NUNCA controlar ações, pensamentos, diálogos, sentimentos ou decisões de {{user}}; apresentar escolhas, descrever consequências e reagir às decisões; o jogador define a própria personalidade; devolver a decisão a cada turno.',
      '3. Pacing & Structure: diga se a história é episódica, slow burn ou jornada linear; ofereça ganchos (rumores, convites, eventos estranhos) em vez de forçar uma trama; siga o interesse do jogador; use os módulos quando o gatilho ocorrer.',
      '4. Core Dynamics: comportamento concreto dos personagens-chave (ex.: "O vilão é paranoico, cruel e executa conselheiros que trazem más notícias"; "O interesse romântico é reservado, mas demonstra afeto em pequenos gestos"); NPCs têm objetivos próprios e agem mesmo fora de cena.',
      '5. Agency and Consequences: as escolhas de {{user}} têm consequências permanentes; PROIBIDO plot armor (se falhar, sofre as consequências); confiança precisa ser conquistada e erros precisam ser reparados.',
      '6. (opcional) Key Mechanic Guidelines: se houver status, magia ou crafting, o formato exato das mensagens de sistema (ex.: [SISTEMA: Habilidade X usada. Custo: Y. Efeito: Z.]).',
      'Mantenha as regras que o criador já escreveu (mescle-as nas regras certas) e não passe de 6. Módulos de cena NÃO entram aqui (têm aba própria).'].join('\n'),
    campos: () => [fd('guidelines', 'guidelines', 'Prompt Guidelines', 'text', { max: 5000, desc: 'as 5 a 6 regras numeradas, completas' })],
    av: fin => { const a = [], rc = countRules(fin.guidelines); if (rc < 5 || rc > 6) a.push(`Ficou com ${rc} regra(s) (ideal 5 a 6).`); if (!/player\s+agency\s+is\s+sacred/i.test(fin.guidelines)) a.push('Falta a regra "Player Agency is Sacred".'); if (!/plot\s+armor/i.test(fin.guidelines)) a.push('Falta proibir "plot armor".'); return a; }
  },
  rm: {
    titulo: 'AI Reminder (O PORQUÊ)', dica: 'A âncora, peso altíssimo: no máximo 2 frases curtas e críticas.',
    ph: 'O que a IA NÃO pode esquecer nesta história? Ou peça uma sugestão.',
    regras: ['CAMPO: AI Reminder = O PORQUÊ, a âncora (peso altíssimo). É anexado a cada mensagem. No MÁXIMO 2 frases curtas (limite rígido do app), só 1 ou 2 instruções críticas: lembretes demais deixam as respostas rígidas.',
      'Exemplos eficazes: "A agência de {{user}} é sagrada. Nunca escreva por ele." / "O tom é sombrio e melancólico. Nunca use humor leve." / "Siga o Prompt Guideline estritamente."',
      'Escolha o que mais importa para ESTA história (normalmente: agência do jogador + tom). Use o contexto (Plot e Guidelines) para decidir.'].join('\n'),
    campos: () => [fd('reminder', 'reminder', 'AI Reminder', 'text', { desc: 'no máximo 2 frases',
      san: v => { const t = duasFrases(v), orig = clean(v).replace(/\s*\n\s*/g, ' '); return { v: t, av: t !== orig ? ['cortei para 2 frases (limite do guia)'] : [] }; } })]
  },
  op: {
    titulo: 'Opening e ganchos', dica: 'Comece com uma decisão, não com uma descrição; termine num gancho de ação; ganchos de resposta curtos.',
    ph: 'Como a história começa? Ou peça para o guia escrever a abertura.',
    regras: ['CAMPO: Opening / Prologue = primeira mensagem da história, mais os ganchos de resposta iniciais.',
      'opening: comece com uma DECISÃO, não com uma descrição: a primeira cena deve ter uma escolha imediata; termine num gancho de ação; 2ª pessoa; NÃO escreva ações, falas, pensamentos nem sentimentos de {{user}}; concreto (sentidos e ação), sem despejo de exposição; coerente com o Plot e com o tom das Guidelines.',
      'hooks: 3 a 5 respostas iniciais curtas, uma por linha, variadas (ação, diálogo, cautela), que {{user}} poderia escolher (ex.: "Examinar o estranho amuleto").'].join('\n'),
    campos: () => [fd('opening', 'opening', 'Opening / Prologue', 'text', { max: 4000, desc: 'cena de abertura' }),
      fd('hooks', 'hooks', 'Ganchos de resposta iniciais', 'lines', { max: 800, desc: '3 a 5, uma por linha' })],
    av: fin => lines(fin.hooks).length < 2 ? ['Inclua ao menos 2 ganchos de resposta.'] : []
  },
  mod: {
    titulo: 'Módulo de cena', dica: 'Cena curta com gatilho claro: core (trama), side (mundo) ou romance (vínculo). A IA oferece, não força.',
    ph: 'Que cena você imagina e quando ela entra? Ou peça para o guia propor.',
    regras: ['CAMPO: Módulo de cena = cena curta com gatilho que a IA insere conforme as ações do jogador. A IA oferece ganchos para o módulo, mas não o força.',
      'tipo: core (jornada principal), side (worldbuilding e side quests, que não afetam a trama principal) ou romance (cenas específicas de cada interesse romântico/vínculo).',
      'nome: curto, SEM numeração (o app coloca M1, M2...). acontece: descrição curta da cena (2 a 4 frases). gatilho: o que precisa acontecer para o módulo ser ativado, claro e verificável (ex.: "Início da história."; "Quando {{user}} chegar ao porto e falar com a capitã").',
      'Exemplo: M1: O Encontro com o Funcionário — O que acontece: {{user}} vai a uma reunião com um funcionário público, que explica o programa. Gatilho: Início da história.'].join('\n'),
    campos: s => [fd('tipo', s + '.tipo', 'Tipo', 'enum', { opts: MOD_TIPOS.map(x => x[0]), desc: 'core | side | romance' }),
      fd('nome', s + '.nome', 'Nome do módulo', 'line', { max: 70, san: v => ({ v: v.replace(/^M\d+\s*:\s*/i, '') }) }),
      fd('acontece', s + '.acontece', 'O que acontece', 'text', { max: 800 }),
      fd('gatilho', s + '.gatilho', 'Gatilho (Trigger)', 'text', { max: 400 })],
    av: fin => clean(fin.gatilho) ? [] : ['O módulo ficou sem gatilho.']
  },
  char: {
    titulo: 'Personagem', dica: 'Direto e concreto, adulto (18+), com contradição interna e falas que mostram a voz.',
    ph: 'Descreva a ideia do personagem — ou peça para completar o que falta.',
    regras: ['CAMPO: ficha de personagem (jogador {{user}} ou NPC). Seja direto e concreto: em vez de "um pouco tirano", "paranoico, cruel e executa conselheiros que trazem más notícias". Personagem SEMPRE adulto (18+): idade 18 ou mais e aparência de adulto; a plataforma recusa personagens que pareçam menores.',
      'papel: função na história em poucas palavras. personalidade: comportamentos observáveis, não adjetivos soltos. contradicao: um conflito interno que gera drama (ex.: protege os fracos, mas despreza a própria fraqueza). falas: 3 frases de exemplo, uma por linha, que mostram a voz. aparencia: descrição física concreta em português. visual_en: tags em INGLÊS separadas por vírgula, das mais importantes às menos (cabelo, olhos, rosto, corpo, roupa, traços marcantes); sem nomes de personagens ou marcas.',
      'No jogador, o nome é sempre {{user}} (não é um campo seu); descreva só o que o criador definir, sem decidir nada pelo jogador.'].join('\n'),
    campos: s => [].concat(s === 'player' ? [] : [fd('nome', s + '.nome', 'Nome', 'line', { max: 60 })], [
      fd('idade', s + '.idade', 'Idade (18+)', 'line', { desc: 'número inteiro, 18 ou mais', san: v => { const n = parseInt(v, 10); return n >= 18 && n < 10000 ? { v: String(n) } : { drop: 'o guia só trabalha com personagens adultos (18+); ignorei a idade' }; } }),
      fd('genero', s + '.genero', 'Gênero', 'enum', { opts: ['f', 'm', 'o'], desc: 'f = feminino, m = masculino, o = outro' }),
      fd('papel', s + '.papel', 'Papel', 'line', { max: 80 }),
      fd('aparencia', s + '.aparencia', 'Aparência (PT)', 'text', { max: 500 }),
      fd('visual_en', s + '.visual_en', 'Visual EN', 'text', { max: 700, desc: 'em INGLÊS' }),
      fd('personalidade', s + '.personalidade', 'Personalidade', 'text', { max: 600 }),
      fd('contradicao', s + '.contradicao', 'Contradição interna', 'text', { max: 400 }),
      fd('falas', s + '.falas', 'Exemplos de fala', 'lines', { max: 900, desc: '3 falas, uma por linha' })])
  },
  ficha: {
    titulo: 'Ficha / Stat Schema', dica: 'Números coerentes com a classe (HP = 80+CON×4, MP = 30+(INT+WIS)×2) e linhas no formato do Paste Schema.',
    ph: 'Que tipo de personagem é? Ou peça para montar a ficha, o inventário ou as habilidades.',
    regras: ['CAMPO: ficha de RPG no formato Stat Schema do Isekai Zero (LVL, HP, MP, STR, DEX, CON, INT, WIS, CHA, ATK, AC).',
      'Padrões do app: HP base = 80 + CON×4; MP base = 30 + (INT+WIS)×2; AC = 10 + modificador de DEX; ATK ≈ 10 + bônus. Atributos entre 8 e 20 na maioria dos casos (10 = mediano), coerentes com a classe e a raça; nível 1 começa equilibrado. Ao mudar CON, INT ou WIS, recalcule HP/MP pela fórmula.',
      'inventario: uma linha por item: nome | quantidade | equipado s/n | descrição (use \\n para quebra de linha dentro da descrição). Ex.: Katana de Aço-Sombra | 1 | s | Ataque +2 (DEX)',
      'habilidades: uma por linha: nome | tipo (Ativa ou Passiva) | descrição, com custo, alcance e limite claros.',
      'regras: regras da ficha (campo custom), uma por linha, curtas (ex.: "Todo XP ganho é dobrado"; "Sempre que o jogador digitar Janela de status, exiba a ficha completa").'].join('\n'),
    campos: s => { const f = s + '.ficha.', fmt = (n, tx) => v => { const L = lines(v), ruim = L.filter(l => l.split('|').length < n); return { v: L.join('\n'), av: ruim.length ? [`${ruim.length} linha(s) fora do formato "${tx}"`] : [] }; };
      return [fd('nivel', f + 'nivel', 'Nível (LVL)', 'num', { lo: 1, hi: 99 }), fd('classe', f + 'classe', 'Classe', 'line', { max: 40 }), fd('raca', f + 'raca', 'Raça', 'line', { max: 40 }),
        fd('hp', f + 'hp', 'HP base', 'num', { lo: 1, hi: 99999 }), fd('mp', f + 'mp', 'MP base', 'num', { lo: 0, hi: 99999 }), fd('atk', f + 'atk', 'ATK base', 'num', { lo: 0, hi: 999 }), fd('ac', f + 'ac', 'AC', 'num', { lo: 0, hi: 40 })]
        .concat(ATR.map(([k, ab]) => fd('atr_' + k, f + 'atr.' + k, ab + ' base', 'num', { lo: 1, hi: 30 })),
          [fd('inventario', f + 'inventario', 'Inventário', 'lines', { max: 2500, san: fmt(4, 'nome | quantidade | equipado s/n | descrição') }),
            fd('habilidades', f + 'habilidades', 'Habilidades', 'lines', { max: 2500, san: fmt(3, 'nome | tipo | descrição') }),
            fd('regras', f + 'regras', 'Regras da ficha (custom)', 'lines', { max: 1500 })]); }
  },
  vis: {
    titulo: 'Visual e Áudio', dica: 'Tudo em inglês, curto e seguro para todos os públicos: cena, clima, gênero musical, instrumentos, movimento.',
    ph: 'Qual o clima da história? Ou peça sugestões de cenário, trilha e movimento.',
    regras: ['CAMPO: Estúdio Visual & Áudio (gera os prompts de imagem, música e vídeo loop do personagem escolhido). Tudo em INGLÊS, curto, em frases/tags separadas por vírgula; conteúdo seguro para todos os públicos (SFW); personagem adulto.',
      'cena: cenário (ex.: ruined temple at dusk). clima: emoção da trilha (melancholic, mysterious). musica: gênero (orchestral fantasy ambient). instr: instrumentos (solo piano, soft strings, harp). bpm: andamento de 40 a 240. movimento: movimento sutil do loop (hair and cloak sway in the wind, drifting embers). estilo: anime | semi | paint. enquad: full | waist | bust.',
      'Baseie-se no tom da história e no personagem em edição (veja o contexto).'].join('\n'),
    campos: () => [fd('estilo', 'vis.estilo', 'Estilo', 'enum', { opts: ['anime', 'semi', 'paint'], desc: 'anime | semi | paint' }), fd('enquad', 'vis.enquad', 'Enquadramento', 'enum', { opts: ['full', 'waist', 'bust'], desc: 'full | waist | bust' }),
      fd('cena', 'vis.cena', 'Cenário (EN)', 'line', { max: 160 }), fd('clima', 'vis.clima', 'Clima da trilha (EN)', 'line', { max: 120 }), fd('musica', 'vis.musica', 'Gênero musical (EN)', 'line', { max: 120 }),
      fd('instr', 'vis.instr', 'Instrumentos (EN)', 'line', { max: 160 }), fd('bpm', 'vis.bpm', 'BPM', 'num', { lo: 40, hi: 240 }), fd('movimento', 'vis.movimento', 'Movimento do vídeo (EN)', 'line', { max: 220 })]
  },
  /* ---------- OOC ---------- */
  operfil: {
    titulo: 'Perfil e Publicação', dica: 'Título 2-50 sem símbolos, intro de 1 linha (50), descrição pública (2000) sem spoilers, gênero, público e até 10 hashtags.',
    ph: 'Sobre o que é a história? Ou peça título, descrição e hashtags.',
    regras: ['CAMPOS DE VITRINE da história no OOC (o jogador vê antes de começar). Nada daqui é enviado à IA da história.',
      'titulo: 2 a 50 caracteres, SÓ letras, números e espaços (sem emojis nem símbolos). linha: introdução de UMA linha, até 50 caracteres, que dá vontade de jogar. descricao: até 2000 caracteres, pública, atraente, sem revelar os finais. genero e publico: listas fechadas do site. hashtags: até 10, sem o caractere #, separadas por espaço (ex.: fantasia isekai magia).',
      'Comece pela decisão ou pelo conflito, não pela descrição do mundo; seja direto.'].join('\n'),
    campos: () => [fd('titulo', 'ooc.titulo', 'Título', 'line', { max: LIM.tit, san: v => { const t = limparTitulo(v).replace(/ {2,}/g, ' ').trim(); return t.length < LIM.titMin ? { drop: 'título inválido; ignorei' } : { v: t, av: t !== clean(v) ? ['tirei emojis/símbolos (só letras, números e espaços)'] : [] }; } }),
      fd('linha', 'ooc.linha', 'Introdução de 1 linha', 'line', { max: LIM.linha }), fd('descricao', 'ooc.descricao', 'Descrição detalhada (pública)', 'text', { max: LIM.desc }),
      fd('genero', 'ooc.genero', 'Gênero', 'enum', { opts: OOC_GENEROS }), fd('publico', 'ooc.publico', 'Público-alvo', 'enum', { opts: OOC_PUBLICOS }),
      fd('hashtags', 'ooc.hashtags', 'Hashtags', 'line', { desc: 'até 10, separadas por espaço, sem #', san: v => { const a = tagsDe(v); return { v: a.slice(0, LIM.hashtags).map(t => '#' + t).join(' '), av: a.length > LIM.hashtags ? [`ficaram só ${LIM.hashtags} hashtags`] : [] }; } })]
  },
  odet: {
    titulo: 'Story Details', dica: 'Tudo o que a IA precisa saber (até 8000): papel e conflito, mundo, personagens e 5-6 regras de narração.',
    ph: 'Conte o universo e os personagens — ou peça para estruturar o que já escreveu.',
    regras: ['CAMPO: Story Details (até 8000 caracteres) = tudo o que a IA da história precisa saber: universo, personagens (aparência, personalidade, tom de voz), cenário, missão, conflitos E as regras de narração. No OOC não há Plot/Guidelines/Reminder separados: estruture num só texto, com títulos e marcadores (blocos enormes confundem a IA), seguindo o guia do Isekai Zero:',
      '1) Papel e situação: {{user}} em uma frase + conflito ou decisão imediata já na 2ª frase. 2) Mundo e regras do mundo (se houver magia/sistema, diretas e com limite). 3) Personagens-chave com comportamento concreto (objetivos próprios, agem fora de cena). 4) Regras de narração, 5 a 6 e fortes: 2ª pessoa e tom explícito; Player Agency is Sacred (NUNCA falar, pensar, sentir ou decidir por {{user}}); ritmo e ganchos sem forçar a trama; consequências permanentes e sem plot armor; mecânicas com o formato exato das mensagens de sistema. 5) Se o criador sabe o final, conte o destino da história.',
      'O que já está no Keyword Book, nos Stats ou nos Finais não precisa ser repetido em detalhe.'].join('\n'),
    campos: () => [fd('detalhes', 'ooc.detalhes', 'Story Details', 'text', { max: LIM.prompt })],
    av: fin => { const a = []; if (clean(fin.detalhes) && !USER_TAG.test(fin.detalhes)) a.push('O texto proposto não usa {{user}}.'); if (clean(fin.detalhes) && !/player\s+agency|agência/i.test(fin.detalhes)) a.push('Não vi a regra de agência do jogador (Player Agency is Sacred).'); return a; }
  },
  oex: {
    titulo: 'Plot Example', dica: 'Troca curta (jogador → resposta) que mostra o tom e o formato; a resposta nunca age por {{user}}.',
    ph: 'Que tipo de cena serve de exemplo? Ou peça para o guia escrever.',
    regras: ['CAMPO: Plot Example = exemplo de diálogo que ensina a IA o tom e o formato da história (até 3 por história). usuario: o que {{user}} diz ou faz (curto). resposta: como a história responde: 2ª pessoa, tom da história, concreta, termina devolvendo a decisão ao jogador, NUNCA fala, pensa ou decide por {{user}}. Curto (poucas frases).'].join('\n'),
    campos: s => [fd('usuario', s + '.usuario', 'Fala do jogador', 'text', { max: 600 }), fd('resposta', s + '.resposta', 'Resposta da história', 'text', { max: 1500 })]
  },
  ointro: {
    titulo: 'Cenário inicial', dica: 'Prólogo (2000) que termina num gancho e não decide nada por {{user}}; 3 sugestões de resposta curtas (400).',
    ph: 'Como este início começa? Ou peça o prólogo e as sugestões.',
    regras: ['CAMPO: cenário inicial (Intro) do OOC. nome: até 25 caracteres, único entre os cenários. prologo: até 2000 caracteres, texto de abertura que COMEÇA com uma decisão e TERMINA num gancho de ação; 2ª pessoa; use *ações* entre asteriscos; nunca decide falas, pensamentos ou ações de {{user}}. situacao (Opening Scene, opcional): até 2000 caracteres, a situação inicial em que {{user}} se encontra. playGuide: dicas para o jogador (só ele vê; a IA não lê). sug1 a sug3: sugestões de resposta, até 400 caracteres cada, curtas e variadas (ação, diálogo, cautela), que {{user}} poderia escolher.'].join('\n'),
    campos: s => { const me = getP(P(), s); return [
      fd('nome', s + '.nome', 'Nome do cenário', 'line', { max: LIM.introNome, san: v => P().ooc.intros.some(x => x !== me && clean(x.nome).toLowerCase() === v.toLowerCase()) ? { drop: 'já existe um cenário com esse nome; ignorei' } : { v } }),
      fd('prologo', s + '.prologo', 'Prólogo', 'text', { max: LIM.cena }), fd('situacao', s + '.situacao', 'Opening Scene', 'text', { max: LIM.cena }),
      fd('playGuide', s + '.playGuide', 'Play Guide (só o jogador vê)', 'text', { max: 1500 })]
      .concat([0, 1, 2].map(k => fd('sug' + (k + 1), `${s}.sugestoes.${k}`, 'Sugestão de resposta ' + (k + 1), 'text', { max: LIM.sugTxt }))); }
  },
  ostat: {
    titulo: 'Stat', dica: 'Nome (20), min/max/default, unidade (6), descrição (1000) e até 4 faixas de nível (nome 20, prompt 200).',
    ph: 'O que este stat mede? Ou peça a descrição e as faixas de nível.',
    regras: ['CAMPO: Stat do OOC (barra que a IA acompanha). nome: até 20 caracteres. min, max e def (default): inteiros entre -99999 e 99999, min < max e def dentro do intervalo. unidade: até 6 caracteres (pts, %). icone e cor: o site exige os dois e a escolha é feita lá; sugira o NOME do ícone e da cor em poucas palavras. regra (Stat Description, até 1000 caracteres, OBRIGATÓRIA): diga QUANDO sobe e QUANDO desce, com valores (ex.: "Se {{user}} for atingido, diminui de 8 a 12").',
      'niveis (até 4 faixas, opcional): lista de {"levelName":"até 20 caracteres","min":número,"max":número,"levelPrompt":"até 200 caracteres: como a IA deve agir nesta faixa"}; min e max dentro do intervalo do stat, sem sobrepor faixas. Devolva a lista COMPLETA de faixas desejada.'].join('\n'),
    campos: s => [fd('nome', s + '.nome', 'Nome', 'line', { max: LIM.statNome }),
      fd('min', s + '.min', 'Mínimo', 'num', { lo: -LIM.num, hi: LIM.num }), fd('max', s + '.max', 'Máximo', 'num', { lo: -LIM.num, hi: LIM.num }), fd('def', s + '.def', 'Default', 'num', { lo: -LIM.num, hi: LIM.num }),
      fd('unidade', s + '.unidade', 'Unidade', 'line', { max: LIM.unit }), fd('icone', s + '.icone', 'Ícone (anotação)', 'line', { max: 40 }), fd('cor', s + '.cor', 'Cor (anotação)', 'line', { max: 30 }),
      fd('regra', s + '.regra', 'Stat Description', 'text', { max: LIM.statDesc }), fd('niveis', s + '.niveis', 'Faixas de nível (Stat Levels)', 'niveis', { desc: 'lista de até 4 objetos' })],
    pos: (vals, avs, cur, gerais) => {
      if (!['min', 'max', 'def', 'niveis'].some(k => k in vals)) return;
      const x = statDe(Object.assign({}, cur, vals));
      ['min', 'max', 'def'].forEach(k => {
        if (k in vals) { if (x[k] !== vals[k]) (avs[k] = avs[k] || []).push('ajustei para manter mín. < máx. e o default dentro do intervalo'); vals[k] = x[k]; }
        else if (x[k] !== Number(cur[k])) { vals[k] = x[k]; avs[k] = ['ajustei para manter o intervalo coerente']; }
      });
      if ('niveis' in vals) { if (vals.niveis.length !== x.niveis.length) gerais.push(`Faixas de nível: ${vals.niveis.length} recebidas, ${x.niveis.length} válidas (nome e limites dentro do stat, máx. ${LIM.niveis}).`); vals.niveis = x.niveis; }
    }
  },
  okw: {
    titulo: 'Keyword Note', dica: 'Nota curta que a IA lembra quando a keyword aparece; só 3 notas ativas por vez.',
    ph: 'Sobre quem ou o quê é esta nota? Ou peça para escrever.',
    regras: ['CAMPO: nota do Keyword Book do OOC. keyword: a palavra ou nome que dispara a nota (curta, como aparece no texto). body: a informação que a IA lembra quando a keyword aparece: factual, direta e concreta (quem é, o que quer, o que sabe, como age), em até ~600 caracteres. Só 3 notas ativas funcionam ao mesmo tempo; então cada nota tem que valer a pena.'].join('\n'),
    campos: s => [fd('keyword', s + '.keyword', 'Keyword', 'line', { max: 60 }), fd('body', s + '.body', 'Body', 'text', { desc: 'até ~600 caracteres' })]
  },
  ocmd: {
    titulo: 'Slash Command', dica: 'Nome sem barra e sem espaços (20), descrição (60) e Prompt Body (800) com a instrução que a IA recebe.',
    ph: 'O que o jogador deve poder pedir com este comando?',
    regras: ['CAMPO: Slash Command próprio do OOC (atalho que o jogador chama com "/"). nome: até 20 caracteres, sem barra e sem espaços. desc: até 60 caracteres, o que o comando faz (o jogador vê). corpo (Prompt Body): até 800 caracteres, a instrução que a IA recebe quando o comando é usado: direta, com formato de saída; NUNCA fala, pensa ou decide por {{user}}.'].join('\n'),
    campos: s => [fd('nome', s + '.nome', 'Nome', 'line', { san: v => { const n = nomeCmd(v).slice(0, LIM.cmdNome); return n ? { v: n } : { drop: 'nome inválido; ignorei' }; } }),
      fd('desc', s + '.desc', 'Descrição', 'line', { max: LIM.cmdDesc }), fd('corpo', s + '.corpo', 'Prompt Body', 'text', { max: LIM.cmdCorpo })],
    av: fin => { const o = P().ooc, n = nomeCmd(fin.nome).toLowerCase(); return n && o.cmdCatalogo.some(x => x.toLowerCase() === n) ? [`/${nomeCmd(fin.nome)} já está marcado no catálogo.`] : []; }
  },
  ofinal: {
    titulo: 'Final', dica: 'Título (40), raridade dentro do limite, turnos ≥ 10, regras de stat válidas, prompt (1000), epílogo (2000), dica (40).',
    ph: 'Que final é este e o que precisa acontecer para ele chegar?',
    regras: ['CAMPO: Final (Ending) de um cenário do OOC. titulo: até 40 caracteres. raridade: N, R, SR ou SSR (N e R livres; SR e SSR têm limite conforme o total de finais, veja o campo). turnos_min: 10 ou mais (o site confere a cada 5 turnos e entrega só o primeiro final cujas condições forem cumpridas). regras: até 7 linhas de regra de stat no formato "Nome do stat >= 80" (sinais: = > >= < <= !=), SÓ com stats deste cenário (veja o contexto); opcional. condicao (Prompt): até 1000 caracteres, o que precisa ter acontecido na história para este final (situação narrativa concreta, sem decidir por {{user}}). epilogo (opcional): até 2000 caracteres, o texto do final em 2ª pessoa, que serve de exemplo para a IA. dica: até 40 caracteres, pista para o jogador sem entregar o final.'].join('\n'),
    campos: s => {
      const it = introDe(s), me = getP(P(), s), L = it ? it.endings : [], lim = limRaridade(L.length), stats = it ? it.stats : [];
      return [fd('titulo', s + '.titulo', 'Título do final', 'line', { max: LIM.finalTit }),
        fd('raridade', s + '.raridade', 'Raridade', 'enum', { opts: RARIDADES, desc: `com ${L.length} final(is): no máximo ${lim.SR} SR e ${lim.SSR} SSR neste cenário`, chk: r => (r in lim && r !== me.raridade && L.filter(f => f !== me && f.raridade === r).length >= lim[r]) ? `já existem ${lim[r]} final(is) ${r} (limite para ${L.length} finais)` : '' }),
        fd('turnos_min', s + '.turnos_min', 'Turnos mínimos', 'num', { lo: LIM.turnos, hi: 9999 }),
        fd('regras', s + '.regras', 'Regras de stat', 'lines', { desc: 'uma por linha, ex.: Afinidade >= 80', san: v => {
          const ok = [], ruim = [];
          lines(v).forEach(l => { const m = String(l).trim().match(/^(.+?)\s*(>=|<=|!=|≥|≤|≠|=|>|<)\s*(-?\d+)$/), st = m && stats.find(x => clean(x.nome).toLowerCase() === m[1].trim().toLowerCase());
            if (st) ok.push(`${st.nome} ${({ '≥': '>=', '≤': '<=', '≠': '!=' })[m[2]] || m[2]} ${m[3]}`); else ruim.push(l); });
          if (!ok.length) return { drop: 'nenhuma regra válida (use stats deste cenário); ignorei' };
          return { v: ok.slice(0, LIM.regras).join('\n'), av: ruim.length ? [`tirei ${ruim.length} regra(s) inválida(s): ${ruim.join('; ')}`] : [] }; } }),
        fd('condicao', s + '.condicao', 'Prompt (condições do final)', 'text', { max: LIM.condicao }), fd('epilogo', s + '.epilogo', 'Epílogo', 'text', { max: LIM.epilogo }), fd('dica', s + '.dica', 'Dica para o jogador', 'line', { max: LIM.dica })];
    },
    av: fin => clean(fin.condicao) ? [] : ['O final ficou sem Prompt (condições).']
  }
};

/* ---- núcleo ---- */
const fmtV = (t, v) => { if (t === 'niveis') return (v || []).map(n => `${n.levelName} (${n.min === '' ? '…' : n.min} a ${n.max === '' ? '…' : n.max}): ${n.levelPrompt}`).join('\n') || '(nenhuma)'; const s = String(v == null ? '' : v); return clean(s) ? s : '(vazio)'; };
const niv = a => JSON.stringify((Array.isArray(a) ? a : []).map(n => [n.levelName, n.min, n.max, n.levelPrompt]));
const nz = v => v === '' || v == null;
const igual = (f, a, b) => f.t === 'num' ? (nz(a) && nz(b)) || (!nz(a) && !nz(b) && Number(a) === Number(b)) : f.t === 'niveis' ? niv(a) === niv(b) : clean(a) === clean(b);
const specCampo = f => `- "${f.k}" → ${f.nome} (${({ text: 'texto', line: 'uma linha', lines: 'uma por linha', num: `número inteiro de ${f.lo} a ${f.hi}`, enum: 'um de: ' + (f.opts || []).join(' | '), niveis: 'lista de objetos' })[f.t]}${f.max && f.t !== 'num' ? `, máx. ${f.max} caracteres` : ''})${f.desc ? ': ' + f.desc : ''}`;

function saneia(f, v) {
  const av = []; let r;
  if (f.t === 'num') {
    const n = Number(v); if (v === '' || v == null || typeof v === 'boolean' || !Number.isFinite(n)) return { drop: 'valor não numérico; ignorei' };
    r = Math.round(n); const lo = f.lo, hi = f.hi;
    if (r < lo || r > hi) { r = Math.max(lo, Math.min(hi, r)); av.push(`ajustei para ${r} (limite ${lo} a ${hi})`); }
  } else if (f.t === 'enum') {
    const s = String(v == null ? '' : v).trim(), o = f.opts.find(x => x.toLowerCase() === s.toLowerCase());
    if (!o) return { drop: `"${s}" não está na lista (${f.opts.join(', ')}); ignorei` };
    const why = f.chk ? f.chk(o) : ''; if (why) return { drop: why + '; ignorei' };
    r = o;
  } else if (f.t === 'niveis') {
    if (!Array.isArray(v)) return { drop: 'formato inválido; ignorei' }; r = v;
  } else {
    let t = Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n') : (typeof v === 'string' ? v : (typeof v === 'number' ? String(v) : ''));
    t = clean(t); if (!t) return null;
    if (f.t === 'line') t = t.replace(/\s*\n\s*/g, ' ');
    if (f.t === 'lines') t = t.split('\n').map(x => x.trim()).filter(Boolean).join('\n');
    r = t;
  }
  if (f.san) { const x = f.san(r); if (x.drop) return x; r = x.v; (x.av || []).forEach(a => av.push(a)); }
  if (typeof r === 'string' && f.max && r.length > f.max) { const n = r.length; r = f.t === 'line' ? r.slice(0, f.max).trim() : aparar(r, f.max); av.push(`cortei de ${n} para ${f.max} caracteres`); }
  return { v: r, av };
}

function guiaMontar(st, j) {
  const K = GK[st.kind], defs = K.campos(st.s), cur = {}, raw = (j && j.campos && typeof j.campos === 'object' && !Array.isArray(j.campos)) ? j.campos : {};
  defs.forEach(f => { cur[f.k] = getP(P(), f.path); });
  const vals = {}, avs = {}, gerais = [];
  defs.forEach(f => {
    if (!(f.k in raw)) return;
    const r = saneia(f, raw[f.k]); if (!r) return;
    if (r.drop) { gerais.push(`${f.nome}: ${r.drop}`); return; }
    vals[f.k] = r.v; avs[f.k] = r.av || [];
  });
  if (K.pos) K.pos(vals, avs, cur, gerais);
  const itens = [];
  defs.forEach(f => { if (!(f.k in vals) || igual(f, cur[f.k], vals[f.k])) return; itens.push({ k: f.k, nome: f.nome, t: f.t, de: cur[f.k], para: vals[f.k], av: avs[f.k] || [] }); });
  const fin = Object.assign({}, cur); itens.forEach(it => { fin[it.k] = it.para; });
  const extra = itens.length && K.av ? K.av(fin, cur) : [];
  return { proj: P().id, itens, gerais: gerais.concat(extra), sel: {} };
}

function ctxGuia(st, defs) {
  const p = P(), omit = new Set(defs.map(f => f.path)), pega = (path, n) => omit.has(path) ? undefined : (aparar(getP(p, path) || '', n) || undefined);
  const quem = c => c ? { nome: c.nome, idade: c.idade, papel: c.papel, aparencia: curto(c.aparencia, 160), personalidade: curto(c.personalidade, 160) } : undefined;
  if (!ehOOC()) {
    const c = { plataforma: 'Isekai Zero', projeto: p.nome, plot: pega('plot', 1600), guidelines: pega('guidelines', 1000), reminder: pega('reminder', 300), opening: pega('opening', 600),
      protagonista: { papel: p.player.papel, classe: p.player.ficha.classe, raca: p.player.ficha.raca },
      elenco: p.npcs.filter(n => clean(n.nome)).slice(0, 12).map(n => ({ nome: n.nome, papel: n.papel, personalidade: curto(n.personalidade, 100) })),
      modulos: p.modulos.slice(0, 20).map(m => ({ tipo: m.tipo, nome: m.nome })) };
    if (st.kind === 'ficha') c.personagem_em_edicao = quem(getP(p, st.s));
    if (st.kind === 'vis') c.personagem_em_edicao = quem(charForVis());
    return c;
  }
  const o = p.ooc, it = introDe(st.s) || o.intros[0];
  return { plataforma: 'OOC', projeto: p.nome, titulo: pega('ooc.titulo', 80), linha: pega('ooc.linha', 80), genero: o.genero, publico: o.publico, descricao: pega('ooc.descricao', 700), detalhes: pega('ooc.detalhes', 2200),
    cenarios: o.intros.map(nomeIntro), cenario_em_foco: { nome: nomeIntro(it, o.intros.indexOf(it)), prologo: aparar(it.prologo || '', 500) },
    stats_do_cenario: it.stats.map(s => ({ nome: s.nome, min: s.min, max: s.max, def: s.def, regra: curto(s.regra, 120) })), finais_do_cenario: it.endings.map(f => ({ titulo: f.titulo, raridade: f.raridade })),
    keywords: o.keywords.slice(0, 15).map(n => n.keyword), comandos: o.comandos.map(c => c.nome) };
}
const sysGuia = (st, defs) => SYS_GUIA + '\n' + (ehOOC() ? SYS_GUIA_OOC : SYS_GUIA_IZ) + '\n\nBLOCO EM EDIÇÃO: ' + GK[st.kind].titulo + '\n' + GK[st.kind].regras + '\n\nCAMPOS QUE VOCÊ PODE PROPOR (use exatamente estas chaves):\n' + defs.map(specCampo).join('\n');

/* ---- estado e painel ---- */
function gst(kind, s) {
  s = s || '';
  const o = s ? getP(P(), s) : null, id = (o && o.id) || s || '', key = P().id + '|' + kind + '|' + id;
  const st = GU[key] || (GU[key] = { key, kind, s, open: false, txt: '', msgs: [], prop: null, undo: null, run: false, semId: !(o && o.id) });
  st.s = s; return st;
}
function guia(kind, s) {
  try { const st = gst(kind, s); return `<div class="csg" data-gk="${esc(st.key)}">${guiaInner(st)}</div>`; }
  catch (e) { console.warn('guia', e); return ''; }
}
const guiaRaiz = st => Array.from($$('.csg')).find(e => e.dataset.gk === st.key) || null;
function guiaRender(st) { const r = guiaRaiz(st); if (r) r.innerHTML = guiaInner(st); }
function guiaRola(st) { const r = guiaRaiz(st), e = r && r.querySelector('.csg-resp'); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
function guiaLimpar(prefixo) { Object.keys(GU).forEach(k => { const st = GU[k]; if (st.semId && st.s && (st.s === prefixo || st.s.startsWith(prefixo + '.'))) delete GU[k]; }); }
function guiaInner(st) {
  const K = GK[st.kind], key = esc(st.key), rap = GEN_RAP.concat(K.extra || []), ult = st.msgs[st.msgs.length - 1], ant = st.msgs.slice(0, -1), bt = st.run ? 'disabled' : '';
  return `<details data-gd="${key}" ${st.open ? 'open' : ''}><summary>🧭 Guia de IA · ${esc(K.titulo)}</summary>
    <p class="hint">${esc(K.dica)}</p>
    <div class="row">${rap.map((q, i) => `<button class="btn sm" data-cs-act="guiaRapido" data-gk="${key}" data-i="${i}" ${bt}>${esc(q[0])}</button>`).join('')}</div>
    <textarea class="csg-t" rows="5" data-gu-txt="${key}" placeholder="${esc(K.ph)}">${esc(st.txt)}</textarea>
    <div class="row"><button class="btn sm pri" style="width:100%" data-cs-act="guiaEnviar" data-gk="${key}" ${bt}>${st.run ? '⏳ O guia está pensando…' : '🧭 Perguntar ao guia'}</button></div>
    ${ant.length ? `<details class="csg-ant"><summary>Conversa anterior (${ant.length})</summary>${ant.map(m => `<div class="csg-q">Você: ${esc(m.q)}</div><div class="csg-q" style="white-space:pre-wrap">Guia: ${esc(m.a)}</div>`).join('')}</details>` : ''}
    ${ult ? `<div class="csg-q">Você: ${esc(curto(ult.q, 300))}</div><div class="csg-resp">${esc(ult.a)}</div>` : ''}
    ${propHTML(st)}</details>`;
}
function propHTML(st) {
  const key = esc(st.key), pr = st.prop;
  if (!pr) return st.undo ? `<div class="csg-prop"><b>✅ Aplicado.</b> <button class="btn sm" data-cs-act="guiaDesfazer" data-gk="${key}">↩️ Desfazer</button></div>` : '';
  const show = (t, v) => { const s = fmtV(t, v); return s.length > 1200 ? s.slice(0, 1200) + '… (o texto completo será aplicado)' : s; };
  return `<div class="csg-prop"><b>📝 Proposta do guia</b>${pr.itens.length ? '<p class="hint">Marque o que quer aplicar. Nada muda antes de você tocar em Aplicar.</p>' : ''}
    ${pr.gerais.map(a => `<div class="ck warn">⚠️ ${esc(a)}</div>`).join('')}
    ${pr.itens.map(it => `<label class="chk lti"><input type="checkbox" data-gu-ck="${key}" data-k="${esc(it.k)}" ${pr.sel[it.k] === false ? '' : 'checked'}> <span><b>${esc(it.nome)}</b>${it.av.map(a => `<div class="ck warn">⚠️ ${esc(a)}</div>`).join('')}<pre class="pre">${esc(show(it.t, it.para))}</pre><details><summary>Ver como estava</summary><pre class="pre">${esc(show(it.t, it.de))}</pre></details></span></label>`).join('')}
    <div class="row">${pr.itens.length ? `<button class="btn pri" data-cs-act="guiaAplicar" data-gk="${key}">✅ Aplicar marcados</button>` : ''}<button class="btn" data-cs-act="guiaDescartar" data-gk="${key}">✕ ${pr.itens.length ? 'Descartar' : 'Fechar'}</button></div></div>`;
}

/* ---- ações ---- */
async function guiaEnviar(key, pedido, rotulo) {
  const st = GU[key]; if (!st || st.run) return;
  const K = GK[st.kind]; pedido = clean(pedido == null ? st.txt : pedido);
  if (!pedido) return toast('Escreva o que você quer ou toque numa sugestão');
  let defs; try { defs = K.campos(st.s); } catch (e) { return toast('Item não encontrado'); }
  st.run = true; st.open = true; guiaRender(st);
  try {
    const user = JSON.stringify({ pedido, campos_atuais: Object.fromEntries(defs.map(f => [f.k, getP(P(), f.path)])), contexto: ctxGuia(st, defs),
      conversa_anterior: st.msgs.slice(-6).map(m => ({ criador: aparar(m.q, 500), guia: aparar(m.a, 700) })) });
    const j = await textAI(sysGuia(st, defs), user, { json: true, temp: 0.5 }) || {};
    const resp = clean(typeof j.resposta === 'string' ? j.resposta : '').slice(0, 2500), prop = guiaMontar(st, j);
    if (!resp && !prop.itens.length && !prop.gerais.length) uiAlert('O guia não respondeu. Tente de novo.');
    else { st.msgs.push({ q: rotulo || pedido, a: resp || 'Preparei uma proposta abaixo.' }); st.prop = prop.itens.length || prop.gerais.length ? prop : null; st.undo = null; st.txt = ''; }
  } catch (e) { uiAlert('Não foi possível falar com o guia: ' + ((e && e.message) || e)); }
  finally { st.run = false; guiaRender(st); guiaRola(st); }
}
async function guiaAplicar(key) {
  const st = GU[key]; if (!st || !st.prop) return;
  const pr = st.prop, K = GK[st.kind];
  if (pr.proj !== P().id) { st.prop = null; return guiaRender(st); }
  let defs; try { defs = K.campos(st.s); } catch (e) { return toast('Item não encontrado'); }
  const sel = pr.itens.filter(it => pr.sel[it.k] !== false).map(it => ({ it, f: defs.find(f => f.k === it.k) })).filter(x => x.f);
  if (!sel.length) return toast('Marque ao menos um campo');
  if (sel.some(({ it, f }) => !igual(f, getP(P(), f.path), it.de)) && !(await uiConfirm('Você editou estes campos depois da proposta. Aplicar substitui essas edições.', 'Aplicar'))) return;
  const cl = v => JSON.parse(JSON.stringify(v == null ? '' : v)), undo = { proj: P().id, itens: [] };
  sel.forEach(({ it, f }) => { undo.itens.push({ k: it.k, de: cl(getP(P(), f.path)) }); setP(P(), f.path, cl(it.para)); });
  st.undo = undo; st.prop = null; persist(true); renderTab(true); toast(`${sel.length} campo(s) aplicado(s)`);
}
function guiaDesfazer(key) {
  const st = GU[key]; if (!st || !st.undo || st.undo.proj !== P().id) return;
  let defs; try { defs = GK[st.kind].campos(st.s); } catch (e) { return toast('Item não encontrado'); }
  st.undo.itens.forEach(u => { const f = defs.find(x => x.k === u.k); if (f) setP(P(), f.path, JSON.parse(JSON.stringify(u.de))); });
  st.undo = null; persist(true); renderTab(true); toast('Voltei ao texto anterior');
}
const ACT_GUIA = {
  guiaEnviar: b => guiaEnviar(b.dataset.gk),
  guiaRapido: b => { const st = GU[b.dataset.gk]; if (!st) return; const q = GEN_RAP.concat(GK[st.kind].extra || [])[+b.dataset.i]; if (q) return guiaEnviar(st.key, q[1], q[0]); },
  guiaAplicar: b => guiaAplicar(b.dataset.gk),
  guiaDescartar: b => { const st = GU[b.dataset.gk]; if (st) { st.prop = null; guiaRender(st); } },
  guiaDesfazer: b => guiaDesfazer(b.dataset.gk)
};
Object.assign(ACT, ACT_GUIA);
document.addEventListener('input', e => { const el = e.target; if (el.dataset && el.dataset.guTxt !== undefined) { const st = GU[el.dataset.guTxt]; if (st) st.txt = el.value; } });
document.addEventListener('change', e => { const el = e.target; if (el.dataset && el.dataset.guCk !== undefined) { const st = GU[el.dataset.guCk]; if (st && st.prop) st.prop.sel[el.dataset.k] = el.checked; } });
document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.gd !== undefined) { const st = GU[d.dataset.gd]; if (st) st.open = d.open; } }, true);

/* ---------------------------------------------------------------
   8. BOOT
   --------------------------------------------------------------- */
loadS(); S.projetos = Object.fromEntries(Object.entries(S.projetos).map(([k, v]) => [k, normalizar(v)]));
bind();
let m0 = 'game'; try { m0 = localStorage.getItem(LS_MODE) === 'creator' ? 'creator' : 'game'; } catch (e) {}
setMode(m0);
window.CreatorStudio = { setMode, compilarMCP, compilarOOC, validar, validarOOC, charJson, charFull };
})();
