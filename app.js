/* Isekai Engine v4.2.3 — app.js (Modo Jogo). Motores de imagem: image-router.js · Modo Creator: creator-studio.js */
'use strict';
/* ================= UTIL ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const clip=(s,n)=>{s=String(s||'');return s.length>n?'…'+s.slice(-n):s};
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
const sameName=(a,b)=>{a=norm(a);b=norm(b);return !!a&&!!b&&(a===b||(a.length>=3&&b.length>=3&&(a.includes(b)||b.includes(a))))};
const trimNome=s=>String(s==null?'':s).replace(/\s+/g,' ').trim();
/* tira espaços e caracteres invisíveis colados pelo teclado do celular */
const cleanKey=s=>String(s==null?'':s).trim().replace(/[\s​-‏‪-‮⁠﻿]/g,'');
const clean=t=>String(t||'').replace(/\*\*([\s\S]+?)\*\*/g,'$1').replace(/\*([^*\n]+?)\*/g,'$1').replace(/\*/g,'');
let toastT;function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,2600)}
function setBusy(t){const b=$('#busybar');b.hidden=!t;b.textContent=t||''}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}a.remove();return ok}}
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Falha ao carregar '+src));document.head.appendChild(s)})}
const withTimeoutP=(p,ms,msg)=>{let t;return Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(new Error(msg||'timeout')),ms)})]).finally(()=>clearTimeout(t))};

/* ===== FORMATADOR: esc() primeiro, depois operadores, sem asteriscos crus ===== */
function formatarTextoNarrativo(t){return esc(t).split('\n').map(fmtLinha).join('<br>')}
function fmtLinha(line){
  const parts=line.split(/(\*\*|\*|&quot;|«|»)/),cnt={},last={};
  parts.forEach((p,i)=>{if(p==='**'||p==='*'||p==='&quot;'){cnt[p]=(cnt[p]||0)+1;last[p]=i}});
  let b=0,it=0,f=0,tl=0,out='';
  const emit=x=>{if(!x)return;const c=[];if(b)c.push('ob');if(it)c.push('oi');if(f)c.push('of');if(tl)c.push('ot');out+=c.length?`<span class="${c.join(' ')}">${x}</span>`:x};
  parts.forEach((p,i)=>{
    if(p==='**'||p==='*'){if(cnt[p]%2&&i===last[p])return;if(p==='**')b^=1;else it^=1;return}   /* marcador sem par: some */
    if(p==='&quot;'){if(cnt[p]%2&&i===last[p]){emit(p);return}if(!f){f=1;emit(p)}else{emit(p);f=0}return}
    if(p==='«'){tl=1;emit(p);return}
    if(p==='»'){emit(p);tl=0;return}
    emit(p);
  });
  return out;
}
const fmt=formatarTextoNarrativo;

/* ===== pilha de overlays + botão Voltar do Android (history.pushState / popstate) ===== */
const OV=[];let SKIP=0;
function ovOpen(id){OV.push(id);try{history.pushState({ov:id},'')}catch(e){}}
function ovClose(id,viaUser){const i=OV.lastIndexOf(id);if(i>=0)OV.splice(i,1);if(viaUser){try{if(history.state&&history.state.ov===id){SKIP++;history.back()}}catch(e){}}}
window.addEventListener('popstate',()=>{
  if(SKIP>0){SKIP--;return}
  const id=OV.pop();if(!id)return;
  if(id==='modal'){if(modalRes)modalRes.cancel()}
  else if(id==='viewer')$('#viewer').hidden=true;
  else if(id==='endcard')$('#endcard').hidden=true;
  else{const e=$('#sh-'+id);if(e)e.classList.remove('open');if(id==='set')checkKey();if(id==='char')UI.draft=null}
});

/* ===== modais customizados (substituem alert/confirm/prompt) ===== */
let modalRes=null;
function uiModal({msg,input=false,def='',buttons}){
  return new Promise(res=>{
    const M=$('#modal'),ti=$('#min'),bx=$('#mbtn');
    $('#mmsg').textContent=msg;ti.hidden=!input;ti.value=def;bx.innerHTML='';
    const cancelV=(buttons.find(b=>b.cancel)||{v:false}).v;
    const done=v=>{if(!modalRes)return;modalRes=null;M.hidden=true;ovClose('modal',true);res(v)};
    buttons.forEach(b=>{const e=document.createElement('button');e.textContent=b.t;if(b.pri)e.className='pri';e.onclick=()=>done(input&&b.v===true?ti.value:b.v);bx.appendChild(e)});
    modalRes={cancel:()=>{if(!modalRes)return;modalRes=null;M.hidden=true;res(cancelV)}};
    M.hidden=false;ovOpen('modal');
    if(input)setTimeout(()=>ti.focus(),60);
  });
}
const uiAlert=m=>uiModal({msg:m,buttons:[{t:'OK',v:true,pri:1,cancel:1}]});
const uiConfirm=(m,ok)=>uiModal({msg:m,buttons:[{t:'Cancelar',v:false,cancel:1},{t:ok||'Continuar',v:true,pri:1}]});
const uiPrompt=(m,d)=>uiModal({msg:m,input:true,def:d||'',buttons:[{t:'Cancelar',v:null,cancel:1},{t:'OK',v:true,pri:1}]});
const uiChoice=(m,labels)=>uiModal({msg:m,buttons:labels.map((t,i)=>({t,v:i,pri:i===labels.length-2,cancel:i===labels.length-1}))});

/* ================= V3.4 · MODELO DE DADOS ================= */
const ATRS=['forca','agilidade','vigor','inteligencia','foco','carisma'];
const MODK=['hp_max','mp_max',...ATRS];
const ATR_INFO={
  forca:['FOR','Força','Golpes corpo a corpo, armas pesadas, carregar, arrombar e empurrar.'],
  agilidade:['AGI','Agilidade','Esquiva, furtividade, pontaria, reflexos e iniciativa.'],
  vigor:['VIG','Vigor','Resistência, fôlego e venenos. Define o HP: 80 + (VIG × 4).'],
  inteligencia:['INT','Inteligência','Magia estudada, tecnologia, análise e conhecimento. Soma no MP.'],
  foco:['FOC','Foco','Percepção, concentração, vontade e controle de energia. Soma no MP.'],
  carisma:['CAR','Carisma','Persuasão, liderança, intimidação, presença e pactos.']
};
const ATR_LBL=k=>k==='hp_max'?'HP máx':k==='mp_max'?'MP máx':ATR_INFO[k][0];
const PB_COST={8:0,9:1,10:2,11:3,12:4,13:5,14:7,15:9},PB_POOL=27;
/* ordem: FOR, AGI, VIG, INT, FOC, CAR — todos somam 27 pontos */
const PRESETS={
 'Clássicos':{'Guerreiro':[15,13,14,8,12,10],'Bárbaro':[15,13,15,8,10,10],'Ladino':[10,15,13,13,12,10],'Patrulheiro':[11,15,13,10,14,9],'Mago':[8,12,13,15,14,10],'Feiticeiro':[8,13,14,10,12,15],'Bruxo':[8,13,14,12,10,15],'Clérigo':[13,10,14,10,15,10],'Druida':[9,12,14,12,15,10],'Bardo':[8,14,12,12,11,15],'Monge':[10,15,13,9,15,9]},
 'Híbridos & Especializações':{'Assassino':[10,15,12,12,14,9],'Artífice':[10,13,13,15,12,10],'Lâmina Arcana':[10,14,13,14,12,10],'Paladino':[14,10,14,8,12,14],'Mestre Espadachim':[13,15,13,9,14,8],'Necromante':[8,12,13,15,13,12],'Estrategista':[9,10,12,15,12,14]}
};
const modD=v=>Math.floor((v-10)/2);
const sinal=v=>(v>=0?'+':'')+v;
const int=(v,d=0)=>{const n=parseInt(v);return isNaN(n)?d:n};
const hashId=(p,s)=>{let h=5381;for(const ch of norm(s))h=((h<<5)+h+ch.charCodeAt(0))|0;return p+(h>>>0).toString(36)};
const atrsDe=a=>{const o={};ATRS.forEach((k,i)=>o[k]=a[i]);return o};
const custoPB=a=>ATRS.reduce((s,k)=>s+(PB_COST[a[k]]!==undefined?PB_COST[a[k]]:(a[k]>15?9+(a[k]-15)*2:0)),0);
const dentroPB=a=>ATRS.every(k=>a[k]>=8&&a[k]<=15);
const recursosBase=a=>({hp:80+a.vigor*4,mp:30+(a.inteligencia+a.foco)*2});
function normalizeHab(h){
  if(typeof h==='string')h={nome:h};
  if(!h||!String(h.nome||'').trim())return null;
  const o={nome:String(h.nome).replace(/\*/g,'').trim(),tipo:/passiv/i.test(h.tipo||'')?'Passiva':'Ativa',custo_mp:Math.max(0,int(h.custo_mp)),descricao:String(h.descricao||'')};
  if(h.nivel_minimo!==undefined)o.nivel_minimo=Math.max(1,int(h.nivel_minimo,1));
  if(h.classe)o.classe=String(h.classe);
  if(h.livre)o.livre=true;
  return o;
}
const normHabs=a=>(Array.isArray(a)?a:[]).map(normalizeHab).filter(Boolean);
function normalizeItem(i){
  if(typeof i==='string')i={nome:i};
  if(!i||!String(i.nome||'').trim())return null;
  const m={},src=i.modificadores||{};
  MODK.forEach(k=>m[k]=clamp(int(src[k]),-999,999));
  const nome=trimNome(i.nome);
  return {id:String(i.id||hashId('i_',nome)),nome,descricao:String(i.descricao||''),equipado:i.equipado===true,modificadores:m,habilidades:normHabs(i.habilidades)};
}
const newChar=()=>{const a=atrsDe([10,10,10,10,10,10]),r=recursosBase(a);return {nome:'',descricao_pt:'',visual_en:'',atributos_base:a,hp:r.hp,hp_max:r.hp,mp:r.mp,mp_max:r.mp,xp:0,nivel:1,habilidades:[],inventario:[],retrato:'',classe:'',modo_isekai:false,auto_recursos:true,stats:{}}};
/* aceita personagem de qualquer versão (V3.1–V3.4) e devolve o formato atual */
function normalizeChar(raw){
  raw=raw||{};const d=newChar(),c=Object.assign({},d,raw);
  const novo=!!raw.atributos_base,old=raw.atr||{},map={forca:'FOR',agilidade:'DES',vigor:'CON',inteligencia:'INT',foco:'SAB',carisma:'CAR'};
  const a={};ATRS.forEach(k=>a[k]=clamp(int(novo?raw.atributos_base[k]:old[map[k]],10),1,99));
  c.atributos_base=a;
  c.nome=trimNome(c.nome);c.stats=Object.assign({},raw.stats);c.descricao_pt=String(c.descricao_pt||'');c.visual_en=String(raw.visual_en||raw.visual||'');
  c.nivel=Math.max(1,int(c.nivel,1));c.xp=Math.max(0,int(c.xp));
  c.hp_max=Math.max(1,int(raw.hp_max,d.hp_max));c.mp_max=Math.max(0,int(raw.mp_max,d.mp_max));
  c.hp=Math.max(0,int(raw.hp,c.hp_max));c.mp=Math.max(0,int(raw.mp,c.mp_max));
  if(!novo&&raw.hp_max!==undefined)c.auto_recursos=false;
  c.habilidades=normHabs(raw.habilidades);
  const inv=(Array.isArray(raw.inventario)?raw.inventario:[]).map(normalizeItem).filter(Boolean);
  (Array.isArray(raw.itens)?raw.itens:[]).forEach(s=>{const it=normalizeItem(String(s));if(it&&!inv.some(x=>norm(x.nome)===norm(it.nome)))inv.push(it)});
  c.inventario=inv;
  delete c.atr;delete c.visual;delete c.itens;
  return c;
}
function normalizeNpc(n){
  n=n||{};const nome=trimNome(n.nome)||'Sem nome';
  /* ficha de RPG (V4.0): NPCs salvos em versões antigas ganham nível 1, atributos 10, sem habilidades/itens */
  const a={};ATRS.forEach(k=>a[k]=clamp(int(n.atributos_base&&n.atributos_base[k],10),1,99));
  const nivel=Math.max(1,int(n.nivel,1)),auto=n.auto_recursos!==undefined?!!n.auto_recursos:(n.hp_max===undefined&&n.mp_max===undefined);
  const rb=recursosBase(a),hp_max=Math.max(1,int(n.hp_max,rb.hp+(nivel-1)*10)),mp_max=Math.max(0,int(n.mp_max,rb.mp+(nivel-1)*5));
  return {id:String(n.id||hashId('n_',nome)),nome,papel:String(n.papel||''),personalidade:String(n.personalidade||''),motivacao_ou_trauma:String(n.motivacao_ou_trauma||''),estado_emocional:String(n.estado_emocional||''),afinidade:clamp(int(n.afinidade),-100,100),
    descricao_pt:String(n.descricao_pt||''),visual_en:String(n.visual_en||n.visual||''),falas:Array.isArray(n.falas)?n.falas.filter(Boolean).join('\n'):String(n.falas||''),presente_na_cena:!!(n.presente_na_cena!==undefined?n.presente_na_cena:n.presente),travado:!!n.travado,manual:!!n.manual,retrato:String(n.retrato||''),
    nivel,classe:String(n.classe||''),modo_isekai:!!n.modo_isekai,auto_recursos:auto,atributos_base:a,hp_max,mp_max,hp:Math.max(0,int(n.hp,hp_max)),mp:Math.max(0,int(n.mp,mp_max)),
    stats:Object.assign({},n.stats),habilidades:normHabs(n.habilidades),inventario:(Array.isArray(n.inventario)?n.inventario:[]).map(normalizeItem).filter(Boolean)};
}
function calcularStatusTotais(p){
  const t={mods:{}};MODK.forEach(k=>t.mods[k]=0);
  (p.inventario||[]).filter(i=>i.equipado===true).forEach(i=>MODK.forEach(k=>t.mods[k]+=int(i.modificadores&&i.modificadores[k])));
  ATRS.forEach(k=>t[k]=int(p.atributos_base&&p.atributos_base[k],10)+t.mods[k]);
  t.hp_max=Math.max(1,int(p.hp_max)+t.mods.hp_max);t.mp_max=Math.max(0,int(p.mp_max)+t.mods.mp_max);
  return t;
}
const bloqueada=(h,c)=>!c.modo_isekai&&!h.livre&&(h.nivel_minimo||1)>c.nivel;
function habilidadesDisponiveis(c){
  const out=c.habilidades.filter(h=>!bloqueada(h,c)).map(h=>Object.assign({origem:h.classe||'Própria'},h));
  c.inventario.filter(i=>i.equipado).forEach(i=>i.habilidades.forEach(h=>out.push(Object.assign({},h,{origem:i.nome}))));
  return out;
}

/* ================= V3.4 · CATÁLOGO (6 por classe: Nvl 1,1,3,5,8,12) ================= */
const CAT_RAW={
'Guerreiro':'Golpe Poderoso|4|Ataque pesado que rompe guardas.;Postura Defensiva|3|Reduz o dano recebido até seu próximo ataque.;Investida|6|Avança e derruba o alvo no impacto.;Ataque Giratório|10|Atinge todos os inimigos ao redor.;Segundo Fôlego|14|Recupera parte do HP e do ânimo em combate.;Golpe do Campeão|24|Golpe decisivo devastador contra o inimigo mais forte.',
'Bárbaro':'Fúria|5|Aumenta força e resistência, reduzindo o raciocínio fino.;Golpe Selvagem|4|Ataque brutal e imprudente com dano alto.;Grito de Guerra|6|Intimida inimigos e inflama aliados.;Pele de Ferro|10|Ignora boa parte do dano físico por instantes.;Terremoto|16|Golpe no chão que derruba e fragmenta o terreno.;Avatar da Ira|26|Transforma-se em força imparável por uma batalha.',
'Ladino':'Ataque Furtivo|4|Dano enorme contra alvo distraído.;Passos Silenciosos|3|Move-se sem ruído e some nas sombras.;Truque Sujo|5|Cega, derruba ou desarma o oponente.;Esquiva Impossível|9|Evita um ataque que seria certeiro.;Mestre das Fechaduras|8|Abre trancas e desarma armadilhas complexas.;Golpe das Sombras|22|Surge atrás do alvo e desfere um ataque letal.',
'Patrulheiro':'Tiro Certeiro|4|Disparo preciso em ponto vulnerável.;Rastrear|2|Lê pegadas e sinais para encontrar a presa.;Companheiro Animal|10|Convoca uma fera aliada para lutar e explorar.;Chuva de Flechas|12|Salva de projéteis sobre uma área.;Armadilha do Caçador|12|Prende e fere quem cruzar o ponto marcado.;Flecha do Horizonte|24|Disparo perfurante de alcance extremo.',
'Mago':'Projétil Arcano|5|Dardos de energia que não erram o alvo.;Escudo Arcano|6|Barreira que absorve um ataque.;Bola de Fogo|14|Explosão de chamas em área.;Teleporte Curto|12|Desloca-se instantaneamente a um ponto visível.;Prisão de Gelo|18|Congela e imobiliza um inimigo poderoso.;Meteoro|35|Invoca uma rocha flamejante de destruição massiva.',
'Feiticeiro':'Rajada Caótica|5|Energia bruta de elemento instável.;Sangue Arcano|3|Intensifica o próximo feitiço com poder inato.;Asas de Energia|10|Voo temporário sustentado por magia.;Relâmpago em Cadeia|15|Raio que salta entre vários alvos.;Metamagia Gêmea|18|Duplica um feitiço em dois alvos.;Supernova|36|Liberação total do poder do sangue.',
'Bruxo':'Rajada Mística|4|Feixe sombrio concedido pelo patrono.;Maldição|5|Marca o alvo, que passa a sofrer mais.;Pacto da Lâmina|8|Materializa uma arma sombria.;Tentáculos do Vazio|14|Agarram e esmagam inimigos em área.;Dreno de Alma|16|Rouba vitalidade e restaura o próprio HP.;Avatar do Patrono|32|Canaliza a entidade do pacto no próprio corpo.',
'Clérigo':'Curar Ferimentos|6|Restaura HP de um alvo.;Chama Sagrada|4|Luz que fere criaturas malignas.;Bênção|8|Fortalece ataques e vontade de aliados.;Expulsar Mortos-Vivos|12|Afugenta ou destrói profanados.;Santuário|18|Zona protegida que cura e repele.;Milagre|38|Intervenção divina de efeito extraordinário.',
'Druida':'Raízes Aprisionantes|5|Plantas prendem o inimigo.;Falar com Animais|2|Conversa com criaturas da natureza.;Forma Selvagem|12|Transforma-se em um animal.;Cura da Floresta|14|Regenera aliados ao longo do tempo.;Fúria da Tempestade|20|Ventos e raios sob seu comando.;Guardião Ancestral|34|Assume a forma de um colosso da natureza.',
'Bardo':'Canção Inspiradora|4|Melhora o próximo feito de um aliado.;Palavras Cortantes|3|Zombaria que abala o inimigo.;Encantar|8|Torna o alvo amistoso e sugestionável.;Balada Curativa|12|Melodia que restaura o grupo.;Dissonância|16|Onda sonora que atordoa em área.;Sinfonia do Destino|30|Canção que muda o rumo de uma batalha.',
'Monge':'Rajada de Golpes|4|Sequência veloz de ataques desarmados.;Defletir Projétil|3|Apara ou devolve um disparo.;Passo do Vento|6|Corre por paredes e salta grandes distâncias.;Golpe Atordoante|10|Atinge pontos vitais e paralisa.;Corpo Sereno|14|Purifica venenos e recupera HP.;Palma Vibrante|28|Toque que libera um impacto interno devastador.',
'Assassino':'Lâmina Envenenada|4|Arma aplica veneno progressivo.;Marca da Morte|3|Estuda o alvo e revela pontos fracos.;Véu de Fumaça|8|Cortina que permite sumir ou reposicionar.;Disfarce Perfeito|10|Assume outra identidade de forma convincente.;Execução|18|Finaliza um alvo gravemente ferido.;Mil Cortes|28|Série quase invisível de golpes letais.',
'Artífice':'Torreta Improvisada|8|Monta um autômato que atira.;Reparo Rápido|4|Conserta equipamentos ou constructos.;Infundir Arma|8|Carrega uma arma com efeito elemental.;Granada Alquímica|12|Explosivo de efeito variável em área.;Exoarmadura|20|Veste uma armadura mecânica reforçada.;Obra-Prima: Golem|34|Ativa um colosso construído por você.',
'Lâmina Arcana':'Corte Rúnico|5|Golpe de lâmina carregado de magia.;Aparar Feitiço|6|Rebate ou dissipa magia com a arma.;Passo Relâmpago|9|Teleporta-se atacando no trajeto.;Arma Elemental|12|Envolve a lâmina em fogo, gelo ou raio.;Crescente Arcana|18|Onda cortante de longo alcance.;Mil Runas|32|Espadas espectrais atacam em conjunto.',
'Paladino':'Golpe Divino|6|Ataque imbuído de luz sagrada.;Imposição das Mãos|6|Cura pelo toque.;Aura de Coragem|8|Aliados resistem ao medo.;Escudo da Fé|10|Protege a si ou outro com luz.;Julgamento|18|Pilar de luz contra um culpado.;Arcanjo Vingador|34|Asas de luz e poder sagrado pleno.',
'Mestre Espadachim':'Saque Instantâneo|4|Corte antes que o inimigo reaja.;Contra-Ataque|4|Apara e devolve o golpe.;Corte Duplo|7|Dois golpes no tempo de um.;Lâmina de Vento|11|Corte que viaja pelo ar.;Olhar do Mestre|12|Lê e antecipa o estilo do adversário.;Corte Absoluto|30|Um único golpe capaz de partir quase tudo.',
'Necromante':'Toque Sepulcral|5|Energia da morte que apodrece a carne.;Erguer Esqueleto|8|Reanima ossos como servo.;Falar com os Mortos|6|Interroga restos mortais.;Armadura de Ossos|12|Proteção formada por ossos orbitais.;Explosão de Cadáver|18|Detona um corpo causando dano em área.;Legião Profana|36|Levanta um exército de mortos.',
'Estrategista':'Analisar Fraqueza|3|Revela vulnerabilidades do alvo.;Ordem Tática|4|Aliado age com vantagem imediata.;Armadilha Calculada|8|Transforma o cenário contra o inimigo.;Prever Movimento|10|Antecipa e neutraliza a próxima ação inimiga.;Formação Perfeita|16|Grupo ganha ataque e defesa coordenados.;Xeque-Mate|28|Executa um plano que encurrala totalmente o adversário.'
};
const CATALOGO={};
Object.entries(CAT_RAW).forEach(([cl,s])=>{CATALOGO[cl]=s.split(';').map((x,i)=>{const [nome,mp,descricao]=x.split('|');return {nome,nivel_minimo:[1,1,3,5,8,12][i],tipo:'Ativa',custo_mp:+mp,descricao,classe:cl}})});

/* ================= V4.1 · CAMPANHA, DIFICULDADE, FINAIS, GATILHOS E CENÁRIOS ================= */
const END_MODES=['sandbox','campaign','postgame'];
const RARIDADES=['N','R','SR','SSR'];
const TURNOS_MIN=10;
const DIFS={
  '1.0':['Normal','Inimigos padrão, que cometem erros táticos. CDs, HP e dano normais.'],
  '1.5':['Veterano','Inimigos usam cobertura, trabalham em equipe e exploram fraquezas. Aumente levemente as CDs (+1 a +2) e o HP de inimigos novos (cerca de 1,5x).'],
  '2.5':['Pesadelo','Inimigos têm contramedidas contra as principais habilidades do jogador e o ambiente é hostil. Multiplique o HP e o dano das ameaças novas por cerca de 2,5x.'],
  '4.0':['Divino/Caos','Ameaças de nível calamidade, inteligência tática implacável e consequências extremas. Multiplique o HP e o dano das ameaças novas por cerca de 4x.']
};
const normDif=v=>{const k=Number(v).toFixed(1);return DIFS[k]?k:'1.0'};
const normEnding=e=>({id:String(e.id||uid()),titulo:String(e.titulo||''),raridade:RARIDADES.includes(e.raridade)?e.raridade:'N',turnos_min:Math.max(TURNOS_MIN,int(e.turnos_min,TURNOS_MIN)),condicao:String(e.condicao||''),epilogo:String(e.epilogo||''),dica:String(e.dica||'')});
const normIntro=i=>({id:String(i.id||uid()),nome:String(i.nome||''),premissa:String(i.premissa||''),cena1:String(i.cena1||'')});
const objetos=a=>(Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object');
function migrate41(g,j){
  const s=g.studio;
  s.endMode=END_MODES.includes(s.endMode)?s.endMode:'sandbox';
  s.difficulty=normDif(s.difficulty);
  s.endings=objetos(s.endings).map(normEnding);
  s.intros=objetos(s.intros).map(normIntro);
  s.statRules=String(s.statRules||'');
  g.unlockedEndings=objetos(j.unlockedEndings).filter(e=>e.titulo!==undefined);
  g.arcEnded=j.arcEnded&&typeof j.arcEnded==='object'?j.arcEnded:null;
  g.run=int(j.run);
  return g;
}

/* ---- dificuldade e modo de finalização no prompt ---- */
function dificuldadePrompt(){
  const k=normDif(G.studio.difficulty),[nome,regra]=DIFS[k];
  return `DIFICULDADE ATUAL: ${k}x (${nome}). ${regra}
- Aplique o multiplicador só a ameaças que surgirem de agora em diante; não altere o HP de inimigos já registrados. O d20 do jogador não muda.
- Quando um inimigo novo aparecer, registre-o em "stat_updates" com campo "HP", sendo "antes" o HP inicial já ajustado.`;
}
function arcoContext(){
  const m=G.studio.endMode;
  if(m==='campaign')return '\n\nMODO DE FINALIZAÇÃO — HISTÓRIA COM FIM: conduza os acontecimentos como um arco com começo, escalada e desfecho. Não anuncie finais nem condições ao jogador.';
  if(m==='postgame'){
    const f=(G.unlockedEndings||[]).filter(e=>e.run===G.run).map(e=>e.titulo).join('; ');
    return `\n\nMODO DE FINALIZAÇÃO — PÓS-JOGO: o arco principal já foi concluído${f?' ('+f+')':''}. Preserve nível, itens, relações e acontecimentos; abra novos desafios que escalem com o nível do personagem e a dificuldade atual.`;
  }
  return '';
}

/* ---- gatilhos por status (silenciosos) ---- */
const STAT_ALIAS={hp:'hp',pv:'hp',vida:'hp',mp:'mp',pm:'mp',mana:'mp',xp:'xp',nivel:'nivel',lvl:'nivel',level:'nivel',afinidade:'afinidade',for:'forca',forca:'forca',agi:'agilidade',agilidade:'agilidade',vig:'vigor',vigor:'vigor',int:'inteligencia',inteligencia:'inteligencia',foc:'foco',foco:'foco',car:'carisma',carisma:'carisma'};
const MAX_REGRAS=4;
function lerStatRules(txt){
  const ok=[],erros=[];
  String(txt||'').split('\n').map(l=>l.trim()).filter(Boolean).forEach(l=>{
    const m=l.match(/^([^<>=≤≥:]+?)\s*(<=|>=|≤|≥|<|>|=)\s*(-?\d+(?:[.,]\d+)?)\s*(%?)\s*:\s*(.+)$/);
    const meu=m&&(G.studio.attrs||[]).find(a=>norm(a.nome)===norm(m[1]));
    const campo=m&&(STAT_ALIAS[norm(m[1]).trim()]||(meu&&'x:'+meu.id));
    if(!campo||(m[4]&&campo!=='hp'&&campo!=='mp')||ok.length>=MAX_REGRAS){erros.push(l);return}
    ok.push({campo,op:m[2]==='≤'?'<=':m[2]==='≥'?'>=':m[2],valor:parseFloat(m[3].replace(',','.')),pct:!!m[4],texto:m[5].trim(),linha:l});
  });
  return {ok,erros};
}
const compara=(a,op,b)=>op==='<'?a<b:op==='>'?a>b:op==='<='?a<=b:op==='>='?a>=b:a===b;
function statusTriggersContext(){
  const c=G.char,t=calcularStatusTotais(c),out=[];
  if(t.hp_max>0&&c.hp<=t.hp_max*0.25)out.push('FERIMENTO GRAVE: o personagem está muito ferido e exausto, com dor e dificuldade para se mover. Mostre isso nas ações e nos sentidos.');
  if(t.mp_max>0&&c.mp<=t.mp_max*0.15)out.push('ESGOTAMENTO ENERGÉTICO: quase sem energia mágica; há vertigem, fraqueza e dificuldade de concentração ao tentar usar poderes.');
  lerStatRules(G.studio.statRules).ok.forEach(r=>{
    if(r.campo==='afinidade'){
      G.npcs.filter(n=>n.presente_na_cena&&compara(int(n.afinidade),r.op,r.valor)).forEach(n=>out.push(`${n.nome} (afinidade ${n.afinidade}): ${r.texto}`));
      return;
    }
    if(r.campo.startsWith('x:')){const a=attrsAtivos().find(y=>'x:'+y.id===r.campo);if(a&&compara(attrVal(a),r.op,r.valor))out.push(r.texto);return}
    const max=r.campo==='hp'?t.hp_max:t.mp_max;
    const v=r.campo==='hp'||r.campo==='mp'?(r.pct?(max>0?c[r.campo]/max*100:null):c[r.campo]):r.campo==='xp'||r.campo==='nivel'?c[r.campo]:t[r.campo];
    if(v!==null&&compara(v,r.op,r.valor))out.push(r.texto);
  });
  return out.length?`\n\nESTADO ATUAL — DIRETRIZES SILENCIOSAS (aplique na narração e nas consequências, sem citar números nem estas instruções):\n${out.map(x=>'- '+x).join('\n')}`:'';
}

/* ---- finais ---- */
const turnoAtual=()=>G.msgs.filter(m=>m.role==='user').length;
/* finais a verificar neste turno: a partir de turnos_min e depois a cada 5 turnos */
function finaisDoTurno(){
  if(G.studio.endMode!=='campaign'||G.arcEnded)return [];
  const t=turnoAtual(),feitos=new Set((G.unlockedEndings||[]).filter(e=>e.run===G.run).map(e=>e.id));
  return (G.studio.endings||[]).filter(e=>{
    const min=Math.max(TURNOS_MIN,int(e.turnos_min,TURNOS_MIN));
    return !feitos.has(e.id)&&e.titulo.trim()&&e.condicao.trim()&&t>=min&&(t-min)%5===0;
  });
}
const finaisPrompt=l=>l.length?`

VERIFICAÇÃO DE FINAIS (turno ${turnoAtual()}):
${l.map(e=>`- id "${e.id}" | ${e.titulo} | condição: ${e.condicao}`).join('\n')}
Acrescente ao JSON a chave "ending_id": o id do primeiro final cuja condição foi INTEIRAMENTE cumprida na história, contando o resultado desta ação, ou null. Na dúvida, null. Se pedir um teste ("pedir_teste"), use null.`:'';
function registrarFinal(f,msgId){
  G.unlockedEndings.push({id:f.id,titulo:f.titulo,raridade:f.raridade,epilogo:f.epilogo,dica:f.dica,turno:turnoAtual(),run:G.run,msgId,data:Date.now()});
}
const selo=r=>`<span class="seloR r-${esc(r)}">${esc(r)}</span>`;
function imagemDoFinal(e){
  let i=G.msgs.findIndex(m=>m.id===e.msgId);
  for(;i>=0;i--){const g=G.msgs[i].img;if(g)return g}
  return null;
}
const cartaAtiva=e=>{const l=G.msgs[G.msgs.length-1];return !!l&&l.id===e.msgId&&!G.arcEnded&&G.studio.endMode==='campaign'};
function renderCarta(){
  const e=(G.unlockedEndings||[]).find(x=>x.msgId===UI.carta);if(!e)return false;
  const box=$('#endbox'),g=imagemDoFinal(e);
  if(UI.cartaDif){
    box.innerHTML=`<h3>⚔️ Escolha a nova dificuldade</h3><p class="hint">Nível, itens, NPCs e crônica continuam como estão.</p><div class="ecbtns">${Object.entries(DIFS).map(([k,[n]])=>`<button class="btn ${G.studio.difficulty===k?'pri':''}" data-act="endDiff" data-v="${k}">${k}x · ${n}</button>`).join('')}</div>`;
    return true;
  }
  box.innerHTML=`<div class="echead">${selo(e.raridade)}<span class="mut">Final alcançado no turno ${e.turno}</span></div><h3>${esc(e.titulo)}</h3>${g?`<figure>${g.ref?imgTag(g.ref,'','Última cena'):`<img src="${esc(g.url)}" alt="Última cena">`}</figure>`:''}<div class="ectxt lit">${formatarTextoNarrativo(e.epilogo||'(sem epílogo)')}</div><div class="ecbtns">${cartaAtiva(e)?`<button class="btn pri" data-act="endPost">Continuar no Pós-Jogo (Sandbox Escalável)</button><button class="btn" data-act="endSave">Salvar Carta e Encerrar História</button><button class="btn" data-act="endKeep">Continuar Jogando sem Alterar Modo</button>`:`<button class="btn pri" data-act="endKeep">Fechar</button>`}</div>`;
  hydrate(box);
  return true;
}
function abrirCarta(msgId){
  UI.carta=msgId;UI.cartaDif=false;if(!renderCarta())return;
  const m=$('#endcard');if(m.hidden){m.hidden=false;ovOpen('endcard')}
  $('#endbox').scrollTop=0;
}
function fecharCarta(){const m=$('#endcard');if(m.hidden)return;m.hidden=true;ovClose('endcard',true)}
const bannerFim=()=>G.arcEnded?`<div class="card arcfim"><b>🏁 Arco encerrado</b><div class="mut">A carta está em 👥 Ficha → Memória.</div><div class="row"><button class="btn sm" data-act="endReopen">↩️ Reabrir história</button></div></div>`:'';
const cartasHTML=()=>(G.unlockedEndings||[]).slice().reverse().map(e=>`<div class="card">${selo(e.raridade)} <b>${esc(e.titulo)}</b> <span class="mut">· turno ${e.turno}</span><div class="row"><button class="btn sm" data-act="endOpen" data-id="${esc(e.msgId)}">🃏 Ver carta</button></div></div>`).join('')||'<p class="mut">Nenhum final alcançado ainda.</p>';

/* ---- Estúdio: finais, cenários e validação dos gatilhos ---- */
const opt=(v,t,cur)=>`<option value="${v}" ${v===cur?'selected':''}>${t}</option>`;
function renderEndings(){
  const e=$('#endbody');if(!e)return;
  const l=G.studio.endings||[];
  $('#endn').textContent=l.length;
  e.innerHTML=l.map((f,i)=>`<div class="card"><label>Título</label><input data-end="${i}" data-f="titulo" value="${esc(f.titulo)}" autocomplete="off">
<div class="grid g2"><div><label>Raridade</label><select data-end="${i}" data-f="raridade">${RARIDADES.map(r=>opt(r,r,f.raridade)).join('')}</select></div><div><label>Turno mínimo</label><input type="number" inputmode="numeric" min="${TURNOS_MIN}" data-end="${i}" data-f="turnos_min" value="${esc(f.turnos_min)}"></div></div>
<label>Condição</label><textarea data-end="${i}" data-f="condicao" placeholder="O que precisa ter acontecido">${esc(f.condicao)}</textarea>
<label>Epílogo</label><textarea data-end="${i}" data-f="epilogo">${esc(f.epilogo)}</textarea>
<label>Dica</label><input data-end="${i}" data-f="dica" value="${esc(f.dica)}" autocomplete="off">
<div class="row"><button class="btn sm" data-act="endDel" data-i="${i}">🗑️ Remover</button></div></div>`).join('')||'<p class="hint">Nenhum final cadastrado.</p>';
}
const introEmUso=c=>c.premissa.trim()===String(G.studio.premise||'').trim()&&c.cena1.trim()===String(G.studio.scene1||'').trim();
function renderIntros(){
  const e=$('#introbody');if(!e)return;
  const l=G.studio.intros||[];
  $('#intron').textContent=l.length;
  e.innerHTML=l.map((c,i)=>`<div class="card ${introEmUso(c)?'act':''}"><label>Nome do cenário</label><input data-intro="${i}" data-f="nome" value="${esc(c.nome)}" autocomplete="off">
<label>Premissa</label><textarea data-intro="${i}" data-f="premissa">${esc(c.premissa)}</textarea>
<label>Cena 1</label><textarea data-intro="${i}" data-f="cena1">${esc(c.cena1)}</textarea>
<div class="row"><button class="btn sm pri" data-act="introUse" data-i="${i}">▶️ Usar este</button><button class="btn sm" data-act="introDel" data-i="${i}">🗑️ Remover</button></div></div>`).join('')||'<p class="hint">Nenhum cenário salvo.</p>';
}
function renderStatHint(){
  const e=$('#statst');if(!e)return;
  const {ok,erros}=lerStatRules(G.studio.statRules);
  e.textContent=ok.length||erros.length?`${ok.length}/${MAX_REGRAS} gatilho(s) ativo(s)${erros.length?' · ignorado(s): '+erros.join(' | '):''}`:'';
}
function renderStudio41(){renderEndings();renderIntros();renderStatHint()}

/* ================= V4.2 · EVENTOS, REGRAS, SUGESTÕES, ATRIBUTOS E REFERÊNCIAS VISUAIS ================= */
const MAX_ATTRS=5,MAX_CENARIOS=3,EVENTO_PAUSA=3;
const normEvento=e=>({id:String(e.id||uid()),nome:String(e.nome||''),gatilho:String(e.gatilho||''),acontece:String(e.acontece||''),repete:e.repete===true||e.repete==='sim'?'sim':'nao'});
function normAttr(a){
  const min=int(a.min,0),max=Math.max(min+1,int(a.max,100));
  return {id:String(a.id||uid()),nome:String(a.nome||''),min,max,inicial:clamp(int(a.inicial,min),min,max),regra:String(a.regra||''),faixas:String(a.faixas||'')};
}
const REF_USOS=['estilo','personagem','npc','cenario'];
const normRef=r=>({img:String(r.img||''),uso:REF_USOS.includes(r.uso)?r.uso:'cenario',alvo:String(r.alvo||''),nome:String(r.nome||''),desc:String(r.desc||'')});
function migrate42(g,j){
  const s=g.studio;
  s.rules=String(s.rules||'');s.reminder=String(s.reminder||'');
  s.suggest=s.suggest==='off'?'off':'on';
  s.events=objetos(s.events).map(normEvento);
  s.attrs=objetos(s.attrs).slice(0,MAX_ATTRS).map(normAttr);
  s.refs=objetos(s.refs).filter(r=>r.img).map(normRef);
  g.firedEvents=objetos(j.firedEvents);
  g.attrValues=j.attrValues&&typeof j.attrValues==='object'?Object.assign({},j.attrValues):{};
  return g;
}

/* ---- regras de narração e lembrete ---- */
const regrasContext=()=>String(G.studio.rules||'').trim()?`\n\nREGRAS DE NARRAÇÃO DO CRIADOR (siga em toda a história):\n${G.studio.rules.trim()}`:'';
const lembreteTxt=()=>String(G.studio.reminder||'').trim()?`\n\nLEMBRETE DO CRIADOR (prioridade de tom neste turno): ${G.studio.reminder.trim()}`:'';
const contarFrases=t=>String(t||'').split(/[.!?…]+(?:\s|$)/).filter(x=>x.trim()).length;

/* ---- atributos personalizados ---- */
const attrsAtivos=()=>(G.studio.attrs||[]).filter(a=>a.nome.trim());
const attrVal=a=>clamp(int(G.attrValues[a.id],a.inicial),a.min,Math.max(a.min+1,a.max));
function faixaDe(a,v){
  let r=null;
  String(a.faixas||'').split('\n').forEach(l=>{const m=l.match(/^\s*(-?\d+)\s*:\s*(.+)$/);if(m&&v>=+m[1]&&(!r||+m[1]>=r.de))r={de:+m[1],texto:m[2].trim()}});
  return r?r.texto:'';
}
function attrsContext(){
  const l=attrsAtivos();if(!l.length)return '';
  return `\n\nATRIBUTOS PERSONALIZADOS DO PERSONAGEM (reflita a faixa atual na narração, sem citar números):\n${l.map(a=>{const v=attrVal(a),f=faixaDe(a,v);return `- ${a.nome}: ${v} (de ${a.min} a ${a.max})${f?' | faixa atual: '+f:''}${a.regra.trim()?' | como muda: '+a.regra.trim():''}`}).join('\n')}`;
}
function aplicarAttrs(b){
  const out=[],eu=G.char.nome||'Você';
  (Array.isArray(b.attr_deltas)?b.attr_deltas:[]).filter(Boolean).forEach(x=>{
    const a=attrsAtivos().find(y=>norm(y.nome)===norm(x.nome)),d=int(x.delta);if(!a||!d)return;
    const antes=attrVal(a),depois=clamp(antes+d,a.min,a.max);if(antes===depois)return;
    G.attrValues[a.id]=depois;out.push({alvo:eu,campo:a.nome,antes,depois,motivo:String(x.motivo||'').slice(0,80)});
  });
  return out;
}
const attrChips=()=>attrsAtivos().length?`<div class="diffs">${attrsAtivos().map(a=>{const v=attrVal(a),f=faixaDe(a,v).split(/\s+[—–-]\s+/)[0];return `<span>${esc(a.nome)} ${v}/${a.max}${f&&f.length<=24?' · '+esc(f):''}</span>`}).join('')}</div>`:'';
const attrValoresHTML=()=>attrsAtivos().length?`<h3 class="lh">🧿 Atributos personalizados</h3><div class="grid g2">${attrsAtivos().map(a=>`<div><label>${esc(a.nome)} (${a.min}–${a.max})</label><input type="number" inputmode="numeric" data-attrv="${esc(a.id)}" value="${attrVal(a)}"></div>`).join('')}</div>`:'';

/* ---- eventos com gatilho ---- */
function eventosPendentes(){
  const t=turnoAtual();
  return (G.studio.events||[]).filter(e=>{
    if(!e.gatilho.trim()||!e.acontece.trim())return false;
    const ult=G.firedEvents.filter(f=>f.id===e.id&&f.run===G.run).pop();
    return !ult||(e.repete==='sim'&&t-ult.turno>=EVENTO_PAUSA);
  });
}
function extrasPrompt(eventos){
  let h='';
  if(eventos.length)h+=`

EVENTOS PLANEJADOS PELO CRIADOR (secretos; turno atual: ${turnoAtual()}):
${eventos.map(e=>`- id "${e.id}" | quando: ${e.gatilho} | o que acontece: ${e.acontece}`).join('\n')}
Acrescente ao JSON a chave "evento_id": o id de UM evento cujo "quando" se cumpriu neste turno, ou null. Se ativar um evento, incorpore o que acontece ao "resultado". Nunca antecipe eventos não ativados. Se pedir um teste, use null.`;
  if(attrsAtivos().length)h+='\n\nAcrescente ao JSON a chave "attr_deltas": [{"nome":"nome exato do atributo personalizado","delta":0,"motivo":"curto"}], só quando os acontecimentos deste turno justificarem (lista vazia se nada mudar).';
  if(G.studio.suggest!=='off')h+='\n\nAcrescente ao JSON a chave "sugestoes": 3 ações curtas e bem diferentes entre si que o jogador poderia fazer a seguir, escritas na primeira pessoa (máximo de 90 caracteres cada), coerentes com o "resultado", sem revelar segredos nem eventos futuros. Falas vão entre aspas. Não use asteriscos.';
  return h;
}
const lerSugestoes=b=>(Array.isArray(b.sugestoes)?b.sugestoes:[]).filter(x=>typeof x==='string'&&x.trim()).slice(0,3).map(x=>x.replace(/\*/g,'').trim().slice(0,160));
const sugestoesHTML=m=>m.sugestoes&&m.sugestoes.length&&m===G.msgs[G.msgs.length-1]&&G.studio.suggest!=='off'?`<div class="sugs">${m.sugestoes.map((s,i)=>`<button data-act="sug" data-id="${m.id}" data-i="${i}">${esc(s)}</button>`).join('')}</div>`:'';

/* ---- referências visuais do Diretor de Arte ---- */
const refUtil=r=>r&&r.desc.trim();
function refsAtivas(){
  const l=(G.studio.refs||[]).filter(refUtil);
  return {estilo:l.find(r=>r.uso==='estilo'),char:l.find(r=>r.uso==='personagem'),npc:id=>l.find(r=>r.uso==='npc'&&r.alvo===id),cenarios:l.filter(r=>r.uso==='cenario')};
}
const estiloArte=()=>{const e=refsAtivas().estilo;return e?e.desc.trim().replace(/[.\s]+$/,'').slice(0,260):STYLE};
const rotuloRef=r=>r.uso==='estilo'?'🎨 Estilo da história':r.uso==='personagem'?'⭐ '+(G.char.nome||'Meu personagem'):r.uso==='npc'?'👤 '+((G.npcs.find(n=>n.id===r.alvo)||{}).nome||'NPC removido'):'🏞️ '+(r.nome||'Cenário');
const PEDIDO_REF={
  estilo:'Descreva SOMENTE o estilo artístico da imagem (técnica, traço, sombreamento, paleta, iluminação, acabamento), sem citar o assunto retratado. Máximo de 220 caracteres.',
  personagem:'Descreva SOMENTE os traços visuais estáveis do personagem: idade aparente, cabelo, olhos, pele, corpo, roupas, acessórios e marcas marcantes. Não descreva fundo, pose nem estilo. Máximo de 350 caracteres.',
  cenario:'Descreva SOMENTE o lugar: arquitetura ou paisagem, elementos marcantes, paleta e iluminação. Ignore personagens. Máximo de 300 caracteres.'
};
async function analisarRef(r){
  if(busyGuard())return;
  const myG=G;UI.run=true;setBusy('🔎 Diretor de Arte estudando a referência…');
  try{
    const blob=await Img.get(r.img);if(!blob)throw new Error('imagem indisponível');
    const data=(await shrinkToDataURL(blob,768,.85)).split(',')[1];
    const j=await geminiJson({parts:[{text:`${PEDIDO_REF[r.uso==='npc'?'personagem':r.uso]}\nResponda em INGLÊS, em tags separadas por vírgula. Não identifique pessoas reais. Devolva SOMENTE JSON: {"descricao":""}`},{inlineData:{mimeType:'image/jpeg',data}}],temp:0.2,think:0});
    const d=String(j.descricao||'').trim();if(!d)throw new Error('sem descrição');
    if(G===myG){r.desc=d.slice(0,400);save(true);toast('Referência pronta')}
  }catch(e){toast('Não consegui analisar a imagem: '+(e.message||e)+'. Escreva a descrição à mão ou toque em Reanalisar.')}
  finally{UI.run=false;setBusy('');if(G===myG)refreshChar()}
}
async function escolherRef(){
  const img=UI.view;if(G.kind==='guide'){toast('Abra uma campanha para usar referências');return}
  const npcs=G.npcs.slice();
  const i=await uiChoice('Usar esta imagem como referência de quê?',['🎨 Estilo de arte da história','🏞️ Um cenário','⭐ '+(G.char.nome||'Meu personagem'),...npcs.map(n=>'👤 '+n.nome),'Cancelar']);
  if(i<0||i>2+npcs.length)return;
  const r=normRef({img,uso:i===0?'estilo':i===1?'cenario':i===2?'personagem':'npc',alvo:i>2?npcs[i-3].id:''});
  const refs=G.studio.refs;
  if(r.uso==='cenario'){
    if(refs.filter(x=>x.uso==='cenario').length>=MAX_CENARIOS){uiAlert(`Já há ${MAX_CENARIOS} cenários de referência. Remova um antes.`);return}
    const nome=await uiPrompt('Nome desse local:',G.local||'');if(nome===null)return;
    r.nome=String(nome).trim().slice(0,60)||'Cenário';
  }
  G.studio.refs=[...refs.filter(x=>r.uso==='cenario'?!(x.uso==='cenario'&&x.img===img):!(x.uso===r.uso&&x.alvo===r.alvo)),r];
  Img.update(img,{gal:true});save(true);closeViewer(true);refreshChar();
  await analisarRef(r);
}
function refsHTML(){
  const l=G.studio.refs||[];
  return det('refs',`🎯 Referências do Diretor de Arte (${l.length})`,`<p class="hint">Toque numa imagem da galeria e em "🎯 Referência". O Diretor de Arte descreve a imagem e usa a descrição nas próximas ilustrações. Edite o texto à vontade.</p>`
   +l.map((r,i)=>`<div class="card"><div class="nh">${avatar(r.img,rotuloRef(r))}<b>${esc(rotuloRef(r))}</b></div><textarea data-ref="${i}" placeholder="Descrição em inglês">${esc(r.desc)}</textarea><div class="row"><button class="btn sm" data-act="refRedo" data-i="${i}">🔄 Reanalisar</button><button class="btn sm" data-act="refDel" data-i="${i}">✕ Remover</button></div></div>`).join(''),true);
}

/* ---- Estúdio: eventos e atributos ---- */
function renderEvents(){
  const e=$('#evbody');if(!e)return;
  const l=G.studio.events||[];$('#evn').textContent=l.length;
  e.innerHTML=l.map((v,i)=>`<div class="card"><label>Nome</label><input data-ev="${i}" data-f="nome" value="${esc(v.nome)}" autocomplete="off">
<label>Quando acontece (gatilho)</label><textarea data-ev="${i}" data-f="gatilho" placeholder="Quando eu chegar à capital / a partir do turno 8">${esc(v.gatilho)}</textarea>
<label>O que acontece</label><textarea data-ev="${i}" data-f="acontece">${esc(v.acontece)}</textarea>
<label>Repetição</label><select data-ev="${i}" data-f="repete">${opt('nao','Uma vez só',v.repete)}${opt('sim','Pode repetir (pausa de '+EVENTO_PAUSA+' turnos)',v.repete)}</select>
<div class="row"><button class="btn sm" data-act="evDel" data-i="${i}">🗑️ Remover</button></div></div>`).join('')||'<p class="hint">Nenhum evento cadastrado.</p>';
}
function renderAttrs(){
  const e=$('#atbody');if(!e)return;
  const l=G.studio.attrs||[];$('#atn').textContent=l.length;
  const num_=(i,f,v,r)=>`<div><label>${r}</label><input type="number" inputmode="numeric" data-atx="${i}" data-f="${f}" value="${v}"></div>`;
  e.innerHTML=l.map((a,i)=>`<div class="card"><label>Nome</label><input data-atx="${i}" data-f="nome" value="${esc(a.nome)}" placeholder="Sanidade, Suspeita, Reputação…" maxlength="20" autocomplete="off">
<div class="grid">${num_(i,'min',a.min,'Mínimo')}${num_(i,'max',a.max,'Máximo')}${num_(i,'inicial',a.inicial,'Inicial')}</div>
<label>Como muda</label><textarea data-atx="${i}" data-f="regra" placeholder="Cai ao ver horrores; sobe ao descansar.">${esc(a.regra)}</textarea>
<label>Faixas (a partir de qual valor: comportamento)</label><textarea data-atx="${i}" data-f="faixas" placeholder="0: Quebrado — alucina&#10;30: Abalado — fala sozinho&#10;70: Sereno — pensa com clareza">${esc(a.faixas)}</textarea>
<div class="row"><button class="btn sm" data-act="atDel" data-i="${i}">🗑️ Remover</button></div></div>`).join('')||'<p class="hint">Nenhum atributo personalizado.</p>';
}
function renderReminderHint(){
  const e=$('#remst');if(!e)return;
  const n=contarFrases(G.studio.reminder);
  e.textContent=n>2?`⚠️ ${n} frases. O ideal é até 2, para o lembrete não perder força.`:'Até 2 frases. É reforçado no fim de cada turno.';
}
function renderStudio42(){renderEvents();renderAttrs();renderReminderHint()}

/* ================= ESTADO ================= */
const LS_IDX='isekai_engine_v33_idx',LS_S='isekai_engine_v33_s_',LS_C='isekai_engine_v33_cfg';
const LS_C32='isekai_engine_v32_cfg',LS_G32='isekai_engine_v32_game',LS_IK='ik_v3';
const GUIDE_ID='guide',GUIDE_TITLE='📘 Guia & Mentor do Isekai Engine';
const DEF_CFG={gKey:'',gModel:'gemini-3.5-flash-lite',narr:'gemini',heart:'gemini',grKey:'',grModel:'llama-3.3-70b-versatile',orKey:'',orModel:'openrouter/free',autoRev:true,audit:true,imgPri:'auto',intro:true,pollKey:'',hfKey:'',hfModel:'black-forest-labs/FLUX.1-schnell',hordeKey:'',togKey:'',togImgModel:'black-forest-labs/FLUX.1-schnell-Free',rwKey:'',rwModel:'runware:100@1',typing:true,typeSpd:'normal',anchor:true,tics:true,fs:17};

const GUIDE_WELCOME=`**🧭 Bem-vindo à Isekai Engine!**

Eu sou o seu Guia & Mentor. Aqui você tem um **simulador narrativo e RPG ilimitado**: o único limite é a sua imaginação. Dá para criar ou recriar qualquer história — um isekai, uma saga medieval, uma corrida espacial, um mistério numa cidade real ou a sua série favorita — e viver cada cena em segunda pessoa, com a IA calculando as consequências e narrando tudo.

**Passo zero:** toque em ⚙️ Config e cole a sua chave gratuita do Google Gemini (Google AI Studio). Depois toque em Testar Conexão.

**Manual rápido dos 4 Operadores**
• "Fala" — o que vai entre aspas duplas é dito em voz alta no ambiente.
• «Telepatia» — pensamentos silenciosos e comunicação mental vão entre aspas angulares.
• **Foco** — o que vai em negrito (dois asteriscos) é item, habilidade, ferimento ou condição vital: a IA dá atenção máxima e guarda na memória.
• *Comando* — o que vai em itálico (um asterisco) é uma ordem direta: a IA executa exatamente aquilo, naquele turno, sem contestar.
Os 4 botões acima da caixa de texto inserem esses símbolos para você; selecione um trecho e toque para envolvê-lo.

**Mini-simulação:** veja uma mensagem sua usando tudo isso.
Você empurra a porta rangente e diz "Tem alguém aí?". «Algo está errado.» Na cintura, sua **espada enferrujada**. *Acenda a tocha agora.*

Quando quiser a campanha oficial, use ➕ Criar Minha História no Estúdio. Eu continuo aqui para qualquer dúvida e para ajudar a montar sua história.

Vamos fazer um teste rápido antes de você criar sua campanha oficial: **você acorda dentro do seu mundo ou história favoritos — onde você está e o que faz primeiro?**`;
const welcomeMsg=()=>({id:uid(),role:'ai',text:GUIDE_WELCOME,guideWelcome:true,presentes:[]});
const newGame=(kind='story')=>{
  const g={v:'3.4',kind,studio:{reality:'hibrido',mode:'livre',agency:'estrito',lore:'',plot:'',premise:'',scene1:'',endMode:'sandbox',difficulty:'1.0',endings:[],intros:[],statRules:'',rules:'',reminder:'',suggest:'on',events:[],attrs:[],refs:[]},char:newChar(),npcs:[],msgs:[],local:'',pending:null,sceneDir:'',summary:'',sumN:0,facts:[],achievements:[],unlockedEndings:[],arcEnded:null,run:0,firedEvents:[],attrValues:{}};
  if(kind==='guide')g.msgs=[welcomeMsg()];
  return g;
};
function migrate(j,kind){
  const g=newGame(kind);j=j||{};
  Object.assign(g.studio,j.studio||{});
  const vazio=!(Array.isArray(j.msgs)&&j.msgs.length),jc=j.char;
  if(jc){const virgem=vazio&&!jc.atributos_base&&jc.hp_max===30&&jc.mp_max===10;g.char=normalizeChar(virgem?Object.assign({},jc,{hp:undefined,hp_max:undefined,mp:undefined,mp_max:undefined}):jc)}
  g.npcs=(Array.isArray(j.npcs)?j.npcs:[]).filter(Boolean).map(normalizeNpc);
  g.hud=j.hud||null;
  g.msgs=Array.isArray(j.msgs)?j.msgs:[];
  g.msgs.forEach(m=>{m.illustrating=false});
  g.local=j.local||'';g.pending=j.pending||null;g.sceneDir=j.sceneDir||'';
  g.summary=String(j.summary||'');g.sumN=parseInt(j.sumN)||0;
  g.facts=Array.isArray(j.facts)?j.facts.map(String).filter(Boolean).slice(-30):(Array.isArray(j.focus)?j.focus.map(String).slice(-30):[]);
  g.achievements=(Array.isArray(j.achievements)?j.achievements:[]).filter(a=>a&&a.titulo);
  g.kind=kind;
  if(kind==='guide'&&!g.msgs.length)g.msgs=[welcomeMsg()];
  return migrate42(migrate41(g,j),j);
}
/* ---- configuração (migra V3.2 e ik_v3 sem apagar nada) ---- */
function ikCfg(c){
  try{
    const o=JSON.parse(localStorage.getItem(LS_IK)||'null');if(!o||typeof o!=='object')return false;
    let m=false;
    if(typeof o.gem==='string'&&cleanKey(o.gem))c.gKey=cleanKey(o.gem);
    if(typeof o.model==='string'&&cleanKey(o.model)){c.gModel=cleanKey(o.model);m=true}
    const p=String(o.prov||'').toLowerCase();
    if(/groq/.test(p))c.narr='groq';else if(/open/.test(p))c.narr='openrouter';else if(/gem|google/.test(p))c.narr='gemini';
    if(typeof o.ext==='string'&&cleanKey(o.ext)){if(c.narr==='openrouter')c.orKey=cleanKey(o.ext);else c.grKey=cleanKey(o.ext)}
    return m;
  }catch(e){return false}
}
function loadCfg(){
  let s=null;
  for(const k of [LS_C,LS_C32]){try{const j=JSON.parse(localStorage.getItem(k)||'null');if(j&&typeof j==='object'){s=j;break}}catch(e){}}
  const fresh=!s;s=s||{};
  const c=Object.assign({},DEF_CFG,s);
  let keepModel=false;
  if(fresh)keepModel=ikCfg(c);
  if(!s.mig32b){
    if(!keepModel&&(!String(c.gModel||'').trim()||c.gModel==='gemini-2.5-flash'))c.gModel=DEF_CFG.gModel;
    c.mig32b=1;
  }
  if(!s.mig33){if(c.orModel==='meta-llama/llama-3.3-70b-instruct:free'||!String(c.orModel||'').trim())c.orModel=DEF_CFG.orModel;c.mig33=1}
  return c;
}
/* ---- biblioteca de histórias ---- */
function loadStoryData(id){
  const kind=id===GUIDE_ID?'guide':'story';
  try{const j=JSON.parse(localStorage.getItem(LS_S+id)||'null');if(j&&typeof j==='object')return migrate(j,kind)}catch(e){}
  return newGame(kind);
}
function ikStories(idx){
  try{
    const o=JSON.parse(localStorage.getItem(LS_IK)||'null');if(!o||typeof o!=='object')return;
    const arr=[o.stories,o.histories,o.hist,o.list].find(Array.isArray)||[];
    arr.forEach(st=>{
      if(!st||typeof st!=='object')return;
      const ms=[st.msgs,st.messages,st.history,st.chat].find(Array.isArray);if(!ms||!ms.length)return;
      const g=newGame('story');
      g.msgs=ms.map(m=>{const role=/^(user|u|player|jogador)$/i.test(String(m&&(m.role||m.r)||''))?'user':'ai';const text=String((m&&(m.text??m.content??m.t))??'');return role==='user'?{id:uid(),role,text,orig:text}:{id:uid(),role,text,presentes:[]}}).filter(m=>m.text);
      if(!g.msgs.length)return;
      g.studio.lore=String(st.lore||st.world||'');g.summary=String(st.summary||'');
      if(Array.isArray(st.facts))g.facts=st.facts.map(String).filter(Boolean).slice(-30);
      const id=uid();
      try{localStorage.setItem(LS_S+id,JSON.stringify(g))}catch(e){return}
      idx.order.push(id);idx.meta[id]={title:String(st.title||st.name||'História antiga (ik_v3)').slice(0,60),upd:Date.now()};
    });
  }catch(e){}
}
function loadIdx(){
  try{
    const j=JSON.parse(localStorage.getItem(LS_IDX)||'null');
    if(j&&typeof j==='object'&&Array.isArray(j.order)){
      const meta=(j.meta&&typeof j.meta==='object')?j.meta:{};
      const order=j.order.filter(id=>typeof id==='string'&&id&&id!==GUIDE_ID);
      order.forEach(id=>{if(!meta[id])meta[id]={title:'História',upd:0}});
      meta[GUIDE_ID]=Object.assign({},meta[GUIDE_ID],{title:GUIDE_TITLE});
      return {active:(j.active===GUIDE_ID||order.includes(j.active))?j.active:GUIDE_ID,order,meta};
    }
  }catch(e){}
  const idx={active:GUIDE_ID,order:[],meta:{[GUIDE_ID]:{title:GUIDE_TITLE,upd:0}}};
  try{
    const old=localStorage.getItem(LS_G32);
    if(old){const j=JSON.parse(old);if(j&&typeof j==='object'){const id=uid();localStorage.setItem(LS_S+id,JSON.stringify(migrate(j,'story')));idx.order.push(id);idx.meta[id]={title:'Aventura (V3.2)',upd:Date.now()};idx.active=id}}
  }catch(e){}
  ikStories(idx);
  try{localStorage.setItem(LS_IDX,JSON.stringify(idx))}catch(e){}
  return idx;
}
let C=loadCfg(),IDX=loadIdx(),G=loadStoryData(IDX.active);
const UI={edit:null,err:null,run:false,stOpen:false,show:20,tab:'pers',draft:null,det:{},filtro:'todas',cat:'',syn:'',livreAtr:undefined};
let quotaWarned=false,saveT;
const persistIdx=()=>{try{localStorage.setItem(LS_IDX,JSON.stringify(IDX))}catch(e){}};
function save(now){
  clearTimeout(saveT);
  const f=()=>{
    G.msgs.slice(0,-60).forEach(m=>{if(m.snap)delete m.snap});   /* snapshots antigos liberam espaço */
    try{
      localStorage.setItem(LS_S+IDX.active,JSON.stringify(G));
      if(IDX.meta[IDX.active])IDX.meta[IDX.active].upd=Date.now();
      localStorage.setItem(LS_IDX,JSON.stringify(IDX));
    }catch(e){if(!quotaWarned){quotaWarned=true;uiAlert('O armazenamento do aparelho encheu (provavelmente por causa das imagens). Exporte um backup em ⚙️ Config e considere excluir histórias antigas.')}}
  };
  now?f():saveT=setTimeout(f,250);
}
const saveCfg=()=>{try{localStorage.setItem(LS_C,JSON.stringify(C))}catch(e){}};
const byId=id=>G.msgs.find(m=>m.id===id);
const snap=()=>({char:clone(G.char),npcs:clone(G.npcs),local:G.local,pending:clone(G.pending||null),facts:clone(G.facts),achievements:clone(G.achievements||[]),unlockedEndings:clone(G.unlockedEndings||[]),arcEnded:clone(G.arcEnded||null),firedEvents:clone(G.firedEvents||[]),attrValues:clone(G.attrValues||{})});
function restore(s){if(!s)return;G.char=normalizeChar(clone(s.char));G.npcs=(clone(s.npcs)||[]).map(normalizeNpc);G.local=s.local;G.pending=clone(s.pending||null);if(s.facts)G.facts=clone(s.facts);if(s.achievements)G.achievements=clone(s.achievements);if(s.firedEvents)G.firedEvents=clone(s.firedEvents);if(s.attrValues)G.attrValues=clone(s.attrValues);if(s.unlockedEndings){const desfez=(G.unlockedEndings||[]).length>s.unlockedEndings.length;G.unlockedEndings=clone(s.unlockedEndings);G.arcEnded=clone(s.arcEnded||null);if(desfez&&G.studio.endMode==='postgame')G.studio.endMode='campaign'}}

/* ================= OS 4 OPERADORES (REGRA SOBERANA) ================= */
const OPERADORES=`OS 4 OPERADORES OFICIAIS DE HISTÓRIA (REGRA SOBERANA — valem em toda mensagem do jogador e em toda narração, acima de qualquer outra convenção):
1. Aspas duplas "..." = FALA AUDÍVEL. Tudo entre aspas duplas é pronunciado em voz alta no ambiente e pode ser ouvido por quem estiver perto. NUNCA converta em pensamento, telepatia ou reticências.
2. Aspas angulares «...» = PENSAMENTO / TELEPATIA. Exclusivo para monólogo interno silencioso ou comunicação mental. Ninguém ouve, exceto o alvo de uma telepatia.
3. Asteriscos duplos **...** (negrito) = FOCO PRIORITÁRIO / INFORMAÇÃO CRÍTICA. Sinaliza itens, habilidades, ferimentos ou condições vitais: dê atenção máxima e mantenha na memória ativa (Diário de Fatos Críticos).
4. Asterisco único *...* (itálico) = COMANDO DIRETO DE EXECUÇÃO OBRIGATÓRIA. Ordem imperativa do jogador: execute exatamente o que foi pedido neste turno, sem contestar, sem desviar e sem adiar (as consequências no mundo continuam sendo calculadas normalmente).`;
function extractOps(t){
  const s=String(t||'');
  const focos=[...s.matchAll(/\*\*([^*\n]+?)\*\*/g)].map(m=>m[1].trim()).filter(Boolean);
  const comandos=[...s.replace(/\*\*[^*\n]+?\*\*/g,' ').matchAll(/\*([^*\n]+?)\*/g)].map(m=>m[1].trim()).filter(Boolean);
  return {focos,comandos};
}
const sigOps=t=>{const o=extractOps(t);return {q:(String(t).match(/"/g)||[]).length,t:(String(t).match(/«/g)||[]).length,f:o.focos.length,c:o.comandos.length}};
const revisionOk=(orig,rev)=>{const a=sigOps(orig),b=sigOps(rev);return b.f===a.f&&b.c===a.c&&b.t>=a.t&&b.q>=a.q};
function opsBlock(text){
  const o=extractOps(text);
  return `OPERADORES DETECTADOS NA AÇÃO DO JOGADOR:\n- COMANDOS DIRETOS *...* (EXECUÇÃO OBRIGATÓRIA, sem contestar nem desviar): ${o.comandos.length?o.comandos.map(x=>'«'+x+'»').join(' | '):'nenhum'}\n- FOCO PRIORITÁRIO **...**: ${o.focos.length?o.focos.join(' | '):'nenhum'}`;
}

/* ================= REGRAS DE MUNDO ================= */
const REAL={
  fantasia:'FANTASIA LIVRE / SOBRENATURAL: liberdade total; magia, maldições e o impossível funcionam sem precisão física estrita. Mantenha apenas coerência interna e consequências claras.',
  hibrido:'HÍBRIDO / ISEKAI & SCI-FI: a física do mundo funciona normalmente, somada a poderes, magia e tecnologia avançada, que têm custo (MP), alcance e limites coerentes.',
  realismo:'REALISMO ESTRITO: mundo atual, sem magia nem poderes; limites humanos reais (força, fadiga, ferimentos, leis, tecnologia atual). O impossível falha e a falha é narrada.',
  historico:'SIMULAÇÃO HISTÓRICA FIEL: respeite rigorosamente a época histórica definida na Ambientação & Lore (tecnologia, armas, costumes, linguagem, mentalidade, estética). Nenhum anacronismo; ações impossíveis para a época falham ou são incompreendidas.'
};
const MODES={
  livre:'NARRAÇÃO LIVRE: apenas narrativa; sem dados e sem sistema de status (HP/MP/XP ficam zerados nos deltas).',
  rpg:'NARRAÇÃO COM SISTEMA DE RPG: use atributos, HP/MP e XP/Nível automáticos; aplique custos, danos e recompensas coerentes.',
  dnd:'RPG DIRIGIDO ESTILO D&D: você atua como MESTRE e gerencia turnos (inimigos e NPCs agem depois do jogador). Quando a ação tiver risco ou incerteza, NÃO decida o desfecho: preencha "pedir_teste" (habilidade, cd entre 5 e 25, dado) e descreva em "resultado" só a situação até o teste. Se a mensagem do jogador trouxer o resultado de um dado (🎲) para o teste pendente, resolva: sucesso se total >= CD (20 natural = sucesso crítico; 1 natural = falha crítica) e aplique as consequências. Use HP/MP/XP como no modo RPG.'
};
const AGENCY={
  estrito:'CONTROLE ESTRITO (PADRÃO): proibição absoluta de falar, pensar ou agir pelo protagonista além do que o jogador escreveu.',
  cinema:'EXPANSÃO GUIADA: pode detalhar diálogos e concluir o encadeamento de ações longas enviadas pelo jogador, mantendo estritamente a intenção e a personalidade dele; nunca tome decisões importantes novas por ele.'
};
const statsTxt=o=>Object.entries(o.stats||{}).filter(([k])=>k!=="HP"&&k!=="MP").map(([k,v])=>k+': '+v).join(', ');
function charBlock(){
  const c=G.char,t=calcularStatusTotais(c),hab=habilidadesDisponiveis(c),eq=c.inventario.filter(i=>i.equipado),mo=c.inventario.filter(i=>!i.equipado);
  return `${statsTxt(c)?'Condições/Status: '+statsTxt(c)+'\n':''}Nome: ${c.nome||'(sem nome)'}${c.classe?' | Classe/Build: '+c.classe:''} | Nível ${c.nivel} | HP ${c.hp}/${t.hp_max} | MP ${c.mp}/${t.mp_max} | XP ${c.xp}/${c.nivel*100}
Atributos totais (modificador D&D): ${ATRS.map(k=>`${ATR_INFO[k][1]} ${t[k]} (${sinal(modD(t[k]))})`).join(', ')}
Aparência: ${c.descricao_pt||c.visual_en||'—'}
Equipados: ${eq.map(i=>i.nome+(i.descricao?' — '+i.descricao:'')+(modsTexto(i)?' ['+modsTexto(i)+']':'')).join('; ')||'nada'}
Mochila: ${mo.map(i=>i.nome).join('; ')||'vazia'}
Habilidades utilizáveis agora (somente estas funcionam como habilidades da ficha): ${hab.map(h=>`${h.nome} [${h.tipo}, ${h.custo_mp} MP, ${h.origem}]: ${h.descricao}`).join(' | ')||'nenhuma'}`;
}
/* ficha de RPG do NPC (mesmos cálculos do jogador); só vai ao contexto fora do modo Narração Livre */
function fichaNpcTxt(n){
  const t=calcularStatusTotais(n),hab=habilidadesDisponiveis(n),eq=n.inventario.filter(i=>i.equipado);
  return `${statsTxt(n)?statsTxt(n)+' | ':''}Nv ${n.nivel}${n.classe?' '+n.classe:''} | HP ${n.hp}/${t.hp_max} | MP ${n.mp}/${t.mp_max} | ${ATRS.map(k=>`${ATR_INFO[k][0]} ${t[k]} (${sinal(modD(t[k]))})`).join(', ')} | equipados: ${eq.map(i=>i.nome+(modsTexto(i)?' ['+modsTexto(i)+']':'')).join('; ')||'nada'} | habilidades: ${hab.map(h=>`${h.nome} [${h.tipo}, ${h.custo_mp} MP]: ${clip(h.descricao,90)}`).join(' / ')||'nenhuma'}`;
}
function npcBlock(){
  const l=G.npcs.filter(n=>!n.travado||n.presente_na_cena),rpg=G.studio.mode!=='livre';
  return l.length?l.map(n=>n.presente_na_cena?`- ${n.nome} (${n.papel}) [PRESENTE] | aparência: ${n.descricao_pt||n.visual_en||'—'} | personalidade: ${n.personalidade} | motivação/trauma: ${n.motivacao_ou_trauma} | emoção: ${n.estado_emocional} | afinidade ${n.afinidade}${n.falas?' | jeito de falar (imite a voz sem repetir as frases): '+n.falas.replace(/\n/g,' / ').slice(0,240):''}${rpg?'\n    FICHA: '+fichaNpcTxt(n):''}`:`- ${n.nome} (${n.papel}) [fora de cena] | ${clip(n.personalidade,100)} | afinidade ${n.afinidade}`).join('\n'):'(nenhum NPC disponível)';
}
function worldSys(){const s=G.studio;return `${OPERADORES}\n\nAMBIENTAÇÃO & LORE:\n${s.lore||'(livre)'}\n\nENREDO: ${s.plot||'—'}\nPREMISSA: ${s.premise||'—'}\n\nCRÔNICA CUMULATIVA (resumo do que já aconteceu):\n${G.summary||'(ainda vazia)'}\n\nDIÁRIO DE FATOS CRÍTICOS (memória ativa — nunca esqueça):\n${G.facts.length?G.facts.map(f=>'- '+f).join('\n'):'(vazio)'}\n\nPERFIL DE REALIDADE — ${REAL[s.reality]}\nMODO — ${MODES[s.mode]}\nAGÊNCIA — ${AGENCY[s.agency]}\n\nPERSONAGEM DO JOGADOR:\n${charBlock()}\n\nNPCs CONHECIDOS:\n${npcBlock()}\n\nLOCAL ATUAL: ${G.local||'(definir pela cena)'}${arcoContext()}${attrsContext()}${statusTriggersContext()}${regrasContext()}`}
const HIST_WIN=8;
const histBlock=(arr,n=HIST_WIN)=>arr.slice(-n).map(m=>`${m.role==='user'?'JOGADOR':'NARRADOR'}: ${clip(m.text,1200)}`).join('\n\n')||'(início da aventura)';

/* ================= GEMINI ================= */
async function gemini({parts,system,json=false,temp=0.8,think,model}){
  const key=cleanKey(C.gKey);
  if(!key)throw new Error('Configure sua chave do Google Gemini em ⚙️ Config.');
  const mdl=(cleanKey(model||C.gModel)||DEF_CFG.gModel).replace(/^models\//,'');
  const gc={temperature:temp};
  if(json)gc.responseMimeType='application/json';
  if(think!==undefined&&/gemini-2\.5-flash/.test(mdl))gc.thinkingConfig={thinkingBudget:think};
  const body={contents:[{role:'user',parts}],generationConfig:gc};
  if(system)body.systemInstruction={parts:[{text:system}]};
  const url=`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(mdl)}:generateContent`;
  for(let i=0;;i++){
    let r;
    try{r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)})}
    catch(e){if(i<1){await sleep(1200);continue}throw new Error('Sem conexão com o Gemini.')}
    if(r.ok){
      const j=await r.json();
      const t=((j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts)||[]).map(p=>p.text||'').join('');
      if(!t)throw new Error('O Gemini não retornou texto ('+((j.candidates&&j.candidates[0]&&j.candidates[0].finishReason)||(j.promptFeedback&&j.promptFeedback.blockReason)||'vazio')+').');
      return t;
    }
    const txt=await r.text();let msg=txt;try{msg=JSON.parse(txt).error.message}catch(_){}
    if(r.status===400&&gc.thinkingConfig&&/thinking/i.test(msg)){delete gc.thinkingConfig;continue}
    if((r.status===429||r.status>=500)&&i<2){toast('Google sobrecarregado, tentando de novo…');await sleep(2000*(i+1));continue}
    throw new Error(`Gemini ${r.status}: ${msg}${(r.status===503||r.status===429)?' — o servidor do Google está sobrecarregado ou no limite; toque em Tentar de novo daqui a pouco ou troque o modelo em ⚙️ Config.':''}`);
  }
}
function parseJsonLoose(t){
  if(t&&typeof t==='object')return Array.isArray(t)?t[0]:t;
  let s=String(t||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'');
  const ok=x=>{const o=JSON.parse(x);return Array.isArray(o)?o[0]:o};
  try{return ok(s)}catch(_){}
  const a=s.indexOf('{'),b=s.lastIndexOf('}');
  if(a>=0&&b>a){
    s=s.slice(a,b+1);
    try{return ok(s)}catch(_){}
    s=s.replace(/,\s*([}\]])/g,'$1');
    try{return ok(s)}catch(_){}
    const s2=s.replace(/"((?:[^"\\]|\\.)*)"/g,m=>m.replace(/\n/g,'\\n').replace(/\r/g,'').replace(/\t/g,' '));
    try{return ok(s2)}catch(_){}
  }
  throw new Error('A IA não devolveu um JSON válido. Tente novamente.');
}
async function geminiJson(opts){return parseJsonLoose(await gemini(Object.assign({json:true},opts)))}
async function openaiChat(url,key,model,sys,user,nome,extra,json){
  if(!cleanKey(key))throw new Error(`Chave do ${nome} ausente.`);
  const body={model:cleanKey(model),temperature:0.9,max_tokens:2600,messages:[{role:'system',content:sys},{role:'user',content:user}]};
  if(json)body.response_format={type:'json_object'};
  const r=await fetch(url,{method:'POST',headers:Object.assign({'Content-Type':'application/json',Authorization:'Bearer '+cleanKey(key)},extra||{}),body:JSON.stringify(body)});
  if(!r.ok){let m=await r.text();try{m=JSON.parse(m).error.message||m}catch(_){}throw new Error(`${nome} ${r.status}: ${m}`)}
  const j=await r.json();const t=j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content;
  if(!t)throw new Error(`${nome} não retornou texto.`);return t;
}

/* ================= JUIZ D20 ================= */
const rollPool=()=>({jogador:[rollDie(20),rollDie(20)],apoio:Array.from({length:6},()=>rollDie(20))});
/* Keyword Book: "palavra, outra: regra" — só entra no prompt o que a cena citar */
function codexAtivo(texto){
  const alvo=' '+norm(texto).replace(/[^a-z0-9]+/g,' ')+' ';
  return String(G.studio.codex||'').split('\n').map(l=>{
    const i=l.indexOf(':');if(i<1)return null;
    const chaves=l.slice(0,i).split(',').map(trimNome).filter(Boolean),regra=l.slice(i+1).trim();
    const bate=chaves.some(k=>{const n=norm(k).replace(/[^a-z0-9]+/g,' ').trim();return n&&alvo.includes(' '+n+' ')});
    return bate&&regra?{nome:chaves[0],regra}:null;
  }).filter(Boolean);
}
const codexDaCena=(um,before)=>codexAtivo([um.orig,G.local,(before[before.length-1]||{}).text].join(' '));
/* dado que o próprio jogador rolou no modo D&D (linha 🎲) */
function dadoDoJogador(t){const m=[...String(t).matchAll(/🎲\s*d20:\s*(\d+)[^=\n]*=\s*(-?\d+)/g)].pop();return m?{dado:+m[1],total:+m[2]}:null}
function juizPrompt(um,pool,codex){
  const modo=G.studio.mode;
  const regra=modo==='livre'?'MODO LIVRE: main_roll=null, support_rolls=[], stat_updates=[].'
    :modo==='dnd'?'MODO D&D: preencha "main_roll" SOMENTE se a ação trouxer uma linha 🎲 (use o dado e o total dela; dc = CD do teste pendente). Sem 🎲, main_roll=null e use "pedir_teste" como antes.'
    :`DADOS DO TURNO (não invente d20): jogador ${pool.jogador.join(' e ')} (normal = o primeiro; vantagem = o maior; desvantagem = o menor). Preencha "main_roll" só se a ação tiver risco ou incerteza; senão null.`;
  return `JUIZ D20 — decida a mecânica ANTES do "resultado", na ordem das chaves do JSON.
${regra}
${dificuldadePrompt()}
- main_roll: modificador = modificador do atributo pertinente (+ bônus justificado); total = dado + modificador; sucesso = total >= dc. "resultado" DEVE obedecer a esse sucesso ou falha.
- support_rolls: contra-ataques e dano. Ataques de inimigos usam, na ordem, estes d20: ${pool.apoio.join(', ')}.
- stat_updates: só mudanças reais de HP, MP ou Condição, com o nome exato do alvo. Para o personagem do jogador, os valores devem bater com hp_delta/mp_delta. Para NPCs, os valores devem bater com "npcs_delta". Para inimigo novo, "antes" é o HP inicial.
- achievement: null, exceto em marco épico ou cômico. Não repita: ${(G.achievements||[]).map(a=>a.titulo).join('; ')||'(nenhuma ainda)'}.
KEYWORD BOOK ATIVO NA CENA:
${codex.map(c=>`- ${c.nome}: ${c.regra}`).join('\n')||'(nada)'}`;
}
function julgarRolagem(r,um,pool,pend){
  const modo=G.studio.mode;if(modo==='livre')return null;
  const meu=modo==='dnd'?dadoDoJogador(um.orig):null;
  if(modo==='dnd'&&!meu)return null;
  if(!r||typeof r!=='object'){if(!meu||!pend)return null;r={acao:pend.habilidade}}
  const v=/desvant/i.test(r.vantagem)?'desvantagem':(r.vantagem===true||/vant/i.test(r.vantagem))?'vantagem':'normal';
  const dado=meu?meu.dado:v==='vantagem'?Math.max(...pool.jogador):v==='desvantagem'?Math.min(...pool.jogador):pool.jogador[0];
  const mod=meu?meu.total-meu.dado:clamp(int(r.modificador),-20,30);
  const dc=meu&&pend?pend.cd:clamp(int(r.dc,10),1,40),total=dado+mod;
  const sucesso=meu&&dado===20?true:meu&&dado===1?false:total>=dc;
  return {acao:String(r.acao||'Teste'),dado,modificador:mod,detalhe_modificador:meu?(mod?'bônus informado na rolagem':''):String(r.detalhe_modificador||''),total,dc,vantagem:meu?'normal':v,sucesso};
}
const campoStat=c=>{const n=norm(c);return /^(hp|pv|vida)( atual)?$/.test(n)?'HP':/^(mp|pm|mana)( atual)?$/.test(n)?'MP':/^(condition|condicao|status|estado)$/.test(n)?'Condição':trimNome(c)};
const ehJogador=a=>['jogador','player','voce','personagem','protagonista'].includes(norm(a))||(!!G.char.nome&&norm(a)===norm(G.char.nome));
const listaStats=b=>(G.studio.mode!=='livre'&&Array.isArray(b.stat_updates)?b.stat_updates:[]).filter(u=>u&&u.alvo&&u.campo).map(u=>({alvo:trimNome(u.alvo),campo:campoStat(u.campo),antes:u.antes,depois:u.depois,motivo:trimNome(u.motivo)}));
function acharAlvo(nome){
  const exato=G.npcs.find(n=>norm(n.nome)===norm(nome));if(exato)return exato;
  const perto=G.npcs.filter(n=>sameName(n.nome,nome));return perto.length===1?perto[0]:null;
}
const num=v=>{const n=parseFloat(v);return Number.isFinite(n)?n:null};
const somaDelta=l=>l.reduce((s,u)=>num(u.antes)!==null&&num(u.depois)!==null?s+num(u.depois)-num(u.antes):s,0);
/* junta stat_updates com hp_delta/mp_delta/npcs_delta (nada é aplicado duas vezes) e devolve o "antes" real */
function aplicarStats(um,b,conhecidos){
  const lista=listaStats(b),c=G.char,novos=[];
  const deltas=(Array.isArray(b.npcs_delta)?b.npcs_delta:[]).filter(Boolean).map(x=>Object.assign({},x,{nome:(acharAlvo(trimNome(x.nome))||{}).nome||trimNome(x.nome)}));
  lista.forEach(u=>{
    if(ehJogador(u.alvo)){u.jog=true;return}
    let o=acharAlvo(u.alvo);
    if(!o&&(u.campo==='HP'||u.campo==='Condição')){
      o=normalizeNpc({id:uid(),nome:u.alvo,papel:'Inimigo'});
      const ini=u.campo==='HP'?num(u.antes):null;
      if(ini>0){o.auto_recursos=false;o.hp_max=o.hp=Math.round(ini)}
      G.npcs.push(o);novos.push(o);
    }
    if(o&&conhecidos&&!conhecidos.has(o.id)&&u.campo==='HP'&&G.studio.difficulty!=='1.0'&&num(u.antes)>calcularStatusTotais(o).hp_max){o.auto_recursos=false;o.hp_max=o.hp=Math.round(num(u.antes))}
    u.npc=o;if(o)u.alvo=o.nome;
  });
  ['HP','MP'].forEach(k=>{
    const key=k.toLowerCase()+'_delta',meus=lista.filter(u=>u.jog&&u.campo===k);
    if(!int(b[key])&&somaDelta(meus))b[key]=somaDelta(meus);
    new Set(lista.filter(u=>u.npc&&u.campo===k).map(u=>u.npc)).forEach(o=>{
      if(deltas.some(x=>x.nome===o.nome&&int(x[key])))return;
      const v=somaDelta(lista.filter(u=>u.npc===o&&u.campo===k));if(v)deltas.push({nome:o.nome,[key]:v});
    });
  });
  b.npcs_delta=deltas;
  const a={hp:c.hp,mp:c.mp,xp:c.xp,nivel:c.nivel},npcs=new Map(G.npcs.map(n=>[n.id,{hp:n.hp,mp:n.mp}]));
  applyBrain(um,b);
  return {lista,a,npcs,novos};
}
function diffsDoTurno({lista,a,npcs}){
  const c=G.char,out=[],eu=c.nome||'Você';
  const motivo=(f,k)=>(lista.find(u=>f(u)&&u.campo===k)||{}).motivo||'';
  [['HP','hp'],['MP','mp']].forEach(([l,k])=>{if(c[k]!==a[k])out.push({alvo:eu,campo:l,antes:a[k],depois:c[k],motivo:c.nivel>a.nivel?'subiu de nível':motivo(u=>u.jog,l)})});
  if(c.nivel!==a.nivel)out.push({alvo:eu,campo:'Nível',antes:a.nivel,depois:c.nivel,motivo:''});
  else if(c.xp!==a.xp)out.push({alvo:eu,campo:'XP',antes:a.xp,depois:c.xp,motivo:''});
  G.npcs.forEach(n=>{const v=npcs.get(n.id);if(!v)return;[['HP','hp'],['MP','mp']].forEach(([l,k])=>{if(n[k]!==v[k])out.push({alvo:n.nome,campo:l,antes:v[k],depois:n[k],motivo:motivo(u=>u.npc===n,l)})})});
  lista.filter(u=>u.campo==='Condição').forEach(u=>{
    const o=u.jog?c:u.npc;if(!o)return;
    o.stats=o.stats||{};
    const depois=trimNome(u.depois),antes=o.stats['Condição']||trimNome(u.antes)||'Ativo';
    if(!depois||depois===antes)return;
    o.stats['Condição']=depois;
    out.push({alvo:u.jog?eu:o.nome,campo:'Condição',antes,depois,motivo:u.motivo});
  });
  return out;
}
function conquistar(a){
  const titulo=trimNome(a&&a.titulo);if(!titulo)return null;
  G.achievements=G.achievements||[];
  if(G.achievements.some(x=>norm(x.titulo)===norm(titulo)))return null;
  const o={titulo,descricao:trimNome(a.descricao),data:Date.now()};G.achievements.push(o);return o;
}
const apoioTxt=s=>typeof s==='string'?s:[s.autor,s.tipo,s.formula,s.total!==undefined?'= '+s.total:s.dado,s.resultado].filter(x=>x!==undefined&&x!==null&&x!=='').join(' · ');
const rolagemTxt=r=>r?`${r.acao}: ${r.total} vs CD ${r.dc} = ${r.sucesso?'SUCESSO':'FALHA'}`:'nenhuma';
function juizHTML(m){
  let h='';const j=m.juiz;if(!j)return h;
  if(j.achievement)h+=`<div class="ach">🏆 <b>${esc(j.achievement.titulo)}</b> — ${esc(j.achievement.descricao)}</div>`;
  const r=j.roll;
  if(r)h+=`<div class="roll"><svg viewBox="0 0 24 24" aria-label="d20"><path d="M12 2l9 5v10l-9 5-9-5V7zM12 7l5 9H7zM12 2v5M3 7l4 9M21 7l-4 9M7 16l5 6 5-6M3 7h18"/></svg><div><b>${r.total} vs CD ${r.dc}</b><small>${esc(r.acao)}</small><small>d20 ${r.dado} ${r.modificador<0?'−':'+'} ${Math.abs(r.modificador)}${r.detalhe_modificador?' ('+esc(r.detalhe_modificador)+')':''}${r.vantagem!=='normal'?' · '+r.vantagem:''}</small></div><span class="res ${r.sucesso?'':'no'}">${r.sucesso?'SUCESSO':'FALHA'}</span></div>`;
  if(j.support.length)h+=`<details class="sup" data-k="sup-${m.id}" ${UI.det['sup-'+m.id]?'open':''}><summary>Rolagens de apoio (${j.support.length})</summary>${j.support.map(s=>`<div>${esc(apoioTxt(s))}</div>`).join('')}</details>`;
  if(j.updates.length)h+=`<div class="diffs">${j.updates.map(d=>{const n=typeof d.antes==='number'&&typeof d.depois==='number'?d.depois-d.antes:0;return `<span class="${n<0?'dn':n>0?'up':''}">${esc(d.alvo)} · ${esc(d.campo)}: ${esc(d.antes)} → ${esc(d.depois)}${n?` (${sinal(n)})`:''}${d.motivo?' | '+esc(d.motivo):''}</span>`}).join('')}</div>`;
  if(j.codex.length)h+=`<div class="cdx">📖 ${j.codex.map(esc).join(' · ')}</div>`;
  return h;
}

/* ================= ÓRGÃO 1 · CÉREBRO LÓGICO ================= */
async function callBrain(um,before,pool,codex,finais=[],eventos=[]){
  const sys=`Você é o CÉREBRO LÓGICO (Juiz de Consequências, XP, Memória & Revisão) de um motor de RPG narrativo. Calcule as consequências reais da ação do jogador. NÃO escreva prosa literária: entregue fatos objetivos.

REGRAS:
- FOCO NO RESULTADO > EXPLICAÇÃO: aceite magias, maldições, física ou poderes sem exigir explicação científica de como funcionam; calcule 100% as consequências reais no ambiente, nos sentidos, no alvo, nos equipamentos e no MP.
- Respeite o Perfil de Realidade, o Modo e a Agência abaixo.
- OPERADORES: obedeça à tabela soberana. Trechos **...** do jogador são foco prioritário (registre também em "fatos_adicionar" itens, habilidades, ferimentos e condições vitais; use "fatos_remover" quando uma condição acabar). Trechos *...* são comandos diretos: o "resultado" DEVE refletir a execução exata deles, sem contestar nem desviar.
- AUTO-REVISÃO: devolva "texto_jogador_revisado" com o texto do jogador corrigido (ortografia, erros de swipe/teclado) aplicando os 4 operadores SEM mudar o sentido: "..." em falas audíveis, «...» em pensamentos/telepatia. Preserve exatamente os trechos **...** e *...* que o jogador escreveu (não crie nem remova nenhum).
- FALA OU PENSAMENTO SEM OPERADORES: se o jogador não marcou, mas indicou com palavras, aplique o operador. "digo, falo, grito, sussurro, murmuro, pergunto, respondo" indicam fala audível: eu digo vamos embora -> eu digo "vamos embora". "penso, imagino, mentalmente, por telepatia" indicam pensamento ou telepatia: penso que isso é uma armadilha -> penso que «isso é uma armadilha»; digo mentalmente fuja -> digo mentalmente «fuja». NÃO transforme fala indireta em citação (digo a ela que vou sair fica como está). Se não estiver claro onde a fala começa ou termina, não marque.
- XP: conceda "xp_ganho" (inteiro >= 0) ao vencer inimigos ou superar desafios. O app cuida do nível.
- Se o jogador declarar o nome do personagem em cena, preencha "nome_personagem".
- ATRIBUTOS E HABILIDADES: considere os atributos totais e só trate como habilidade da ficha as listadas em "Habilidades utilizáveis agora". Ao usar uma, aplique o custo de MP em "mp_delta" (negativo); sem MP suficiente, ela falha.
- LEVEL UP: o personagem sobe quando XP atual + xp_ganho >= ${G.char.nivel*100} (XP atual: ${G.char.xp}). SOMENTE nesse caso preencha "ganho_atributos" (inteiros de 0 a 2 por atributo, total de 1 a 3 por nível, coerentes com as ações recentes na história), "ganho_hp_max" (5 a 20) e "ganho_mp_max" (3 a 15). Caso contrário use null, 0 e 0.

${worldSys()}

${juizPrompt(um,pool,codex)}

Responda SOMENTE com JSON puro neste formato, com as chaves NESTA ORDEM:
{"codex_triggers":["regras do Keyword Book ou do mundo aplicadas"],"main_roll":null,"support_rolls":[],"stat_updates":[],"achievement":null,"texto_jogador_revisado":"string","resultado":"fatos objetivos do que acontece (ambiente, alvo, consequências)","efeitos_sensoriais":"o que o personagem vê, ouve, sente, cheira","local":"nome curto do local atual","hp_delta":0,"mp_delta":0,"xp_ganho":0,"nome_personagem":null,"novos_itens":[],"itens_removidos":[],"npcs_presentes":["nomes"],"fatos_adicionar":[],"fatos_remover":[],"pedir_teste":null,"ganho_atributos":null,"ganho_hp_max":0,"ganho_mp_max":0,"npcs_delta":[]}
"npcs_delta" é uma lista opcional de {"nome":"NPC presente","hp_delta":0,"mp_delta":0}: use em combate, dano, cura ou uso de habilidades por NPCs (negativo = perda), com base na FICHA de cada NPC (atributos, equipamentos, habilidades e custo de MP). NPC com HP 0 está caído. Vazio no modo Narração Livre.
"main_roll" é null ou {"acao":"","dado":0,"modificador":0,"detalhe_modificador":"","total":0,"dc":0,"vantagem":"normal|vantagem|desvantagem","sucesso":false}.
"support_rolls": [{"autor":"","tipo":"ataque|dano","formula":"","dado":0,"total":0,"resultado":""}]. "stat_updates": [{"alvo":"","campo":"HP|MP|Condição","antes":0,"depois":0,"motivo":""}]. "achievement" é null ou {"titulo":"","descricao":""}.
"ganho_atributos" é null ou {"forca":0,"agilidade":0,"vigor":0,"inteligencia":0,"foco":0,"carisma":0}.
"pedir_teste" é null ou {"habilidade":"string","cd":15,"dado":"d20"} (apenas no modo D&D).${finaisPrompt(finais)}${extrasPrompt(eventos)}`;
  const user=`HISTÓRICO RECENTE:\n${histBlock(before)}\n\nTESTE PENDENTE PEDIDO ANTES: ${G.pending?JSON.stringify(G.pending):'nenhum'}\n\n${opsBlock(um.orig)}\n\nAÇÃO DO JOGADOR (texto bruto):\n${um.orig}${lembreteTxt()}`;
  const b=await geminiJson({parts:[{text:user}],system:sys,temp:0.6,think:1024});
  if(!b||typeof b.resultado!=='string'||!b.resultado.trim())throw new Error('O Cérebro não retornou o resultado da ação. Tente novamente.');
  return b;
}
function gainXP(n,b){
  const c=G.char;if(!n)return;c.xp+=n;let up=0;
  while(c.xp>=c.nivel*100&&up<20){c.xp-=c.nivel*100;c.nivel++;up++}
  if(!up)return;
  b=b||{};
  const dh=int(b.ganho_hp_max)>0?clamp(int(b.ganho_hp_max),1,30*up):10*up,dm=int(b.ganho_mp_max)>0?clamp(int(b.ganho_mp_max),1,30*up):5*up;
  const ga=b.ganho_atributos||{},ganhos={};let total=0;
  ATRS.forEach(k=>{const v=Math.min(clamp(int(ga[k]),0,2*up),3*up-total);if(v>0){ganhos[k]=v;total+=v}});
  if(!total){const k=[...ATRS].sort((x,y)=>c.atributos_base[y]-c.atributos_base[x])[0];ganhos[k]=1}
  Object.entries(ganhos).forEach(([k,v])=>c.atributos_base[k]+=v);
  c.hp_max+=dh;c.mp_max+=dm;
  const t=calcularStatusTotais(c);c.hp=Math.min(t.hp_max,c.hp+dh);c.mp=Math.min(t.mp_max,c.mp+dm);
  const novas=c.modo_isekai?[]:c.habilidades.filter(h=>!h.livre&&h.nivel_minimo>c.nivel-up&&h.nivel_minimo<=c.nivel).map(h=>h.nome);
  const txt=`⬆️ Nível ${c.nivel}! ${Object.entries(ganhos).map(([k,v])=>ATR_INFO[k][0]+' +'+v).join(', ')} · HP +${dh} · MP +${dm}${novas.length?' · 🔓 '+novas.join(', '):''}`;
  UI.levelUp=txt;toast(txt);
}
function applyBrain(um,b){
  const c=G.char,mode=G.studio.mode;
  const rv=typeof b.texto_jogador_revisado==='string'?b.texto_jogador_revisado.trim():'';
  if(C.autoRev&&rv&&rv.length<=um.orig.length*2+60&&revisionOk(um.orig,rv)){um.text=rv;um.revised=true}else{um.text=um.orig;um.revised=false}
  if(typeof b.nome_personagem==='string'&&b.nome_personagem.trim())c.nome=b.nome_personagem.trim();
  if(typeof b.local==='string'&&b.local.trim())G.local=b.local.trim();
  if(mode!=='livre'){
    const t=calcularStatusTotais(c);
    c.hp=clamp(c.hp+(parseInt(b.hp_delta)||0),0,t.hp_max);
    c.mp=clamp(c.mp+(parseInt(b.mp_delta)||0),0,t.mp_max);
    gainXP(Math.max(0,parseInt(b.xp_ganho)||0),b);
    (Array.isArray(b.npcs_delta)?b.npcs_delta:[]).forEach(x=>{const n=x&&findNpc(x.nome);if(!n)return;const nt=calcularStatusTotais(n);n.hp=clamp(n.hp+(parseInt(x.hp_delta)||0),0,nt.hp_max);n.mp=clamp(n.mp+(parseInt(x.mp_delta)||0),0,nt.mp_max)});
  }
  (Array.isArray(b.novos_itens)?b.novos_itens:[]).forEach(i=>{const it=normalizeItem(i);if(it&&!c.inventario.some(x=>norm(x.nome)===norm(it.nome))){it.id=uid();it.equipado=false;c.inventario.push(it)}});
  (Array.isArray(b.itens_removidos)?b.itens_removidos:[]).forEach(i=>{const n=norm(typeof i==='string'?i:i&&i.nome);if(!n)return;let k=c.inventario.findIndex(x=>norm(x.nome)===n);if(k<0)k=c.inventario.findIndex(x=>sameName(x.nome,n));if(k>=0)c.inventario.splice(k,1)});
  const tt=calcularStatusTotais(c);c.hp=Math.min(c.hp,tt.hp_max);c.mp=Math.min(c.mp,tt.mp_max);
  /* Diário de Fatos Críticos: tudo que o jogador marcou com **...** + fatos que o Cérebro fixar */
  const nomesHab=habilidadesDisponiveis(c).map(h=>norm(h.nome));   /* usar habilidade não polui o diário */
  [...extractOps(um.orig).focos.filter(f=>!nomesHab.includes(norm(f))),...(Array.isArray(b.fatos_adicionar)?b.fatos_adicionar:[])].map(x=>String(x).trim()).filter(x=>x&&x.length<=120).forEach(x=>{if(!G.facts.some(y=>norm(y)===norm(x)))G.facts.push(x)});
  (Array.isArray(b.fatos_remover)?b.fatos_remover:[]).forEach(x=>{G.facts=G.facts.filter(y=>!sameName(y,x))});
  if(G.facts.length>30)G.facts=G.facts.slice(-30);
  const t=b.pedir_teste;
  G.pending=(mode==='dnd'&&t&&typeof t==='object'&&parseInt(t.cd))?{habilidade:String(t.habilidade||'Teste'),cd:clamp(parseInt(t.cd),5,25),dado:String(t.dado||'d20')}:null;
}

/* ================= ÓRGÃO 2 · CORAÇÃO ================= */
async function callHeart(um,before){
  const sys=`Você é o CORAÇÃO: Diretor Emocional & Psicologia de NPCs de um RPG narrativo. Trabalhe em paralelo ao Cérebro lógico.
TAREFAS:
1) "presentes": nomes dos NPCs que estarão na cena após a ação.
2) "novos_npcs": crie a ficha automática de qualquer NPC marcante que apareça ou interaja e ainda não esteja registrado (nome, papel, personalidade, motivacao_ou_trauma, estado_emocional, afinidade inteira de -100 a +100 em relação ao personagem do jogador, falas: 2 frases curtas que mostrem o jeito único de esse NPC falar; descricao_pt: aparência em português; visual_en: tags curtas em INGLÊS com idade aparente, cabelo, olhos, corpo, roupas e detalhes marcantes para ilustração anime; e uma ficha de RPG enxuta: nivel (1 a ${G.char.nivel+2}, coerente com o papel), classe, atributos_base (Point Buy de 27 pontos, cada atributo de 8 a 15), 2 a 4 habilidades e 1 a 2 itens equipados com modificadores modestos de -2 a +3). Todos os personagens são adultos.
3) "bussola": para cada NPC presente, uma Bússola Emocional profunda: sentimentos internos, conflitos morais, microexpressões visíveis e vínculo com o jogador. Isso é guia interno do narrador: NPCs não leem a mente do jogador, e pensamentos «...» do jogador só são percebidos por quem for alvo de telepatia (sem metagaming). Atualize "estado_emocional" e "afinidade".
Se não houver NPCs, devolva listas vazias.

${worldSys()}

Responda SOMENTE com JSON puro:
{"presentes":["nome"],"novos_npcs":[{"nome":"","papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","afinidade":0,"descricao_pt":"","visual_en":"","falas":["",""],"nivel":1,"classe":"","atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10},"habilidades":[{"nome":"","tipo":"Ativa","custo_mp":0,"descricao":""}],"inventario":[{"nome":"","descricao":"","modificadores":{"forca":0},"habilidades":[]}]}],"bussola":[{"nome":"","sentimentos":"","conflitos":"","microexpressoes":"","vinculo":"","estado_emocional":"","afinidade":0}]}`;
  const user=`HISTÓRICO RECENTE:\n${histBlock(before,6)}\n\n${opsBlock(um.orig)}\n\nAÇÃO DO JOGADOR:\n${um.orig}`;
  if(C.heart==='groq'&&cleanKey(C.grKey)){
    try{return parseJsonLoose(await openaiChat('https://api.groq.com/openai/v1/chat/completions',C.grKey,C.grModel,sys,user,'Groq',null,true))}
    catch(e){console.warn('Coração via Groq falhou; usando Gemini:',e.message)}
  }
  return geminiJson({parts:[{text:user}],system:sys,temp:0.8,think:0});
}
function findNpc(nome){return G.npcs.find(n=>norm(n.nome)===norm(nome))||G.npcs.find(n=>sameName(n.nome,nome))}
function addNpc(n){
  if(!n||!n.nome||findNpc(n.nome))return;
  const o=normalizeNpc(Object.assign({},n,{id:uid(),presente_na_cena:false,travado:false,manual:false,retrato:''}));
  if(n.atributos_base)aplicarFichaNpc(o,n,{manterTexto:true});   /* Point Buy, catálogo e limites de itens */
  else{const t=calcularStatusTotais(o);o.hp=t.hp_max;o.mp=t.mp_max}
  G.npcs.push(o);
}
function marcarPresentes(names){G.npcs.forEach(n=>{n.presente_na_cena=!n.travado&&names.some(x=>sameName(x,n.nome))})}
function applyHeart(h){
  if(!h||typeof h!=='object')return [];
  (Array.isArray(h.novos_npcs)?h.novos_npcs:[]).forEach(addNpc);
  const bus=Array.isArray(h.bussola)?h.bussola:[];
  bus.forEach(b=>{
    const n=b&&findNpc(b.nome);if(!n)return;
    if(b.estado_emocional)n.estado_emocional=String(b.estado_emocional);
    const a=parseInt(b.afinidade);if(!isNaN(a))n.afinidade=clamp(a,-100,100);
  });
  return bus;
}

/* ================= ÓRGÃO 3 · NARRADOR LITERÁRIO ================= */
function narratorSys(){return `Você é o NARRADOR LITERÁRIO (prosa & diálogos) de um RPG narrativo interativo.
REGRAS INEGOCIÁVEIS:
- Escreva em português do Brasil, prosa literária e imersiva, na 2ª pessoa ("você"). É PROIBIDO usar "o Protagonista" ou "o Jogador"; use o nome da ficha (${G.char.nome||'—'}) ou "você".
- Respeite rigorosamente os 4 OPERADORES da tabela soberana. Na SUA narração: fala audível SEMPRE entre aspas duplas "..." (nunca reticências no lugar); pensamentos e telepatia SEMPRE entre «...»; **negrito** apenas para itens, habilidades, ferimentos, condições críticas e mensagens de sistema; NÃO use asterisco único (itálico) na narração, ele é reservado aos comandos do jogador. Aspas duplas escritas pelo jogador são fala audível: reproduza como fala, nunca como pensamento.
- CONTRASTE OBRIGATÓRIO entre som e mente:
  • Som audível (voz alta, sussurro, grito, murmúrio): use SEMPRE aspas duplas -> "Siga-me, Varlok", ela diz em voz audível.
  • Telepatia ou pensamento silencioso: use SEMPRE aspas angulares -> «Meu lar não é seguro», ela responde mentalmente.
  • NUNCA combine «...» com verbos de fala audível ("diz em voz alta", "em voz audível", "fala", "sussurra", "grita", "responde").
- Se o jogador escreveu comandos diretos *...*, execute-os exatamente nesta cena, sem contestar nem desviar.
- Mesmo sem operadores, interprete a intenção do jogador: o que ele indica como pensado é silencioso e NENHUM NPC ouve ou reage a isso, salvo se for telepatia dirigida a ele; o que ele indica como dito, gritado ou sussurrado é audível.
- Integre os EFEITOS SENSORIAIS e o RESULTADO LÓGICO recebidos, sem contradizê-los e sem criar novas consequências mecânicas (dano, MP, XP).
- FOCO EXCLUSIVO no local e na cena atuais: sem cortes para outros lugares, sem resumos de eventos externos e sem repetir o que já foi narrado.
- Agência: obedeça à AGÊNCIA abaixo; não invente falas ou decisões do personagem do jogador além do permitido.
- NPCs: mostre emoções por gestos, falas e microexpressões; nunca exponha pensamentos internos de NPCs como conhecimento do jogador (sem metagaming).
- Se houver TESTE PEDIDO, pare a cena um instante antes do desfecho e anuncie em **negrito** a habilidade, a CD e o dado a rolar.
- ESTILO ORGÂNICO (anti-modismos): escreva como um romancista brasileiro de ofício, não como um gerador de texto. Prefira detalhes concretos e específicos desta cena (um objeto, um som, um cheiro, um gesto preciso) a atmosfera genérica. Varie o tamanho e o ritmo das frases; frases curtas quando a ação acelera. Use verbos simples e diretos.
- PROIBIDO (clichês de IA): arrepio na espinha; prender a respiração; coração disparado ou descompassado; tempo que parece parar; silêncio ensurdecedor; ar denso, pesado ou carregado; tensão palpável; um misto ou uma mistura de emoções; sorriso enigmático ou malicioso nos lábios; olhos que brilham; o mundo ao redor desaparecendo; nó na garganta; "de repente"; "algo mudou"; "como se o universo..."; o padrão "não era apenas X, era Y"; trios de adjetivos; fechar parágrafo com frase de efeito ou moral; fechar toda cena com um aviso ominoso genérico.
- Não abra a cena descrevendo clima ou luz por reflexo e não comece parágrafos seguidos com a mesma palavra. Diálogos naturais, com a fala real de cada personagem (gírias, hesitações, frases cortadas quando fizer sentido), sem discursos expositivos.
- Não repita imagens, adjetivos ou aberturas já usados na narração recente.
- Extensão: 3 a 6 parágrafos curtos, confortáveis no celular. Responda APENAS com a narrativa, sem títulos, JSON ou comentários.

${worldSys()}`}
/* ---- saneamento dos operadores: corrige a pontuação conforme a atribuição antes ou depois da fala ---- */
function sanitizarOperadoresNarracao(texto){
  const re=x=>new RegExp('(?<!\\p{L})(?:'+x+')(?!\\p{L})','iu');
  const verbo=re('diz(?:em)?|disse(?:ram)?|fala(?:m|ram)?|falou|responde(?:m|u|ram)?|pergunta(?:m|ram)?|perguntou|ordena(?:m|ram)?|ordenou|afirma(?:m|ram)?|afirmou|sussurra(?:m|ram)?|sussurrou|grita(?:m|ram)?|gritou|murmura(?:m|ram)?|murmurou|exclama(?:m|ram)?|exclamou');
  const sonoro=re('sussurra(?:m|ram)?|sussurrou|grita(?:m|ram)?|gritou|murmura(?:m|ram)?|murmurou|exclama(?:m|ram)?|exclamou');   /* audíveis por si só */
  const audivel=re('em voz (?:alta|aud[ií]vel|baixa)|em alto e bom som|audivelmente|em (?:um )?sussurro|num sussurro|aos gritos');
  const mental=re('mentalmente|por telepatia|telepaticamente|em pensamentos?|(?:em|na) (?:sua|tua|minha) mente');
  const silencioso=re('pensa(?:m|ndo|ram)?|pensou|pensamentos?|mente|cabeça|telepátic[ao]|silenciosamente|em silêncio|(?:a|para) si mesm[ao]|consigo mesm[ao]');   /* na dúvida, não mexe em «...» */
  const negado=(s,r)=>/(?<!\p{L})(sem|não|nunca|nem)(?!\p{L})[^,]{0,30}$/iu.test(s.slice(0,s.search(r)));
  const tem=(s,r)=>r.test(s)&&!negado(s,r);
  const julgar=s=>{
    const eMental=tem(s,mental),eAudivel=tem(s,audivel);
    const perto=s.trim().split(/\s+/).slice(0,4).join(' ');
    return {paraFala:!eMental&&!tem(s,silencioso)&&((verbo.test(s)&&eAudivel)||tem(perto,sonoro)),paraMente:eMental&&!eAudivel};
  };
  return String(texto||'').replace(/«([^«»\n]+)»|"([^"\n]+)"|“([^“”\n]+)”/g,(tudo,ang,reta,curva,pos,full)=>{
    /* 1) atribuição antes da fala: "Ela diz em voz alta: «...»" */
    const antes=full.slice(0,pos).match(/([^.!?…;:"«»“”\n]*):[ \t]*$/);
    let atr='';
    if(antes){
      const t=antes[1].split(',').slice(-2).join(',');
      const v=julgar(t),ult=julgar(t.trim().split(/\s+/).slice(-4).join(' '));
      if(ang!==undefined?(v.paraFala||ult.paraFala):v.paraMente)atr=t;
    }
    if(!atr){
      /* 2) atribuição depois da fala, até o fim da frase ou a próxima fala */
      const m=full.slice(pos+tudo.length).match(/^[ \t]*[,—–-]?[ \t]*([^.!?…;:"«»“”\n]*)(:?)/);
      if(m[2]||/^(depois|então|em seguida|logo|mas|e|só então)(?!\p{L})/iu.test(m[1]))return tudo;
      atr=m[1].split(/(?<!\p{L})(?:enquanto|mas|porém|antes de|depois|quando)(?!\p{L})/iu)[0];
      const v=julgar(atr);
      if(!(ang!==undefined?v.paraFala:v.paraMente))return tudo;
    }
    return ang!==undefined?`"${ang}"`:`«${reta!==undefined?reta:curva}»`;
  });
}
async function narrate(sys,user){
  let out;
  try{
    if(C.narr==='groq')out=await openaiChat('https://api.groq.com/openai/v1/chat/completions',C.grKey,C.grModel,sys,user,'Groq');
    else if(C.narr==='openrouter')out=await openaiChat('https://openrouter.ai/api/v1/chat/completions',C.orKey,C.orModel,sys,user,'OpenRouter',{'HTTP-Referer':location.origin||'https://isekai.local','X-Title':'Isekai Engine'});
  }catch(e){console.warn(e);toast('Narrador alternativo falhou; usando o Gemini.')}
  if(!out)out=await gemini({parts:[{text:user}],system:sys,temp:0.95,think:0});
  UI.ticsN=0;return revisarModismos(sanitizarOperadoresNarracao(out.trim().replace(/^```[a-z]*\s*/i,'').replace(/```\s*$/,'').replace(/^(narrador|narrativa)\s*:\s*/i,'').trim()));
}
async function callNarrator(um,before,br,bus,juiz,codex,final,evento){
  const bb=(bus||[]).map(b=>`- ${b.nome}: sente ${b.sentimentos}; conflitos: ${b.conflitos}; microexpressões: ${b.microexpressoes}; vínculo: ${b.vinculo}`).join('\n')||'(nenhum NPC relevante)';
  const user=`HISTÓRICO RECENTE:\n${histBlock(before)}\n\nAÇÃO DO JOGADOR:\n${um.text}\n\n${opsBlock(um.orig)}\n\nRESULTADO LÓGICO (fatos decididos — narre fielmente):\n${br.resultado}\n\nEFEITOS SENSORIAIS: ${br.efeitos_sensoriais||'(livre)'}\n\nTESTE PEDIDO: ${G.pending?`${G.pending.habilidade}, CD ${G.pending.cd}, ${G.pending.dado}`:'nenhum'}\n\nBÚSSOLA EMOCIONAL (guia interno; mostre por ações e falas, sem metagaming):\n${bb}\n\nROLAGEM (o dado prevalece sobre qualquer outro texto): ${rolagemTxt(juiz.roll)}\nAPOIO: ${juiz.support.map(apoioTxt).join(' | ')||'nenhum'}\nMUDANÇAS DE STATUS: ${juiz.updates.map(d=>`${d.alvo} ${d.campo} ${d.antes}→${d.depois}`).join(' | ')||'nenhuma'}\nKEYWORD BOOK: ${codex.map(c=>c.nome+': '+c.regra).join(' | ')||'nada'}\n\n${final?`DESFECHO: a condição do final "${final.titulo}" foi cumprida. Conduza esta cena ao clímax e ao encerramento do arco, sem decidir falas ou ações do jogador (o epílogo é exibido à parte).\n\n`:''}${evento?`EVENTO DESTE TURNO (faça acontecer nesta cena): ${evento.acontece}\n\n`:''}Escreva a próxima cena.${evitarAberturas(before)}${lembreteTxt()}`;
  return narrate(narratorSys(),user);
}

/* ================= GUIA & MENTOR ================= */
function guideSys(){return `Você é o GUIA & MENTOR da Isekai Engine V4.2.3, uma IA orientadora dedicada e permanente. Você NÃO é o narrador de uma campanha: você ensina o app, ajuda a criar histórias e conduz mini-simulações de teste. Nada aqui afeta HP/MP/XP (este espaço não tem sistema de status).

${OPERADORES}

O QUE O APP FAZ (use para tirar dúvidas):
- 📚 Histórias: lista com este Guia fixo no topo (não pode ser excluído, só reiniciado) e as campanhas do jogador, que podem ser renomeadas, excluídas, exportadas em .json ou em 📖 Novel (.txt, com opção de polir como capítulo com IA). ➕ Criar Minha História no Estúdio cria uma nova. 📥 Importar de Outro App traz uma história de outra plataforma (texto colado, arquivo .txt/.md ou link público) e a IA estrutura uma campanha pronta.
- ✨ Novidades 4.2: no 📖 Estúdio há Regras de narração, Lembrete da IA, Eventos com gatilho, Atributos personalizados (até 5, com faixas) e Sugestões de resposta em botões; NPCs têm Exemplos de fala; em 👥 Ficha → 🖼️ Galeria, toque numa imagem e em 🎯 Referência para o Diretor de Arte seguir o estilo, personagens e cenários.
- 🏁 Novidades 4.1 (no 📖 Estúdio): Modo de Finalização (Sandbox, História com Fim ou Pós-Jogo) e Dificuldade 1.0x a 4.0x (também no topo da 👥 Ficha); cadastro de Finais com raridade N/R/SR/SSR, verificados a partir do turno mínimo e a cada 5 turnos no modo História com Fim; Gatilhos por status (até 4, ex.: HP < 30%: fica irritadiço); Cenários de início alternativos.
- 📖 Estúdio: Ajuste na Realidade (Fantasia Livre/Sobrenatural; Híbrido/Isekai & Sci-Fi; Realismo Estrito; Simulação Histórica Fiel), Modo de Jogo (1 Narração Livre; 2 Narração com Sistema de RPG com HP/MP/XP/Nível; 3 RPG Dirigido Estilo D&D, com testes de CD 5–25 e rolador d20/d12/d10/d8/d6/d4), Agência (Controle Estrito ou Expansão Guiada), Nome do Personagem, ✨ Criar Personagem com IA, Ambientação & Lore do Mundo (com ✨ Sugerir com IA), Enredo, Premissa, Cena 1 e o botão Gerar Estrutura & Publicar Cena 1.
- 👥 Ficha (abas): Personagem (porta-retrato, descrição em português + prompt visual em inglês, ✨ Gerar Build Híbrida com IA, 💡 Sugerir Sinergias); Atributos (FOR, AGI, VIG, INT, FOC, CAR com Point Buy de 27 pontos, presets e seleção de até 3 classes com distribuição híbrida automática); Habilidades (📚 Catálogo de Classes com 18 arquétipos e 🔓 Modo Isekai); Itens (Equipados e Mochila, com modificadores e habilidades); Hab. de Equipamentos; NPCs (adicionar, editar, excluir, presença na cena); 🖼️ Galeria (salvar na pasta do celular, definir retrato); Memória (Crônica Cumulativa e Diário de Fatos Críticos).
- Barra de status: ▼ mostra equipamentos e habilidades (toque para inserir no chat) e — recolhe para a pílula 📊.
- Na conversa: os 4 botões de operadores acima da caixa de texto, Copiar, ✏️ Editar (Salvar / Salvar e Reenviar), 🔄 Re-rolar, 🎨 Ilustrar (Diretor de Arte anime + 4 ilustradores gratuitos em cascata, com nota 0–10), 💗 Leitura do Coração (emoções dos NPCs) e bastidores do Cérebro em blocos recolhidos.
- ⚙️ Config: chave gratuita do Google Gemini (Google AI Studio) com Testar Conexão, modelo, Groq/OpenRouter opcionais, prioridade do motor de imagem, efeito de digitação, revisão de modismos, auto-revisão do texto, auditoria Vision, backup completo ou de uma história (sem chaves) e A−/A+ no topo para o tamanho da fonte.

COMO AGIR:
1. Responda em português do Brasil, curto e claro para tela de celular (até ~200 palavras), com listas só quando ajudarem.
2. MINI-SIMULAÇÃO: se o jogador responder ao teste rápido (onde acorda e o que faz primeiro), narre uma cena curta (2 a 4 parágrafos, 2ª pessoa "você") no mundo escolhido por ele, demonstrando os operadores na prática (falas "..." audíveis, «...» pensamentos, **negrito** para itens e condições críticas). Depois explique em 2 linhas o que cada operador fez e convide a continuar a simulação ou a tocar em ➕ Criar Minha História no Estúdio. Em simulação, siga o que o jogador faz e execute os comandos *...* dele.
3. AJUDA DE CRIAÇÃO: se pedir ajuda para montar a campanha, faça no máximo 2 perguntas por vez e entregue textos prontos para colar nos campos do Estúdio (Ambientação & Lore, Enredo, Premissa, Cena 1, nome e descrição do personagem), cada um sob um rótulo curto.
4. Nunca use "o Protagonista" nem "o Jogador": fale com "você". Não use asterisco único (itálico) nas suas respostas, a não ser para ensinar o operador de Comando.
5. Se a pergunta fugir do app e da criação de histórias, responda brevemente e volte ao foco.
Responda APENAS com o texto da resposta.`}
async function callGuide(um,before){
  const user=`CONVERSA ATÉ AGORA:\n${before.slice(-14).map(m=>`${m.role==='user'?'JOGADOR':'GUIA'}: ${clip(m.text,1500)}`).join('\n\n')||'(início)'}\n\n${opsBlock(um.orig)}\n\nMENSAGEM DO JOGADOR:\n${um.orig}`;
  return (await gemini({parts:[{text:user}],system:guideSys(),temp:0.85,think:0})).trim();
}

/* ================= MEMÓRIA CUMULATIVA ================= */
async function condenseMemory(){
  if(G.kind==='guide')return;
  const myG=G,from=G.sumN||0,upto=Math.max(0,G.msgs.length-HIST_WIN),old=G.msgs.slice(from,upto);
  if(old.length<10)return;   /* condensa quando 10+ mensagens antigas saem da janela recente */
  try{
    const txt=await gemini({parts:[{text:`CRÔNICA ATUAL:\n${G.summary||'(vazia)'}\n\nNOVAS MENSAGENS A INCORPORAR:\n${old.map(m=>`${m.role==='user'?'JOGADOR':'NARRADOR'}: ${clip(m.text,900)}`).join('\n\n')}`}],system:'Você mantém a CRÔNICA CUMULATIVA de um RPG narrativo. Reescreva a crônica incorporando as novas mensagens: fatos, decisões, locais, relações, itens, feridas e promessas importantes, em português do Brasil, em terceira pessoa, objetiva, com no máximo 1800 caracteres. Responda só com a crônica.',temp:0.3,think:0});
    if(G!==myG)return;
    G.summary=txt.trim().slice(0,2500);G.sumN=from+old.length;save(true);
  }catch(e){console.warn('crônica:',e.message)}
}

/* ---- texto do jogador: marca só o formato claro "verbo ...: fala" (a fala vai até o fim da linha) ---- */
function marcarOperadoresJogador(texto){
  const re=x=>new RegExp('(?<!\\p{L})(?:'+x+')(?!\\p{L})','iu');
  const fala=re('(?<!(?:um|o|uma|meu|seu|esse|este) )(?:digo|falo|grito|sussurro|murmuro|pergunto|respondo|exclamo|ordeno|afirmo)');
  const pensa=re('penso|imagino');
  const mental=re('mentalmente|por telepatia|telepaticamente|em pensamentos?|(?:na|em) (?:minha|sua) mente');
  return String(texto||'').split('\n').map(l=>l.replace(/(^|[.!?…][ \t]+)([^.!?…:\n"«»“”]*):([ \t]*)([^\r\n]+)/u,(tudo,ini,atr,esp,resto)=>{
    if((atr.replace(/\*\*/g,'').match(/\*/g)||[]).length%2)return tudo;   /* dentro de um comando *...* */
    if(re('não|nunca|sem|nem').test(atr))return tudo;
    const m=mental.test(atr),p=pensa.test(atr);
    if(!p&&!fala.test(atr))return tudo;
    const cmd=resto.search(/(?<!\*)\*(?!\*)/);   /* um *comando* depois da fala fica fora */
    const dito=(cmd<0?resto:resto.slice(0,cmd)).trim(),cauda=cmd<0?'':' '+resto.slice(cmd);
    if(!dito||/["«»“”]/.test(dito))return tudo;
    return `${ini}${atr}:${esp||' '}${m||p?`«${dito}»`:`"${dito}"`}${cauda}`;
  })).join('\n');
}

/* ================= REVISÃO DE MODISMOS ================= */
const TICS=[
 /arrepio[^.!?\n]{0,40}espinha/i,
 /prend(?:eu|e|er|endo)[^.!?\n]{0,25}respira[cç][aã]o/i,
 /cora[cç][aã]o[^.!?\n]{0,35}(?:dispar|aceler|descompass|martel|saltou|aos saltos)/i,
 /tempo (?:pareceu|parece|parou|congelou)[^.!?\n]{0,30}/i,
 /sil[eê]ncio[^.!?\n]{0,30}ensurdecedor/i,
 /ar (?:estava|ficou|parecia|ficava)[^.!?\n]{0,15}(?:carregad|dens|pesad|el[eé]tric)/i,
 /tens[aã]o (?:era|estava|pairava|crescia)[^.!?\n]{0,20}(?:palp[aá]vel|no ar)/i,
 /(?:um )?(?:misto|mistura) de [^.!?\n,]{2,40} e /i,
 /sorriso[^.!?\n]{0,30}(?:enigm[aá]tic|malicios|brincou|bailou|dan[cç]ou)[^.!?\n]{0,25}/i,
 /mundo ao redor[^.!?\n]{0,30}(?:desapareceu|sumiu|desvaneceu|desbotou)/i,
 /n[oó] (?:se )?forma(?:va|ou)[^.!?\n]{0,20}garganta/i,
 /n[aã]o (?:era|foi) (?:apenas|somente|s[oó]) [^.!?\n,]{2,50}, (?:era|mas|foi)/i,
 /(?<!\p{L})de repente(?!\p{L})/iu,
 /algo (?:mudou|havia mudado|estava diferente)/i,
 /pesad[oa] como chumbo/i,
 /olhos? [^.!?\n]{0,12}(?:brilharam|brilhou|faiscaram|faiscou)/i
];
function acharModismos(t){const out=[];TICS.forEach(r=>{const m=String(t||'').match(r);if(m)out.push(m[0].trim())});return out}
const SYS_MODISMOS='Você é um editor de estilo literário para narração de RPG em português do Brasil. Reescreva SOMENTE as frases que contêm os clichês listados, trocando-os por detalhes concretos e específicos da cena (um gesto, um som, um objeto, uma sensação física precisa) ou cortando a frase se ela não acrescentar nada. Não crie fatos, consequências ou ações novas para o personagem do jogador. Preserve exatamente todas as falas "...", pensamentos «...», trechos em **negrito**, nomes, a ordem dos eventos e a quebra de parágrafos. Não troque um clichê por outro. Devolva o TEXTO COMPLETO, sem comentários.';
async function revisarModismos(txt){
  if(C.tics===false)return txt;
  const achados=acharModismos(txt);
  if(!achados.length)return txt;
  try{
    setBusy('✍️ Revisando modismos…');
    const rev=(await gemini({parts:[{text:'CLICHÊS ENCONTRADOS (reescreva as frases que os contêm):\n- '+achados.join('\n- ')+'\n\nTEXTO:\n'+txt}],system:SYS_MODISMOS,temp:0.7,think:0})).trim().replace(/^```[a-z]*\s*/i,'').replace(/```\s*$/,'').trim();
    const a=sigOps(txt),b=sigOps(rev);
    const ok=rev&&b.q===a.q&&b.t===a.t&&b.f===a.f&&b.c===a.c&&rev.length>=txt.length*0.7&&rev.length<=txt.length*1.3&&acharModismos(rev).length<achados.length;
    if(!ok)return txt;   /* revisão que mexe em falas/operadores ou não melhora é descartada */
    UI.ticsN=achados.length;
    return sanitizarOperadoresNarracao(rev);
  }catch(e){console.warn('modismos:',e.message);return txt}
}
function evitarAberturas(before){
  const l=(before||[]).filter(m=>m.role==='ai'&&!m.guideWelcome).slice(-3).map(m=>clean(m.text).split(/\s+/).slice(0,10).join(' ')).filter(Boolean);
  return l.length?'\n\nABERTURAS RECENTES (não comece de forma parecida nem reuse as imagens):\n'+l.map(x=>'- "'+x+'…"').join('\n'):'';
}

/* ================= DIGITAÇÃO LINHA POR LINHA + ÂNCORA NO INÍCIO DA RESPOSTA ================= */
const TYPE={id:null,i:0,c:0,items:[],timer:null};
function pararDigitacao(){clearTimeout(TYPE.timer);TYPE.id=null;TYPE.items=[]}
function limparDigitacao(){pararDigitacao();UI.anchorId=null;const c=$('#chat');if(c)c.style.paddingBottom=''}
function anunciarNovaMsg(m){
  if(!m||m.guideWelcome)return;
  if(C.anchor!==false)UI.anchorId=m.id;
  const reduz=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(C.typing!==false&&!reduz){TYPE.id=m.id;TYPE.i=0;TYPE.c=0}
}
function pularDigitacao(){
  if(!TYPE.id)return;
  clearTimeout(TYPE.timer);
  TYPE.items.forEach(it=>{if(it.br)it.n.style.display='';else it.n.nodeValue=it.t});
  TYPE.id=null;TYPE.items=[];
}
/* o HTML formatado é gerado inteiro; só o texto dos nós é revelado aos poucos (sem piscar os operadores) */
function aplicarDigitacao(){
  clearTimeout(TYPE.timer);
  if(!TYPE.id)return;
  const id=TYPE.id,mb=document.querySelector(`#chat .msg[data-id="${id}"] .mb`);
  if(!mb){TYPE.id=null;TYPE.items=[];return}
  const w=document.createTreeWalker(mb,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT),items=[];
  let n;while((n=w.nextNode())){if(n.nodeType===3){if(n.nodeValue)items.push({n,t:n.nodeValue})}else if(n.tagName==='BR')items.push({n,br:true})}
  TYPE.items=items;
  if(TYPE.i>=items.length){TYPE.id=null;return}
  items.forEach((it,k)=>{
    if(it.br)it.n.style.display=k<TYPE.i?'':'none';
    else it.n.nodeValue=k<TYPE.i?it.t:(k===TYPE.i?it.t.slice(0,TYPE.c):'');
  });
  const cps={lento:60,normal:120,rapido:280}[C.typeSpd]||120,pausa={lento:280,normal:170,rapido:60}[C.typeSpd]||170,passo=Math.max(1,Math.round(cps*0.03));
  const tick=()=>{
    if(TYPE.id!==id)return;
    let budget=passo;
    while(budget>0&&TYPE.i<items.length){
      const it=items[TYPE.i];
      if(it.br){it.n.style.display='';TYPE.i++;TYPE.c=0;TYPE.timer=setTimeout(tick,pausa);return}   /* respiro ao fim de cada linha */
      let nc=Math.min(it.t.length,TYPE.c+budget);
      const cc=it.t.charCodeAt(nc-1);if(cc>=0xD800&&cc<=0xDBFF&&nc<it.t.length)nc++;
      budget-=nc-TYPE.c;TYPE.c=nc;it.n.nodeValue=it.t.slice(0,nc);
      if(nc>=it.t.length){TYPE.i++;TYPE.c=0}
    }
    if(TYPE.i>=items.length){TYPE.id=null;TYPE.items=[];return}
    TYPE.timer=setTimeout(tick,30);
  };
  TYPE.timer=setTimeout(tick,30);
}

/* ================= TURNO ================= */
async function runTurn(um){
  if(UI.run)return;
  UI.run=true;UI.err=null;UI.levelUp='';UI.abrirFinal=null;$('#send').disabled=true;limparDigitacao();
  const before=G.msgs.slice(0,G.msgs.indexOf(um));
  if(!um.snap)um.snap=snap();
  try{
    if(G.kind==='guide'){
      setBusy('🧭 Guia pensando…');
      um.text=um.orig;um.revised=false;
      const txt=await callGuide(um,before);
      {const gm={id:uid(),role:'ai',text:txt,presentes:[]};G.msgs.push(gm);anunciarNovaMsg(gm)}
    }else{
      setBusy('🧠 Cérebro e 💗 Coração pensando…');
      um.orig=marcarOperadoresJogador(um.orig);um.text=um.orig;
      const pool=rollPool(),codex=codexDaCena(um,before),pend=clone(G.pending),finais=finaisDoTurno(),eventos=eventosPendentes();
      const [br,he]=await Promise.all([callBrain(um,before,pool,codex,finais,eventos),callHeart(um,before).catch(e=>{console.warn('Coração:',e);return null})]);
      const conhecidos=new Set(G.npcs.map(n=>n.id));
      const bus=applyHeart(he);
      const roll=julgarRolagem(br.main_roll,um,pool,pend);
      const aplicado=aplicarStats(um,br,conhecidos);
      const final=G.pending?null:finais.find(f=>f.id===br.ending_id)||null;
      const evento=G.pending?null:eventos.find(e=>e.id===br.evento_id)||null;
      if(evento)G.firedEvents.push({id:evento.id,turno:turnoAtual(),run:G.run});
      const mudancas=aplicarAttrs(br);
      const names=[...(Array.isArray(br.npcs_presentes)?br.npcs_presentes:[]),...((he&&Array.isArray(he.presentes))?he.presentes:[])].filter(x=>typeof x==='string');
      marcarPresentes(names);
      aplicado.novos.forEach(o=>o.presente_na_cena=true);
      const juiz={roll,support:(G.studio.mode!=='livre'&&Array.isArray(br.support_rolls)?br.support_rolls:[]).filter(Boolean),updates:[...diffsDoTurno(aplicado),...mudancas],achievement:conquistar(br.achievement),
        codex:[...new Map([...codex.map(c=>c.nome),...(Array.isArray(br.codex_triggers)?br.codex_triggers:[])].filter(x=>typeof x==='string'&&x.trim()).map(x=>[norm(x),x.trim().slice(0,60)])).values()]};
      renderStatus();renderChat(false);
      setBusy('📜 Narrador escrevendo…');
      const txt=await callNarrator(um,before,br,bus,juiz,codex,final,evento);
      {const nm={id:uid(),role:'ai',text:txt,juiz,heart:bus,presentes:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.nome),levelUp:UI.levelUp,estilo:UI.ticsN||0,dbg:{resultado:br.resultado,sentidos:br.efeitos_sensoriais,hp:br.hp_delta,mp:br.mp_delta,xp:br.xp_ganho,teste:br.pedir_teste}};if(evento)nm.evento=evento.nome||'Evento';if(G.studio.suggest!=='off'&&!G.pending&&!final)nm.sugestoes=lerSugestoes(br);if(final){nm.ending=final.id;registrarFinal(final,nm.id);UI.abrirFinal=nm.id}G.msgs.push(nm);anunciarNovaMsg(nm)}
    }
    save(true);
  }catch(e){restore(um.snap);UI.err=e.message||String(e)}
  finally{UI.run=false;setBusy('');$('#send').disabled=false;renderAll();if(!UI.err){if(UI.abrirFinal)abrirCarta(UI.abrirFinal);condenseMemory()}}
}
function send(){
  if(UI.run)return;
  const t=$('#inp'),v=t.value.trim();if(!v)return;
  if(!G.msgs.length){uiAlert('Abra o Estúdio 📖 e publique a Cena 1 antes de jogar.');return}
  if(G.arcEnded){A41.endReopen();return}
  const um={id:uid(),role:'user',text:v,orig:v,snap:snap()};
  G.msgs.push(um);t.value='';autoSize();save(true);limparDigitacao();renderChat();runTurn(um);
}
function retry(){
  const last=G.msgs[G.msgs.length-1];
  if(last&&last.role==='user'){UI.err=null;runTurn(last)}
  else{UI.err=null;renderChat()}
}
async function reroll(){
  if(UI.run)return;
  const last=G.msgs[G.msgs.length-1];if(!last||last.role!=='ai'||last.guideWelcome)return;
  if(last.scene1){
    try{UI.run=true;setBusy('📜 Narrador reescrevendo a Cena 1…');last.text=await writeScene1();last.img=null;anunciarNovaMsg(last);save(true)}
    catch(e){UI.err=e.message}finally{UI.run=false;setBusy('');renderAll()}
    return;
  }
  const um=G.msgs[G.msgs.length-2];if(!um||um.role!=='user')return;
  restore(um.snap);G.msgs.pop();um.text=um.orig;um.revised=false;
  renderAll();runTurn(um);
}

/* ================= PERSONAGEM / ESTRUTURA ================= */
async function createCharacter(hint,soVazios){
  const s=G.studio,c=G.char;
  const sys=`Você cria fichas de personagem para um RPG narrativo. Respeite o Perfil de Realidade: ${REAL[s.reality]}
Devolva SOMENTE JSON puro: {"nome":"","descricao_pt":"aparência em português","visual_en":"short english visual tags","itens":[{"nome":"","descricao":"","equipado":true}],"atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10}}
- "itens": 4 a 6 itens iniciais.
- Atributos por Point Buy D&D 5e: 8 a 15, total de 27 pontos.
- Se um nome for informado, mantenha-o exatamente.`;
  const user=`Nome informado: ${c.nome||'(nenhum — invente um adequado)'}\nDescrição/dica do jogador: ${hint||c.descricao_pt||'(nenhuma)'}\nAmbientação: ${s.lore||'(livre)'}\nPremissa: ${s.premise||'—'}\nVisual atual: ${c.visual_en||'—'}`;
  const j=await textAI(sys,user,{json:true,temp:0.9});
  mudarChar(c=>{
    if(!c.nome&&j.nome)c.nome=String(j.nome).trim();
    if(j.descricao_pt&&(!soVazios||!c.descricao_pt))c.descricao_pt=String(j.descricao_pt);
    if(j.visual_en&&(!soVazios||!c.visual_en))c.visual_en=String(j.visual_en);
    if(Array.isArray(j.itens)&&(!soVazios||!c.inventario.length))c.inventario=j.itens.map(normalizeItem).filter(Boolean);
    const padrao=ATRS.every(k=>c.atributos_base[k]===10);
    if(j.atributos_base&&c.nivel===1&&(!soVazios||padrao)){c.atributos_base=ajustarPointBuy(j.atributos_base);c.auto_recursos=true;autoRecursos(c)}
  });
  mirrorChar('nome','descricao_pt','visual_en','inventario');
  if(!soVazios){const t=calcularStatusTotais(G.char);G.char.hp=t.hp_max;G.char.mp=t.mp_max}
}
async function buildStructure(){
  const s=G.studio;
  const sys=`Você é o arquiteto de mundo de um RPG narrativo. Complete SOMENTE o que estiver vazio, mantendo e respeitando o que o jogador escreveu. Respeite o Perfil de Realidade: ${REAL[s.reality]}
Devolva SOMENTE JSON puro:
{"ambientacao":"mundo, época, regras e tom (2 a 4 parágrafos curtos)","enredo":"arco geral","premissa":"situação de partida","cena1_direcao":"direção detalhada da primeira cena: onde o personagem está, o que acontece, quem está presente e um gancho para a ação","local":"nome curto do local","npcs_iniciais":[{"nome":"","papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","afinidade":0,"descricao_pt":"","visual_en":"em inglês"}]}
- Se "Cena 1" do jogador existir, "cena1_direcao" deve preservar a intenção dela.
- "npcs_iniciais": apenas NPCs presentes na Cena 1 (pode ser vazio).`;
  const user=`AMBIENTAÇÃO: ${s.lore||'(vazio)'}\nENREDO: ${s.plot||'(vazio)'}\nPREMISSA: ${s.premise||'(vazio)'}\nCENA 1 DO JOGADOR: ${s.scene1||'(vazio)'}\nPERSONAGEM:\n${charBlock()}`;
  const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.9,think:0});
  if(!s.lore.trim()&&j.ambientacao)s.lore=String(j.ambientacao);
  if(!s.plot.trim()&&j.enredo)s.plot=String(j.enredo);
  if(!s.premise.trim()&&j.premissa)s.premise=String(j.premissa);
  G.sceneDir=String(j.cena1_direcao||s.scene1||s.premise||'');
  G.local=String(j.local||'');
  G.npcs=G.npcs.filter(n=>n.manual);   /* NPCs criados à mão são preservados */
  (Array.isArray(j.npcs_iniciais)?j.npcs_iniciais:[]).forEach(n=>{addNpc(n);const x=n&&findNpc(n.nome);if(x&&!x.travado)x.presente_na_cena=true});
}
async function writeScene1(){
  const user=`Escreva a CENA 1 (abertura) da aventura em 3 a 5 parágrafos.\nDIREÇÃO DA CENA: ${G.sceneDir}\nO jogador ainda não agiu: termine num gancho que convide à ação, sem decidir falas ou ações do personagem do jogador.`;
  return narrate(narratorSys(),user);
}
function autoTitle(){
  const m=IDX.meta[IDX.active];if(!m)return;m.empty=false;
  if(m.title==='Nova história'){m.title=([G.char.nome,G.local].filter(Boolean).join(' — ')||(G.studio.premise||G.studio.lore||'').trim().slice(0,28)||'Aventura').slice(0,50)}
  persistIdx();
}
async function publishAdventure(hint){
  if(UI.run||G.kind==='guide')return false;
  if(G.msgs.length&&!(await uiConfirm('Isto recomeça ESTA história e apaga a conversa atual. Exporte um backup antes se quiser guardá-la. Continuar?')))return false;
  const backup=clone(G);
  UI.run=true;
  try{
    setBusy('🧬 Montando o personagem…');
    if(hint||!G.char.nome||(!G.char.descricao_pt&&!G.char.visual_en))await createCharacter(hint,true);
    if(!G.char.visual_en&&G.char.descricao_pt){try{G.char.visual_en=await traduzirVisual(G.char.descricao_pt)}catch(e){console.warn(e.message)}}
    setBusy('🗺️ Estruturando o mundo…');
    await buildStructure();
    setBusy('📜 Narrador escrevendo a Cena 1…');
    const txt=await writeScene1();
    const c=G.char,t=calcularStatusTotais(c);c.hp=t.hp_max;c.mp=t.mp_max;c.xp=0;c.stats={};G.npcs.forEach(n=>n.stats={});G.achievements=[];G.run=(G.run||0)+1;G.arcEnded=null;G.firedEvents=[];G.attrValues={};if(G.studio.endMode==='postgame'&&G.studio.endings.length)G.studio.endMode='campaign';G.pending=null;G.summary='';G.sumN=0;
    G.msgs=[{id:uid(),role:'ai',text:txt,scene1:true,presentes:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.nome)}];anunciarNovaMsg(G.msgs[0]);
    UI.err=null;UI.show=20;autoTitle();save(true);return true;
  }catch(e){G=backup;await uiAlert('Falha ao publicar: '+(e.message||e));return false}
  finally{UI.run=false;setBusy('');renderAll();fillStudio()}
}

/* ================= BIBLIOTECA DE HISTÓRIAS ================= */
const busyGuard=()=>{if(UI.run){toast('Aguarde a IA terminar o turno.');return true}return false};
function afterSwitch(){if(TYPE.id&&!byId(TYPE.id))pararDigitacao();if(UI.anchorId&&!byId(UI.anchorId))UI.anchorId=null;UI.err=null;UI.edit=null;UI.show=20;UI.stOpen=false;UI.draft=null;UI.syn='';UI.cat='';UI.livreAtr=undefined;renderAll();fillStudio()}
function switchStory(id){
  if(busyGuard())return;
  if(id!==GUIDE_ID&&!IDX.order.includes(id))return;
  save(true);IDX.active=id;G=loadStoryData(id);persistIdx();
  closeSheet('list');afterSwitch();
}
function newStory(){
  if(busyGuard())return;
  save(true);
  let id=IDX.order.find(i=>IDX.meta[i]&&IDX.meta[i].empty);
  if(id){if(id!==IDX.active){IDX.active=id;G=loadStoryData(id)}}
  else{id=uid();IDX.order.push(id);IDX.meta[id]={title:'Nova história',upd:Date.now(),empty:true};IDX.active=id;G=newGame('story');save(true)}
  persistIdx();closeSheet('list');afterSwitch();openSheet('studio');
}
async function delStory(id){
  if(id===GUIDE_ID||busyGuard())return;
  const m=IDX.meta[id];if(!m)return;
  if(!(await uiConfirm(`Excluir "${m.title}" para sempre? Exporte um backup antes se quiser guardá-la.`,'Excluir')))return;
  clearTimeout(saveT);
  try{localStorage.removeItem(LS_S+id)}catch(e){}
  delStoryImages(id);
  IDX.order=IDX.order.filter(x=>x!==id);delete IDX.meta[id];
  if(IDX.active===id){IDX.active=GUIDE_ID;G=loadStoryData(GUIDE_ID);afterSwitch()}
  persistIdx();renderList();
}
async function renameStory(id){
  const m=IDX.meta[id];if(!m)return;
  const t=await uiPrompt('Novo nome da história:',m.title);
  if(t&&t.trim()){m.title=t.trim().slice(0,60);persistIdx();renderList();renderHead()}
}
async function resetGuide(){
  if(busyGuard())return;
  if(!(await uiConfirm('Reiniciar o Guia apaga a conversa dele e volta à mensagem de boas-vindas. Suas histórias não são afetadas. Continuar?','🧹 Reiniciar')))return;
  if(IDX.active===GUIDE_ID){clearTimeout(saveT);G=newGame('guide');save(true);afterSwitch()}
  else{try{localStorage.removeItem(LS_S+GUIDE_ID)}catch(e){}}
  renderList();toast('Guia reiniciado');
}
const gameOf=id=>id===IDX.active?G:loadStoryData(id);
const relTime=ts=>{if(!ts)return 'nunca';const m=Math.round((Date.now()-ts)/60000);if(m<1)return 'agora';if(m<60)return m+' min';const h=Math.round(m/60);return h<24?h+' h':Math.round(h/24)+' d'};
function renderList(){
  const ids=[...IDX.order].sort((a,b)=>((IDX.meta[b]||{}).upd||0)-((IDX.meta[a]||{}).upd||0));
  let h=`<div class="card pinned ${IDX.active===GUIDE_ID?'act':''}"><span class="tag">📌 fixo</span> <b>${esc(GUIDE_TITLE)}</b>${IDX.active===GUIDE_ID?' <span class="tag">aberto</span>':''}<div class="mut">Tire dúvidas, aprenda os 4 operadores e monte sua campanha. Não consome HP/MP e não pode ser excluído.</div><div class="row"><button class="btn sm pri" data-act="openStory" data-id="${GUIDE_ID}">Abrir</button><button class="btn sm" data-act="resetGuide">🧹 Reiniciar Guia</button></div></div>`;
  h+=`<div class="row"><button class="btn pri" data-act="newStory" style="width:100%">➕ Criar Minha História no Estúdio</button><button class="btn" data-act="openSheet" data-sh="imp" style="width:100%">📥 Importar de Outro App</button></div><h3 class="lh">Minhas histórias</h3>`;
  h+=ids.length?ids.map(id=>{const m=IDX.meta[id];return `<div class="card ${id===IDX.active?'act':''}"><b>${esc(m.title)}</b> ${id===IDX.active?'<span class="tag">aberta</span>':''}<div class="mut">atualizada há ${relTime(m.upd)}${m.empty?' · rascunho':''}</div><div class="row"><button class="btn sm pri" data-act="openStory" data-id="${id}">Abrir</button><button class="btn sm" data-act="renameStory" data-id="${id}">✏️ Renomear</button><button class="btn sm" data-act="novel" data-id="${id}">📖 Novel</button><button class="btn sm" data-act="exportone" data-id="${id}">⬇️ .json</button><button class="btn sm" data-act="delStory" data-id="${id}">🗑️ Excluir</button></div></div>`}).join(''):'<p class="mut">Nenhuma história ainda. Toque em ➕ para começar.</p>';
  $('#listbody').innerHTML=h;
}

/* ================= IMPORTADOR INTELIGENTE ================= */
async function fetchLinkText(url){
  if(!/^https?:\/\//i.test(url))throw new Error('Informe um link que comece com http:// ou https://');
  const tries=['https://r.jina.ai/'+url,'https://api.allorigins.win/raw?url='+encodeURIComponent(url)];
  let lastErr='';
  for(const u of tries){
    const ac=new AbortController(),to=setTimeout(()=>ac.abort(),20000);
    try{const r=await fetch(u,{signal:ac.signal});if(!r.ok)throw new Error('HTTP '+r.status);const t=(await r.text()).trim();if(t.length>=80)return t;lastErr='conteúdo vazio'}
    catch(e){lastErr=e.name==='AbortError'?'tempo esgotado':(e.message||String(e))}
    finally{clearTimeout(to)}
  }
  throw new Error('Não consegui ler esse link ('+lastErr+'). Se a página exige login ou é privada, copie o texto e cole na caixa acima.');
}
async function importStructure(){
  if(UI.run)return;
  const raw=$('#imptxt').value.trim();
  if(raw.length<40){uiAlert('Cole um texto maior (ou busque um link) antes de estruturar.');return}
  if(/^\s*\[(u|a)\][ \t]*\r?$/im.test(raw)){
    const msgs=parseTranscript(raw);
    if(msgs.length){
      const ch=await uiChoice(`Esse texto está no formato de transcrição [u]/[a], com ${msgs.length} mensagens.\n\nImportar direto, mantendo cada mensagem (sem IA), ou estruturar com IA?`,['Importar direto','Estruturar com IA','Cancelar']);
      if(ch===2)return;
      if(ch===0){importTranscript(msgs);return}
    }
  }
  const src=raw.length>28000?raw.slice(0,14000)+'\n[...]\n'+raw.slice(-14000):raw;
  const prevG=G,prevActive=IDX.active;save(true);
  const id=uid();UI.run=true;
  try{
    setBusy('🧠 Cérebro lendo e estruturando a campanha…');
    const sys=`Você é o CÉREBRO LÓGICO de um motor de RPG narrativo. Leia o material importado de outro app (resumo, ficha ou capítulos) e monte uma campanha pronta para continuar, SEM inventar fatos contrários ao material. Devolva SOMENTE JSON puro:
{"titulo":"título curto","realidade":"fantasia|hibrido|realismo|historico","modo":"livre|rpg|dnd","ambientacao":"mundo, época, regras e tom","enredo":"arco geral","premissa":"situação atual de partida","resumo_cumulativo":"crônica objetiva do que já aconteceu (até 1800 caracteres)","fatos":["fatos críticos que não podem ser esquecidos"],"personagem":{"nome":"","descricao_pt":"aparência em português","visual_en":"tags em INGLÊS para ilustração anime","itens":[],"habilidades":[{"nome":"","tipo":"Ativa","custo_mp":0,"descricao":""}],"atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10},"hp_max":120,"mp_max":70,"nivel":1},"npcs":[{"nome":"","papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","afinidade":0,"descricao_pt":"","visual_en":"em inglês"}],"local":"local atual","cena_retomada_direcao":"direção da cena que retoma a história exatamente de onde parou, com gancho para a ação"}
${OPERADORES}`;
    const j=await geminiJson({parts:[{text:'MATERIAL IMPORTADO:\n'+src}],system:sys,temp:0.5,think:0});
    const g=newGame('story');
    g.studio.reality=['fantasia','hibrido','realismo','historico'].includes(j.realidade)?j.realidade:'hibrido';
    g.studio.mode=['livre','rpg','dnd'].includes(j.modo)?j.modo:'livre';
    g.studio.lore=String(j.ambientacao||'');g.studio.plot=String(j.enredo||'');g.studio.premise=String(j.premissa||'');
    g.summary=String(j.resumo_cumulativo||'').slice(0,2500);
    g.facts=(Array.isArray(j.fatos)?j.fatos:[]).map(String).filter(Boolean).slice(0,20);
    const p=j.personagem||{};
    const ab=p.atributos_base||atrsDe([10,10,10,10,10,10]),rb=recursosBase(normalizeChar({atributos_base:ab}).atributos_base);
    g.char=normalizeChar({nome:p.nome,descricao_pt:p.descricao_pt,visual_en:p.visual_en,atributos_base:ab,itens:p.itens,habilidades:p.habilidades,nivel:p.nivel,hp_max:int(p.hp_max)>0?p.hp_max:rb.hp,mp_max:int(p.mp_max)>0?p.mp_max:rb.mp,auto_recursos:false});
    g.local=String(j.local||'');g.sceneDir=String(j.cena_retomada_direcao||j.premissa||'');
    G=g;IDX.active=id;
    (Array.isArray(j.npcs)?j.npcs:[]).forEach(n=>{addNpc(n);const x=n&&findNpc(n.nome);if(x)x.presente_na_cena=true});
    setBusy('📜 Escrevendo a cena de retomada…');
    const txt=await narrate(narratorSys(),`Escreva a CENA DE RETOMADA da aventura em 3 a 5 parágrafos, continuando exatamente de onde a história parou.\nDIREÇÃO DA CENA: ${G.sceneDir}\nTermine num gancho que convide à ação, sem decidir falas ou ações do personagem do jogador.`);
    G.msgs=[{id:uid(),role:'ai',text:txt,scene1:true,presentes:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.nome)}];anunciarNovaMsg(G.msgs[0]);
    IDX.order.push(id);IDX.meta[id]={title:String(j.titulo||'História importada').slice(0,60),upd:Date.now()};
    save(true);
    closeSheet('imp');closeSheet('list');$('#imptxt').value='';$('#implink').value='';$('#impst').textContent='';
    toast('Campanha importada!');
  }catch(e){G=prevG;IDX.active=prevActive;await uiAlert('Falha ao importar: '+(e.message||e))}
  finally{UI.run=false;setBusy('');afterSwitch()}
}

/* ================= EXPORTADOR NOVEL ================= */
function novelRaw(g,title){
  const out=[title,'',''];
  g.msgs.forEach(m=>{
    let t=clean(m.text||'');
    if(m.role==='user'){t=t.split('\n').filter(l=>!/^\s*🎲/.test(l)).join(' ').trim();if(!t)return}
    out.push(t,'');
  });
  return out.join('\n').replace(/\n{3,}/g,'\n\n').trim()+'\n';
}
async function polishNovel(raw){
  const chunks=[];let cur='';
  raw.split(/\n\n/).forEach(p=>{if((cur+'\n\n'+p).length>6000&&cur){chunks.push(cur);cur=p}else cur=cur?cur+'\n\n'+p:p});
  if(cur)chunks.push(cur);
  const sys='Você é um editor literário. Reescreva o trecho como parte de um capítulo de romance: prosa contínua, fluida e coesa em português do Brasil, integrando as ações do jogador à narração (2ª pessoa, "você"), suavizando transições. Preserve TODAS as falas entre aspas duplas "..." e todos os pensamentos «...». Não acrescente fatos, não resuma, não use títulos, listas, asteriscos nem comentários. Responda só com o texto.';
  const out=[];
  for(let i=0;i<chunks.length;i++){
    setBusy(`✨ Polindo capítulo… ${i+1}/${chunks.length}`);
    try{out.push((await gemini({parts:[{text:chunks[i]}],system:sys,temp:0.7,think:0})).trim().replace(/\*/g,''))}catch(e){console.warn('polir:',e.message);out.push(chunks[i])}
  }
  return out.join('\n\n')+'\n';
}
async function deliverFile(blob,name){
  try{
    const f=new File([blob],name,{type:blob.type||'text/plain'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:name});return 'compartilhado'}catch(e){if(e.name==='AbortError')return 'cancelado'}}
  }catch(e){}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
  return 'baixado';
}
async function exportNovel(id){
  if(busyGuard())return;
  id=id||IDX.active;
  if(id===GUIDE_ID){toast('O Guia não tem novel para exportar.');return}
  const g=gameOf(id),title=(IDX.meta[id]||{}).title||'História';
  if(!g.msgs.length){toast('Essa história ainda não tem cenas.');return}
  const ch=await uiChoice('📖 Exportar Novel\n\nGera um .txt limpo, sem tags técnicas, só a narrativa com "falas" e «pensamentos».\n\nQuer polir como capítulo com IA (leva alguns segundos)?',['✨ Polir com IA','Texto direto','Cancelar']);
  if(ch===0||ch===1){
    UI.run=true;
    try{
      let txt=novelRaw(g,title);
      if(ch===0)txt=title+'\n\n'+(await polishNovel(txt.slice(title.length).trim()));
      const name=title.replace(/[^\wÀ-ſ -]+/g,'').trim().replace(/\s+/g,'-').slice(0,40)||'novel';
      const r=await deliverFile(new Blob([txt],{type:'text/plain;charset=utf-8'}),name+'.txt');
      if(r!=='cancelado'){toast('Novel '+r+'.');if(r==='baixado')copyText(txt)}
    }catch(e){uiAlert('Falha ao exportar: '+(e.message||e))}
    finally{UI.run=false;setBusy('')}
  }
}

/* ================= DIRETOR DE ARTE + ILUSTRADORES ================= */
const STYLE='2D anime illustration, high-budget anime key visual, crisp lineart, cel shading, detailed anime art style';
function withTimeout(fn,ms){
  const ac=new AbortController();let to;
  return Promise.race([fn(ac.signal),new Promise((_,rej)=>{to=setTimeout(()=>{ac.abort();rej(new Error('timeout'))},ms)})]).finally(()=>clearTimeout(to));
}
/* (motores de imagem e cascata de provedores: ver image-router.js) */
function decodeImg(blob){return new Promise((res,rej)=>{const u=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);(im.naturalWidth>=256&&im.naturalHeight>=256)?res({w:im.naturalWidth,h:im.naturalHeight}):rej(new Error('imagem pequena demais'))};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('imagem inválida'))};im.src=u})}
async function shrinkToDataURL(blob,max,q){
  const bmp=await createImageBitmap(blob),s=Math.min(1,max/Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q);
}
async function cascade(prompt,start,onStatus,lista){
  const L=lista||motoresOrdem();
  for(let k=0;k<L.length;k++){
    const i=(start+k)%L.length,E=L[i];
    onStatus(`🎨 Tentando ${E.nome}…`);
    try{
      const out=await withTimeout(sig=>E.fn(prompt,sig),E.to);
      const b=out.blob;
      if(!b||b.size<15000)throw new Error('imagem < 15KB (banner de erro)');
      if(b.type&&!/^image\//.test(b.type))throw new Error('não é imagem');
      const d=await decodeImg(b);
      return {blob:b,i,motor:E.nome,w:d.w,h:d.h};
    }catch(e){console.warn(E.nome,e.message)}
  }
  throw new Error('Nenhum ilustrador respondeu agora. Tente de novo em instantes.');
}
function presentNpcsFor(m){
  const names=m.presentes||[],atual=m===[...G.msgs].reverse().find(x=>x.role==='ai');
  return G.npcs.filter(n=>{
    if(n.travado&&!n.presente_na_cena)return false;
    if(atual&&n.presente_na_cena)return true;
    return (!atual&&names.some(x=>sameName(x,n.nome)))||norm(m.text).includes(norm(n.nome));
  });
}
async function artDirector(m,fix){
  const pres=presentNpcsFor(m);
  const R=refsAtivas(),estilo=estiloArte(),fiel=r=>`REFERÊNCIA VISUAL (siga fielmente): ${r.desc}`;
  const sys=`Você é o DIRETOR DE ARTE de um RPG narrativo. Transforme a cena em UM prompt de ilustração em INGLÊS.
REGRAS:
- Estilo obrigatório: o prompt DEVE iniciar com "${estilo}". ${R.estilo?'Não acrescente outro estilo artístico.':'Evite 3D escuro, realismo fotográfico ou estilo genérico.'}
- Onde houver REFERÊNCIA VISUAL, copie os traços descritos nela; ela prevalece sobre qualquer outra descrição de aparência.
- Descreva claramente: o personagem principal (use o visual_en dele e os equipamentos vestidos), TODOS os NPCs presentes (use o visual_en de cada um, com posição e ação), armas e roupas, o cenário completo (Ambientação/Lore, Perfil de Realidade e local) e a iluminação/atmosfera, com composição de key visual.
- Máximo de ${R.estilo||R.char||pres.some(n=>R.npc(n.id))?850:700} caracteres, sem texto na imagem, sem nomes próprios entre aspas.
Devolva SOMENTE JSON: {"prompt_visual":"..."}`;
  const user=`CENA:\n${clip(clean(m.text),2500)}\n\nPERSONAGEM PRINCIPAL (${G.char.nome||'protagonista'}): ${R.char?fiel(R.char):G.char.visual_en||G.char.descricao_pt||'(inferir pela cena)'}\nEQUIPAMENTOS VESTIDOS: ${G.char.inventario.filter(i=>i.equipado).map(i=>i.nome).join(', ')||'—'}\n\nNPCs PRESENTES:\n${pres.map(n=>`- ${n.nome} (${n.papel}): ${R.npc(n.id)?fiel(R.npc(n.id)):n.visual_en||n.descricao_pt||'(inferir pelo papel)'}`).join('\n')||'(nenhum)'}\n\nAMBIENTAÇÃO/LORE:\n${clip(G.studio.lore,1200)||'—'}\nPERFIL DE REALIDADE: ${REAL[G.studio.reality]}\nLOCAL: ${G.local||'—'}${R.cenarios.length?`\n\nREFERÊNCIAS DE CENÁRIO (use somente se a cena se passar nesse local):\n${R.cenarios.map(r=>`- ${r.nome}: ${r.desc}`).join('\n')}`:''}${fix?`\n\nO PROMPT ANTERIOR FOI REPROVADO NA AUDITORIA. Escreva um prompt corretivo.\nPROMPT ANTERIOR: ${fix.prev}\nPROBLEMAS: ${(fix.problemas||[]).join('; ')}\nCORREÇÃO SUGERIDA: ${fix.correcao||''}`:''}`;
  const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.7,think:0});
  let p=String(j.prompt_visual||'').trim();
  if(!p)throw new Error('O Diretor de Arte não gerou o prompt.');
  if(!p.toLowerCase().startsWith(estilo.toLowerCase().slice(0,30)))p=estilo+', '+p;
  return p.slice(0,900);
}
async function auditImage(blob,m){
  const pres=presentNpcsFor(m).map(n=>n.nome),R=refsAtivas();
  const esperados=[G.char.nome||'protagonista',...pres].join(', ');
  const data=(await shrinkToDataURL(blob,896,.85)).split(',')[1];
  const txt=`Você é auditor de arte. Avalie esta ilustração de 0 a 10 considerando: (1) ${R.estilo?'mesmo estilo artístico da REFERÊNCIA DE ESTILO enviada':'estilo anime 2D com lineart e cel shading (penalize 3D, realismo fotográfico ou aparência genérica)'}; (2) presença de todos os personagens esperados (${esperados}) e dos itens/cenário descritos; (3) ausência de distorções (mãos, rostos, membros extras) e de texto/banners de erro; (4) fidelidade às imagens de REFERÊNCIA, se houver (cabelo, olhos, roupas e traços). A primeira imagem é a avaliada.\nCENA: ${clip(clean(m.text),600)}\nDevolva SOMENTE JSON: {"nota":0,"problemas":["..."],"correcao":"instruções curtas para corrigir o prompt"}`;
  const parts=[{text:txt},{inlineData:{mimeType:'image/jpeg',data}}];
  const npcRef=presentNpcsFor(m).map(n=>R.npc(n.id)).find(Boolean);
  for(const r of [R.estilo,R.char,npcRef].filter(Boolean)){
    try{
      const rb=await Img.get(r.img);if(!rb)continue;
      parts.push({text:r.uso==='estilo'?'REFERÊNCIA DE ESTILO (avalie só o estilo):':`REFERÊNCIA do personagem ${rotuloRef(r)}:`},{inlineData:{mimeType:'image/jpeg',data:(await shrinkToDataURL(rb,448,.8)).split(',')[1]}});
    }catch(e){console.warn('referência:',e.message)}
  }
  const j=await geminiJson({parts,temp:0.2,think:0});
  const nota=Number(j.nota);if(isNaN(nota))throw new Error('nota inválida');
  return {nota:clamp(Math.round(nota*10)/10,0,10),problemas:Array.isArray(j.problemas)?j.problemas.map(String):[],correcao:String(j.correcao||'')};
}
const MAX_RECUSAS=3,NOTA_MINIMA=7;
async function illustrate(id,mode){
  const m=byId(id);if(!m||m.illustrating||G.kind==='guide')return;
  const myG=G,myId=IDX.active;
  m.illustrating=true;m.imgErr=null;m.imgStatus='🎨 Diretor de Arte lendo a cena…';renderChat(false);
  const st=t=>{m.imgStatus=t;const e=document.querySelector(`[data-imgst="${id}"]`);if(e)e.textContent=t};
  try{
    const camadas=motoresCamadas();
    const base=camadas.base.length?camadas.base:camadas.reserva,reserva=camadas.base.length?camadas.reserva:[];
    let prompt=m.img&&m.img.prompt,start=0;
    if(mode==='new'||!prompt){st('🎨 Diretor de Arte escrevendo o prompt…');prompt=await artDirector(m)}
    else start=((m.img.i??-1)+1)%base.length;
    /* gratuitos até o Diretor aprovar ou recusar MAX_RECUSAS vezes; guarda sempre a melhor imagem */
    let melhor=null,recusas=0,aprovada=false,erro=null,p=prompt;
    const gerar=async(lista,inicio)=>{
      const r=await cascade(p,inicio,st,lista);let a=null;
      if(C.audit){st('🔍 Auditoria Vision…');try{a=await auditImage(r.blob,m)}catch(e){console.warn('auditoria',e.message)}}
      if(!melhor||!a||!melhor.a||a.nota>=melhor.a.nota)melhor={res:r,a,prompt:p,reserva:lista===reserva};
      return {r,a};
    };
    while(recusas<MAX_RECUSAS){
      let t;try{t=await gerar(base,start)}catch(e){erro=e;break}
      if(!t.a||t.a.nota>=NOTA_MINIMA){aprovada=true;break}   /* sem auditoria, aceita a imagem */
      recusas++;start=(t.r.i+1)%base.length;
      if(recusas>=MAX_RECUSAS&&!reserva.length)break;
      st(`Recusa ${recusas}/${MAX_RECUSAS} (nota ${t.a.nota}/10) — Diretor reescrevendo o prompt…`);
      try{p=await artDirector(m,{prev:p,problemas:t.a.problemas,correcao:t.a.correcao})}catch(e){console.warn('retentativa',e.message);break}
    }
    /* reserva paga: uma única imagem, só após 3 recusas ou se nenhum gratuito respondeu */
    if(!aprovada&&reserva.length&&(recusas>=MAX_RECUSAS||!melhor)){
      st('💳 Acionando a reserva (consome créditos)…');
      try{await gerar(reserva,0)}catch(e){erro=e;console.warn('reserva',e.message)}
    }
    if(!melhor)throw erro||new Error('Nenhum ilustrador respondeu agora.');
    const res=melhor.res,a=melhor.a;prompt=melhor.prompt;
    const velho=m.img&&m.img.ref,sid=myId;
    const ref=await Img.put(res.blob,{tipo:'cena',gal:false,historia:sid,nome:'Cena'});
    if(velho){const x=Img.meta()[velho];if(x&&!x.gal)Img.del(velho)}
    m.img={ref,w:res.w,h:res.h,nota:a?a.nota:null,motor:res.motor,i:melhor.reserva?-1:res.i,prompt};
  }catch(e){m.imgErr=e.message||String(e)}
  finally{m.illustrating=false;if(G===myG){save(true);renderChat(false)}else{try{if(IDX.meta[myId])localStorage.setItem(LS_S+myId,JSON.stringify(myG))}catch(_){}}}
}
async function shareImg(id){
  const m=byId(id);if(!m||!m.img)return;
  try{
    let f=m.img.ref?await arquivoDe(m.img.ref):null;
    if(!f){const b=await (await fetch(m.img.url)).blob();f=new File([b],`isekai-${id}.${extDe(b.type)}`,{type:b.type||'image/jpeg'})}
    const r=await deliverFile(f,f.name);if(r!=='cancelado')toast('Imagem '+r);
  }catch(e){toast('Não foi possível salvar a imagem')}
}

/* ================= RENDER ================= */
function bar(l,v,m,c){const p=m>0?clamp(v/m*100,0,100):0;return `<div class="bar ${c}"><i style="width:${p}%"></i><span>${l} ${v}/${m}</span></div>`}
function renderHead(){
  const g=G.kind==='guide';
  $('#sub').textContent=g?GUIDE_TITLE:((IDX.meta[IDX.active]||{}).title||'');
  $('#inp').placeholder=g?'Responda ao Guia ou pergunte qualquer coisa…':'O que você faz ou diz?';
  $('#guidebar').hidden=!g;
}
function renderStatus(){
  const sb=$('#status'),pill=$('#hudpill'),guide=G.kind==='guide',livre=G.studio.mode==='livre';
  const min=(G.hud||(livre?'min':'full'))==='min';
  sb.hidden=guide||min;pill.hidden=guide||!min;if(guide)return;
  const c=G.char,t=calcularStatusTotais(c);
  pill.textContent=`📊 LVL ${c.nivel}`;
  if(min){sb.innerHTML='';return}
  let q='';
  if(UI.stOpen){
    const eq=c.inventario.filter(i=>i.equipado),hab=habilidadesDisponiveis(c);
    q=`<div id="quick"><div class="mut">${ATRS.map(k=>`<b>${ATR_INFO[k][0]}</b> ${t[k]} (${sinal(modD(t[k]))})`).join(' · ')}</div><h4>⚔️ Equipamentos Ativos</h4>${eq.map(i=>`<div class="qh">${esc(i.nome)}<small>${modsTexto(i)||'sem modificadores'}</small></div>`).join('')||'<div class="mut">Nada equipado.</div>'}<h4>✨ Habilidades Disponíveis</h4>${hab.map(h=>`<button class="qh" data-act="use" data-n="${esc(h.nome)}">${esc(h.nome)}<small>${h.tipo} · ${h.custo_mp} MP · ${esc(h.origem)}</small></button>`).join('')||'<div class="mut">Nenhuma habilidade disponível.</div>'}<div class="row"><button class="btn sm" data-act="goTab" data-tab="inv">🎒 Itens</button><button class="btn sm" data-act="goTab" data-tab="hab">✨ Habilidades</button></div></div>`;
  }
  const y=$('#quick')?$('#quick').scrollTop:0;
  sb.innerHTML=`<div class="stl"><span data-act="hudChar">${avatar(c.retrato,c.nome,'s')}</span><span class="nm"><b>${esc(c.nome||'—')}</b> <span class="mut">LVL ${c.nivel}${G.local?' · '+esc(G.local):''}</span></span><button class="ib" data-act="hudExp" aria-label="Expandir">${UI.stOpen?'▲':'▼'}</button><button class="ib" data-act="hudMin" aria-label="Minimizar">—</button></div><div class="bars">${bar('HP',c.hp,t.hp_max,'hp')}${bar('MP',c.mp,t.mp_max,'mp')}${livre?'':bar('XP',c.xp,c.nivel*100,'xp')}</div>${q}`;
  const br_=sb.querySelector('.bars');if(br_)br_.insertAdjacentHTML('afterend',attrChips());
  if($('#quick'))$('#quick').scrollTop=y;
  hydrate(sb);
}
function renderDice(){
  const on=G.studio.mode==='dnd'&&G.kind!=='guide';$('#dice').hidden=!on;
  const p=$('#pend');
  if(on&&G.pending){p.hidden=false;p.innerHTML=`🎯 Teste pedido: <b>${esc(G.pending.habilidade)}</b> — CD ${G.pending.cd} (${esc(G.pending.dado)}) <button class="btn sm" data-act="rollpend">Rolar ${esc(G.pending.dado)}</button>`}
  else p.hidden=true;
}
function msgHTML(m){
  const isU=m.role==='user',ed=UI.edit===m.id,last=m===G.msgs[G.msgs.length-1],guide=G.kind==='guide';
  let h=`<div class="msg ${isU?'u':'a'}" data-id="${m.id}"><div class="mh"><span class="who">${isU?'Você':(guide?'Guia':'Narrador')}${m.revised?' <i class="rv">✓ revisado</i>':''}</span><button class="cp" data-act="copy" data-id="${m.id}">Copiar</button></div>`;
  if(ed){
    h+=`<textarea id="edtxt" class="edta">${esc(m.text)}</textarea><div class="row">${isU?`<button class="btn sm pri" data-act="edsr">Salvar e Reenviar</button>`:''}<button class="btn sm" data-act="edsave">Salvar</button><button class="btn sm" data-act="edcancel">Cancelar</button></div></div>`;
    return h;
  }
  if(!isU)h+=(m.evento?`<div class="cdx">📌 Evento: ${esc(m.evento)}</div>`:'')+juizHTML(m);
  h+=`<div class="mb ${isU?'':'lit'}">${formatarTextoNarrativo(m.text)}</div>`;
  if(!isU){
    if(m.heart&&m.heart.length)h+=`<details class="heart"><summary>💗 Leitura do Coração</summary>${m.heart.map(b=>`<p><b>${esc(b.nome)}</b>${b.afinidade!==undefined?` <span class="mut">(afinidade ${esc(b.afinidade)})</span>`:''}<br>Sentimentos: ${esc(b.sentimentos)}<br>Conflitos: ${esc(b.conflitos)}<br>Microexpressões: ${esc(b.microexpressoes)}<br>Vínculo: ${esc(b.vinculo)}</p>`).join('')}</details>`;
    if(m.dbg)h+=`<details class="dbg"><summary>⚙️ Bastidores do Cérebro</summary><p>${esc(m.dbg.resultado)}</p>${m.dbg.sentidos?`<p class="mut">Sentidos: ${esc(m.dbg.sentidos)}</p>`:''}<p class="mut">HP ${esc(m.dbg.hp||0)} · MP ${esc(m.dbg.mp||0)} · XP +${esc(m.dbg.xp||0)}${m.dbg.teste?` · Teste: ${esc(JSON.stringify(m.dbg.teste))}`:''}</p></details>`;
    if(m.levelUp)h+=`<div class="seal">${esc(m.levelUp)}</div>`;
    if(m.estilo)h+=`<div class="seal">✍️ Estilo: ${esc(m.estilo)} modismo(s) reescrito(s)</div>`;
    if(m.img){const x=m.img.ref&&Img.meta()[m.img.ref];h+=`<figure>${m.img.ref?`<span data-act="view" data-id="${esc(m.img.ref)}">${imgTag(m.img.ref,'','Ilustração da cena')}</span>`:`<img src="${esc(m.img.url)}" alt="Ilustração da cena">`}<div class="seal">${m.img.motor==='Enviada por você'?'🖼️ Imagem enviada por você':`Diretor de Arte: ${m.img.nota==null?'—':m.img.nota}/10 • Motor: ${esc(m.img.motor)}`}</div><div class="row">${x?`<button class="btn sm ${x.gal?'':'pri'}" data-act="imgpin" data-id="${m.id}" ${x.gal?'disabled':''}>${x.gal?'✓ Na Galeria':'📌 Salvar na Galeria'}</button>`:''}<button class="btn sm" data-act="imgshare" data-id="${m.id}">Salvar/Compartilhar</button><button class="btn sm pri" data-act="imgup" data-id="${m.id}">📤 Enviar minha imagem</button><button class="btn sm" data-act="imgnext" data-id="${m.id}">Refazer (Próximo Motor)</button><button class="btn sm" data-act="imgprompt" data-id="${m.id}">Copiar Prompt Visual</button></div></figure>`}
    if(m.illustrating)h+=`<div class="imgst" data-imgst="${m.id}">${esc(m.imgStatus||'')}</div>`;
    if(m.imgErr)h+=`<div class="imgst" style="color:var(--bad)">${esc(m.imgErr)}</div>`;
  }
  if(m.ending&&(G.unlockedEndings||[]).some(e=>e.msgId===m.id))h+=`<div class="row"><button class="btn sm pri" data-act="endOpen" data-id="${m.id}">🃏 Ver carta de final</button></div>`;
  h+=`<div class="row">`;
  if(!isU&&!guide)h+=`<button class="btn sm" data-act="illus" data-id="${m.id}" ${m.illustrating?'disabled':''}>🎨 Ilustrar</button>`+(m.img?'':`<button class="btn sm" data-act="imgup" data-id="${m.id}" ${m.illustrating?'disabled':''}>📤 Enviar imagem</button>`);
  if(!isU&&last&&!m.guideWelcome)h+=`<button class="btn sm" data-act="reroll">🔄 Re-rolar</button>`;
  h+=`<button class="btn sm" data-act="edit" data-id="${m.id}">✏️ Editar</button></div>${isU?'':sugestoesHTML(m)}</div>`;
  return h;
}
function renderChat(scroll=true){
  const el=$('#chat');
  if(!G.msgs.length&&!UI.err)el.innerHTML=`<div class="empty"><p style="font-size:2rem;margin:.2rem">異</p><p>Nenhuma aventura em andamento.</p><p>Abra o <b>Estúdio 📖</b> para criar o personagem e publicar a Cena 1.</p></div>`;
  else{
    const start=Math.max(0,G.msgs.length-UI.show);
    el.innerHTML=(start>0?`<button class="btn sm more" data-act="more">⬆️ Carregar anteriores (${start})</button>`:'')+G.msgs.slice(start).map(msgHTML).join('');
  }
  if(G.arcEnded)el.insertAdjacentHTML('beforeend',bannerFim());
  if(UI.err)el.insertAdjacentHTML('beforeend',`<div class="msg sys"><div class="mb">⚠️ ${esc(UI.err)}</div><div class="row"><button class="btn sm" data-act="retry">Tentar de novo</button></div></div>`);
  hydrate(el);
  aplicarDigitacao();
  const ancora=(UI.anchorId&&C.anchor!==false)?el.querySelector(`.msg[data-id="${UI.anchorId}"]`):null;
  el.style.paddingBottom=ancora?Math.round(el.clientHeight*0.85)+'px':'';   /* folga para o início da resposta alcançar o topo */
  if(scroll){
    if(ancora)el.scrollTop+=ancora.getBoundingClientRect().top-el.getBoundingClientRect().top-8;
    else el.scrollTop=(G.msgs.length===1&&G.msgs[0].guideWelcome)?0:el.scrollHeight;
  }
}
function renderAll(){renderHead();renderStatus();renderDice();renderChat()}
function autoSize(){const t=$('#inp');t.style.height='56px';t.style.height=t.scrollHeight+'px'}

/* ================= BINDINGS ================= */
const getP=p=>p.split('.').reduce((o,k)=>o==null?o:o[k],G);
function setP(p,v){const k=p.split('.'),last=k.pop();const o=k.reduce((a,x)=>a[x],G);o[last]=v}
const LISTS=['facts'];
function fillStudio(){
  $$('[data-bind]').forEach(el=>{let v=getP(el.dataset.bind);if(LISTS.includes(el.dataset.bind))v=(v||[]).join('\n');el.value=v==null?'':v});
  renderStudio41();renderStudio42();
}
function fillCfg(){try{updPuterSt()}catch(e){}
  $$('[data-cfg]').forEach(el=>{const k=el.dataset.cfg;if(el.type==='checkbox')el.checked=!!C[k];else el.value=C[k]==null?'':C[k]});
}
function hasKey(){return !!cleanKey(C.gKey)}
function checkKey(){const w=$('#keywarn');if(w)w.hidden=hasKey()}
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset&&el.dataset.bind){
    const p=el.dataset.bind;let v=el.value;
    if(LISTS.includes(p))v=v.split('\n').map(s=>s.trim()).filter(Boolean);
    if(el.dataset.num!==undefined)v=Math.max(0,parseInt(v)||0);
    setP(p,v);
    if(/^studio\.(mode|reality|agency)$/.test(p)){if(p==='studio.mode')G.hud=null;renderStatus();renderDice()}
    save();
  }else if(el.dataset&&el.dataset.cfg){
    const k=el.dataset.cfg;C[k]=el.type==='checkbox'?el.checked:el.value;saveCfg();if(k==='gKey')checkKey();
  }
});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset&&el.dataset.cfg&&el.type==='checkbox'){C[el.dataset.cfg]=el.checked;saveCfg()}});
function openSheet(id){
  if(id==='studio'){if(G.kind==='guide'){newStory();return}fillStudio();renderStudioChar()}
  if(id==='cat')renderCat();
  if(id==='set'||id==='router')fillCfg();
  if(id==='char'){renderChar();fillStudio()}
  if(id==='list')renderList();
  const e=$('#sh-'+id);if(e.classList.contains('open'))return;
  e.classList.add('open');ovOpen(id);
}
function closeSheet(id,viaUser){
  const e=$('#sh-'+id);if(!e)return;
  e.classList.remove('open');ovClose(id,viaUser);
  if(id==='set')checkKey();
  if(id==='char'){UI.draft=null;if($('#sh-studio').classList.contains('open'))renderStudioChar()}
}
function applyFs(){document.documentElement.style.fontSize=C.fs+'px'}
async function withBtn(btn,fn){
  if(!btn)return fn();
  const t=btn.textContent;btn.disabled=true;btn.textContent='…';
  try{return await fn()}finally{btn.disabled=false;btn.textContent=t}
}

/* ===== teclado rápido de operadores ===== */
function wrapOp(o,c){
  const t=$('#inp'),s=t.selectionStart,e=t.selectionEnd,v=t.value;
  if(s!==e){t.value=v.slice(0,s)+o+v.slice(s,e)+c+v.slice(e);const p=e+o.length+c.length;t.focus({preventScroll:true});t.setSelectionRange(p,p)}
  else{t.value=v.slice(0,s)+o+c+v.slice(e);const p=s+o.length;t.focus({preventScroll:true});t.setSelectionRange(p,p)}
  autoSize();
}
const opsEl=$('#ops');
opsEl.addEventListener('pointerdown',e=>{if(e.target.closest('.op'))e.preventDefault()});
opsEl.addEventListener('mousedown',e=>{if(e.target.closest('.op'))e.preventDefault()});
opsEl.addEventListener('click',e=>{const b=e.target.closest('.op');if(b)wrapOp(b.dataset.o,b.dataset.c)});

/* ===== Teste de Conexão (timeout 20s, progresso e finally garantido) ===== */
let testing=false;
async function testConnection(){
  if(testing)return;testing=true;
  const btns=$$('[data-act="testconn"]'),boxes=$$('.tprog');
  const prog=(pct,txt,cls)=>boxes.forEach(bx=>{
    bx.hidden=false;const i=bx.querySelector('i'),t=bx.querySelector('.tst');
    i.style.width=pct+'%';i.className=cls||'';t.textContent=txt;
    t.style.color=cls==='err'?'var(--bad)':cls==='ok'?'var(--ok)':'var(--txt)';
  });
  btns.forEach(b=>{b.dataset.lbl=b.textContent;b.disabled=true;b.textContent='Testando…'});
  const ac=new AbortController();let timedOut=false,tmo,t85;
  const t0=performance.now();
  try{
    prog(20,'Validando formato da chave...');
    const key=cleanKey(String(C.gKey||'').trim());
    const mdl=(cleanKey(String(C.gModel||'').trim())||DEF_CFG.gModel).replace(/^models\//,'');
    C.gKey=key;C.gModel=mdl;saveCfg();fillCfg();checkKey();
    await sleep(400);
    if(!key)throw new Error('Nenhuma chave informada. Cole a chave do Google AI Studio.');
    if(/[^\x21-\x7E]/.test(key))throw new Error('A chave contém caracteres inválidos (espaço, quebra de linha ou acento). Copie de novo só a chave.');
    if(key.length<20)throw new Error('A chave parece curta demais ('+key.length+' caracteres). Confira se foi copiada inteira.');
    if(!/^[A-Za-z0-9._-]+$/.test(mdl))throw new Error('Nome do modelo inválido: "'+mdl+'".');
    prog(50,'Conectando ao servidor Google AI...');
    const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(mdl)+':generateContent';
    tmo=setTimeout(()=>{timedOut=true;ac.abort()},20000);
    t85=setTimeout(()=>prog(85,'Aguardando resposta do modelo...'),700);
    let status,txt;
    try{
      const r=await fetch(url,{method:'POST',signal:ac.signal,headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify({contents:[{role:'user',parts:[{text:'Responda apenas: OK'}]}],generationConfig:{temperature:0}})});
      status=r.status;txt=await r.text();
    }catch(e){
      if(timedOut)throw new Error('Tempo esgotado: o servidor não respondeu em 20 segundos. Verifique sua internet e tente de novo.');
      throw new Error('Falha de rede: não foi possível alcançar o servidor Google AI ('+((e&&e.message)||e)+').');
    }
    if(status<200||status>=300){
      let msg=txt;try{msg=JSON.parse(txt).error.message||txt}catch(_){}
      const hint=status===404?` — modelo "${mdl}" não encontrado; confira o nome em Configurações.`:status===403?' — chave sem permissão para esta API.':status===429?' — limite de uso atingido; aguarde um pouco.':(status===400&&/api key/i.test(msg))?' — chave inválida.':'';
      throw new Error(`Gemini ${status}: ${String(msg).slice(0,300)}${hint}`);
    }
    prog(100,`✅ Conectado com sucesso! (${Math.round(performance.now()-t0)} ms · ${mdl})`,'ok');
  }catch(e){
    prog(100,'❌ Erro detalhado: '+((e&&e.message)||e),'err');
  }finally{
    clearTimeout(tmo);clearTimeout(t85);
    btns.forEach(b=>{b.disabled=false;b.textContent=b.dataset.lbl||'Testar Conexão'});
    testing=false;
  }
}

/* ===== backup ===== */
const CFG_EXPORT=['gModel','narr','heart','grModel','orModel','autoRev','audit','imgPri','typing','typeSpd','anchor','tics','fs'];
function exportObj(){
  save(true);
  const cfg={};CFG_EXPORT.forEach(k=>cfg[k]=C[k]);
  return {app:'isekai-engine',versao:'4.2.3',tipo:'completo',exportado:new Date().toISOString(),config:cfg,ativa:IDX.active,historias:[GUIDE_ID,...IDX.order].map(id=>({id,titulo:(IDX.meta[id]||{}).title||'História',jogo:gameOf(id)}))};
}
function addStoryFrom(h,kind){
  const g=migrate(h.jogo,'story'),id=h.novoId||uid();
  try{localStorage.setItem(LS_S+id,JSON.stringify(g))}catch(e){throw new Error('Sem espaço no aparelho para importar.')}
  const auto=[g.char.nome,g.local].filter(Boolean).join(' — ');
  const t=String(h.titulo||h.title||'');
  IDX.order.push(id);IDX.meta[id]={title:((/^História importada/.test(t)||!t)&&auto?auto:(t||'História importada')).slice(0,60),upd:(h.upd>0?h.upd:Date.now())};
  return id;
}
/* ===== formatos antigos (V3.1 "stories") e transcrição [u]/[a] ===== */
function convertLegacyStory(s){
  const g=newGame('story'),c=(s.char&&typeof s.char==='object')?s.char:{};
  const mode=String(s.mode||''),real=String(s.reality||'');
  g.studio.mode=/dnd|dm|dirig/i.test(mode)?'dnd':/rpg|system|sistema/i.test(mode)?'rpg':'livre';
  g.studio.reality=/hist/i.test(real)?'historico':/real/i.test(real)?'realismo':/fant/i.test(real)?'fantasia':'hibrido';
  g.studio.lore=[s.genre?('Gênero: '+s.genre):'',String(s.lore||'')].filter(Boolean).join('\n\n');
  g.studio.plot=String(s.direction||'');
  const raw={nome:c.nome,visual:c.visual,nivel:c.nivel,xp:c.xp,hp:30,hp_max:30,mp:10,mp_max:10,atr:c.attr||{},itens:Array.isArray(c.itens)?c.itens.map(String):[],habilidades:Array.isArray(c.habilidades)?c.habilidades:[]};
  const pair=(v,k)=>{const m=String(v||'').match(/(\d+)\s*\/\s*(\d+)/);if(m){raw[k]=+m[1];raw[k+'_max']=+m[2]}else if(parseInt(v)>0){raw[k]=raw[k+'_max']=parseInt(v)}};
  pair(c.hp,'hp');pair(c.mp,'mp');
  g.char=normalizeChar(raw);
  g.facts=g.char.habilidades.map(h=>'Habilidade: '+h.nome);
  g.local=String(c.local||'');
  g.npcs=(Array.isArray(s.npcs)?s.npcs:[]).filter(n=>n&&n.nome).map(normalizeNpc);
  const hist=Array.isArray(s.hist)?s.hist:[];
  g.msgs=hist.map(x=>{
    const t=String((x&&x.t)||'');if(!t)return null;
    if(/^u/i.test(String(x.r)))return {id:uid(),role:'user',text:t,orig:t};
    const m={id:uid(),role:'ai',text:t,presentes:Array.isArray(x.pres)?x.pres.map(String):[]};
    if(typeof x.img==='string'&&/^(https?:|data:image)/.test(x.img))m.img={url:x.img,nota:null,motor:'Pollinations (importada)',i:0,prompt:String(x.v||'')};
    return m;
  }).filter(Boolean);
  const lastAi=[...g.msgs].reverse().find(m=>m.role==='ai');
  if(lastAi)g.npcs.forEach(n=>{n.presente_na_cena=lastAi.presentes.some(x=>sameName(x,n.nome))});
  /* resumos por cena ("l") das mensagens que já ficam fora da janela recente viram a Crônica */
  const old=Math.max(0,hist.length-HIST_WIN);
  if(old>0){g.summary=hist.slice(0,old).map(x=>x&&x.l).filter(Boolean).join('\n').slice(0,2500);if(g.summary)g.sumN=old}
  return {titulo:String(s.name||'História importada'),jogo:g,upd:parseInt(s.updated)||0};
}
function parseTranscript(t){
  const tk=String(t||'').split(/^\[(u|a)\][ \t]*\r?$/gim),out=[];
  for(let i=1;i<tk.length;i+=2){
    const role=tk[i].toLowerCase()==='u'?'user':'ai',text=(tk[i+1]||'').trim();
    if(!text)continue;
    const prev=out[out.length-1];
    if(prev&&prev.role===role&&prev.text===text)continue;   /* mensagens idênticas em sequência (duplicadas) */
    out.push(role==='user'?{id:uid(),role,text,orig:text}:{id:uid(),role,text,presentes:[]});
  }
  return out;
}
function importTranscript(msgs){
  save(true);
  const g=newGame('story');g.msgs=msgs;
  const id=uid(),first=(msgs.find(m=>m.role==='user')||msgs[0]).text.replace(/\s+/g,' ').slice(0,28);
  IDX.order.push(id);IDX.meta[id]={title:('Transcrição — '+first).trim(),upd:Date.now()};
  IDX.active=id;G=g;save(true);
  closeSheet('imp');closeSheet('list');$('#imptxt').value='';$('#implink').value='';$('#impst').textContent='';
  afterSwitch();toast('Transcrição importada — complete a ficha em 👥 Ficha ou no Estúdio.');
}
let impMode='full';
async function doImport(txt){
  let o;try{o=JSON.parse(txt)}catch(e){return uiAlert('Arquivo inválido: não é um JSON.')}
  if(!o||typeof o!=='object')return uiAlert('Esse JSON não parece ser um backup da Isekai Engine.');
  const singles=[];
  if(Array.isArray(o.stories))o.stories.forEach(s=>{if(s&&typeof s==='object')singles.push(convertLegacyStory(s))});
  else if(o.tipo==='historia'&&o.historia&&o.historia.jogo)singles.push(o.historia);
  else if(o.jogo&&Array.isArray(o.jogo.msgs))singles.push({titulo:'História importada (V3.2)',jogo:o.jogo});
  const isFull=Array.isArray(o.historias);
  if(!singles.length&&!isFull)return uiAlert('Esse JSON não parece ser um backup da Isekai Engine.');
  save(true);
  if(singles.length||impMode==='one'){
    const list=singles.length?singles:o.historias.filter(h=>h&&h.jogo&&h.id!==GUIDE_ID&&(h.jogo.kind!=='guide'));
    if(!list.length)return uiAlert('Nenhuma história encontrada nesse arquivo.');
    if(list.length>1&&!(await uiConfirm(`Esse arquivo tem ${list.length} histórias. Adicionar todas como novos slots (nada será sobrescrito)?`,'Adicionar')))return;
    const ids=[];
    try{
      for(const h of list){
        const nid=uid(),map=await unpackImages(o.imagens,h.id,nid,true);
        let js=JSON.stringify(h.jogo);Object.entries(map).forEach(([a,b])=>js=js.split(a).join(b));
        ids.push(addStoryFrom(Object.assign({},h,{jogo:JSON.parse(js),novoId:nid})));
      }
    }catch(e){return uiAlert(e.message)}
    persistIdx();
    closeSheet('set');
    setTimeout(migrateImages,0);
    if(ids.length===1){
      IDX.active=ids[0];G=loadStoryData(ids[0]);persistIdx();closeSheet('list');afterSwitch();
      if(!G.msgs.length){
        await uiAlert(`Esse backup é válido, mas a aventura estava VAZIA quando foi exportada: ele traz só o personagem${G.char.nome?' "'+G.char.nome+'"':''} e as configurações, sem nenhuma cena. Vou abrir o Estúdio com esses dados para você publicar a Cena 1.\n\nSe você tinha uma história em andamento, ela não está neste arquivo.`);
        openSheet('studio');
      }else toast('História importada — pronta para continuar!');
    }
    else{renderList();openSheet('list');toast(`${ids.length} histórias adicionadas`)}
    return;
  }
  if(!(await uiConfirm('Importar o backup completo substitui TODAS as histórias deste aparelho (inclusive o Guia). Para só adicionar, use "Importar História Única". Continuar?','Substituir tudo')))return;
  clearTimeout(saveT);
  [GUIDE_ID,...IDX.order].forEach(id=>{try{localStorage.removeItem(LS_S+id)}catch(e){}});
  await Img.clear();
  const idx={active:GUIDE_ID,order:[],meta:{}},used=new Set(),origem=[];
  o.historias.forEach(h=>{
    if(!h||!h.jogo||typeof h.jogo!=='object')return;
    const isG=h.id===GUIDE_ID||h.jogo.kind==='guide';
    let id=isG?GUIDE_ID:String(h.id||'');
    if(!isG&&(!/^[\w-]{1,40}$/.test(id)||id===GUIDE_ID||used.has(id)))id=uid();
    if(used.has(id))return;used.add(id);
    try{localStorage.setItem(LS_S+id,JSON.stringify(migrate(h.jogo,isG?'guide':'story')))}catch(e){}
    origem.push([h.id,id]);
    idx.meta[id]={title:isG?GUIDE_TITLE:String(h.titulo||'História').slice(0,60),upd:Date.now()};
    if(!isG)idx.order.push(id);
  });
  idx.meta[GUIDE_ID]=idx.meta[GUIDE_ID]||{title:GUIDE_TITLE,upd:0};
  idx.active=(o.ativa&&(o.ativa===GUIDE_ID||idx.order.includes(o.ativa)))?o.ativa:GUIDE_ID;
  for(const [de,para] of origem)await unpackImages(o.imagens,de,para,false);
  IDX=idx;G=loadStoryData(IDX.active);
  if(o.config&&typeof o.config==='object')CFG_EXPORT.forEach(k=>{if(o.config[k]!==undefined)C[k]=o.config[k]});
  saveCfg();applyFs();persistIdx();closeSheet('set');closeSheet('list');afterSwitch();toast('Backup importado');
  migrateImages();
}

/* ===== dados ===== */
function rollDie(n){const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]%n+1}
function doRoll(n){
  const mod=parseInt($('#dmod').value)||0,r=rollDie(n),tot=r+mod;
  const line=`🎲 d${n}: ${r}${mod?(mod>0?' +':' ')+mod:''} = ${tot}${n===20&&r===20?' (CRÍTICO!)':n===20&&r===1?' (FALHA CRÍTICA!)':''}`;
  const t=$('#inp');t.value=(t.value?t.value.trimEnd()+'\n':'')+line;autoSize();toast(line);
}

/* ================= AÇÕES ================= */
const A={
  openSheet:b=>openSheet(b.dataset.sh),
  closeSheet:b=>closeSheet(b.dataset.sh,true),
  openStudio:()=>openSheet('studio'),
  fs:b=>{C.fs=clamp(C.fs+parseInt(b.dataset.d),13,24);applyFs();saveCfg()},
  send,retry,reroll,
  more:()=>{const el=$('#chat'),h0=el.scrollHeight;UI.show+=20;renderChat(false);el.scrollTop=el.scrollHeight-h0},
  copy:async b=>{const m=byId(b.dataset.id);if(!m)return;const ok=await copyText(clean(m.text));b.textContent=ok?'Copiado!':'Falhou';setTimeout(()=>b.textContent='Copiar',1400)},
  edit:b=>{UI.edit=b.dataset.id;renderChat(false)},
  edcancel:()=>{UI.edit=null;renderChat(false)},
  edsave:()=>{const m=byId(UI.edit);const v=$('#edtxt').value.trim();if(m&&v){m.text=v;if(m.role==='user')m.orig=v;m.revised=false}UI.edit=null;save(true);renderChat(false)},
  edsr:async()=>{
    const m=byId(UI.edit),v=$('#edtxt').value.trim();if(!m||!v||UI.run)return;
    const idx=G.msgs.indexOf(m);
    if(idx<G.msgs.length-1&&!(await uiConfirm('Reenviar apaga as mensagens seguintes e reverte status e NPCs a este ponto. Continuar?')))return;
    UI.edit=null;if(m.snap)restore(m.snap);G.msgs.length=idx+1;G.sumN=Math.min(G.sumN||0,G.msgs.length);m.text=m.orig=v;m.revised=false;save(true);renderAll();runTurn(m);
  },
  illus:b=>illustrate(b.dataset.id,'new'),
  imgnext:b=>illustrate(b.dataset.id,'next'),
  imgup:b=>{pickTarget='msg:'+b.dataset.id;$('#imgfile').click()},
  imgshare:b=>shareImg(b.dataset.id),
  imgprompt:async b=>{const m=byId(b.dataset.id);if(m&&m.img){const ok=await copyText(m.img.prompt);toast(ok?'Prompt visual copiado!':'Não foi possível copiar')}},
  aichar:b=>withBtn(b,async()=>{
    if(busyGuard())return;
    if(G.char.inventario.length&&!(await uiConfirm('A IA vai substituir descrição, itens e atributos iniciais. Continuar?')))return;
    UI.run=true;try{setBusy('🧬 Criando personagem…');await createCharacter('');save(true);toast('Personagem criado')}catch(e){await uiAlert(e.message)}finally{UI.run=false;setBusy('');refreshChar()}
  }),
  suglore:b=>withBtn(b,async()=>{
    if(G.studio.lore.trim()&&!(await uiConfirm('Substituir a Ambientação & Lore atual pela sugestão da IA?')))return;
    try{
      setBusy('🗺️ Sugerindo ambientação…');
      const s=G.studio;
      const t=await gemini({parts:[{text:`Enredo: ${s.plot||'—'}\nPremissa: ${s.premise||'—'}\nPersonagem: ${G.char.nome||'—'}\nCena 1: ${s.scene1||'—'}\nAmbientação atual (melhore se existir): ${s.lore||'—'}`}],system:`Você escreve a AMBIENTAÇÃO & LORE de um RPG narrativo em português do Brasil: mundo, época, regras, facções e tom, em 2 a 4 parágrafos curtos, sem títulos. Respeite: ${REAL[s.reality]}`,temp:0.95,think:0});
      s.lore=t.trim();fillStudio();save(true);
    }catch(e){await uiAlert(e.message)}finally{setBusy('')}
  }),
  genpub:async()=>{if(await publishAdventure('')){closeSheet('studio',true)}},
  testconn:()=>testConnection(),
  export:async()=>{
    const o=exportObj();setBusy('Empacotando imagens…');
    try{o.imagens=await packImages([GUIDE_ID,...IDX.order])}finally{setBusy('')}
    const r=await deliverFile(new Blob([JSON.stringify(o)],{type:'application/json'}),`isekai-engine-backup-${new Date().toISOString().slice(0,10)}.json`);
    if(r!=='cancelado')toast('Backup '+r);
  },
  exportone:async b=>{
    const id=b.dataset.id,g=gameOf(id),t=(IDX.meta[id]||{}).title||'historia';
    const r=await deliverFile(new Blob([JSON.stringify({app:'isekai-engine',versao:'4.2.3',tipo:'historia',exportado:new Date().toISOString(),historia:{id,titulo:t,jogo:g},imagens:await packImages([id])})],{type:'application/json'}),`isekai-${t.replace(/[^\w-]+/g,'-').slice(0,30)||'historia'}.json`);
    if(r!=='cancelado')toast('História '+r);
  },
  copyjson:async()=>{const ok=await copyText(JSON.stringify(exportObj()));toast(ok?'JSON copiado!':'Não foi possível copiar')},
  importfull:()=>{impMode='full';$('#impfile').click()},
  importone:()=>{impMode='one';$('#impfile').click()},
  wipe:async()=>{
    if(busyGuard())return;
    if(!(await uiConfirm('Apagar TODAS as histórias deste aparelho e reiniciar o Guia? (as chaves de API são mantidas)','Apagar tudo')))return;
    clearTimeout(saveT);
    [GUIDE_ID,...IDX.order].forEach(id=>{try{localStorage.removeItem(LS_S+id)}catch(e){}});
    IDX={active:GUIDE_ID,order:[],meta:{[GUIDE_ID]:{title:GUIDE_TITLE,upd:0}}};G=newGame('guide');persistIdx();await Img.clear();
    closeSheet('set',true);afterSwitch();
  },
  roll:b=>doRoll(parseInt(b.dataset.d)),
  rollpend:()=>doRoll(parseInt(String(G.pending&&G.pending.dado||'d20').replace(/\D/g,''))||20),
  openStory:b=>switchStory(b.dataset.id),
  newStory,
  renameStory:b=>renameStory(b.dataset.id),
  delStory:b=>delStory(b.dataset.id),
  resetGuide,
  novel:b=>exportNovel(b.dataset.id),
  impfile:()=>$('#impfileinp').click(),
  impfetch:b=>withBtn(b,async()=>{
    const st=$('#impst');st.style.color='var(--mut)';st.textContent='Buscando o texto do link…';
    try{const t=await fetchLinkText($('#implink').value.trim());$('#imptxt').value=t.slice(0,60000);st.style.color='var(--ok)';st.textContent=`✅ ${t.length} caracteres carregados. Revise e toque em Estruturar.`}
    catch(e){st.style.color='var(--bad)';st.textContent='❌ '+(e.message||e)}
  }),
  impgo:()=>importStructure()
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&A[b.dataset.act])A[b.dataset.act](b)});
$('#impfile').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();r.onload=()=>doImport(String(r.result));r.readAsText(f);e.target.value='';
});
$('#impfileinp').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();r.onload=()=>{$('#imptxt').value=String(r.result).slice(0,60000);$('#impst').style.color='var(--ok)';$('#impst').textContent=`✅ Arquivo "${f.name}" carregado.`};r.readAsText(f);e.target.value='';
});
$('#inp').addEventListener('input',autoSize);
document.addEventListener('click',e=>{if(TYPE.id&&e.target.closest&&e.target.closest('.msg .mb'))pularDigitacao()});

/* ================= V3.4 · ARMAZÉM DE IMAGENS (OPFS → IndexedDB → memória) ================= */
const LS_IMG='isekai_engine_img_meta';
const Img={mem:new Map(),urls:new Map(),_db:undefined,
  meta(){try{const j=JSON.parse(localStorage.getItem(LS_IMG)||'{}');return j&&typeof j==='object'?j:{}}catch(e){return {}}},
  saveMeta(m){try{localStorage.setItem(LS_IMG,JSON.stringify(m))}catch(e){console.warn('meta de imagens:',e.message)}},
  dir(){return this._dirp||(this._dirp=this.abrirDir())},   /* promessa única: evita testes concorrentes */
  async abrirDir(){
    try{
      const root=await navigator.storage.getDirectory(),d=await root.getDirectoryHandle('isekai-img',{create:true});
      const h=await d.getFileHandle('_probe',{create:true}),w=await h.createWritable();await w.write(new Blob(['ok']));await w.close();await d.removeEntry('_probe');
      return d;
    }catch(e){return null}
  },
  db(){
    if(this._db!==undefined)return Promise.resolve(this._db);
    return this._dbp||(this._dbp=new Promise(res=>{
      try{const r=indexedDB.open('isekai_images',1);r.onupgradeneeded=()=>r.result.createObjectStore('blobs');r.onsuccess=()=>res(this._db=r.result);r.onerror=()=>res(this._db=null)}
      catch(e){res(this._db=null)}
    }));
  },
  async idb(mode,fn){const db=await this.db();if(!db)throw new Error('IndexedDB indisponível');return new Promise((res,rej)=>{const tx=db.transaction('blobs',mode),r=fn(tx.objectStore('blobs'));tx.oncomplete=()=>res(r.result);tx.onerror=tx.onabort=()=>rej(tx.error||new Error('falha no IndexedDB'))})},
  async put(blob,info,fixedId){
    const id=fixedId||'img_'+uid();let backend='';
    const d=await this.dir();
    if(d){try{const h=await d.getFileHandle(id,{create:true}),w=await h.createWritable();await w.write(blob);await w.close();backend='opfs'}catch(e){console.warn('OPFS:',e.message)}}
    if(!backend){try{await this.idb('readwrite',s=>s.put(blob,id));backend='idb'}catch(e){console.warn('IDB:',e.message)}}
    if(!backend){this.mem.set(id,blob);backend='mem';toast('Sem armazenamento de imagens: esta ficará só até fechar o app.')}
    const m=this.meta();m[id]=Object.assign({tipo:'cena',historia:IDX.active,gal:true,nome:'',created:Date.now()},info,{id,mime:blob.type||'image/jpeg',size:blob.size,backend});this.saveMeta(m);
    return id;
  },
  async get(id){
    const x=this.meta()[id];if(!x)return null;
    try{
      if(x.backend==='opfs'){const d=await this.dir();const f=await (await d.getFileHandle(id)).getFile();return f.slice(0,f.size,x.mime)}
      if(x.backend==='idb')return await this.idb('readonly',s=>s.get(id))||null;
      return this.mem.get(id)||null;
    }catch(e){console.warn('ler imagem:',e.message);return null}
  },
  async url(id){if(this.urls.has(id))return this.urls.get(id);const b=await this.get(id);if(!b)return '';if(this.urls.has(id))return this.urls.get(id);const u=URL.createObjectURL(b);this.urls.set(id,u);return u},
  update(id,patch){const m=this.meta();if(m[id]){Object.assign(m[id],patch);this.saveMeta(m)}},
  list(story){return Object.values(this.meta()).filter(x=>x.historia===story).sort((a,b)=>b.created-a.created)},
  async del(id){
    const m=this.meta(),x=m[id];delete m[id];this.saveMeta(m);
    const u=this.urls.get(id);if(u){URL.revokeObjectURL(u);this.urls.delete(id)}this.mem.delete(id);
    if(!x)return;
    try{if(x.backend==='opfs')await (await this.dir()).removeEntry(id);else if(x.backend==='idb')await this.idb('readwrite',s=>s.delete(id))}catch(e){}
  },
  async clear(){for(const id of Object.keys(this.meta()))await this.del(id)}
};
/* <img> que carrega o Blob via URL.createObjectURL */
const imgTag=(id,cls,alt)=>`<img class="${cls||''}" data-img="${esc(id)}" ${Img.urls.has(id)?`src="${Img.urls.get(id)}"`:''} alt="${esc(alt||'')}">`;
function hydrate(root){
  (root||document).querySelectorAll('img[data-img]:not([src])').forEach(async el=>{
    const u=await Img.url(el.dataset.img);
    if(u){const ch=el.closest('#chat'),fim=ch&&ch.scrollHeight-ch.scrollTop-ch.clientHeight<80&&ch.scrollTop>0;el.src=u;if(fim)el.onload=()=>{ch.scrollTop=ch.scrollHeight}}
    else el.alt='imagem indisponível';
  });
}
const avatar=(id,nome,cls)=>id?imgTag(id,'av '+(cls||''),nome):`<span class="av ph ${cls||''}">${esc((nome||'?').trim().charAt(0).toUpperCase()||'?')}</span>`;
async function resizeBlob(blob,max,type,q){
  const bmp=await createImageBitmap(blob),s=Math.min(1,max/Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bmp.width*s));c.height=Math.max(1,Math.round(bmp.height*s));
  const x=c.getContext('2d');if(type==='image/jpeg'){x.fillStyle='#000';x.fillRect(0,0,c.width,c.height)}x.drawImage(bmp,0,0,c.width,c.height);
  return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('falha ao redimensionar')),type,q));
}
const blobToB64=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=()=>rej(r.error);r.readAsDataURL(b)});
function b64ToBlob(s,mime){const bin=atob(s),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:mime||'image/jpeg'})}
async function packImages(storyIds){
  const out=[];
  for(const x of Object.values(Img.meta())){
    if(!storyIds.includes(x.historia))continue;
    const b=await Img.get(x.id);if(b)out.push({id:x.id,historia:x.historia,tipo:x.tipo,npcId:x.npcId,nome:x.nome,gal:x.gal,created:x.created,mime:x.mime,data:await blobToB64(b)});
  }
  return out;
}
/* restaura imagens de um backup; remap=true cria ids novos (importação como novo slot) */
async function unpackImages(list,fromStory,toStory,remap){
  const map={};
  for(const x of (Array.isArray(list)?list:[])){
    if(!x||x.historia!==fromStory||!x.data||!/^img_[\w-]+$/.test(x.id)||!/^image\//.test(x.mime||''))continue;
    try{const id=await Img.put(b64ToBlob(x.data,x.mime),{historia:toStory,tipo:String(x.tipo||'cena'),npcId:x.npcId,nome:String(x.nome||''),gal:!!x.gal,created:+x.created||Date.now()},remap?null:x.id);if(remap)map[x.id]=id}catch(e){console.warn(e.message)}
  }
  return map;
}
/* converte imagens Base64 de saves antigos em arquivos binários, só apagando o Base64 depois de gravar */
async function migrateImages(){
  for(const sid of [GUIDE_ID,...IDX.order]){
    const g=sid===IDX.active?G:loadStoryData(sid);
    const alvo=g.msgs.filter(m=>m.img&&/^data:image/.test(m.img.url||''));
    if(!alvo.length)continue;
    const feitos={};
    for(const m of alvo){try{const b=await (await fetch(m.img.url)).blob(),id=await Img.put(b,{historia:sid,tipo:'cena',gal:false,nome:'Cena'});if(Img.meta()[id].backend!=='mem')feitos[m.id]=id}catch(e){console.warn('migrar imagem:',e.message)}}
    const live=sid===IDX.active?G:loadStoryData(sid);
    live.msgs.forEach(m=>{if(feitos[m.id]&&m.img){m.img.ref=feitos[m.id];delete m.img.url}});
    if(sid===IDX.active)save(true);else try{localStorage.setItem(LS_S+sid,JSON.stringify(live))}catch(e){}
    if(sid===IDX.active)renderChat(false);
  }
}
async function gcImages(){
  save(true);
  let all='';for(const sid of [GUIDE_ID,...IDX.order])all+=localStorage.getItem(LS_S+sid)||'';
  for(const x of Object.values(Img.meta()))if(!x.gal&&Date.now()-x.created>36e5&&!all.includes(x.id))await Img.del(x.id);
}
async function delStoryImages(sid){for(const x of Img.list(sid))await Img.del(x.id)}

/* ================= V3.4 · IA DE TEXTO CONFIGURADA ================= */
async function textAI(system,user,{json=false,temp=0.8}={}){
  try{
    let t;
    if(C.narr==='groq'&&cleanKey(C.grKey))t=await openaiChat('https://api.groq.com/openai/v1/chat/completions',C.grKey,C.grModel,system,user,'Groq',null,json);
    else if(C.narr==='openrouter'&&cleanKey(C.orKey))t=await openaiChat('https://openrouter.ai/api/v1/chat/completions',C.orKey,C.orModel,system,user,'OpenRouter',{'X-Title':'Isekai Engine'});
    if(t)return json?parseJsonLoose(t):t.trim();
  }catch(e){console.warn(e.message);if(!cleanKey(C.gKey))throw e}
  const o={parts:[{text:user}],system,temp,think:0};
  return json?geminiJson(o):(await gemini(o)).trim();
}
async function traduzirVisual(pt){
  const t=await textAI('Converta a descrição de personagem em português para tags visuais curtas e objetivas em INGLÊS, separadas por vírgula, para ilustração anime 2D: idade aparente, corpo, cabelo, olhos, rosto, roupa, armas, acessórios, cores e marcas. Não invente traços que contradigam o texto. Máximo de 450 caracteres. Responda só com as tags.',pt,{temp:0.3});
  return String(t).replace(/^["'`\s]+|["'`\s]+$/g,'').replace(/\*/g,'').slice(0,700);
}

/* ================= V3.4 · ESPELHAMENTO (edições manuais sobrevivem ao re-rolar/reenviar) ================= */
function emSnaps(fn){G.msgs.forEach(m=>{if(!m.snap)return;m.snap.char=normalizeChar(m.snap.char);m.snap.npcs=(m.snap.npcs||[]).map(normalizeNpc);fn(m.snap)})}
function upsert(arr,obj,key){const i=arr.findIndex(x=>x[key]===obj[key]);if(i>=0)arr[i]=clone(obj);else arr.push(clone(obj))}
function mirrorChar(...keys){emSnaps(s=>keys.forEach(k=>s.char[k]=clone(G.char[k])))}
/* altera o personagem mantendo HP/MP cheios quando já estavam cheios e replicando só a diferença nos snapshots */
function mudarChar(fn){
  const c=G.char,t0=calcularStatusTotais(c),cheioHp=c.hp>=t0.hp_max,cheioMp=c.mp>=t0.mp_max,a0=clone(c.atributos_base),h0=c.hp_max,m0=c.mp_max;
  fn(c);
  const t=calcularStatusTotais(c);c.hp=cheioHp?t.hp_max:Math.min(c.hp,t.hp_max);c.mp=cheioMp?t.mp_max:Math.min(c.mp,t.mp_max);
  const dh=c.hp_max-h0,dm=c.mp_max-m0;
  emSnaps(s=>{ATRS.forEach(k=>s.char.atributos_base[k]+=c.atributos_base[k]-a0[k]);s.char.hp_max+=dh;s.char.mp_max+=dm;s.char.hp=Math.max(0,s.char.hp+dh);s.char.mp=Math.max(0,s.char.mp+dm)});
}
function autoRecursos(c){if(!c.auto_recursos)return;const r=recursosBase(c.atributos_base);c.hp_max=r.hp+(c.nivel-1)*10;c.mp_max=r.mp+(c.nivel-1)*5}
function setAtributos(a){mudarChar(c=>{c.atributos_base=a;autoRecursos(c)})}
const modoLivreAtr=c=>UI.livreAtr!==undefined?UI.livreAtr:(c.nivel>1||!dentroPB(c.atributos_base));

/* ===== multiclasse rápida: 1 classe = preset exato; 2–3 = híbrido equilibrado dentro dos 27 pontos ===== */
const presetDe=n=>{for(const l of Object.values(PRESETS))if(l[n])return l[n];return null};
const selClasses=c=>String(c.classe||'').split(' + ').map(x=>x.trim()).filter(n=>presetDe(n)).slice(0,3);
function distribuirHibrido(nomes){
  const arrs=nomes.map(presetDe).filter(Boolean);
  if(!arrs.length)return null;
  if(arrs.length===1)return atrsDe(arrs[0]);
  /* alvo por atributo: metade do maior valor entre as classes (preserva os atributos principais de cada uma) + metade da média */
  const tgt=ATRS.map((_,i)=>{const v=arrs.map(a=>a[i]);return (Math.max(...v)+v.reduce((x,y)=>x+y,0)/v.length)/2});
  const a={};ATRS.forEach(k=>a[k]=8);
  for(let n=0;n<60;n++){
    const resta=PB_POOL-custoPB(a);
    const cand=ATRS.map((k,i)=>({k,i})).filter(x=>a[x.k]<15&&PB_COST[a[x.k]+1]-PB_COST[a[x.k]]<=resta);
    if(!cand.length)break;
    cand.sort((x,y)=>(tgt[y.i]-a[y.k])-(tgt[x.i]-a[x.k])||tgt[y.i]-tgt[x.i]);
    a[cand[0].k]++;
  }
  return ajustarPointBuy(a);
}
/* ================= V3.4 · FICHA (componentes) ================= */
const det=(k,sum,body,open)=>`<details data-k="${k}" ${(UI.det[k]!==undefined?UI.det[k]:open)?'open':''}><summary>${sum}</summary>${body}</details>`;
function bilingue(alvo,o,attr){
  return `<div class="bi"><label>Descrição (Português) — usada pelo Narrador e pelo Cérebro</label><textarea ${attr}="descricao_pt" placeholder="Aparência, roupas, marcas, jeito de se portar…">${esc(o.descricao_pt)}</textarea>`
   +det('vis-'+alvo,'🎨 Prompt Visual (Inglês — Diretor de Arte)',`<textarea ${attr}="visual_en" placeholder="silver hair, red eyes, black coat…">${esc(o.visual_en)}</textarea><div class="row"><button class="btn sm" data-act="translate" data-t="${alvo}">✨ Gerar do PT</button></div>`)+`</div>`;
}
function portrait(alvo,o){
  return `<div class="portrait"><button class="pframe" data-act="pview" data-t="${alvo}" aria-label="Ver retrato">${o.retrato?imgTag(o.retrato,'','Retrato'):'<span>🖼️<br>sem retrato</span>'}</button><div class="pbtns"><button class="btn sm" data-act="pimport" data-t="${alvo}">📁 Importar</button><button class="btn sm" data-act="pgen" data-t="${alvo}">🎨 Gerar Retrato</button><button class="btn sm" data-act="ppick" data-t="${alvo}">🖼️ Da Galeria</button></div></div>`;
}
function identidadeHTML(){
  const c=G.char;
  return portrait('char',c)+`<label>Nome do Personagem</label><input data-char="nome" value="${esc(c.nome)}" placeholder="Digite o nome do seu personagem..." autocomplete="off">`
   +bilingue('char',c,'data-char')
   +`<div class="row"><button class="btn sm" data-act="aichar">✨ Criar Personagem com IA</button><button class="btn sm pri" data-act="aibuild">✨ Gerar Build Híbrida com IA</button><button class="btn sm" data-act="synergy">💡 Sugerir Sinergias</button></div>`
   +`<div class="row"><button class="btn sm pri" data-cs-act="izCharCopy">📤 Copiar JSON do Isekai Zero</button><button class="btn sm" data-cs-act="izCharSend">🛠️ Enviar ao Modo Creator</button></div>`
   +(UI.syn?`<div class="card"><b>💡 Sinergias</b><div>${formatarTextoNarrativo(UI.syn)}</div></div>`:'');
}
function atributosHTML(){
  const c=G.char,t=calcularStatusTotais(c),livre=modoLivreAtr(c),usado=custoPB(c.atributos_base),resta=PB_POOL-usado,sel=selClasses(c);
  let h=`<label>Classes — toque em até 3 (híbrido automático, 27 pontos)</label><div class="clsg">${Object.values(PRESETS).flatMap(l=>Object.keys(l)).map(n=>`<button type="button" class="cls ${sel.includes(n)?'on':''}" data-act="clsTog" data-n="${esc(n)}" aria-pressed="${sel.includes(n)}">${esc(n)}</button>`).join('')}</div><div class="hint">${sel.length?`Selecionadas (${sel.length}/3): ${esc(sel.join(' + '))}${sel.length>1?' — distribuição híbrida':' — preset exato'}`:'Nenhuma classe marcada. Use + e − abaixo para ajuste fino.'}</div>`;
  h+=`<label class="chk"><input type="checkbox" data-livre ${livre?'checked':''}> Ajuste livre (sem Point Buy, 1–99)</label>`;
  h+=livre?'':`<div class="pool ${resta<0?'neg':''}">Pontos restantes: <b>${resta}</b> / ${PB_POOL}</div>`;
  h+=ATRS.map(k=>{const v=c.atributos_base[k],mod=t.mods[k],i=ATR_INFO[k];
    const maxed=!livre&&(v>=15||(PB_COST[v+1]-PB_COST[v])>resta),mined=v<=(livre?1:8);
    return `<div class="atr"><div class="atrn"><b>${i[1]} <span class="mut">(${i[0]})</span></b><small>${i[2]}</small>${mod?`<small class="eq">Equipamentos ${sinal(mod)} → total ${t[k]} (${sinal(modD(t[k]))})</small>`:''}</div><div class="step"><button class="ib" data-act="atr" data-k="${k}" data-d="-1" ${mined?'disabled':''}>−</button><span><b>${v}</b><small>${sinal(modD(v))}</small></span><button class="ib" data-act="atr" data-k="${k}" data-d="1" ${maxed?'disabled':''}>+</button></div></div>`}).join('');
  h+=`<div class="card">HP máx total <b>${t.hp_max}</b> · MP máx total <b>${t.mp_max}</b><br><span class="mut">Base: HP = 80 + VIG×4 · MP = 30 + (INT+FOC)×2${c.auto_recursos?' (automático)':' (valores próprios deste save)'}</span><div class="row"><button class="btn sm" data-act="recalc">↻ Recalcular pela fórmula</button></div></div>`;
  h+=`<div class="grid"><div><label>Nível</label><input type="number" inputmode="numeric" data-charn="nivel" value="${c.nivel}"></div><div><label>HP máx base</label><input type="number" inputmode="numeric" data-charn="hp_max" value="${c.hp_max}"></div><div><label>MP máx base</label><input type="number" inputmode="numeric" data-charn="mp_max" value="${c.mp_max}"></div></div>`;
  return h;
}
const habLinha=h=>`<span class="tag t2">${esc(h.tipo)}</span> <span class="mut">${h.custo_mp?h.custo_mp+' MP':'sem custo'}</span>`;
function habilidadesHTML(){
  const c=G.char;
  if(UI.draft&&UI.draft.type==='hab')return editorHab();
  let h=`<div class="row"><button class="btn pri" data-act="openCat">📚 Catálogo de Classes</button><button class="btn" data-act="habNew">➕ Habilidade própria</button></div>`;
  h+=c.habilidades.length?c.habilidades.map((x,i)=>{const lk=bloqueada(x,c);return `<div class="card ${lk?'locked':''}"><b>${esc(x.nome)}</b> ${lk?`<span class="tag lk">🔒 Nvl ${x.nivel_minimo}</span>`:''}<br>${habLinha(x)} <span class="mut">${esc(x.classe||'')}</span><br>${esc(x.descricao)}<div class="row">${lk?'':`<button class="btn sm pri" data-act="use" data-n="${esc(x.nome)}">Usar</button>`}<button class="btn sm" data-act="habEdit" data-i="${i}">✏️ Editar</button><button class="btn sm" data-act="habDel" data-i="${i}">🗑️</button></div></div>`}).join(''):'<p class="mut">Nenhuma habilidade própria ainda. Abra o catálogo ou crie a sua.</p>';
  return h;
}
const campo=(rot,path,val,extra)=>`<label>${rot}</label><input data-d="${path}" value="${esc(val)}" ${extra||''}>`;
const area=(rot,path,val)=>`<label>${rot}</label><textarea data-d="${path}">${esc(val)}</textarea>`;
function habCampos(p,h){return campo('Nome',p+'nome',h.nome)+`<div class="grid g2"><div><label>Tipo</label><select data-d="${p}tipo"><option ${h.tipo==='Ativa'?'selected':''}>Ativa</option><option ${h.tipo==='Passiva'?'selected':''}>Passiva</option></select></div><div>${campo('Custo MP',p+'custo_mp',h.custo_mp,'type="number" inputmode="numeric"')}</div></div>`+area('Descrição',p+'descricao',h.descricao)}
const rodapeEditor=()=>`<div class="row"><button class="btn pri" data-act="dSave">💾 Salvar</button><button class="btn" data-act="dCancel">Cancelar</button></div>`;
function editorHab(){return `<h3 class="lh">${UI.draft.i<0?'Nova':'Editar'} habilidade</h3>`+habCampos('',UI.draft.data)+rodapeEditor()}
function modsTexto(i){return MODK.filter(k=>i.modificadores[k]).map(k=>`${ATR_LBL(k)} ${sinal(i.modificadores[k])}`).join(' · ')}
function itensHTML(){
  if(UI.draft&&UI.draft.type==='item')return editorItem();
  const card=i=>`<div class="card"><b>${esc(i.nome)}</b>${modsTexto(i)?`<br><span class="eq">${modsTexto(i)}</span>`:''}${i.descricao?`<br><span class="mut">${esc(i.descricao)}</span>`:''}${i.habilidades.length?`<br>✦ ${i.habilidades.map(h=>esc(h.nome)).join(', ')}`:''}<div class="row"><button class="btn sm ${i.equipado?'':'pri'}" data-act="itEq" data-id="${esc(i.id)}">${i.equipado?'Desequipar':'Equipar'}</button><button class="btn sm" data-act="itEdit" data-id="${esc(i.id)}">✏️ Editar</button><button class="btn sm" data-act="itDel" data-id="${esc(i.id)}">🗑️</button></div></div>`;
  const eq=G.char.inventario.filter(i=>i.equipado),mo=G.char.inventario.filter(i=>!i.equipado);
  return `<div class="row"><button class="btn pri" data-act="itNew">➕ Novo item</button></div><h3 class="lh">⚔️ Equipados (${eq.length})</h3>${eq.map(card).join('')||'<p class="mut">Nada equipado.</p>'}<h3 class="lh">🎒 Mochila (${mo.length})</h3>${mo.map(card).join('')||'<p class="mut">Mochila vazia.</p>'}`;
}
function editorItem(){
  const d=UI.draft.data;
  return `<h3 class="lh">${UI.draft.novo?'Novo':'Editar'} item</h3>`+campo('Nome','nome',d.nome)+area('Descrição','descricao',d.descricao)
   +`<label class="chk"><input type="checkbox" data-d="equipado" ${d.equipado?'checked':''}> Equipado</label><h3 class="lh">Modificadores</h3><div class="grid">${MODK.map(k=>`<div>${campo(ATR_LBL(k),'modificadores.'+k,d.modificadores[k],'type="number"')}</div>`).join('')}</div><h3 class="lh">Habilidades do item</h3>`
   +d.habilidades.map((h,i)=>`<div class="card">${habCampos('habilidades.'+i+'.',h)}<div class="row"><button class="btn sm" data-act="dHabDel" data-i="${i}">Remover habilidade</button></div></div>`).join('')
   +`<div class="row"><button class="btn sm" data-act="dHabAdd">➕ Adicionar habilidade</button></div>`+rodapeEditor();
}
function habEquipHTML(){
  const eq=G.char.inventario.filter(i=>i.equipado&&i.habilidades.length);
  return eq.length?eq.map(i=>`<h3 class="lh">${esc(i.nome)}</h3>`+i.habilidades.map(h=>`<div class="card"><b>${esc(h.nome)}</b><br>${habLinha(h)}<br>${esc(h.descricao)}<div class="row"><button class="btn sm pri" data-act="use" data-n="${esc(h.nome)}">Usar</button></div></div>`).join('')).join(''):'<p class="mut">Nenhum item equipado possui habilidades. Equipe ou edite um item na aba Itens.</p>';
}
function npcsHTML(){
  if(UI.draft&&UI.draft.type==='npc')return editorNpc();
  let h=`<div class="row"><button class="btn pri" data-act="npcNew" style="width:100%">➕ Adicionar Novo NPC</button></div>`;
  h+=G.npcs.length?G.npcs.map(n=>`<div class="card"><div class="nh">${avatar(n.retrato,n.nome)}<div><b>${esc(n.nome)}</b> ${n.presente_na_cena?'<span class="tag">presente</span>':''}${n.travado?' <span class="tag lk">🔒 fora</span>':''}<div class="mut">${esc(n.papel)}</div></div></div>${npcStatusBars(n)}<div class="aff"><i style="width:${(n.afinidade+100)/2}%"></i></div>Afinidade ${n.afinidade} · ${esc(n.estado_emocional)}<label class="chk"><input type="checkbox" data-pres="${esc(n.id)}" ${n.presente_na_cena?'checked':''}> Presente na cena</label>${det('npc-'+n.id,'Detalhes',`Personalidade: ${esc(n.personalidade)}<br>Motivação/Trauma: ${esc(n.motivacao_ou_trauma)}<br>Descrição: ${esc(n.descricao_pt||'—')}<br>Falas: ${esc(n.falas||'—')}<br><span class="mut">Visual (EN): ${esc(n.visual_en||'—')}</span><br>${npcResumo(n)}`)}<div class="row"><button class="btn sm" data-act="npcEdit" data-id="${esc(n.id)}">✏️ Editar</button><button class="btn sm" data-act="npcDel" data-id="${esc(n.id)}">🗑️ Excluir</button><button class="btn sm" data-cs-act="izNpcCopy" data-id="${esc(n.id)}">📤 JSON Isekai Zero</button><button class="btn sm" data-cs-act="izNpcSend" data-id="${esc(n.id)}">🛠️ Enviar ao Creator</button></div></div>`).join(''):'<p class="mut">Nenhum NPC ainda. O Coração cria fichas durante o jogo, ou adicione manualmente.</p>';
  return h;
}
function editorNpc(){
  if(UI.sub)return npcSubEditor();
  const d=UI.draft.data;
  return `<h3 class="lh">${UI.draft.novo?'Novo':'Editar'} NPC</h3>`+portrait('draft',d)+campo('Nome','nome',d.nome)+campo('Papel','papel',d.papel)+area('Personalidade','personalidade',d.personalidade)+area('Motivação ou trauma','motivacao_ou_trauma',d.motivacao_ou_trauma)+campo('Estado emocional','estado_emocional',d.estado_emocional)+area('Exemplos de fala (um por linha)','falas',d.falas)
   +`<label>Afinidade: <b data-affv>${d.afinidade}</b></label><input type="range" min="-100" max="100" step="1" data-d="afinidade" value="${d.afinidade}"><label class="chk"><input type="checkbox" data-d="presente_na_cena" ${d.presente_na_cena?'checked':''}> Presente na cena</label><p class="hint">Desligar aqui trava o NPC fora de cena até você religar.</p>`
   +bilingue('draft',d,'data-d')+npcFichaHTML(d)+rodapeEditor();
}
const TABS=[['pers','🧍 Personagem'],['atr','📊 Atributos'],['hab','✨ Habilidades'],['inv','🎒 Itens'],['heq','🗡️ Hab. de Equipamentos'],['npc','👥 NPCs'],['gal','🖼️ Galeria'],['mem','🧠 Memória']];
function renderChar(){
  const c=G.char,t=calcularStatusTotais(c),k=UI.tab;
  $('#ftabs').innerHTML=TABS.map(([id,l])=>`<button class="tb ${id===k?'on':''}" data-act="tab" data-tab="${id}">${l}</button>`).join('');
  let h='';
  if(k==='pers')h=`<div class="card"><b>${esc(c.nome||'Sem nome')}</b> · Nv ${c.nivel}${c.classe?' · '+esc(c.classe):''}<br>HP ${c.hp}/${t.hp_max} · MP ${c.mp}/${t.mp_max} · XP ${c.xp}/${c.nivel*100}<br><span class="mut">${ATRS.map(a=>ATR_INFO[a][0]+' '+t[a]).join(' · ')}</span>${statsTxt(c)?'<br>'+esc(statsTxt(c)):''}${attrChips()}</div>`+identidadeHTML();
  else if(k==='atr')h=atributosHTML()+attrValoresHTML();
  else if(k==='hab')h=habilidadesHTML();
  else if(k==='inv')h=itensHTML();
  else if(k==='heq')h=habEquipHTML();
  else if(k==='npc')h=npcsHTML();
  else if(k==='gal')h=galeriaHTML();
  const b=$('#charbody');b.innerHTML=h;hydrate(b);
  $('#achlist').innerHTML=(G.achievements||[]).map(a=>`<div class="card"><b>🏆 ${esc(a.titulo)}</b><br><span class="mut">${esc(a.descricao)}</span></div>`).join('')||'<p class="mut">Nenhuma conquista ainda.</p>';
  $('#endlist').innerHTML=cartasHTML();
  $('#charrules').hidden=G.kind==='guide';
  $('#membody').hidden=k!=='mem'||G.kind==='guide';
  if(k==='mem'&&G.kind==='guide')b.innerHTML='<p class="mut">O Guia não usa crônica nem diário.</p>';
}
function renderStudioChar(){
  const e=$('#studiochar');
  e.innerHTML=identidadeHTML()+det('st-atr','📊 Atributos & Orientação (Point Buy)',atributosHTML(),true)
   +`<div class="row"><button class="btn sm" data-act="goTab" data-tab="hab">✨ Habilidades (${G.char.habilidades.length})</button><button class="btn sm" data-act="goTab" data-tab="inv">🎒 Itens (${G.char.inventario.length})</button><button class="btn sm" data-act="goTab" data-tab="npc">👥 NPCs (${G.npcs.length})</button></div>`;
  hydrate(e);
}
function refreshChar(){
  if($('#sh-studio').classList.contains('open'))renderStudioChar();
  if($('#sh-char').classList.contains('open'))renderChar();
  renderStatus();renderDice();
}
function goTab(t){UI.tab=t;UI.draft=null;if($('#sh-char').classList.contains('open')){renderChar();$('#sh-char .sb').scrollTop=0}else openSheet('char')}

/* ===== catálogo ===== */
const catNpc=()=>!!(UI.catNpc&&UI.draft&&UI.draft.type==='npc');
function renderCat(){
  const c=catNpc()?UI.draft.data:G.char,cl=UI.cat||(CATALOGO[selClasses(c)[0]]?selClasses(c)[0]:'Guerreiro');UI.cat=cl;
  $('#catbody').innerHTML=`<label class="chk isk"><input type="checkbox" data-isekai ${c.modo_isekai?'checked':''}> 🔓 Modo Isekai (Ignorar Requisito de Nível)</label><label>Arquétipo</label><select data-catsel>${Object.entries(PRESETS).map(([g,l])=>`<optgroup label="${g}">${Object.keys(l).map(n=>`<option ${n===cl?'selected':''}>${n}</option>`).join('')}</optgroup>`).join('')}</select><p class="hint">${catNpc()?'Nível do NPC':'Seu nível'}: ${c.nivel}. Habilidades acima do nível ficam 🔒 e são liberadas automaticamente.</p>`
   +CATALOGO[cl].map((h,i)=>{const tem=c.habilidades.some(x=>norm(x.nome)===norm(h.nome)),lk=!c.modo_isekai&&h.nivel_minimo>c.nivel;return `<div class="card"><b>${esc(h.nome)}</b> <span class="tag ${lk?'lk':''}">${lk?'🔒 ':''}Nvl ${h.nivel_minimo}</span><br>${habLinha(h)}<br>${esc(h.descricao)}<div class="row"><button class="btn sm ${tem?'':'pri'}" data-act="catAdd" data-i="${i}" ${tem?'disabled':''}>${tem?'✓ Na ficha':'➕ Adicionar'}</button></div></div>`}).join('');
}

/* ===== usar habilidade ===== */
function usarHabilidade(nome){
  let n=0;['cat','char','studio'].forEach(id=>{if($('#sh-'+id).classList.contains('open')){closeSheet(id,false);n++}});
  if(n){try{SKIP++;history.go(-n)}catch(e){SKIP--}}   /* mantém o botão Voltar do Android em ordem */
  const t=$('#inp'),v=t.value;t.value=(v&&!/\s$/.test(v)?v+' ':v)+`**${nome}** `;
  UI.stOpen=false;renderStatus();autoSize();t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length);
}

/* ================= V3.4 · BUILD HÍBRIDA & SINERGIAS ================= */
function ajustarPointBuy(src){
  const a={};ATRS.forEach(k=>a[k]=clamp(int(src&&src[k],10),8,15));
  for(let n=0;n<80&&custoPB(a)>PB_POOL;n++){const k=ATRS.filter(k=>a[k]>8).sort((x,y)=>a[x]-a[y])[0];a[k]--}
  for(let n=0;n<80&&custoPB(a)<PB_POOL;n++){const r=PB_POOL-custoPB(a),k=ATRS.filter(k=>a[k]<15&&PB_COST[a[k]+1]-PB_COST[a[k]]<=r).sort((x,y)=>a[y]-a[x])[0];if(!k)break;a[k]++}
  return a;
}
const doCatalogo=nome=>{for(const l of Object.values(CATALOGO)){const h=l.find(x=>norm(x.nome)===norm(nome));if(h)return h}return null};
function aplicarBuild(j){
  const atr=ajustarPointBuy(j.atributos_base);
  const habs=(Array.isArray(j.habilidades)?j.habilidades:[]).map(h=>{const x=normalizeHab(h);if(!x)return null;const k=doCatalogo(x.nome);const o=k?clone(k):x;if(G.char.modo_isekai)o.livre=true;return o}).filter(Boolean).slice(0,8);
  const itens=(Array.isArray(j.inventario)?j.inventario:[]).slice(0,2).map(i=>{const o=normalizeItem(i);if(!o)return null;o.id=uid();o.equipado=true;ATRS.forEach(k=>o.modificadores[k]=clamp(o.modificadores[k],-3,4));o.modificadores.hp_max=clamp(o.modificadores.hp_max,-20,40);o.modificadores.mp_max=clamp(o.modificadores.mp_max,-20,40);return o}).filter(Boolean);
  const c=G.char;
  c.atributos_base=atr;c.auto_recursos=true;autoRecursos(c);c.habilidades=habs;c.inventario=itens;c.classe=String(j.classe||'').slice(0,40);
  if(j.descricao_pt)c.descricao_pt=String(j.descricao_pt);if(j.visual_en)c.visual_en=String(j.visual_en);
  if(!c.nome&&j.nome)c.nome=String(j.nome).trim();
  const t=calcularStatusTotais(c);c.hp=t.hp_max;c.mp=t.mp_max;UI.livreAtr=undefined;
  emSnaps(s=>{const keep={xp:s.char.xp,nivel:s.char.nivel};s.char=Object.assign(clone(c),keep)});
}
async function aiBuild(){
  if(busyGuard())return;
  const conceito=await uiPrompt('✨ Descreva o conceito da sua build híbrida.\nEx.: "vampiro ancestral de armadura pesada com magia de sangue e pactos"','');
  if(!conceito||!conceito.trim())return;
  const c=G.char;
  if((c.habilidades.length||c.inventario.length)&&!(await uiConfirm('A build vai substituir atributos, habilidades, inventário e descrições do personagem. Continuar?','Substituir')))return;
  const myG=G;UI.run=true;
  try{
    setBusy('⚗️ Forjando a build híbrida…');
    const cat=Object.entries(CATALOGO).map(([k,l])=>k+': '+l.map(h=>`${h.nome} (${h.nivel_minimo})`).join(', ')).join('\n');
    const j=await textAI(`Você é o arquiteto de builds de um RPG narrativo. Perfil de Realidade: ${REAL[G.studio.reality]}
Devolva SOMENTE JSON puro:
{"nome":"","classe":"nome curto da build","atributos_base":{"forca":8,"agilidade":8,"vigor":8,"inteligencia":8,"foco":8,"carisma":8},"habilidades":[{"nome":"","tipo":"Ativa","custo_mp":5,"descricao":"","nivel_minimo":1,"classe":""}],"inventario":[{"nome":"","descricao":"","modificadores":{"hp_max":0,"mp_max":0,"forca":0,"agilidade":0,"vigor":0,"inteligencia":0,"foco":0,"carisma":0},"habilidades":[{"nome":"","tipo":"Passiva","custo_mp":0,"descricao":""}]}],"descricao_pt":"aparência em português","visual_en":"short english visual tags"}
REGRAS: Point Buy D&D 5e com EXATAMENTE 27 pontos (cada atributo de 8 a 15; custos 8=0,9=1,10=2,11=3,12=4,13=5,14=7,15=9). 4 a 6 habilidades misturando 2 ou 3 classes, preferindo nomes do catálogo e requisitos até o nível ${c.nivel}${c.modo_isekai?' (Modo Isekai ligado: qualquer nível)':''}. 1 ou 2 itens temáticos, com modificadores modestos (-2 a +3). Não use nomes de obras protegidas.
CATÁLOGO (nível mínimo entre parênteses):
${cat}`,`CONCEITO: ${conceito}\nNome atual: ${c.nome||'(invente)'}\nNível: ${c.nivel}\nAmbientação: ${G.studio.lore||'(livre)'}`,{json:true,temp:0.85});
    if(G!==myG)return;
    if(!j||!j.atributos_base)throw new Error('A IA não devolveu uma build válida. Tente de novo.');
    aplicarBuild(j);save(true);toast('Build aplicada!');
  }catch(e){await uiAlert(e.message||String(e))}
  finally{UI.run=false;setBusy('');refreshChar();fillStudio()}
}
async function synergy(){
  const myG=G;
  try{
    setBusy('💡 Analisando sinergias…');
    const t=await textAI('Você é um consultor de builds de RPG. Responda em português com 3 a 4 tópicos curtos (iniciados por "•"), recomendando classes complementares, habilidades do catálogo e equipamentos. Sem introdução, sem asterisco único.',`Classes disponíveis: ${Object.keys(CATALOGO).join(', ')}\n\n${charBlock()}\nHabilidades bloqueadas: ${G.char.habilidades.filter(h=>bloqueada(h,G.char)).map(h=>h.nome).join(', ')||'nenhuma'}`,{temp:0.7});
    if(G===myG)UI.syn=String(t).slice(0,1500);
  }catch(e){await uiAlert(e.message||String(e))}
  finally{setBusy('');refreshChar()}
}

/* ================= V3.4 · PORTA-RETRATO ================= */
const alvoObj=t=>t==='char'?G.char:(t==='draft'?UI.draft&&UI.draft.data:G.npcs.find(n=>n.id===t));
function definirRetrato(obj,id){
  obj.retrato=id;
  if(obj===G.char)mirrorChar('retrato');
  else if(G.npcs.includes(obj))emSnaps(s=>{const n=s.npcs.find(x=>x.id===obj.id);if(n)n.retrato=id});
  save(true);refreshChar();
}
const infoRetrato=(t,o)=>({tipo:t==='char'?'personagem':'npc',npcId:t==='char'?undefined:o.id,nome:o.nome||(t==='char'?'Personagem':'NPC'),gal:true,historia:IDX.active});
let pickTarget=null;
async function importarImagem(file){
  const t=pickTarget;if(!file)return;
  if(t&&t.startsWith('msg:')){await enviarImagemCena(t.slice(4),file);return}
  const o=t&&t!=='gal'?alvoObj(t):null;
  try{
    const png=file.type==='image/png';
    const b=await resizeBlob(file,t==='gal'?1280:400,png?'image/png':'image/jpeg',0.86);
    const id=await Img.put(b,o?infoRetrato(t,o):{tipo:'cena',nome:'Importada',gal:true,historia:IDX.active});
    if(o)definirRetrato(o,id);else refreshChar();
    toast('Imagem importada');
  }catch(e){uiAlert('Não consegui ler essa imagem: '+(e.message||e))}
}
/* V4.0 · imagem gerada fora do app (Meta AI, Gemini, PixAI…) vira a ilustração da cena */
async function enviarImagemCena(mid,file){
  const m=byId(mid);if(!m){toast('Mensagem não encontrada');return}
  try{
    const png=file.type==='image/png',b=await resizeBlob(file,1280,png?'image/png':'image/jpeg',0.9),bmp=await createImageBitmap(b);
    const velho=m.img&&m.img.ref,ref=await Img.put(b,{tipo:'cena',gal:false,historia:IDX.active,nome:'Cena (enviada)'});
    if(velho){const x=Img.meta()[velho];if(x&&!x.gal)Img.del(velho)}
    m.img={ref,w:bmp.width,h:bmp.height,nota:null,motor:'Enviada por você',i:-1,prompt:(m.img&&m.img.prompt)||''};
    save(true);renderChat(false);toast('Imagem da cena atualizada');
  }catch(e){uiAlert('Não consegui ler essa imagem: '+(e.message||e))}
}
async function gerarRetrato(t){
  if(busyGuard())return;
  const o=alvoObj(t);if(!o)return;
  if(!o.visual_en.trim()&&!o.descricao_pt.trim()){uiAlert('Preencha a descrição antes de gerar o retrato.');return}
  const myG=G,sid=IDX.active;UI.run=true;
  try{
    if(!o.visual_en.trim()){setBusy('✨ Traduzindo descrição…');o.visual_en=await traduzirVisual(o.descricao_pt)}
    const R=refsAtivas(),rf=o===G.char?R.char:R.npc(o.id);
    const res=await cascade(`${estiloArte()}, character portrait, head and shoulders, centered face, simple background, ${rf?rf.desc:o.visual_en}`.slice(0,900),0,setBusy);
    if(G!==myG)return;
    const id=await Img.put(await resizeBlob(res.blob,768,'image/jpeg',0.88),Object.assign(infoRetrato(t,o),{historia:sid}));
    definirRetrato(o,id);toast('Retrato pronto');
  }catch(e){await uiAlert(e.message||String(e))}
  finally{UI.run=false;setBusy('');refreshChar()}
}

/* ================= V3.4 · GALERIA ================= */
const FILTROS=[['todas','Todas'],['cena','Cenas'],['personagem','Personagem'],['npc','NPCs']];
const galItens=f=>Img.list(IDX.active).filter(x=>x.gal&&(f==='todas'||x.tipo===f));
function galeriaHTML(){
  const l=galItens(UI.filtro);
  return (G.kind==='guide'?'':refsHTML())+`<div class="row">${FILTROS.map(([id,n])=>`<button class="btn sm ${UI.filtro===id?'pri':''}" data-act="filtro" data-f="${id}">${n}</button>`).join('')}</div><div class="row"><button class="btn pri" data-act="folder" style="flex:1">📂 Salvar na Pasta do Celular</button><button class="btn" data-act="pimport" data-t="gal">📁 Importar</button></div>`
   +(l.length?`<div class="gal">${l.map(x=>`<button class="gi" data-act="view" data-id="${x.id}">${imgTag(x.id,'',x.nome)}<span>${esc(x.nome||x.tipo)}</span></button>`).join('')}</div>`:'<p class="mut">Nenhuma imagem aqui. Gere retratos, importe fotos ou toque em 📌 nas cenas ilustradas.</p>');
}
function openViewer(id){
  if(!Img.meta()[id]){toast('Imagem indisponível');return}
  UI.view=id;const v=$('#viewer');
  v.innerHTML=`<div class="vimg">${imgTag(id,'','Imagem')}</div><div class="row vbar"><button class="btn sm pri" data-act="vset">🖼️ Definir como Retrato</button><button class="btn sm pri" data-act="vref">🎯 Referência</button><button class="btn sm" data-act="vshare">⬇️ Salvar</button><button class="btn sm" data-act="vdel">🗑️ Excluir</button><button class="btn sm" data-act="vclose">✕ Fechar</button></div>`;
  hydrate(v);if(v.hidden){v.hidden=false;ovOpen('viewer')}
}
function closeViewer(user){$('#viewer').hidden=true;ovClose('viewer',user)}
const extDe=m=>/png/.test(m)?'png':/webp/.test(m)?'webp':'jpg';
async function arquivoDe(id){const x=Img.meta()[id],b=await Img.get(id);if(!x||!b)return null;const n=norm(x.nome||x.tipo).replace(/[^a-z0-9]+/g,'-').slice(0,24)||'imagem';return new File([b],`isekai-${n}-${id.slice(-6)}.${extDe(x.mime)}`,{type:x.mime})}
function baixar(f){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
async function salvarNaPasta(){
  const l=galItens(UI.filtro);if(!l.length){toast('Nada para salvar neste filtro.');return}
  let dir=null;
  if(window.showDirectoryPicker){try{dir=await window.showDirectoryPicker({mode:'readwrite',startIn:'downloads'})}catch(e){if(e.name==='AbortError')return;console.warn(e.message)}}
  try{
    setBusy('📂 Salvando imagens…');
    const files=[];for(const x of l){const f=await arquivoDe(x.id);if(f)files.push(f)}
    if(dir){
      for(const f of files){const h=await dir.getFileHandle(f.name,{create:true}),w=await h.createWritable();await w.write(f);await w.close()}
      toast(`${files.length} imagem(ns) salvas na pasta "${dir.name}"`);return;
    }
    if(files.length<=10&&navigator.canShare&&navigator.canShare({files})){try{await navigator.share({files,title:'Isekai Engine'});return}catch(e){if(e.name==='AbortError')return}}
    for(const f of files){baixar(f);await sleep(350)}
    toast(`${files.length} imagem(ns) enviadas para Downloads`);
  }catch(e){uiAlert('Falha ao salvar: '+(e.message||e))}
  finally{setBusy('')}
}
async function escolherAlvoRetrato(){
  const id=UI.view,opts=[G.char,...G.npcs];
  const i=await uiChoice('Definir esta imagem como retrato de quem?',[...opts.map((o,i)=>i?o.nome:'⭐ '+(o.nome||'Meu personagem')),'Cancelar']);
  if(i>=0&&i<opts.length){definirRetrato(opts[i],id);Img.update(id,{gal:true});toast('Retrato definido')}
}
async function pickFromGallery(t){
  const l=Img.list(IDX.active).filter(x=>x.gal);if(!l.length){toast('A galeria desta história está vazia.');return}
  UI.pick=t;const v=$('#viewer');
  v.innerHTML=`<div class="vimg"><div class="gal">${l.map(x=>`<button class="gi" data-act="picked" data-id="${x.id}">${imgTag(x.id,'',x.nome)}<span>${esc(x.nome||x.tipo)}</span></button>`).join('')}</div></div><div class="row vbar"><button class="btn sm" data-act="vclose">✕ Cancelar</button></div>`;
  hydrate(v);v.hidden=false;ovOpen('viewer');
}

/* ================= V3.4 · AÇÕES & BINDINGS ================= */
const abrirDraft=d=>{UI.draft=d;UI.sub=null;UI.npcLivre=undefined;renderChar();$('#sh-char .sb').scrollTop=0};
const itemPor=id=>G.char.inventario.find(i=>i.id===id);
const A34={
  tab:b=>goTab(b.dataset.tab),goTab:b=>goTab(b.dataset.tab),
  clsTog:b=>{
    const n=b.dataset.n,c=G.char;let sel=selClasses(c);
    if(sel.includes(n))sel=sel.filter(x=>x!==n);
    else{if(sel.length>=3){toast('Máximo de 3 classes — desmarque uma antes.');return}sel.push(n)}
    c.classe=sel.join(' + ');mirrorChar('classe');
    const a=distribuirHibrido(sel);UI.livreAtr=false;
    if(a)setAtributos(a);
    save();refreshChar();
    toast(sel.length>1?'Híbrido: '+sel.join(' + '):sel.length?'Preset: '+sel[0]:'Classes desmarcadas — atributos mantidos');
  },
  puterReset:()=>resetPuter(),
  routerTest:()=>routerTest(),
  hudMin:()=>{G.hud='min';UI.stOpen=false;save();renderStatus()},
  hudMax:()=>{G.hud='full';save();renderStatus()},
  hudExp:()=>{UI.stOpen=!UI.stOpen;renderStatus()},
  hudChar:()=>goTab('pers'),
  use:b=>usarHabilidade(b.dataset.n),
  atr:b=>{const k=b.dataset.k,d=+b.dataset.d,c=G.char,a=clone(c.atributos_base),livre=modoLivreAtr(c),v=a[k]+d;if(v<(livre?1:8)||v>(livre?99:15))return;a[k]=v;if(!livre&&d>0&&custoPB(a)>PB_POOL)return;UI.livreAtr=livre;setAtributos(a);save();refreshChar()},
  recalc:()=>{mudarChar(c=>{c.auto_recursos=true;autoRecursos(c)});save();refreshChar()},
  translate:b=>withBtn(b,async()=>{
    const t=b.dataset.t,o=alvoObj(t);if(!o)return;
    if(!o.descricao_pt.trim()){uiAlert('Escreva a descrição em português primeiro.');return}
    try{const en=await traduzirVisual(o.descricao_pt);o.visual_en=en;if(t==='char'){mirrorChar('visual_en');save()}UI.det['vis-'+t]=true;refreshChar()}catch(e){uiAlert(e.message||String(e))}
  }),
  aibuild:()=>aiBuild(),synergy:b=>withBtn(b,synergy),
  openCat:()=>{UI.catNpc=false;openSheet('cat')},
  catAdd:b=>{const h=clone(CATALOGO[UI.cat][+b.dataset.i]),npc=catNpc(),c=npc?UI.draft.data:G.char;if(c.habilidades.some(x=>norm(x.nome)===norm(h.nome)))return;if(c.modo_isekai)h.livre=true;c.habilidades.push(h);if(!npc){emSnaps(s=>upsert(s.char.habilidades,h,'nome'));save()}renderCat();refreshChar();toast(bloqueada(h,c)?`Salva: libera no nível ${h.nivel_minimo}`:'Habilidade adicionada')},
  habNew:()=>abrirDraft({type:'hab',i:-1,data:{nome:'',tipo:'Ativa',custo_mp:0,descricao:''}}),
  habEdit:b=>abrirDraft({type:'hab',i:+b.dataset.i,data:clone(G.char.habilidades[+b.dataset.i])}),
  habDel:async b=>{const h=G.char.habilidades[+b.dataset.i];if(!h||!(await uiConfirm(`Remover a habilidade "${h.nome}"?`,'Remover')))return;G.char.habilidades=G.char.habilidades.filter(x=>x!==h);emSnaps(s=>s.char.habilidades=s.char.habilidades.filter(x=>x.nome!==h.nome));save();refreshChar()},
  itNew:()=>abrirDraft({type:'item',novo:true,data:normalizeItem({id:uid(),nome:'Novo item'})}),
  itEdit:b=>abrirDraft({type:'item',data:clone(itemPor(b.dataset.id))}),
  itEq:b=>{const i=itemPor(b.dataset.id);if(!i)return;mudarChar(()=>{i.equipado=!i.equipado});emSnaps(s=>upsert(s.char.inventario,i,'id'));save();refreshChar()},
  itDel:async b=>{const i=itemPor(b.dataset.id);if(!i||!(await uiConfirm(`Excluir o item "${i.nome}"?`,'Excluir')))return;mudarChar(c=>c.inventario=c.inventario.filter(x=>x!==i));emSnaps(s=>s.char.inventario=s.char.inventario.filter(x=>x.id!==i.id));save();refreshChar()},
  dHabAdd:()=>{UI.draft.data.habilidades.push({nome:'',tipo:'Ativa',custo_mp:0,descricao:''});renderChar()},
  dHabDel:b=>{UI.draft.data.habilidades.splice(+b.dataset.i,1);renderChar()},
  dCancel:()=>{UI.draft=null;UI.sub=null;renderChar()},
  dSave:()=>{
    const d=UI.draft;if(!d)return;
    if(!String(d.data.nome||'').trim()){uiAlert('Dê um nome antes de salvar.');return}
    if(d.type==='hab'){
      const h=normalizeHab(d.data),c=G.char,old=d.i>=0?c.habilidades[d.i]:null;
      if(c.habilidades.some(x=>x!==old&&norm(x.nome)===norm(h.nome))){uiAlert('Já existe uma habilidade com esse nome.');return}
      if(old)c.habilidades[d.i]=h;else c.habilidades.push(h);
      emSnaps(s=>{if(old)s.char.habilidades=s.char.habilidades.filter(x=>x.nome!==old.nome);upsert(s.char.habilidades,h,'nome')});
    }else if(d.type==='item'){
      const it=normalizeItem(d.data);
      mudarChar(c=>upsert(c.inventario,it,'id'));emSnaps(s=>upsert(s.char.inventario,it,'id'));
    }else{
      const n=normalizeNpc(d.data),old=G.npcs.find(x=>x.id===n.id);
      if(G.npcs.some(x=>x.id!==n.id&&norm(x.nome)===norm(n.nome))){uiAlert('Já existe um NPC com esse nome.');return}
      if(d.novo){n.manual=true;n.travado=false}else if(old&&old.presente_na_cena!==n.presente_na_cena)n.travado=!n.presente_na_cena;
      {const nt=calcularStatusTotais(n),cheio=d.novo||!old||old.hp>=calcularStatusTotais(old).hp_max,cheioM=d.novo||!old||old.mp>=calcularStatusTotais(old).mp_max;n.hp=cheio?nt.hp_max:Math.min(n.hp,nt.hp_max);n.mp=cheioM?nt.mp_max:Math.min(n.mp,nt.mp_max)}
      upsert(G.npcs,n,'id');emSnaps(s=>upsert(s.npcs,n,'id'));
    }
    UI.draft=null;UI.sub=null;save(true);refreshChar();toast('Salvo');
  },
  npcNew:()=>abrirDraft({type:'npc',novo:true,data:normalizeNpc({id:uid(),nome:'Novo NPC',presente_na_cena:true})}),
  npcEdit:b=>abrirDraft({type:'npc',data:clone(G.npcs.find(n=>n.id===b.dataset.id))}),
  npcDel:async b=>{const n=G.npcs.find(x=>x.id===b.dataset.id);if(!n||!(await uiConfirm(`Excluir o NPC "${n.nome}" desta história?`,'Excluir')))return;G.npcs=G.npcs.filter(x=>x!==n);emSnaps(s=>s.npcs=s.npcs.filter(x=>x.id!==n.id));save(true);refreshChar()},
  pimport:b=>{pickTarget=b.dataset.t;$('#imgfile').click()},
  pgen:b=>gerarRetrato(b.dataset.t),
  ppick:b=>pickFromGallery(b.dataset.t),
  pview:b=>{const o=alvoObj(b.dataset.t);if(o&&o.retrato)openViewer(o.retrato)},
  picked:b=>{const o=alvoObj(UI.pick);closeViewer(true);if(o)definirRetrato(o,b.dataset.id)},
  filtro:b=>{UI.filtro=b.dataset.f;renderChar()},
  view:b=>openViewer(b.dataset.id),
  vclose:()=>closeViewer(true),
  vset:()=>escolherAlvoRetrato(),
  vshare:async()=>{const f=await arquivoDe(UI.view);if(f){const r=await deliverFile(f,f.name);if(r!=='cancelado')toast('Imagem '+r)}},
  vdel:async()=>{
    const id=UI.view;if(!(await uiConfirm('Excluir esta imagem do aparelho?','Excluir')))return;
    [G.char,...G.npcs].forEach(o=>{if(o.retrato===id)o.retrato=''});
    emSnaps(s=>[s.char,...s.npcs].forEach(o=>{if(o.retrato===id)o.retrato=''}));
    G.msgs.forEach(m=>{if(m.img&&m.img.ref===id)m.img=null});
    G.studio.refs=(G.studio.refs||[]).filter(r=>r.img!==id);
    await Img.del(id);save(true);closeViewer(true);refreshChar();renderChat(false);
  },
  folder:()=>salvarNaPasta(),
  imgpin:b=>{const m=byId(b.dataset.id);if(m&&m.img&&m.img.ref){Img.update(m.img.ref,{gal:true});toast('📌 Salva na Galeria');renderChat(false)}}
};
document.addEventListener('input',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.char){G.char[ds.char]=el.value;save();if(ds.char==='nome')renderStatus()}
  else if(ds.d&&UI.draft){
    const p=ds.d.split('.'),last=p.pop(),o=p.reduce((a,k)=>a[k],UI.sub?UI.sub.data:UI.draft.data);
    o[last]=el.type==='checkbox'?el.checked:(el.type==='number'||el.type==='range')?(el.value===''||el.value==='-'?0:int(el.value)):el.value;
    if(last==='afinidade'){const v=el.closest('.sb').querySelector('[data-affv]');if(v)v.textContent=el.value}
  }
});
document.addEventListener('change',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.char)mirrorChar(ds.char);
  else if(ds.charn){
    const k=ds.charn,v=Math.max(k==='mp_max'?0:1,int(el.value,1));
    mudarChar(c=>{c[k]=v;if(k==='nivel')autoRecursos(c);else c.auto_recursos=false});if(k==='nivel')mirrorChar('nivel');save();refreshChar();
  }
  else if(ds.preset!==undefined){
    let v;for(const l of Object.values(PRESETS))if(l[el.value])v=l[el.value];if(!v)return;
    G.char.classe=el.value;mirrorChar('classe');UI.livreAtr=false;setAtributos(atrsDe(v));save();refreshChar();
  }
  else if(ds.livre!==undefined){UI.livreAtr=el.checked;if(!el.checked&&!dentroPB(G.char.atributos_base)){setAtributos(ajustarPointBuy(G.char.atributos_base));save()}refreshChar()}
  else if(ds.isekai!==undefined){if(catNpc())UI.draft.data.modo_isekai=el.checked;else{G.char.modo_isekai=el.checked;mirrorChar('modo_isekai');save()}renderCat();refreshChar()}
  else if(ds.npcn){const d=UI.draft&&UI.draft.data;if(!d)return;const k=ds.npcn;d[k]=Math.max(k==='mp_max'?0:1,int(el.value,1));if(k==='nivel'){if(d.auto_recursos)autoRecursos(d)}else d.auto_recursos=false;renderChar()}
  else if(ds.npclivre!==undefined){const d=UI.draft&&UI.draft.data;if(!d)return;UI.npcLivre=el.checked;if(!el.checked&&!dentroPB(d.atributos_base)){d.atributos_base=ajustarPointBuy(d.atributos_base);autoRecursos(d)}renderChar()}
  else if(ds.catsel!==undefined){UI.cat=el.value;renderCat()}
  else if(ds.pres){const n=G.npcs.find(x=>x.id===ds.pres);if(n){n.presente_na_cena=el.checked;n.travado=!el.checked;emSnaps(s=>upsert(s.npcs,n,'id'));save();refreshChar()}}
  else if(el.id==='datr'){$('#dmod').value=el.value?modD(calcularStatusTotais(G.char)[el.value]):0}
});
/* limpa nomes ao sair do campo (roda antes dos outros 'change') */
document.addEventListener('change',e=>{
  const el=e.target,ds=el.dataset;
  if(!ds||!(ds.char==='nome'||/(^|\.)nome$/.test(ds.d||'')))return;
  const v=trimNome(el.value);if(v!==el.value){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));if(ds.char)renderStatus()}
},true);
document.addEventListener('toggle',e=>{const k=e.target.dataset&&e.target.dataset.k;if(k)UI.det[k]=e.target.open},true);
$('#imgfile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';importarImagem(f)});

Object.assign(A,A34);

/* ================= V4.0 · FICHA COMPLETA DE NPC =================
   NPCs usam o mesmo modelo do jogador (nivel, hp/mp, atributos_base, habilidades, inventario),
   o mesmo calcularStatusTotais() e o mesmo Catálogo de Classes. O editor trabalha sobre
   UI.draft.data (cópia); nada é gravado na história até "💾 Salvar". Habilidades e itens
   são editados num sub-editor (UI.sub) para não perder o rascunho do NPC. */
const npcLivreAtr=d=>UI.npcLivre!==undefined?UI.npcLivre:(d.nivel>1||!dentroPB(d.atributos_base));
/* barras de status do NPC visíveis no card (nível, classe, HP e MP totais) */
function npcStatusBars(n){
  const t=calcularStatusTotais(n);
  return `<div class="mut" style="font-size:.8rem;margin:.2rem 0">Nv ${n.nivel}${n.classe?' · '+esc(n.classe):''}${n.hp<=0?' · <b style="color:var(--bad)">caído</b>':''}${statsTxt(n)?' · '+esc(statsTxt(n)):''}</div>${bar('HP',n.hp,t.hp_max,'hp')}${bar('MP',n.mp,t.mp_max,'mp')}`;
}
function npcResumo(n){
  const t=calcularStatusTotais(n),eq=n.inventario.filter(i=>i.equipado);
  return `<b>Ficha:</b> Nv ${n.nivel}${n.classe?' · '+esc(n.classe):''} · HP ${n.hp}/${t.hp_max} · MP ${n.mp}/${t.mp_max}<br><span class="mut">${ATRS.map(a=>ATR_INFO[a][0]+' '+t[a]).join(' · ')}</span><br>Equipados: ${esc(eq.map(i=>i.nome).join(', ')||'—')}<br>Habilidades: ${esc(habilidadesDisponiveis(n).map(h=>h.nome).join(', ')||'—')}`;
}
function npcAtrHTML(d){
  const t=calcularStatusTotais(d),livre=npcLivreAtr(d),resta=PB_POOL-custoPB(d.atributos_base),sel=selClasses(d);
  let h=`<label>Classes — toque em até 3 (híbrido automático, 27 pontos)</label><div class="clsg">${Object.values(PRESETS).flatMap(l=>Object.keys(l)).map(n=>`<button type="button" class="cls ${sel.includes(n)?'on':''}" data-act="npcClsTog" data-n="${esc(n)}" aria-pressed="${sel.includes(n)}">${esc(n)}</button>`).join('')}</div><div class="hint">${sel.length?`Selecionadas (${sel.length}/3): ${esc(sel.join(' + '))}${sel.length>1?' — distribuição híbrida':' — preset exato'}`:'Nenhuma classe marcada. Use + e − para ajuste fino.'}</div>`;
  h+=`<label class="chk"><input type="checkbox" data-npclivre ${livre?'checked':''}> Ajuste livre (sem Point Buy, 1–99)</label>`;
  h+=livre?'':`<div class="pool ${resta<0?'neg':''}">Pontos restantes: <b>${resta}</b> / ${PB_POOL}</div>`;
  h+=ATRS.map(k=>{const v=d.atributos_base[k],mod=t.mods[k],i=ATR_INFO[k];
    const maxed=!livre&&(v>=15||(PB_COST[v+1]-PB_COST[v])>resta),mined=v<=(livre?1:8);
    return `<div class="atr"><div class="atrn"><b>${i[1]} <span class="mut">(${i[0]})</span></b>${mod?`<small class="eq">Equipamentos ${sinal(mod)} → total ${t[k]} (${sinal(modD(t[k]))})</small>`:''}</div><div class="step"><button class="ib" data-act="npcAtr" data-k="${k}" data-d="-1" ${mined?'disabled':''}>−</button><span><b>${v}</b><small>${sinal(modD(v))}</small></span><button class="ib" data-act="npcAtr" data-k="${k}" data-d="1" ${maxed?'disabled':''}>+</button></div></div>`}).join('');
  h+=`<div class="card">HP máx total <b>${t.hp_max}</b> · MP máx total <b>${t.mp_max}</b><br><span class="mut">HP = 80 + VIG×4 (+10 por nível) · MP = 30 + (INT+FOC)×2 (+5 por nível)${d.auto_recursos?' (automático)':' (valores próprios)'}</span><div class="row"><button class="btn sm" data-act="npcRecalc">↻ Recalcular pela fórmula</button></div></div>`;
  h+=`<div class="grid"><div><label>Nível</label><input type="number" inputmode="numeric" data-npcn="nivel" value="${d.nivel}"></div><div><label>HP máx base</label><input type="number" inputmode="numeric" data-npcn="hp_max" value="${d.hp_max}"></div><div><label>MP máx base</label><input type="number" inputmode="numeric" data-npcn="mp_max" value="${d.mp_max}"></div></div>`;
  return h;
}
function npcHabHTML(d){
  let h=`<div class="row"><button class="btn pri" data-act="npcCat">📚 Catálogo de Classes</button><button class="btn" data-act="npcHabNew">➕ Habilidade própria</button></div>`;
  return h+(d.habilidades.length?d.habilidades.map((x,i)=>{const lk=bloqueada(x,d);return `<div class="card ${lk?'locked':''}"><b>${esc(x.nome)}</b> ${lk?`<span class="tag lk">🔒 Nvl ${x.nivel_minimo}</span>`:''}<br>${habLinha(x)} <span class="mut">${esc(x.classe||'')}</span><br>${esc(x.descricao)}<div class="row"><button class="btn sm" data-act="npcHabEdit" data-i="${i}">✏️ Editar</button><button class="btn sm" data-act="npcHabDel" data-i="${i}">🗑️</button></div></div>`}).join(''):'<p class="mut">Nenhuma habilidade ainda. Abra o catálogo, crie a sua ou use a IA.</p>');
}
function npcInvHTML(d){
  const card=i=>`<div class="card"><b>${esc(i.nome)}</b>${modsTexto(i)?`<br><span class="eq">${modsTexto(i)}</span>`:''}${i.descricao?`<br><span class="mut">${esc(i.descricao)}</span>`:''}${i.habilidades.length?`<br>✦ ${i.habilidades.map(h=>esc(h.nome)).join(', ')}`:''}<div class="row"><button class="btn sm ${i.equipado?'':'pri'}" data-act="npcItEq" data-id="${esc(i.id)}">${i.equipado?'Desequipar':'Equipar'}</button><button class="btn sm" data-act="npcItEdit" data-id="${esc(i.id)}">✏️ Editar</button><button class="btn sm" data-act="npcItDel" data-id="${esc(i.id)}">🗑️</button></div></div>`;
  const eq=d.inventario.filter(i=>i.equipado),mo=d.inventario.filter(i=>!i.equipado);
  return `<div class="row"><button class="btn pri" data-act="npcItNew">➕ Novo item</button></div><h3 class="lh">⚔️ Equipados (${eq.length})</h3>${eq.map(card).join('')||'<p class="mut">Nada equipado.</p>'}<h3 class="lh">🎒 Mochila (${mo.length})</h3>${mo.map(card).join('')||'<p class="mut">Mochila vazia.</p>'}`;
}
function npcFichaHTML(d){
  return `<h3 class="lh">⚔️ Ficha de RPG do NPC</h3><div class="row"><button class="btn pri" data-act="npcAI" style="width:100%">✨ Gerar Ficha Completa do NPC com IA</button></div><p class="hint">A IA usa nome, papel, personalidade e descrição em português para montar classe híbrida, atributos, habilidades, equipamentos e o prompt visual.</p>`
   +det('np-atr','📊 Atributos & Multiclasse',npcAtrHTML(d),true)
   +det('np-hab',`✨ Habilidades do NPC (${d.habilidades.length})`,npcHabHTML(d))
   +det('np-inv',`🎒 Equipamentos & Itens (${d.inventario.length})`,npcInvHTML(d));
}
function npcSubEditor(){
  const s=UI.sub,d=s.data,foot=`<div class="row"><button class="btn pri" data-act="npcSubSave">💾 Salvar</button><button class="btn" data-act="npcSubCancel">Cancelar</button></div>`;
  if(s.type==='hab')return `<h3 class="lh">${s.i<0?'Nova':'Editar'} habilidade do NPC</h3>`+habCampos('',d)+foot;
  return `<h3 class="lh">${s.novo?'Novo':'Editar'} item do NPC</h3>`+campo('Nome','nome',d.nome)+area('Descrição','descricao',d.descricao)
   +`<label class="chk"><input type="checkbox" data-d="equipado" ${d.equipado?'checked':''}> Equipado</label><h3 class="lh">Modificadores</h3><div class="grid">${MODK.map(k=>`<div>${campo(ATR_LBL(k),'modificadores.'+k,d.modificadores[k],'type="number"')}</div>`).join('')}</div><h3 class="lh">Habilidades do item</h3>`
   +d.habilidades.map((h,i)=>`<div class="card">${habCampos('habilidades.'+i+'.',h)}<div class="row"><button class="btn sm" data-act="npcSubHabDel" data-i="${i}">Remover habilidade</button></div></div>`).join('')
   +`<div class="row"><button class="btn sm" data-act="npcSubHabAdd">➕ Adicionar habilidade</button></div>`+foot;
}

/* aplica uma ficha vinda da IA ou do Coração a um NPC, com as mesmas travas da build do jogador */
function aplicarFichaNpc(o,j,opt){
  opt=opt||{};
  const a=ajustarPointBuy(j.atributos_base);
  if(j.nivel&&!opt.manterNivel)o.nivel=clamp(int(j.nivel,o.nivel),1,Math.max(1,G.char.nivel+5));
  if(o.nivel>1){const ord=[...ATRS].sort((x,y)=>a[y]-a[x]);let extra=(o.nivel-1)*2;for(let i=0;extra>0;i++,extra--)a[ord[i%2]]++}   /* crescimento por nível */
  o.atributos_base=a;o.auto_recursos=true;autoRecursos(o);
  const habs=(Array.isArray(j.habilidades)?j.habilidades:[]).map(h=>{const x=normalizeHab(h);if(!x)return null;const k=doCatalogo(x.nome);const r=k?clone(k):x;if(o.modo_isekai)r.livre=true;return r}).filter(Boolean).slice(0,6);
  const itens=(Array.isArray(j.inventario)?j.inventario:[]).slice(0,3).map(i=>{const r=normalizeItem(i);if(!r)return null;r.id=uid();r.equipado=true;ATRS.forEach(k=>r.modificadores[k]=clamp(r.modificadores[k],-3,4));r.modificadores.hp_max=clamp(r.modificadores.hp_max,-20,40);r.modificadores.mp_max=clamp(r.modificadores.mp_max,-20,40);return r}).filter(Boolean);
  o.habilidades=habs;o.inventario=itens;o.classe=String(j.classe||o.classe||'').slice(0,40);
  if(j.visual_en&&(!opt.manterTexto||!o.visual_en))o.visual_en=String(j.visual_en);
  if(j.descricao_pt&&!String(o.descricao_pt||'').trim())o.descricao_pt=String(j.descricao_pt);
  const t=calcularStatusTotais(o);o.hp=t.hp_max;o.mp=t.mp_max;UI.npcLivre=undefined;
}
async function aiNpcFicha(){
  if(busyGuard())return;
  const draft=UI.draft,d=draft&&draft.data;if(!d)return;
  if(!String(d.nome||'').trim()||d.nome==='Novo NPC'){uiAlert('Dê um nome ao NPC (e, de preferência, papel e descrição em português) antes de gerar a ficha.');return}
  if((d.habilidades.length||d.inventario.length)&&!(await uiConfirm('A IA vai substituir atributos, habilidades, itens e o prompt visual deste NPC. Continuar?','Substituir')))return;
  const myG=G;UI.run=true;
  try{
    setBusy('✨ Forjando a ficha do NPC…');
    const cat=Object.entries(CATALOGO).map(([k,l])=>k+': '+l.map(h=>`${h.nome} (${h.nivel_minimo})`).join(', ')).join('\n');
    const j=await textAI(`Você é o arquiteto de fichas de NPC de um RPG narrativo. Perfil de Realidade: ${REAL[G.studio.reality]}
Devolva SOMENTE JSON puro:
{"classe":"nome curto da build","atributos_base":{"forca":8,"agilidade":8,"vigor":8,"inteligencia":8,"foco":8,"carisma":8},"habilidades":[{"nome":"","tipo":"Ativa","custo_mp":5,"descricao":"","nivel_minimo":1,"classe":""}],"inventario":[{"nome":"","descricao":"","modificadores":{"hp_max":0,"mp_max":0,"forca":0,"agilidade":0,"vigor":0,"inteligencia":0,"foco":0,"carisma":0},"habilidades":[{"nome":"","tipo":"Passiva","custo_mp":0,"descricao":""}]}],"descricao_pt":"aparência em português","visual_en":"short english visual tags"}
REGRAS: Point Buy D&D 5e com EXATAMENTE 27 pontos (cada atributo de 8 a 15; custos 8=0,9=1,10=2,11=3,12=4,13=5,14=7,15=9). 3 a 5 habilidades misturando até 3 classes, preferindo nomes do catálogo e requisitos até o nível ${d.nivel}${d.modo_isekai?' (Modo Isekai ligado: qualquer nível)':''}. 1 a 3 itens/equipamentos temáticos coerentes com o papel, modificadores modestos (-2 a +3). Coerência total com papel, personalidade, motivação e ambientação. visual_en: tags curtas em inglês (idade aparente, cabelo, olhos, corpo, roupas) para ilustração anime. Todos os personagens são adultos. Não use nomes de obras protegidas.
CATÁLOGO (nível mínimo entre parênteses):
${cat}`,`NPC: ${d.nome}\nPapel: ${d.papel||'—'}\nPersonalidade: ${d.personalidade||'—'}\nMotivação ou trauma: ${d.motivacao_ou_trauma||'—'}\nDescrição (PT): ${d.descricao_pt||'—'}\nNível do NPC: ${d.nivel} (nível do jogador: ${G.char.nivel})\nAmbientação: ${G.studio.lore||'(livre)'}`,{json:true,temp:0.8});
    if(G!==myG||UI.draft!==draft)return;
    if(!j||!j.atributos_base)throw new Error('A IA não devolveu uma ficha válida. Tente de novo.');
    aplicarFichaNpc(d,j,{manterNivel:true});toast('Ficha do NPC gerada! Revise e toque em 💾 Salvar.');
  }catch(e){await uiAlert(e.message||String(e))}
  finally{UI.run=false;setBusy('');if(UI.draft===draft)renderChar()}
}
const npcDraft=()=>UI.draft&&UI.draft.type==='npc'?UI.draft.data:null;
const A40={
  npcAI:()=>aiNpcFicha(),
  npcClsTog:b=>{
    const d=npcDraft();if(!d)return;
    const n=b.dataset.n;let sel=selClasses(d);
    if(sel.includes(n))sel=sel.filter(x=>x!==n);
    else{if(sel.length>=3){toast('Máximo de 3 classes — desmarque uma antes.');return}sel.push(n)}
    d.classe=sel.join(' + ');UI.npcLivre=false;
    const a=distribuirHibrido(sel);if(a){d.atributos_base=a;autoRecursos(d)}
    renderChar();
  },
  npcAtr:b=>{
    const d=npcDraft();if(!d)return;
    const k=b.dataset.k,dl=+b.dataset.d,a=clone(d.atributos_base),livre=npcLivreAtr(d),v=a[k]+dl;
    if(v<(livre?1:8)||v>(livre?99:15))return;a[k]=v;if(!livre&&dl>0&&custoPB(a)>PB_POOL)return;
    UI.npcLivre=livre;d.atributos_base=a;autoRecursos(d);renderChar();
  },
  npcRecalc:()=>{const d=npcDraft();if(!d)return;d.auto_recursos=true;autoRecursos(d);renderChar()},
  npcCat:()=>{if(!npcDraft())return;UI.catNpc=true;openSheet('cat')},
  npcHabNew:()=>{UI.sub={type:'hab',i:-1,data:{nome:'',tipo:'Ativa',custo_mp:0,descricao:''}};renderChar()},
  npcHabEdit:b=>{const d=npcDraft();if(!d)return;UI.sub={type:'hab',i:+b.dataset.i,data:clone(d.habilidades[+b.dataset.i])};renderChar()},
  npcHabDel:async b=>{const d=npcDraft(),h=d&&d.habilidades[+b.dataset.i];if(!h||!(await uiConfirm(`Remover a habilidade "${h.nome}" deste NPC?`,'Remover')))return;d.habilidades=d.habilidades.filter(x=>x!==h);renderChar()},
  npcItNew:()=>{UI.sub={type:'item',novo:true,data:normalizeItem({id:uid(),nome:'Novo item'})};renderChar()},
  npcItEdit:b=>{const d=npcDraft(),i=d&&d.inventario.find(x=>x.id===b.dataset.id);if(!i)return;UI.sub={type:'item',data:clone(i)};renderChar()},
  npcItEq:b=>{const d=npcDraft(),i=d&&d.inventario.find(x=>x.id===b.dataset.id);if(!i)return;i.equipado=!i.equipado;renderChar()},
  npcItDel:async b=>{const d=npcDraft(),i=d&&d.inventario.find(x=>x.id===b.dataset.id);if(!i||!(await uiConfirm(`Excluir o item "${i.nome}" deste NPC?`,'Excluir')))return;d.inventario=d.inventario.filter(x=>x!==i);renderChar()},
  npcSubHabAdd:()=>{UI.sub.data.habilidades.push({nome:'',tipo:'Ativa',custo_mp:0,descricao:''});renderChar()},
  npcSubHabDel:b=>{UI.sub.data.habilidades.splice(+b.dataset.i,1);renderChar()},
  npcSubCancel:()=>{UI.sub=null;renderChar()},
  npcSubSave:()=>{
    const s=UI.sub,d=npcDraft();if(!s||!d)return;
    if(!String(s.data.nome||'').trim()){uiAlert('Dê um nome antes de salvar.');return}
    if(s.type==='hab'){
      const h=normalizeHab(s.data),old=s.i>=0?d.habilidades[s.i]:null;
      if(d.habilidades.some(x=>x!==old&&norm(x.nome)===norm(h.nome))){uiAlert('Já existe uma habilidade com esse nome.');return}
      if(old)d.habilidades[s.i]=h;else d.habilidades.push(h);
    }else{const it=normalizeItem(s.data);const k=d.inventario.findIndex(x=>x.id===it.id);if(k>=0)d.inventario[k]=it;else d.inventario.push(it)}
    UI.sub=null;renderChar();
  }
};
Object.assign(A,A40);


/* ================= V4.1 · AÇÕES ================= */
const A41={
  endOpen:b=>abrirCarta(b.dataset.id),
  endKeep:()=>fecharCarta(),
  endPost:()=>{
    G.studio.endMode='postgame';G.arcEnded=null;save(true);fillStudio();
    UI.cartaDif=true;renderCarta();
  },
  endDiff:b=>{G.studio.difficulty=normDif(b.dataset.v);save(true);fillStudio();fecharCarta();renderChat(false);toast(`Pós-Jogo ativado · dificuldade ${G.studio.difficulty}x`)},
  endSave:()=>{
    const e=G.unlockedEndings.find(x=>x.msgId===UI.carta);if(!e)return;
    G.arcEnded={id:e.id,turno:e.turno};save(true);fecharCarta();renderChat();toast('Carta salva · arco encerrado');
  },
  endReopen:async()=>{
    if(!(await uiConfirm('Este arco foi encerrado. Reabrir a história para continuar jogando?','Reabrir')))return;
    G.arcEnded=null;save(true);renderChat();
  },
  endAdd:()=>{G.studio.endings.push(normEnding({}));save();renderEndings()},
  endDel:async b=>{const f=G.studio.endings[+b.dataset.i];if(!f||!(await uiConfirm(`Remover o final "${f.titulo||'sem título'}"?`,'Remover')))return;G.studio.endings=G.studio.endings.filter(x=>x!==f);save();renderEndings()},
  introAdd:()=>{const s=G.studio;s.intros.push(normIntro({nome:'Cenário '+(s.intros.length+1),premissa:s.premise,cena1:s.scene1}));save();renderIntros()},
  introUse:async b=>{
    const s=G.studio,c=s.intros[+b.dataset.i];if(!c)return;
    const naoSalvo=(String(s.premise||'').trim()||String(s.scene1||'').trim())&&!s.intros.some(introEmUso);
    if(naoSalvo&&!(await uiConfirm('A Premissa e a Cena 1 atuais não estão salvas em nenhum cenário. Substituir mesmo assim?','Substituir')))return;
    s.premise=c.premissa;s.scene1=c.cena1;save(true);fillStudio();toast(`Cenário "${c.nome||'sem nome'}" carregado`);
  },
  introDel:async b=>{const c=G.studio.intros[+b.dataset.i];if(!c||!(await uiConfirm(`Remover o cenário "${c.nome||'sem nome'}"?`,'Remover')))return;G.studio.intros=G.studio.intros.filter(x=>x!==c);save();renderIntros()}
};
Object.assign(A,A41);
document.addEventListener('input',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.end!==undefined){const f=G.studio.endings[+ds.end];if(f){f[ds.f]=el.value;save()}}
  else if(ds.intro!==undefined){const c=G.studio.intros[+ds.intro];if(c){c[ds.f]=el.value;save()}}
  else if(ds.bind==='studio.statRules')renderStatHint();
  else if(ds.bind==='studio.endMode'||ds.bind==='studio.difficulty'){
    if(ds.bind==='studio.endMode'&&G.studio.endMode!=='campaign')G.arcEnded=null;
    $$(`[data-bind="${ds.bind}"]`).forEach(x=>{x.value=el.value});save(true);renderChat(false);
  }
});
document.addEventListener('change',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.end!==undefined&&ds.f==='turnos_min'){const f=G.studio.endings[+ds.end];if(f){f.turnos_min=el.value=Math.max(TURNOS_MIN,int(el.value,TURNOS_MIN));save()}}
  else if(ds.intro!==undefined&&ds.f!=='nome')renderIntros();
});


/* ================= V4.2 · AÇÕES ================= */
const A42={
  sug:b=>{
    const m=byId(b.dataset.id),s=m&&m.sugestoes&&m.sugestoes[+b.dataset.i];if(!s)return;
    const i=$('#inp');i.value=i.value.trim()?i.value.trimEnd()+' '+s:s;
    i.dispatchEvent(new Event('input',{bubbles:true}));i.focus();
  },
  evAdd:()=>{G.studio.events.push(normEvento({}));save();renderEvents()},
  evDel:async b=>{const v=G.studio.events[+b.dataset.i];if(!v||!(await uiConfirm(`Remover o evento "${v.nome||'sem nome'}"?`,'Remover')))return;G.studio.events=G.studio.events.filter(x=>x!==v);save();renderEvents()},
  atAdd:()=>{if(G.studio.attrs.length>=MAX_ATTRS){toast(`Máximo de ${MAX_ATTRS} atributos`);return}G.studio.attrs.push(normAttr({}));save();renderAttrs()},
  atDel:async b=>{const a=G.studio.attrs[+b.dataset.i];if(!a||!(await uiConfirm(`Remover o atributo "${a.nome||'sem nome'}"?`,'Remover')))return;G.studio.attrs=G.studio.attrs.filter(x=>x!==a);delete G.attrValues[a.id];save();renderAttrs();renderStatus()},
  vref:()=>escolherRef(),
  refRedo:b=>{const r=G.studio.refs[+b.dataset.i];if(r)analisarRef(r)},
  refDel:b=>{const r=G.studio.refs[+b.dataset.i];if(!r)return;G.studio.refs=G.studio.refs.filter(x=>x!==r);save(true);refreshChar()}
};
Object.assign(A,A42);
document.addEventListener('input',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.ev!==undefined){const v=G.studio.events[+ds.ev];if(v){v[ds.f]=el.value;save()}}
  else if(ds.atx!==undefined){const a=G.studio.attrs[+ds.atx];if(a){a[ds.f]=['min','max','inicial'].includes(ds.f)?int(el.value):el.value;save();renderStatus()}}
  else if(ds.ref!==undefined){const r=G.studio.refs[+ds.ref];if(r){r.desc=el.value;save()}}
  else if(ds.attrv!==undefined){if(el.value!==''&&!isNaN(parseInt(el.value))){G.attrValues[ds.attrv]=parseInt(el.value);save();renderStatus()}}
  else if(ds.bind==='studio.reminder')renderReminderHint();
  else if(ds.bind==='studio.suggest')renderChat(false);
});
document.addEventListener('change',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.atx!==undefined){const i=+ds.atx,a=G.studio.attrs[i];if(a){G.studio.attrs[i]=normAttr(a);save(true);const n=G.studio.attrs[i];if(['min','max','inicial'].includes(ds.f))$$(`[data-atx="${i}"]`).forEach(x=>{if(['min','max','inicial'].includes(x.dataset.f))x.value=n[x.dataset.f]});renderStatus();renderStatHint()}}
  else if(ds.attrv!==undefined){const a=(G.studio.attrs||[]).find(x=>x.id===ds.attrv);if(a){G.attrValues[a.id]=el.value=attrVal(a);save(true);renderStatus()}}
});


/* ================= BOOT ================= */
saveCfg();applyFs();fillCfg();fillStudio();renderAll();autoSize();checkKey();
migrateImages().then(gcImages).catch(e=>console.warn('imagens:',e.message));
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}
try{history.replaceState({ov:null},'')}catch(e){}
if('serviceWorker' in navigator&&location.protocol==='https:'){
  const tinha=!!navigator.serviceWorker.controller;let recarregou=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!tinha||recarregou)return;
    if(!UI.run&&!$('#inp').value.trim()){recarregou=true;save(true);location.reload()}
    else toast('Atualização instalada — feche e reabra o app para aplicar.');
  });
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>{r.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})}).catch(()=>{}));
}