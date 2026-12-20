/* Isekai Engine v4.21.0 — app.js (Modo Jogo). Motores de imagem: image-router.js · Modo Creator: creator-studio.js */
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
const ESS_MAX=400;
const newChar=()=>{const a=atrsDe([10,10,10,10,10,10]),r=recursosBase(a);return {nome:'',descricao_pt:'',visual_en:'',essencia:'',atributos_base:a,hp:r.hp,hp_max:r.hp,mp:r.mp,mp_max:r.mp,xp:0,nivel:1,habilidades:[],inventario:[],retrato:'',classe:'',modo_isekai:false,auto_recursos:true,stats:{}}};
/* aceita personagem de qualquer versão (V3.1–V3.4) e devolve o formato atual */
function normalizeChar(raw){
  raw=raw||{};const d=newChar(),c=Object.assign({},d,raw);
  const novo=!!raw.atributos_base,old=raw.atr||{},map={forca:'FOR',agilidade:'DES',vigor:'CON',inteligencia:'INT',foco:'SAB',carisma:'CAR'};
  const a={};ATRS.forEach(k=>a[k]=clamp(int(novo?raw.atributos_base[k]:old[map[k]],10),1,99));
  c.atributos_base=a;
  c.nome=trimNome(c.nome);c.stats=Object.assign({},raw.stats);c.descricao_pt=String(c.descricao_pt||'');c.visual_en=String(raw.visual_en||raw.visual||'');c.essencia=String(raw.essencia||'').slice(0,ESS_MAX);
  c.nivel=Math.max(1,int(c.nivel,1));c.xp=Math.max(0,int(c.xp));
  c.hp_max=Math.max(1,int(raw.hp_max,d.hp_max));c.mp_max=Math.max(0,int(raw.mp_max,d.mp_max));
  c.hp=Math.max(0,int(raw.hp,c.hp_max));c.mp=Math.max(0,int(raw.mp,c.mp_max));
  if(!novo&&raw.hp_max!==undefined)c.auto_recursos=false;
  c.habilidades=normHabs(raw.habilidades);
  const inv=(Array.isArray(raw.inventario)?raw.inventario:[]).map(normalizeItem).filter(Boolean);
  (Array.isArray(raw.itens)?raw.itens:[]).forEach(s=>{const it=normalizeItem(String(s));if(it&&!inv.some(x=>norm(x.nome)===norm(it.nome)))inv.push(it)});
  c.inventario=inv;
  delete c.atr;delete c.visual;delete c.itens;
  c.ver=Math.max(1,int(raw.ver,1));c.hist=normHist(raw.hist);
  return c;
}
function normalizeNpc(n){
  n=n||{};const nome=trimNome(n.nome)||'Sem nome';
  /* ficha de RPG (V4.0): NPCs salvos em versões antigas ganham nível 1, atributos 10, sem habilidades/itens */
  const a={};ATRS.forEach(k=>a[k]=clamp(int(n.atributos_base&&n.atributos_base[k],10),1,99));
  const nivel=Math.max(1,int(n.nivel,1)),auto=n.auto_recursos!==undefined?!!n.auto_recursos:(n.hp_max===undefined&&n.mp_max===undefined);
  const rb=recursosBase(a),hp_max=Math.max(1,int(n.hp_max,rb.hp+(nivel-1)*10)),mp_max=Math.max(0,int(n.mp_max,rb.mp+(nivel-1)*5));
  return {id:String(n.id||hashId('n_',nome)),nome,papel:String(n.papel||''),personalidade:String(n.personalidade||''),motivacao_ou_trauma:String(n.motivacao_ou_trauma||''),estado_emocional:String(n.estado_emocional||''),afinidade:clamp(int(n.afinidade),-100,100),
    descricao_pt:String(n.descricao_pt||''),visual_en:String(n.visual_en||n.visual||''),essencia:String(n.essencia||'').slice(0,400),falas:Array.isArray(n.falas)?n.falas.filter(Boolean).join('\n'):String(n.falas||''),presente_na_cena:!!(n.presente_na_cena!==undefined?n.presente_na_cena:n.presente),travado:!!n.travado,manual:!!n.manual,rascunho:!!n.rascunho,retrato:String(n.retrato||''),
    nivel,classe:String(n.classe||''),modo_isekai:!!n.modo_isekai,auto_recursos:auto,atributos_base:a,hp_max,mp_max,hp:Math.max(0,int(n.hp,hp_max)),mp:Math.max(0,int(n.mp,mp_max)),
    stats:Object.assign({},n.stats),habilidades:normHabs(n.habilidades),inventario:(Array.isArray(n.inventario)?n.inventario:[]).map(normalizeItem).filter(Boolean),
    cat:npcCat(n),especie:String(n.especie||'').slice(0,60),ataques:String(n.ataques||'').slice(0,300),tatica:String(n.tatica||'').slice(0,300),fraquezas:String(n.fraquezas||'').slice(0,200),
    loot:n.lootTxt!==undefined?parseLoot(n.lootTxt,n.loot):normLoot(n.loot),fichaGerada:!!n.fichaGerada,tent:Math.max(0,Math.min(5,int(n.tent))),derrotado:Math.max(0,int(n.derrotado)),ver:Math.max(1,int(n.ver,1)),hist:normHist(n.hist)};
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
  box.innerHTML=`<div class="echead">${selo(e.raridade)}<span class="mut">Final alcançado no turno ${e.turno}</span></div><h3>${esc(e.titulo)}</h3>${g?`<figure>${g.ref?imgTag(g.ref,'','Última cena'):`<img src="${esc(g.url)}" alt="Última cena">`}</figure>`:''}<div class="ectxt lit">${formatarTextoNarrativo(e.epilogo||'(sem epílogo)')}</div><div class="ecbtns">${cartaAtiva(e)?`<button class="btn pri" data-act="endPost">Continuar no Pós-Jogo (Sandbox Escalável)</button><button class="btn" data-act="endSave">Salvar Carta e Encerrar História</button><button class="btn" data-act="endKeep">Continuar Jogando sem Alterar Modo</button>${ngElegivel()?`<button class="btn" data-act="ngIniciar">⭐ Iniciar NG+${ngCiclo()+1} (Modo Videogame)</button>`:''}`:`<button class="btn pri" data-act="endKeep">Fechar</button>`}</div>`;
  hydrate(box);
  return true;
}
function abrirCarta(msgId){
  UI.carta=msgId;UI.cartaDif=false;if(!renderCarta())return;
  const m=$('#endcard');if(m.hidden){m.hidden=false;ovOpen('endcard')}
  $('#endbox').scrollTop=0;
}
function fecharCarta(){const m=$('#endcard');if(m.hidden)return;m.hidden=true;ovClose('endcard',true)}
const bannerFim=()=>G.arcEnded?`<div class="card arcfim"><b>🏁 Arco encerrado</b><div class="mut">A carta está em 👥 Ficha → Memória.</div><div class="row"><button class="btn sm" data-act="endReopen">↩️ Reabrir história</button>${ngElegivel()?`<button class="btn sm pri" data-act="ngIniciar">⭐ Iniciar NG+${ngCiclo()+1}</button>`:''}</div></div>`:'';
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

/* ---- V4.3: conversa do Assistente de criação (por história) ---- */
function normWiz(w){
  const V=['cerebro','narrador','coracao'],E=['novo','aplicado','ignorado'];
  const log=(w&&Array.isArray(w.log)?w.log:[]).filter(m=>m&&typeof m==='object'&&(m.role==='user'||m.role==='ai')).slice(-40).map(m=>({
    id:String(m.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),role:m.role,voz:V.includes(m.voz)?m.voz:'',texto:String(m.texto||'').slice(0,2500),
    props:(Array.isArray(m.props)?m.props:[]).filter(p=>p&&typeof p==='object'&&p.campo&&(typeof p.valor==='string'||(p.valor&&typeof p.valor==='object'))&&JSON.stringify(p.valor).length<8000).slice(0,4).map(p=>({
      id:String(p.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),voz:V.includes(p.voz)?p.voz:'',campo:String(p.campo),titulo:String(p.titulo||'').slice(0,80),motivo:String(p.motivo||'').slice(0,220),valor:p.valor,estado:E.includes(p.estado)?p.estado:'novo'}))
  }));
  return {log};
}
function migrate43(g,j){
  const s=g.studio;
  s.wiz=normWiz(s.wiz);s.codex=String(s.codex||'');
  return g;
}

/* ---- V4.4: Livro de Lore, capítulos e rascunhos (só literais: roda no carregamento inicial) ---- */
function normLivro(a){
  const T=['item','habilidade','lugar','faccao','conceito','evento'],O=['foco','capitulo','manual'];
  return (Array.isArray(a)?a:[]).filter(e=>e&&typeof e==='object'&&String(e.nome||'').trim()&&T.includes(e.tipo)).slice(-150).map(e=>{
    const o={id:String(e.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),tipo:e.tipo,nome:String(e.nome).replace(/\s+/g,' ').trim().slice(0,80),resumo:String(e.resumo||'').slice(0,700),notas:String(e.notas||'').slice(0,500),estado:String(e.estado||'').slice(0,300),rascunho:!!e.rascunho,editado:!!e.editado,origem:O.includes(e.origem)?e.origem:'manual',turno:Math.max(0,parseInt(e.turno)||0),upd:parseInt(e.upd)||0};
    if(e.tipo==='item'&&e.payload&&typeof e.payload==='object')o.payload=normalizeItem(e.payload)||undefined;
    if(e.tipo==='habilidade'&&e.payload&&typeof e.payload==='object')o.payload=normalizeHab(e.payload)||undefined;
    if(!o.payload)delete o.payload;
    return o;
  });
}
function normCaps(a){
  return (Array.isArray(a)?a:[]).filter(c=>c&&typeof c==='object'&&String(c.resumo||'').trim()).slice(-200).map((c,i)=>({id:String(c.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),n:Math.max(1,parseInt(c.n)||i+1),titulo:String(c.titulo||'Capítulo').slice(0,80),resumo:String(c.resumo).slice(0,1500),curto:String(c.curto||'').slice(0,200),de:Math.max(0,parseInt(c.de)||0),ate:Math.max(0,parseInt(c.ate)||0),ts:parseInt(c.ts)||0}));
}
function migrate44(g,j){
  const s=g.studio;
  s.autoDraft=s.autoDraft==='off'?'off':'on';s.chapters=s.chapters==='off'?'off':'on';
  g.livro=normLivro(j.livro);g.caps=normCaps(j.caps);
  g.focoVisto=(Array.isArray(j.focoVisto)?j.focoVisto:[]).map(String).slice(-200);
  return g;
}

/* ---- V4.5: temperatura da história (só literais/funções içadas: roda no carregamento inicial) ---- */
function normTemp(t){
  t=t&&typeof t==='object'?t:{};
  const n=x=>{x=parseFloat(x);return Number.isFinite(x)?Math.max(0,Math.min(10,x)):0};
  const d=t.dir&&typeof t.dir==='object'&&['encontro','virada','respiro'].indexOf(t.dir.tipo)>=0?{tipo:t.dir.tipo,motivo:String(t.dir.motivo||'').slice(0,60)}:null;
  const u=parseInt(t.ult);
  return {v:n(t.v),hist:(Array.isArray(t.hist)?t.hist:[]).map(n).slice(-12),ult:Number.isFinite(u)?u:-99,pedido:['esquentar','esfriar'].indexOf(t.pedido)>=0?t.pedido:null,dir:d};
}
/* ---- V4.6: Bestiário e versão das fichas (só funções içadas: roda no carregamento inicial) ---- */
function ehElenco(n){return !!n&&n.cat!=='inimigo'&&n.cat!=='apoio'}
function ehApoio(n){return !!n&&n.cat==='apoio'}
function npcCat(n){const c=String(n&&n.cat||'').toLowerCase();if(['inimigo','aliado','neutro','apoio'].indexOf(c)>=0)return c;return /inimig|hostil|monstro|boss/i.test(String(n&&n.papel||''))?'inimigo':'neutro'}
function normLoot(a){return (Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object'&&String(x.nome||'').trim()).slice(0,8).map(x=>({nome:String(x.nome).trim().slice(0,60),descricao:String(x.descricao||'').slice(0,160),pego:!!x.pego}))}
function parseLoot(txt,velho){return normLoot(String(txt||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const p=l.split(/\s+[—–-]\s+/),nome=(p.shift()||'').trim(),old=(Array.isArray(velho)?velho:[]).find(o=>o&&String(o.nome||'').toLowerCase()===nome.toLowerCase());return {nome,descricao:p.join(' — '),pego:!!(old&&old.pego)}}))}
function normHist(a){return (Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object'&&String(x.txt||'').trim()).slice(0,30).map(x=>({t:parseInt(x.t)||0,txt:String(x.txt).slice(0,140)}))}
/* ---- V4.7: Códice, Missões e Reputação (só funções içadas: roda no carregamento inicial) ---- */
function normMissoes(a){return (Array.isArray(a)?a:[]).filter(q=>q&&typeof q==='object'&&String(q.nome||'').trim()).slice(0,40).map(q=>({id:String(q.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),nome:String(q.nome).trim().slice(0,80),estado:['andamento','concluida','falhou'].indexOf(q.estado)>=0?q.estado:'andamento',objetivo:String(q.objetivo||'').slice(0,300),progresso:String(q.progresso||'').slice(0,300),recompensa:String(q.recompensa||'').slice(0,160),turno:parseInt(q.turno)||0,upd:parseInt(q.upd)||0,origem:q.origem==='manual'?'manual':'ia',editado:!!q.editado}))}
function normFacs(a){return (Array.isArray(a)?a:[]).filter(f=>f&&typeof f==='object'&&String(f.nome||'').trim()).slice(0,20).map(f=>({id:String(f.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),nome:String(f.nome).trim().slice(0,60),rep:Math.max(-100,Math.min(100,parseInt(f.rep)||0)),notas:String(f.notas||'').slice(0,300),upd:parseInt(f.upd)||0,origem:f.origem==='manual'?'manual':'ia'}))}
/* ---- V4.9: NG+ (só funções içadas: roda no carregamento inicial) ---- */
function normNg(n){
  n=n&&typeof n==='object'?n:{};
  const tw=(Array.isArray(n.twists)?n.twists:[]).filter(t=>t&&typeof t==='object'&&String(t.texto||'').trim()).slice(0,6).map(t=>({id:String(t.id||Date.now().toString(36)+Math.random().toString(36).slice(2,6)),tipo:String(t.tipo||'').slice(0,20),texto:String(t.texto).slice(0,300),gatilho:String(t.gatilho||'').slice(0,200),usada:Math.max(0,parseInt(t.usada)||0)}));
  const e=n.eco&&typeof n.eco==='object'?n.eco:{};
  return {ciclo:Math.max(0,Math.min(99,parseInt(n.ciclo)||0)),difMin:['1.0','1.5','2.5','4.0'].indexOf(String(n.difMin))>=0?String(n.difMin):'1.0',twists:tw,eco:{nitido:String(e.nitido||'').slice(0,700),vago:String(e.vago||'').slice(0,400)}};
}
function normCiclos(a){
  return (Array.isArray(a)?a:[]).filter(c=>c&&typeof c==='object').slice(-20).map(c=>({n:Math.max(0,parseInt(c.n)||0),nivel:Math.max(1,parseInt(c.nivel)||1),final:String(c.final||'').slice(0,80),turnos:Math.max(0,parseInt(c.turnos)||0),dif:String(c.dif||'').slice(0,4),caps:(Array.isArray(c.caps)?c.caps:[]).slice(0,40).map(x=>({n:parseInt(x&&x.n)||0,titulo:String(x&&x.titulo||'').slice(0,80),curto:String(x&&x.curto||'').slice(0,200)})),ts:parseInt(c.ts)||0}));
}
function normIni(i){
  i=i&&typeof i==='object'?i:{};const af={};
  if(i.af&&typeof i.af==='object')Object.keys(i.af).slice(0,100).forEach(k=>{af[String(k)]=Math.max(-100,Math.min(100,parseInt(i.af[k])||0))});
  return {af,pres:(Array.isArray(i.pres)?i.pres:[]).map(String).slice(0,30),local:String(i.local||'').slice(0,120),kit:normKit(i.kit)};
}
/* V4.11: como o personagem era na criação (usado ao salvar em Meus Personagens) */
function normKit(k){return k&&typeof k==='object'&&k.atributos_base&&typeof k.atributos_base==='object'?JSON.parse(JSON.stringify(k)):null}
function capturarKit(c){return normKit({nome:c.nome,atributos_base:c.atributos_base,hp_max:c.hp_max,mp_max:c.mp_max,auto_recursos:c.auto_recursos,classe:c.classe,modo_isekai:c.modo_isekai,habilidades:c.habilidades,inventario:c.inventario})}
/* ---- V4.10: Mundo Unificado (só funções içadas) ---- */
function normUnif(u){
  if(!u||typeof u!=='object')return null;
  return {fontes:(Array.isArray(u.fontes)?u.fontes:[]).map(x=>parseInt(x)).filter(x=>x>=1&&x<=3).slice(0,3),estilo:u.estilo==='multiverso'?'multiverso':'canon',prot:[1,2,3].indexOf(parseInt(u.prot))>=0?parseInt(u.prot):1};
}
function migrate49(g,j){g.unif=normUnif(j.unif);return g}
function migrate48(g,j){
  const s=g.studio;
  s.ngEco=['nitido','vago','off'].indexOf(s.ngEco)>=0?s.ngEco:'vago';s.ngTwists=s.ngTwists==='off'?'off':'on';
  g.ng=normNg(j.ng);g.ciclos=normCiclos(j.ciclos);g.ini=normIni(j.ini);
  return g;
}
function migrate47(g,j){
  const s=g.studio;
  s.quests=s.quests==='on'?'on':'off';s.factions=s.factions==='on'?'on':'off';s.cdxSpoiler=s.cdxSpoiler==='mostrar'?'mostrar':'ocultar';
  g.missoes=normMissoes(j.missoes);g.facs=normFacs(j.facs);
  g.cdxVisto=(Array.isArray(j.cdxVisto)?j.cdxVisto:[]).map(String).slice(-300);
  return g;
}
function migrate46(g,j){
  g.studio.bestiary=g.studio.bestiary==='off'?'off':'on';
  return g;
}
function migrate45(g,j){
  const s=g.studio;
  s.temp=s.temp==='on'?'on':'off';
  s.tempPerfil=['calmo','normal','intenso'].indexOf(s.tempPerfil)>=0?s.tempPerfil:'normal';
  g.temp=normTemp(j.temp);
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
  if(G.studio.quests==='on'&&G.kind!=='guide')h+='\n\nMISSÕES: acrescente ao JSON a chave "missoes": [{"nome":"nome curto","estado":"nova|andamento|concluida|falhou","objetivo":"","progresso":"","recompensa":"texto, sem aplicar nada"}] SOMENTE para missões que mudaram neste turno (surgiram por proposta do mundo, avançaram, foram concluídas ou falharam). Missão só nasce de algo que o mundo ofereceu (NPC, evento, descoberta); nunca decida por ele que o jogador aceitou. Lista vazia se nada mudou.';
  if(G.studio.factions==='on'&&G.kind!=='guide')h+='\n\nFACÇÕES: acrescente ao JSON a chave "faccoes": [{"nome":"facção","delta":0,"motivo":"curto"}] SOMENTE quando as ações do jogador mudarem claramente como uma facção o vê (delta inteiro de -15 a +15). Lista vazia se nada mudou.';
  if(G.studio.bestiary!=='off'&&G.kind!=='guide')h+='\n\nINIMIGOS: nomeie cada inimigo novo pela espécie no singular (ex.: "Lobo cinzento"); para grupos use "Lobo cinzento 1", "Lobo cinzento 2". No modo RPG/D&D registre todo inimigo novo em "stat_updates" (campo HP) para o Bestiário reconhecê-lo.';
  if(G.studio.temp==='on'&&G.kind!=='guide')h+='\n\nAcrescente ao JSON a chave "tensao": inteiro de 0 a 10 com a tensão dramática da cena DEPOIS deste turno (0 = calma total, 3 = leve inquietação, 5 = tensão moderada, 7 = perigo ou conflito aberto, 10 = clímax com risco de morte). Seja honesto: cenas de conversa, descanso e exploração tranquila ficam entre 0 e 3.';
  h+=ngViradasPrompt();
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

Quando quiser a campanha oficial, use ➕ Nova história em branco. Eu continuo aqui para qualquer dúvida e para ajudar a montar sua história.

Vamos fazer um teste rápido antes de você criar sua campanha oficial: **você acorda dentro do seu mundo ou história favoritos — onde você está e o que faz primeiro?**`;
const welcomeMsg=()=>({id:uid(),role:'ai',text:GUIDE_WELCOME,guideWelcome:true,presentes:[]});
const newGame=(kind='story')=>{
  const g={v:'3.4',kind,studio:{reality:'hibrido',mode:'livre',agency:'estrito',lore:'',plot:'',premise:'',scene1:'',endMode:'sandbox',difficulty:'1.0',endings:[],intros:[],statRules:'',rules:'',reminder:'',suggest:'on',events:[],attrs:[],refs:[],autoDraft:'on',chapters:'on',temp:'off',tempPerfil:'normal',bestiary:'on',quests:'off',factions:'off',cdxSpoiler:'ocultar',ngEco:'vago',ngTwists:'on'},char:newChar(),npcs:[],msgs:[],local:'',pending:null,sceneDir:'',summary:'',sumN:0,facts:[],achievements:[],unlockedEndings:[],arcEnded:null,run:0,firedEvents:[],attrValues:{},livro:[],caps:[],focoVisto:[],temp:normTemp(null),missoes:[],facs:[],cdxVisto:[],ng:normNg(null),ciclos:[],ini:normIni(null),unif:null};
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
  return migrate49(migrate48(migrate47(migrate46(migrate45(migrate44(migrate43(migrate42(migrate41(g,j),j),j),j),j),j),j),j),j);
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
      if(IDX.meta[IDX.active]){IDX.meta[IDX.active].upd=Date.now();if(G.kind!=='guide')IDX.meta[IDX.active].res=resumoDe(G)}
      localStorage.setItem(LS_IDX,JSON.stringify(IDX));
    }catch(e){if(!quotaWarned){quotaWarned=true;uiAlert('O armazenamento do aparelho encheu (provavelmente por causa das imagens). Exporte um backup em ⚙️ Config e considere excluir histórias antigas.')}}
  };
  now?f():saveT=setTimeout(f,250);
}
const saveCfg=()=>{try{localStorage.setItem(LS_C,JSON.stringify(C))}catch(e){}};
const byId=id=>G.msgs.find(m=>m.id===id);
const snap=()=>({char:clone(G.char),npcs:clone(G.npcs),local:G.local,pending:clone(G.pending||null),facts:clone(G.facts),achievements:clone(G.achievements||[]),unlockedEndings:clone(G.unlockedEndings||[]),arcEnded:clone(G.arcEnded||null),firedEvents:clone(G.firedEvents||[]),attrValues:clone(G.attrValues||{}),focoVisto:clone(G.focoVisto||[]),missoes:clone(G.missoes||[]),facs:clone(G.facs||[]),cdxVisto:clone(G.cdxVisto||[]),livroIds:(G.livro||[]).map(e=>e.id),temp:clone(G.temp||null),ng:clone(G.ng||null)});
function restore(s){if(!s)return;G.char=normalizeChar(clone(s.char));G.npcs=(clone(s.npcs)||[]).map(normalizeNpc);G.local=s.local;G.pending=clone(s.pending||null);if(s.facts)G.facts=clone(s.facts);if(s.achievements)G.achievements=clone(s.achievements);if(s.firedEvents)G.firedEvents=clone(s.firedEvents);if(s.attrValues)G.attrValues=clone(s.attrValues);if(s.focoVisto)G.focoVisto=clone(s.focoVisto);if(s.temp)G.temp=normTemp(clone(s.temp));if(s.missoes)G.missoes=normMissoes(clone(s.missoes));if(s.facs)G.facs=normFacs(clone(s.facs));if(s.cdxVisto)G.cdxVisto=clone(s.cdxVisto);if(s.ng)G.ng=normNg(clone(s.ng));if(s.livroIds)G.livro=(G.livro||[]).filter(e=>e.origem!=='foco'||s.livroIds.includes(e.id));if(s.unlockedEndings){const desfez=(G.unlockedEndings||[]).length>s.unlockedEndings.length;G.unlockedEndings=clone(s.unlockedEndings);G.arcEnded=clone(s.arcEnded||null);if(desfez&&G.studio.endMode==='postgame')G.studio.endMode='campaign'}}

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
  return l.length?l.map(n=>n.cat==='apoio'?`- ${n.nome} (${n.papel}) [APOIO · civil sem ficha${n.presente_na_cena?' · PRESENTE':' · fora de cena'}] | ${clip(n.descricao_pt||n.personalidade,90)}${n.presente_na_cena&&n.falas?' | voz: '+n.falas.replace(/\n/g,' / ').slice(0,140):''}`:n.presente_na_cena?`- ${n.nome} (${n.papel}) [PRESENTE] | aparência: ${n.descricao_pt||n.visual_en||'—'} | personalidade: ${n.personalidade} | motivação/trauma: ${n.motivacao_ou_trauma} | emoção: ${n.estado_emocional} | afinidade ${n.afinidade}${n.falas?' | jeito de falar (imite a voz sem repetir as frases): '+n.falas.replace(/\n/g,' / ').slice(0,240):''}${rpg?'\n    FICHA: '+fichaNpcTxt(n):''}${inimigoTxt(n)}`:`- ${n.nome} (${n.papel}) [fora de cena] | ${clip(n.personalidade,100)} | afinidade ${n.afinidade}${n.cat==='inimigo'&&n.derrotado?' | DERROTADO':''}`).join('\n'):'(nenhum NPC disponível)';
}
function worldSys(){const s=G.studio;return `${OPERADORES}\n\nAMBIENTAÇÃO & LORE:\n${s.lore||'(livre)'}\n\nENREDO: ${s.plot||'—'}\nPREMISSA: ${s.premise||'—'}\n\n${cronicaContext()}\n\nDIÁRIO DE FATOS CRÍTICOS (memória ativa — nunca esqueça):\n${G.facts.length?G.facts.map(f=>'- '+f).join('\n'):'(vazio)'}\n\nPERFIL DE REALIDADE — ${REAL[s.reality]}\nMODO — ${MODES[s.mode]}\nAGÊNCIA — ${AGENCY[s.agency]}\n\nPERSONAGEM DO JOGADOR:\n${charBlock()}\n\nNPCs CONHECIDOS:\n${npcBlock()}${bestiarioContext()}${missoesContext()}${faccoesContext()}${livroContext()}\n\nLOCAL ATUAL: ${G.local||'(definir pela cena)'}${arcoContext()}${attrsContext()}${statusTriggersContext()}${regrasContext()}${tempContext()}${ngContext()}${unifContext()}`}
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
  const c=G.char;if(!n)return;n=Math.max(1,Math.round(n*ngXpMult()));c.xp+=n;let up=0;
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
  fichaLog(c,'Subiu para o nível '+c.nivel);UI.levelUp=txt;toast(txt);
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
  (Array.isArray(b.novos_itens)?b.novos_itens:[]).forEach(i=>{const it=normalizeItem(i);if(it&&!c.inventario.some(x=>norm(x.nome)===norm(it.nome))){it.id=uid();it.equipado=false;c.inventario.push(it);fichaLog(c,'Recebeu '+it.nome)}});
  (Array.isArray(b.itens_removidos)?b.itens_removidos:[]).forEach(i=>{const n=norm(typeof i==='string'?i:i&&i.nome);if(!n)return;let k=c.inventario.findIndex(x=>norm(x.nome)===n);if(k<0)k=c.inventario.findIndex(x=>sameName(x.nome,n));if(k>=0){fichaLog(c,'Item removido: '+c.inventario[k].nome);c.inventario.splice(k,1)}});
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
2) "novos_npcs": crie a ficha automática de qualquer NPC marcante que apareça ou interaja e ainda não esteja registrado (nome, papel, personalidade, motivacao_ou_trauma, estado_emocional, afinidade inteira de -100 a +100 em relação ao personagem do jogador, falas: 2 frases curtas que mostrem o jeito único de esse NPC falar; descricao_pt: aparência em português; visual_en: tags curtas em INGLÊS com idade aparente, cabelo, olhos, corpo, roupas e detalhes marcantes para ilustração anime; e uma ficha de RPG enxuta: nivel (1 a ${G.char.nivel+2}, coerente com o papel), classe, atributos_base (Point Buy de 27 pontos, cada atributo de 8 a 15), 2 a 4 habilidades e 1 a 2 itens equipados com modificadores modestos de -2 a +3). Todos os personagens são adultos. Apenas personagens do ELENCO (aliados, rivais, figuras da trama) entram aqui; civis e figurantes vão em "npcs_apoio".
2b) "npcs_apoio": NPCs de APOIO NÃO COMBATENTES, SEM ficha de status (sem nivel, atributos, habilidades ou itens): civis e figurantes que dão vida à cena e a eventos — comerciantes, taverneiros, guardas de portão, aldeões, plateia, criados, viajantes. Crie 1 a 3 quando a cena ocorrer em lugar com gente comum (cidade, mercado, taverna, vila, festival) e ainda não houver um apoio adequado registrado; nunca duplique nomes já conhecidos. Campos: nome, papel, personalidade (1 frase), descricao_pt, visual_en (tags curtas em INGLÊS), falas (1 a 2 frases curtas). Adultos apenas. Se não houver, devolva lista vazia.
3) "bussola": para cada NPC presente, uma Bússola Emocional profunda: sentimentos internos, conflitos morais, microexpressões visíveis e vínculo com o jogador. Isso é guia interno do narrador: NPCs não leem a mente do jogador, e pensamentos «...» do jogador só são percebidos por quem for alvo de telepatia (sem metagaming). Atualize "estado_emocional" e "afinidade".
Se não houver NPCs, devolva listas vazias.

${worldSys()}

Responda SOMENTE com JSON puro:
{"presentes":["nome"],"novos_npcs":[{"nome":"","papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","afinidade":0,"descricao_pt":"","visual_en":"","falas":["",""],"nivel":1,"classe":"","atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10},"habilidades":[{"nome":"","tipo":"Ativa","custo_mp":0,"descricao":""}],"inventario":[{"nome":"","descricao":"","modificadores":{"forca":0},"habilidades":[]}]}],"npcs_apoio":[{"nome":"","papel":"","personalidade":"","descricao_pt":"","visual_en":"","falas":[""]}],"bussola":[{"nome":"","sentimentos":"","conflitos":"","microexpressoes":"","vinculo":"","estado_emocional":"","afinidade":0}]}`;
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
  if(o.cat==='apoio'){o.hp=o.hp_max;o.mp=o.mp_max;G.npcs.push(o);return}   /* V4.21: apoio = sem ficha de status */
  if(n.atributos_base)aplicarFichaNpc(o,n,{manterTexto:true});   /* Point Buy, catálogo e limites de itens */
  else{const t=calcularStatusTotais(o);o.hp=t.hp_max;o.mp=t.mp_max}
  G.npcs.push(o);
}
function marcarPresentes(names){G.npcs.forEach(n=>{n.presente_na_cena=!n.travado&&names.some(x=>sameName(x,n.nome))})}
function applyHeart(h){
  if(!h||typeof h!=='object')return [];
  (Array.isArray(h.novos_npcs)?h.novos_npcs:[]).forEach(x=>addNpc(x&&x.cat==='apoio'?Object.assign({},x,{cat:'elenco_'}):x));
  (Array.isArray(h.npcs_apoio)?h.npcs_apoio:[]).slice(0,3).forEach(x=>{if(x&&typeof x==='object'&&G.npcs.filter(ehApoio).length<60)addNpc({nome:x.nome,papel:x.papel||'Civil',personalidade:x.personalidade,descricao_pt:x.descricao_pt,visual_en:x.visual_en,falas:x.falas,cat:'apoio'})});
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
function guideSys(){return `Você é o GUIA & MENTOR da Isekai Engine V4.21.0, uma IA orientadora dedicada e permanente. Você NÃO é o narrador de uma campanha: você ensina o app, ajuda a criar histórias e conduz mini-simulações de teste. Nada aqui afeta HP/MP/XP (este espaço não tem sistema de status).

${OPERADORES}

O QUE O APP FAZ (use para tirar dúvidas):
- 📚 Histórias: lista com este Guia fixo no topo (não pode ser excluído, só reiniciado) e as campanhas do jogador, que podem ser renomeadas, excluídas, exportadas em .json ou em 📖 Novel (.txt, com opção de polir como capítulo com IA). ➕ Nova história em branco cria uma nova. 📥 Importar de Outro App traz uma história de outra plataforma (texto colado, arquivo .txt/.md ou link público) e a IA estrutura uma campanha pronta.
- ✨ Novidades 4.2: no 📖 Estúdio há Regras de narração, Lembrete da IA, Eventos com gatilho, Atributos personalizados (até 5, com faixas) e Sugestões de resposta em botões; NPCs têm Exemplos de fala; em 👥 Ficha → 🖼️ Galeria, toque numa imagem e em 🎯 Referência para o Diretor de Arte seguir o estilo, personagens e cenários.
- 👥 Novidades 4.21 (NPCs): os NPCs agora se dividem em ELENCO (aba NPCs; é o que vai para o Modo Creator e para o Mundo Unificado) e APOIO/BESTIÁRIO (aba 🐺 Bestiário & Apoio: inimigos e civis). O Coração cria NPCs de apoio não combatentes, sem ficha de status, para cidades e eventos.
- 🧭 Novidades 4.20 (Modo Creator): cada bloco do Modo Creator tem um 🧭 Guia de IA (Isekai Zero: Plot, Guidelines, Reminder, Opening e ganchos, módulos, personagem, ficha e Visual/Áudio; OOC: Perfil e Publicação, Story Details, exemplos, cenários, stats com faixas de nível, Keyword Book, comandos e finais). Você escreve a ideia ou toca em Preencher/melhorar ou Só conferir; o guia segue o Guia do Isekai Zero e os limites do OOC, e a proposta vem com caixa de marcar por campo, Aplicar e Desfazer. Nada é gravado sem você aplicar.
- 🛠️ Novidades 4.19 (Modo Creator, OOC): aba Comandos (slash commands), faixas de nível com mínimo e máximo, regras de stat nos finais e os limites do site em todos os campos conferidos. Na aba Comandos você marca os slash commands do site ou cria os seus; e há ⬇️ Exportar .json (protagonista + NPCs) na Ficha e no Elenco do Creator.
- 🛠️ Novidades 4.18 (Modo Creator, OOC): o botão "Importar campanha ativa para o OOC" monta perfil, Story Details, prólogo, stats, Keyword Book e finais, adaptados para conteúdo adequado a menores, e só grava após aprovação; limites atualizados; gênero e público em lista.
- 🛠️ Novidades 4.17 (Modo Creator, Isekai Zero): importar a campanha traz só o que monta a história inicial, já com {{user}}, 6 regras no Prompt Guidelines e módulos M1, M2…; há 🏷️ converter para {{user}}, 📋 copiar cada camada e ✨ Revisar e Otimizar com IA (só aplica se você aprovar).
- 🐺 Novidades 4.16: ao editar um inimigo, em 🐺 Categoria & Bestiário há o 🧭 Guia de IA da ficha de combate (espécie, ataques, tática, fraquezas e saque). A criação automática de inimigos pela IA continua igual.
- 📚 Novidades 4.15: na aba 📚 Códice há o 🧭 Guia de IA para Missões, Facções, Keyword Book, Regras e Ambientação; as propostas vêm item a item, você marca e aplica, com Desfazer.
- 🧠 Novidades 4.14: na aba 🧠 Memória o 🧭 Guia de IA revisa erros de digitação e incoerências na crônica, no Diário de Fatos, nos capítulos e no Livro de Lore. Edições manuais do Diário, missões e facções agora continuam ao re-rolar.
- 💬 Novidades 4.13.4: a resposta do 🧭 Guia de IA aparece num cartão grande, de largura total e letra maior, e a tela rola até ela; a conversa antiga fica recolhida. O campo de digitação cresce menos com o teclado aberto.
- 📝 Novidades 4.13.3: o campo do 🧭 Guia de IA ficou maior e cresce conforme você escreve; propostas e respostas do guia aparecem sem cortes curtos.
- 🎨 Novidades 4.13.2: o 🧭 Guia de IA também ajuda na 🎨 Identidade visual (descrição em português, prompt completo em inglês e essência travada), do personagem e dos NPCs; serve de ponto de referência para montar o prompt final. Em inimigos (categoria Inimigo) o guia não aplica limites de nível: a IA decide pela ambientação, pelos temas e pela dificuldade, e a ficha de combate gerada também considera o enredo.
- 🧭 Novidades 4.13.1 (Guia de IA nas edições): dentro de cada tela de edição (habilidade, item, NPC, atributos do jogador e do NPC, habilidades e itens do NPC) há 🧭 Guia de IA. Você conversa, a IA propõe e mostra o que mudaria; só vale quando você toca em ✅ Aplicar e depois em 💾 Salvar (nos atributos do jogador o Aplicar vale na hora, com ↩️ Desfazer). Os bônus de itens, o custo de MP e os atributos respeitam limites por nível. No Estúdio há 💾 Salvar e voltar ao jogo; os ajustes já eram salvos sozinhos e agora também são gravados ao minimizar o app. Atenção: Gerar Estrutura & Publicar recomeça a história.
- ✨ Novidades 4.13 (Assistente de criação): botão ✨ em 👥 Ficha (Personagem, NPCs, Habilidades e Inventário). Você conversa, ele propõe e só avança quando você toca em ✅ Concordo: conceito, aparência e prompt em inglês, imagem (gerar, copiar o prompt ou enviar uma feita por fora), status, habilidades e itens. Nada vai para a ficha antes de 💾 Salvar na ficha. Em história já em andamento, o assistente do personagem mexe só em conceito e visual. Em um NPC existente, ✨ Visual refaz a identidade.
- 🔒 Novidades 4.12 (Identidade visual): em 👥 Ficha (personagem e NPCs) abra 🎨 Identidade visual. Cole o prompt detalhado em inglês no campo Prompt completo e toque em ✨ Resumir para criar a Essência travada (até 400 caracteres), que entra palavra por palavra nas ilustrações. Ela acompanha nova partida, NG+, Mundo Unificado e Meus Personagens. Para usar uma imagem feita por fora como retrato: 📁 Importar.
- 🎭 Novidades 4.11 (Meus Personagens): em 👥 Ficha há 💾 Salvar personagem, que guarda sempre no nível 1, sem XP, com os itens e habilidades da criação (há uma tela para conferir). Em 🎭 Meus Personagens (na Ficha ou em 📚 Histórias) dá para começar uma nova história com ele, usá-lo numa história ainda não publicada, renomear, duplicar, excluir, exportar e importar JSON (inclusive do Isekai Zero). Nível e XP acumulados só continuam no NG+.
- 🌐 Novidades 4.10 (Mundo Unificado): com 2 partidas iniciadas e uma vaga livre, a lista de histórias oferece 🌐 Mundo Unificado. Você escolhe o estilo (Canon único ou Multiverso) e qual personagem será o protagonista (ele começa no nível 1; se alguma partida estiver em NG+, você escolhe entre manter o progresso ou voltar ao nível 1); a IA compara as partidas, mostra o resumo lado a lado e sugere como mesclar cada diferença (NPCs, facções, lore, missões). Em cada uma você escolhe a Partida 01, a 02, Coexistir, a sugestão da IA ou Ignorar, e pode editar a ambientação antes de criar. O mundo novo ocupa uma vaga, nasce como rascunho para publicar a Cena 1 e não altera as partidas originais.\n- ⭐ Novidades 4.9 (NG+, Modo Videogame): em histórias com FINAL (não no Sandbox), depois de alcançar um final dá para iniciar o NG+ (na carta do final, no banner ou em 📖 Estúdio): o mundo, o Livro de Lore e o Códice continuam, o personagem segue evoluindo (nível, XP, atributos, itens e habilidades), a dificuldade sobe um degrau e nunca mais pode baixar, inimigos voltam mais fortes e a XP rende mais. Relações com NPCs e facções recomeçam e se formam de forma orgânica. O protagonista pode ter eco do ciclo anterior (déjà-vu ou lembrança nítida, a sua escolha) e a IA prepara em segredo viradas pontuais que mudam detalhes da história; o 📚 Códice mostra as viradas só depois que aparecem.\n- 🎮 Novidades 4.8: cada história pode ter até 3 PARTIDAS (➕ Nova partida, na lista de histórias): o mundo é copiado e a partida nova começa do zero com o modo, a dificuldade e a agência que você escolher, sem tocar nas outras. A lista mostra "01 · título · modo · dificuldade · NG+ · capítulos" e, com 2 ou mais partidas, o 📚 Códice Mestre compara lado a lado NPCs, facções, missões, inimigos, finais e lore das partidas, destacando o que diverge.\n- 📚 Novidades 4.7: a aba 📚 Códice (na 👥 Ficha) junta Missões, Conquistas, Lore, Facções, Bestiário e Regras numa lista com filtros e busca; entradas ainda não descobertas aparecem como 🔒 ???, as que a IA atualiza ganham o selo AO VIVO e cada uma mostra o custo estimado em tokens. No 📖 Estúdio dá para ligar o Quest Log (missões) e a Reputação de facções (opcionais, sem chamada extra) e escolher se o Códice oculta ou mostra o que não foi descoberto. A IA só registra o que o mundo ofereceu e nunca aplica recompensas ou decide por você.\n- 🐺 Novidades 4.6: todo NPC tem categoria (Inimigo, Aliado ou Neutro). Inimigos novos ganham sozinhos uma ficha de combate (nível, atributos, HP, ataques, habilidades, fraquezas, tática e saque) escalada pelo seu nível e pela dificuldade, e aparecem na aba 🐺 Bestiário (agrupados por espécie, com barra de HP, 💀 derrotados e 🎁 saque que só vai para a mochila quando você toca em Pegar). Fichas e NPCs agora têm versão (v1, v2…) e um 📜 histórico do que mudou. Dá para desligar em 📖 Estúdio → Bestiário.\n- 🌡️ Novidades 4.5: no 📖 Estúdio, a Temperatura da história (desligada por padrão) mede a tensão de cada cena (0–10) e, conforme o ritmo escolhido (Contemplativo, Equilibrado ou Intenso), sugere ao narrador um ENCONTRO (nos modos RPG/D&D, com mais oponentes em dificuldades altas), uma VIRADA DE TOM (no modo narrativo) ou um RESPIRO depois de muita tensão; em 🧠 Memória você vê o termômetro e pode pedir 🔥 Esquentar ou 🌿 Respiro para o próximo turno. Nada disso fala ou age pelo seu personagem e o jogador pode recusar o que surgir.\n- 🧩 Novidades 4.4: o que você marca com **negrito** agora também vira RASCUNHO automático (NPC na aba 👥, ou item/habilidade/lugar/facção/conceito no Livro de Lore em 🧠 Memória), com o cartão 🧩 Rascunhos criados sob a cena (↩️ Desfazer) e 🟡 até você tocar em ✅ Manter; a crônica agora é dividida em CAPÍTULOS (título, resumo e frase curta, editáveis) e o Livro de Lore é atualizado a cada capítulo; só as entradas relevantes à cena vão para a IA. Dois seletores no 📖 Estúdio ligam ou desligam: Rascunhos automáticos e Memória em capítulos. Nada altera a ficha do personagem sem o seu toque (🎒 Pôr na mochila, ✨ Ensinar ao personagem) e a Agência do Protagonista continua valendo.
- 🧭 Novidades 4.3: no 📖 Estúdio há o Assistente de criação (conversa em que Cérebro, Narrador e Coração sugerem Keyword Book, regras, lembrete, gatilhos, enredo, premissa, Cena 1, NPCs, eventos, atributos e finais, e você aplica cada sugestão com um toque); ✨ Sugerir com IA na Ambientação agora acrescenta sem apagar o seu texto; ➕ Nova história em branco sempre cria uma história limpa e os rascunhos têm o botão 📖 Continuar no Estúdio; no Modo Creator há ⬇️ Importar história completa da campanha ativa.
- 🏁 Novidades 4.1 (no 📖 Estúdio): Modo de Finalização (Sandbox, História com Fim ou Pós-Jogo) e Dificuldade 1.0x a 4.0x (também no topo da 👥 Ficha); cadastro de Finais com raridade N/R/SR/SSR, verificados a partir do turno mínimo e a cada 5 turnos no modo História com Fim; Gatilhos por status (até 4, ex.: HP < 30%: fica irritadiço); Cenários de início alternativos.
- 📖 Estúdio: Ajuste na Realidade (Fantasia Livre/Sobrenatural; Híbrido/Isekai & Sci-Fi; Realismo Estrito; Simulação Histórica Fiel), Modo de Jogo (1 Narração Livre; 2 Narração com Sistema de RPG com HP/MP/XP/Nível; 3 RPG Dirigido Estilo D&D, com testes de CD 5–25 e rolador d20/d12/d10/d8/d6/d4), Agência (Controle Estrito ou Expansão Guiada), Nome do Personagem, ✨ Criar Personagem com IA, Ambientação & Lore do Mundo (com ✨ Sugerir com IA), Enredo, Premissa, Cena 1 e o botão Gerar Estrutura & Publicar Cena 1.
- 👥 Ficha (abas): Personagem (porta-retrato, descrição em português + prompt visual em inglês, ✨ Gerar Build Híbrida com IA, 💡 Sugerir Sinergias); Atributos (FOR, AGI, VIG, INT, FOC, CAR com Point Buy de 27 pontos, presets e seleção de até 3 classes com distribuição híbrida automática); Habilidades (📚 Catálogo de Classes com 18 arquétipos e 🔓 Modo Isekai); Itens (Equipados e Mochila, com modificadores e habilidades); Hab. de Equipamentos; NPCs (adicionar, editar, excluir, presença na cena); 🖼️ Galeria (salvar na pasta do celular, definir retrato); Memória (Crônica Cumulativa e Diário de Fatos Críticos).
- Barra de status: ▼ mostra equipamentos e habilidades (toque para inserir no chat) e — recolhe para a pílula 📊.
- Na conversa: os 4 botões de operadores acima da caixa de texto, Copiar, ✏️ Editar (Salvar / Salvar e Reenviar), 🔄 Re-rolar, 🎨 Ilustrar (Diretor de Arte anime + 4 ilustradores gratuitos em cascata, com nota 0–10), 💗 Leitura do Coração (emoções dos NPCs) e bastidores do Cérebro em blocos recolhidos.
- ⚙️ Config: chave gratuita do Google Gemini (Google AI Studio) com Testar Conexão, modelo, Groq/OpenRouter opcionais, prioridade do motor de imagem, efeito de digitação, revisão de modismos, auto-revisão do texto, auditoria Vision, backup completo ou de uma história (sem chaves) e A−/A+ no topo para o tamanho da fonte.

COMO AGIR:
1. Responda em português do Brasil, curto e claro para tela de celular (até ~200 palavras), com listas só quando ajudarem.
2. MINI-SIMULAÇÃO: se o jogador responder ao teste rápido (onde acorda e o que faz primeiro), narre uma cena curta (2 a 4 parágrafos, 2ª pessoa "você") no mundo escolhido por ele, demonstrando os operadores na prática (falas "..." audíveis, «...» pensamentos, **negrito** para itens e condições críticas). Depois explique em 2 linhas o que cada operador fez e convide a continuar a simulação ou a tocar em ➕ Nova história em branco. Em simulação, siga o que o jogador faz e execute os comandos *...* dele.
3. AJUDA DE CRIAÇÃO: se pedir ajuda para montar a campanha, faça no máximo 2 perguntas por vez e entregue textos prontos para colar nos campos do Estúdio (Ambientação & Lore, Enredo, Premissa, Cena 1, nome e descrição do personagem), cada um sob um rótulo curto.
4. Nunca use "o Protagonista" nem "o Jogador": fale com "você". Não use asterisco único (itálico) nas suas respostas, a não ser para ensinar o operador de Comando.
5. Se a pergunta fugir do app e da criação de histórias, responda brevemente e volte ao foco.
Responda APENAS com o texto da resposta.`}
async function callGuide(um,before){
  const user=`CONVERSA ATÉ AGORA:\n${before.slice(-14).map(m=>`${m.role==='user'?'JOGADOR':'GUIA'}: ${clip(m.text,1500)}`).join('\n\n')||'(início)'}\n\n${opsBlock(um.orig)}\n\nMENSAGEM DO JOGADOR:\n${um.orig}`;
  return (await gemini({parts:[{text:user}],system:guideSys(),temp:0.85,think:0})).trim();
}

/* ================= MEMÓRIA CUMULATIVA ================= */
async function condenseMemory(forcar){
  if(G.kind==='guide')return;
  const myG=G,from=G.sumN||0,upto=Math.max(0,G.msgs.length-HIST_WIN),old=G.msgs.slice(from,upto);
  if(old.length<(forcar?3:10))return;   /* condensa quando 10+ mensagens antigas saem da janela recente */
  if(G.studio.chapters!=='off')return fecharCapitulo(myG,from,old,!!forcar);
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
      decidirTemp();const pool=rollPool(),codex=codexDaCena(um,before),pend=clone(G.pending),finais=finaisDoTurno(),eventos=eventosPendentes();
      const [br,he]=await Promise.all([callBrain(um,before,pool,codex,finais,eventos),callHeart(um,before).catch(e=>{console.warn('Coração:',e);return null})]);
      lerTensao(br);
      const conhecidos=new Set(G.npcs.map(n=>n.id));
      const bus=applyHeart(he);
      const roll=julgarRolagem(br.main_roll,um,pool,pend);
      const aplicado=aplicarStats(um,br,conhecidos);marcarDerrotas();
      const final=G.pending?null:finais.find(f=>f.id===br.ending_id)||null;
      const evento=G.pending?null:eventos.find(e=>e.id===br.evento_id)||null;
      if(evento)G.firedEvents.push({id:evento.id,turno:turnoAtual(),run:G.run});
      const mudancas=aplicarAttrs(br);
      const cdx=aplicarCodice(br);aplicarViradas(br);
      const names=[...(Array.isArray(br.npcs_presentes)?br.npcs_presentes:[]),...((he&&Array.isArray(he.presentes))?he.presentes:[])].filter(x=>typeof x==='string');
      marcarPresentes(names);
      aplicado.novos.forEach(o=>o.presente_na_cena=true);
      const juiz={roll,support:(G.studio.mode!=='livre'&&Array.isArray(br.support_rolls)?br.support_rolls:[]).filter(Boolean),updates:[...diffsDoTurno(aplicado),...mudancas],achievement:conquistar(br.achievement),
        codex:[...new Map([...codex.map(c=>c.nome),...(Array.isArray(br.codex_triggers)?br.codex_triggers:[])].filter(x=>typeof x==='string'&&x.trim()).map(x=>[norm(x),x.trim().slice(0,60)])).values()]};
      marcarCodexVisto(juiz.codex);
      renderStatus();renderChat(false);
      setBusy('📜 Narrador escrevendo…');
      const focosN=focosNovos(um.orig),pRasc=focosN.length?autoRascunhos(um,br,focosN).catch(e=>{console.warn('rascunhos:',e.message);return null}):null;
      const [txt,ents,fichas]=await Promise.all([callNarrator(um,before,br,bus,juiz,codex,final,evento),pRasc,gerarFichas(br)]);
      const criados=ents?aplicarRascunhos(ents,focosN):[];
      {const nm={id:uid(),role:'ai',text:txt,juiz,heart:bus,presentes:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.nome),levelUp:UI.levelUp,estilo:UI.ticsN||0,dbg:{resultado:br.resultado,sentidos:br.efeitos_sensoriais,hp:br.hp_delta,mp:br.mp_delta,xp:br.xp_ganho,teste:br.pedir_teste}};if(evento)nm.evento=evento.nome||'Evento';if(criados.length)nm.criados=criados;if(fichas&&fichas.length)nm.fichas=fichas;if(cdx.length)nm.cdx=cdx;if(G.temp&&G.temp.dir)nm.tempDir={tipo:G.temp.dir.tipo,v:G.temp.v};if(G.studio.suggest!=='off'&&!G.pending&&!final)nm.sugestoes=lerSugestoes(br);if(final){nm.ending=final.id;registrarFinal(final,nm.id);UI.abrirFinal=nm.id}G.msgs.push(nm);anunciarNovaMsg(nm)}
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
    if(j.visual_en&&!(c.essencia&&c.visual_en)&&(!soVazios||!c.visual_en))c.visual_en=String(j.visual_en);
    if(Array.isArray(j.itens)&&(!soVazios||(!c.inventario.length&&!c.cofre)))c.inventario=j.itens.map(normalizeItem).filter(Boolean);
    const padrao=ATRS.every(k=>c.atributos_base[k]===10);
    if(j.atributos_base&&c.nivel===1&&(!soVazios||(padrao&&!c.cofre))){c.atributos_base=ajustarPointBuy(j.atributos_base);c.auto_recursos=true;autoRecursos(c)}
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
    const c=G.char,t=calcularStatusTotais(c);c.hp=t.hp_max;c.mp=t.mp_max;c.xp=0;c.stats={};G.npcs.forEach(n=>n.stats={});G.achievements=[];G.run=(G.run||0)+1;G.arcEnded=null;G.firedEvents=[];G.attrValues={};if(G.studio.endMode==='postgame'&&G.studio.endings.length)G.studio.endMode='campaign';G.pending=null;G.summary='';G.sumN=0;recomecoLimpo();
    G.msgs=[{id:uid(),role:'ai',text:txt,scene1:true,presentes:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.nome)}];anunciarNovaMsg(G.msgs[0]);G.ini=capturarIni();
    {const ant=backup.ini&&backup.ini.kit,jogada=(backup.msgs||[]).some(m=>m.role==='user');G.ini.kit=ant&&jogada&&norm(ant.nome)===norm(c.nome)?ant:(c.nivel===1?capturarKit(c):null)}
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
/* V4.3: "Nova história" só reaproveita um rascunho que esteja realmente em branco; senão cria outra */
function rascunhoEmBranco(id){
  const m=IDX.meta[id];if(!m||!m.empty)return false;
  const g=id===IDX.active?G:loadStoryData(id),s=g.studio||{};
  if((g.msgs||[]).length)return false;
  if(['lore','plot','premise','scene1','codex','rules','reminder','statRules'].some(k=>String(s[k]||'').trim()))return false;
  if((s.events||[]).length||(s.attrs||[]).length||(s.endings||[]).length||(s.intros||[]).length||(s.refs||[]).length)return false;
  if(g.npcs.length||String(g.char.nome||'').trim()||String(g.char.descricao_pt||'').trim()||g.char.inventario.length||g.char.habilidades.length)return false;
  return !((s.wiz&&s.wiz.log||[]).length);
}
function newStory(){
  if(busyGuard())return;
  save(true);
  let id=IDX.order.find(i=>rascunhoEmBranco(i)),novo=false;
  if(id){if(id!==IDX.active){IDX.active=id;G=loadStoryData(id)}}
  else{id=uid();novo=true;IDX.order.push(id);IDX.meta[id]={title:'Nova história',upd:Date.now(),empty:true};IDX.active=id;G=newGame('story');save(true)}
  persistIdx();closeSheet('list');afterSwitch();openSheet('studio');
  if(novo)toast('Nova história em branco criada');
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
function tituloLista(id){
  const m=IDX.meta[id]||{};if(!(m.empty&&m.title==='Nova história'))return m.title;
  const g=gameOf(id),t=String(g.char.nome||g.studio.premise||g.studio.lore||g.studio.plot||'').trim().replace(/\s+/g,' ').slice(0,30);
  return t?'Rascunho — '+t:'Nova história (em branco)';
}
const relTime=ts=>{if(!ts)return 'nunca';const m=Math.round((Date.now()-ts)/60000);if(m<1)return 'agora';if(m<60)return m+' min';const h=Math.round(m/60);return h<24?h+' h':Math.round(h/24)+' d'};
function renderList(){
  const ids=ordemGrupos();
  let h=`<div class="card pinned ${IDX.active===GUIDE_ID?'act':''}"><span class="tag">📌 fixo</span> <b>${esc(GUIDE_TITLE)}</b>${IDX.active===GUIDE_ID?' <span class="tag">aberto</span>':''}<div class="mut">Tire dúvidas, aprenda os 4 operadores e monte sua campanha. Não consome HP/MP e não pode ser excluído.</div><div class="row"><button class="btn sm pri" data-act="openStory" data-id="${GUIDE_ID}">Abrir</button><button class="btn sm" data-act="resetGuide">🧹 Reiniciar Guia</button></div></div>`;
  h+=`<div class="row"><button class="btn pri" data-act="newStory" style="width:100%">➕ Nova história em branco</button><button class="btn" data-act="openSheet" data-sh="imp" style="width:100%">📥 Importar de Outro App</button><button class="btn" data-act="openSheet" data-sh="cofre" style="width:100%">🎭 Meus Personagens</button></div><h3 class="lh">Minhas histórias</h3>`;
  h+=ids.length?ids.map(id=>{const m=IDX.meta[id];return `<div class="card ${id===IDX.active?'act':''} ${partidasDe(grupoDe(id)).length>1?'grp':''}"><b>${pnTag(id)}${esc(tituloLista(id))}</b> ${id===IDX.active?'<span class="tag">aberta</span>':''}<div class="mut">${detalheLinha(id)}</div><div class="mut">atualizada há ${relTime(m.upd)}${m.empty?' · rascunho':''}</div><div class="row"><button class="btn sm pri" data-act="openStory" data-id="${id}">Abrir</button>${m.empty?`<button class="btn sm pri" data-act="openDraft" data-id="${id}">📖 Continuar no Estúdio</button>`:''}<button class="btn sm" data-act="renameStory" data-id="${id}">✏️ Renomear</button><button class="btn sm" data-act="novel" data-id="${id}">📖 Novel</button><button class="btn sm" data-act="exportone" data-id="${id}">⬇️ .json</button><button class="btn sm" data-act="delStory" data-id="${id}">🗑️ Excluir</button></div></div>${rodapeGrupo(id)}`}).join(''):'<p class="mut">Nenhuma história ainda. Toque em ➕ para começar.</p>';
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
/* V4.12: identidade travada — o app insere o texto do jogador no prompt, sem o Diretor reescrever */
const essDe=o=>String((o&&o.essencia)||'').replace(/\s+/g,' ').trim().replace(/[.\s]+$/,'');
function travados(m){
  return [G.char,...presentNpcsFor(m)].filter(essDe).map((o,i)=>({o,tag:`Character ${i+1}`,ess:essDe(o),principal:o===G.char}));
}
async function artDirector(m,fix){
  const pres=presentNpcsFor(m),T=travados(m),trava=o=>T.find(t=>t.o===o);
  const fixo=t=>`chame de "${t.tag}" no prompt; APARÊNCIA JÁ TRAVADA (o app insere o texto, NÃO a repita nem a contradiga; descreva só posição, ação e expressão): ${t.ess}`;
  const R=refsAtivas(),estilo=estiloArte(),fiel=r=>`REFERÊNCIA VISUAL (siga fielmente): ${r.desc}`;
  const sys=`Você é o DIRETOR DE ARTE de um RPG narrativo. Transforme a cena em UM prompt de ilustração em INGLÊS.
REGRAS:
- Estilo obrigatório: o prompt DEVE iniciar com "${estilo}". ${R.estilo?'Não acrescente outro estilo artístico.':'Evite 3D escuro, realismo fotográfico ou estilo genérico.'}
- Onde houver REFERÊNCIA VISUAL, copie os traços descritos nela; ela prevalece sobre qualquer outra descrição de aparência.
- Descreva claramente: o personagem principal (use o visual_en dele e os equipamentos vestidos), TODOS os NPCs presentes (use o visual_en de cada um, com posição e ação), armas e roupas, o cenário completo (Ambientação/Lore, Perfil de Realidade e local) e a iluminação/atmosfera, com composição de key visual.
- Máximo de ${T.length?500:R.estilo||R.char||pres.some(n=>R.npc(n.id))?850:700} caracteres, sem texto na imagem, sem nomes próprios entre aspas.
Devolva SOMENTE JSON: {"prompt_visual":"..."}`;
  const user=`CENA:\n${clip(clean(m.text),2500)}\n\nPERSONAGEM PRINCIPAL (${G.char.nome||'protagonista'}): ${trava(G.char)?fixo(trava(G.char)):R.char?fiel(R.char):G.char.visual_en||G.char.descricao_pt||'(inferir pela cena)'}\nEQUIPAMENTOS VESTIDOS: ${G.char.inventario.filter(i=>i.equipado).map(i=>i.nome).join(', ')||'—'}\n\nNPCs PRESENTES:\n${pres.map(n=>`- ${n.nome} (${n.papel}): ${trava(n)?fixo(trava(n)):R.npc(n.id)?fiel(R.npc(n.id)):n.visual_en||n.descricao_pt||'(inferir pelo papel)'}`).join('\n')||'(nenhum)'}\n\nAMBIENTAÇÃO/LORE:\n${clip(G.studio.lore,1200)||'—'}\nPERFIL DE REALIDADE: ${REAL[G.studio.reality]}\nLOCAL: ${G.local||'—'}${R.cenarios.length?`\n\nREFERÊNCIAS DE CENÁRIO (use somente se a cena se passar nesse local):\n${R.cenarios.map(r=>`- ${r.nome}: ${r.desc}`).join('\n')}`:''}${fix?`\n\nO PROMPT ANTERIOR FOI REPROVADO NA AUDITORIA. Escreva um prompt corretivo.\nPROMPT ANTERIOR: ${fix.prev}\nPROBLEMAS: ${(fix.problemas||[]).join('; ')}\nCORREÇÃO SUGERIDA: ${fix.correcao||''}`:''}`;
  const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.7,think:0});
  let p=String(j.prompt_visual||'').trim();
  if(!p)throw new Error('O Diretor de Arte não gerou o prompt.');
  const temEstilo=p.toLowerCase().startsWith(estilo.toLowerCase().slice(0,30));
  if(!T.length)return (temEstilo?p:estilo+', '+p).slice(0,900);
  if(temEstilo)p=p.slice(estilo.length).replace(/^[\s,.:;]+/,'');
  /* os textos travados vêm antes da cena: se o ilustrador cortar o prompt, corta a cena primeiro */
  const cab=`${estilo}. ${T.map(t=>`${t.tag}${t.principal?' (protagonist)':''}: ${t.ess}.`).join(' ')} Scene: `;
  return cab+p.slice(0,Math.max(300,1900-cab.length));
}
async function auditImage(blob,m){
  const pres=presentNpcsFor(m).map(n=>n.nome),R=refsAtivas();
  const esperados=[G.char.nome||'protagonista',...pres].join(', ');
  const data=(await shrinkToDataURL(blob,896,.85)).split(',')[1];
  const fixos=travados(m).map(t=>`${t.principal?'protagonista':t.o.nome}: ${t.ess}`).join(' | ');
  const txt=`Você é auditor de arte. Avalie esta ilustração de 0 a 10 considerando: (1) ${R.estilo?'mesmo estilo artístico da REFERÊNCIA DE ESTILO enviada':'estilo anime 2D com lineart e cel shading (penalize 3D, realismo fotográfico ou aparência genérica)'}; (2) presença de todos os personagens esperados (${esperados}) e dos itens/cenário descritos; (3) ausência de distorções (mãos, rostos, membros extras) e de texto/banners de erro; (4) fidelidade às imagens de REFERÊNCIA, se houver (cabelo, olhos, roupas e traços). A primeira imagem é a avaliada.${fixos?'\nAPARÊNCIA OBRIGATÓRIA (penalize qualquer traço diferente): '+fixos:''}\nCENA: ${clip(clean(m.text),600)}\nDevolva SOMENTE JSON: {"nota":0,"problemas":["..."],"correcao":"instruções curtas para corrigir o prompt"}`;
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
  const br_=sb.querySelector('.bars');if(br_)br_.insertAdjacentHTML('afterend',attrChips()+tempChip());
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
    if(m.criados&&m.criados.length)h+=criadosHTML(m);
    if(m.cdx&&m.cdx.length)h+=m.cdx.map(x=>`<div class="seal">${esc(x)}</div>`).join('');
    if(m.fichas&&m.fichas.length)h+=`<div class="cdx">🐺 <b>Ficha de combate criada:</b> ${m.fichas.map(f=>esc(f.nome)).join(', ')} <button class="btn sm" data-act="bestVer">Ver no Bestiário</button></div>`;
    if(m.tempDir)h+=`<div class="seal">🌡️ ${esc(TEMP_DIR_TXT[m.tempDir.tipo]||'Ritmo ajustado')} · tensão ${esc(m.tempDir.v)}/10</div>`;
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
  renderStudio41();renderStudio42();renderLoreSug();renderNgBox();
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
    if(p==='studio.difficulty'&&ngBloqueiaDif(v)){v=G.studio.difficulty;el.value=v;toast('No NG+ a dificuldade só pode subir (mínimo '+G.ng.difMin+'x).')}
    const fAnt=p==='facts'?G.facts.slice():null;
    setP(p,v);
    if(fAnt)espFatos(fAnt,G.facts);
    if(/^studio\.(mode|reality|agency)$/.test(p)){if(p==='studio.mode')G.hud=null;renderStatus();renderDice()}
    if(/^studio\.temp/.test(p)){renderStatus();renderTemp()}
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
  if(id==='wiz')renderWiz();
  if(id==='mestre')renderMestre();
  if(id==='unif')renderUnif();
  if(id==='cofre')renderCofre();
  if(id==='salvar')renderSalvar();
  if(id==='asc')renderAsc();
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
  return {app:'isekai-engine',versao:'4.21.0',tipo:'completo',exportado:new Date().toISOString(),config:cfg,ativa:IDX.active,cofre:cofreLer(),historias:[GUIDE_ID,...IDX.order].map(id=>({id,titulo:(IDX.meta[id]||{}).title||'História',grupo:(IDX.meta[id]||{}).grupo,pn:(IDX.meta[id]||{}).pn,jogo:gameOf(id)}))};
}
function addStoryFrom(h,kind){
  const g=migrate(h.jogo,'story'),id=h.novoId||uid();
  try{localStorage.setItem(LS_S+id,JSON.stringify(g))}catch(e){throw new Error('Sem espaço no aparelho para importar.')}
  const auto=[g.char.nome,g.local].filter(Boolean).join(' — ');
  const t=String(h.titulo||h.title||'');
  IDX.order.push(id);IDX.meta[id]={title:((/^História importada/.test(t)||!t)&&auto?auto:(t||'História importada')).slice(0,60),upd:(h.upd>0?h.upd:Date.now())};
  if(h.grupoNovo)Object.assign(IDX.meta[id],{grupo:h.grupoNovo,pn:[1,2,3].indexOf(parseInt(h.pn))>=0?parseInt(h.pn):1});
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
  if(ehPersonagemJson(o)){closeSheet('set',true);return importarPersonagem(txt)}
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
    const ids=[],gmap={};
    try{
      for(const h of list){
        const nid=uid(),map=await unpackImages(o.imagens,h.id,nid,true);
        let js=JSON.stringify(h.jogo);Object.entries(map).forEach(([a,b])=>js=js.split(a).join(b));
        ids.push(addStoryFrom(Object.assign({},h,{jogo:JSON.parse(js),novoId:nid,grupoNovo:h.grupo?(gmap[h.grupo]=gmap[h.grupo]||uid()):undefined})));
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
  const comCofre=Array.isArray(o.cofre);   /* backups antigos não têm a lista: mantém a atual */
  for(const x of Object.values(Img.meta()))if(comCofre||x.historia!==COFRE_IMG)await Img.del(x.id);
  if(comCofre){cofreGravar(o.cofre.filter(p=>p&&p.id&&p.char));await unpackImages(o.imagens,COFRE_IMG,COFRE_IMG,false)}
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
    if(!isG)Object.assign(idx.meta[id],grupoMeta(h));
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
  genpub:async()=>{if(await publishAdventure('')){closeSheet('studio',true)}},
  testconn:()=>testConnection(),
  export:async()=>{
    const o=exportObj();setBusy('Empacotando imagens…');
    try{o.imagens=await packImages([GUIDE_ID,...IDX.order,COFRE_IMG])}finally{setBusy('')}
    const r=await deliverFile(new Blob([JSON.stringify(o)],{type:'application/json'}),`isekai-engine-backup-${new Date().toISOString().slice(0,10)}.json`);
    if(r!=='cancelado')toast('Backup '+r);
  },
  exportone:async b=>{
    const id=b.dataset.id,g=gameOf(id),t=(IDX.meta[id]||{}).title||'historia';
    const r=await deliverFile(new Blob([JSON.stringify({app:'isekai-engine',versao:'4.21.0',tipo:'historia',exportado:new Date().toISOString(),historia:{id,titulo:t,jogo:g},imagens:await packImages([id])})],{type:'application/json'}),`isekai-${t.replace(/[^\w-]+/g,'-').slice(0,30)||'historia'}.json`);
    if(r!=='cancelado')toast('História '+r);
  },
  copyjson:async()=>{const ok=await copyText(JSON.stringify(exportObj()));toast(ok?'JSON copiado!':'Não foi possível copiar')},
  importfull:()=>{impMode='full';$('#impfile').click()},
  importone:()=>{impMode='one';$('#impfile').click()},
  wipe:async()=>{
    if(busyGuard())return;
    if(!(await uiConfirm('Apagar TODAS as histórias deste aparelho e reiniciar o Guia? (as chaves de API e os 🎭 Meus Personagens são mantidos)','Apagar tudo')))return;
    clearTimeout(saveT);
    [GUIDE_ID,...IDX.order].forEach(id=>{try{localStorage.removeItem(LS_S+id)}catch(e){}});
    IDX={active:GUIDE_ID,order:[],meta:{[GUIDE_ID]:{title:GUIDE_TITLE,upd:0}}};G=newGame('guide');persistIdx();for(const x of Object.values(Img.meta()))if(x.historia!==COFRE_IMG)await Img.del(x.id);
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
  let all=(localStorage.getItem(LS_COFRE)||'')+(localStorage.getItem(LS_ASC)||'');for(const sid of [GUIDE_ID,...IDX.order])all+=localStorage.getItem(LS_S+sid)||'';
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
   +det('vis-'+alvo,'🎨 Identidade visual (Inglês)'+(o.essencia?' · 🔒':''),
     `<label>Prompt completo</label><textarea ${attr}="visual_en" rows="6" placeholder="Cole aqui o prompt técnico detalhado, em inglês…">${esc(o.visual_en)}</textarea><div class="row"><button class="btn sm" data-act="translate" data-t="${alvo}">✨ Gerar do PT</button><button class="btn sm" data-act="visCopiar" data-t="${alvo}" data-k="visual_en">📋 Copiar</button></div>`
    +`<label>🔒 Essência travada (entra nas cenas palavra por palavra, até ${ESS_MAX})</label><textarea ${attr}="essencia" maxlength="${ESS_MAX}" rows="4" placeholder="face, hair, eyes, skin, body, outfit, main gear…">${esc(o.essencia)}</textarea><div class="row"><button class="btn sm pri" data-act="essResumir" data-t="${alvo}">✨ Resumir do prompt completo</button><button class="btn sm" data-act="visCopiar" data-t="${alvo}" data-k="essencia">📋 Copiar</button></div><p class="hint">Vazia = o Diretor de Arte descreve a aparência do jeito de antes. Se o personagem trocar de roupa, atualize aqui.</p>`)+(alvo==='char'?guiaHTML('vis'):alvo==='draft'?guiaHTML('npcvis'):'')+`</div>`;
}
function portrait(alvo,o){
  return `<div class="portrait"><button class="pframe" data-act="pview" data-t="${alvo}" aria-label="Ver retrato">${o.retrato?imgTag(o.retrato,'','Retrato'):'<span>🖼️<br>sem retrato</span>'}</button><div class="pbtns"><button class="btn sm" data-act="pimport" data-t="${alvo}">📁 Importar</button><button class="btn sm" data-act="pgen" data-t="${alvo}">🎨 Gerar Retrato</button><button class="btn sm" data-act="ppick" data-t="${alvo}">🖼️ Da Galeria</button></div></div>`;
}
function identidadeHTML(){
  const c=G.char;
  return portrait('char',c)+`<label>Nome do Personagem</label><input data-char="nome" value="${esc(c.nome)}" placeholder="Digite o nome do seu personagem..." autocomplete="off">`
   +bilingue('char',c,'data-char')
   +`<div class="row"><button class="btn sm" data-act="aichar">✨ Criar Personagem com IA</button><button class="btn sm pri" data-act="aibuild">✨ Gerar Build Híbrida com IA</button><button class="btn sm" data-act="synergy">💡 Sugerir Sinergias</button></div>`
   +`<div class="row"><button class="btn pri" data-act="asc" data-tipo="char" style="width:100%">✨ Assistente de criação</button></div>`
   +`<div class="row"><button class="btn sm pri" data-act="cofreSalvar">💾 Salvar personagem</button><button class="btn sm" data-act="openSheet" data-sh="cofre">🎭 Meus Personagens</button></div>`
   +`<div class="row"><button class="btn sm pri" data-cs-act="izCharCopy">📤 Copiar JSON do Isekai Zero</button><button class="btn sm" data-cs-act="izCharSend">🛠️ Enviar ao Modo Creator</button></div>`
   +`<div class="row"><button class="btn sm" data-cs-act="izFile" style="width:100%">⬇️ Exportar .json (protagonista + NPCs)</button></div>`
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
  return h+guiaHTML('atr');
}
const habLinha=h=>`<span class="tag t2">${esc(h.tipo)}</span> <span class="mut">${h.custo_mp?h.custo_mp+' MP':'sem custo'}</span>`;
function habilidadesHTML(){
  const c=G.char;
  if(UI.draft&&UI.draft.type==='hab')return editorHab();
  let h=`<div class="row"><button class="btn pri" data-act="openCat">📚 Catálogo de Classes</button><button class="btn" data-act="asc" data-tipo="hab">✨ Criar com o assistente</button><button class="btn sm" data-act="habNew">➕ Habilidade própria</button></div>`;
  h+=c.habilidades.length?c.habilidades.map((x,i)=>{const lk=bloqueada(x,c);return `<div class="card ${lk?'locked':''}"><b>${esc(x.nome)}</b> ${lk?`<span class="tag lk">🔒 Nvl ${x.nivel_minimo}</span>`:''}<br>${habLinha(x)} <span class="mut">${esc(x.classe||'')}</span><br>${esc(x.descricao)}<div class="row">${lk?'':`<button class="btn sm pri" data-act="use" data-n="${esc(x.nome)}">Usar</button>`}<button class="btn sm" data-act="habEdit" data-i="${i}">✏️ Editar</button><button class="btn sm" data-act="habDel" data-i="${i}">🗑️</button></div></div>`}).join(''):'<p class="mut">Nenhuma habilidade própria ainda. Abra o catálogo ou crie a sua.</p>';
  return h;
}
const campo=(rot,path,val,extra)=>`<label>${rot}</label><input data-d="${path}" value="${esc(val)}" ${extra||''}>`;
const area=(rot,path,val)=>`<label>${rot}</label><textarea data-d="${path}">${esc(val)}</textarea>`;
function habCampos(p,h){return campo('Nome',p+'nome',h.nome)+`<div class="grid g2"><div><label>Tipo</label><select data-d="${p}tipo"><option ${h.tipo==='Ativa'?'selected':''}>Ativa</option><option ${h.tipo==='Passiva'?'selected':''}>Passiva</option></select></div><div>${campo('Custo MP',p+'custo_mp',h.custo_mp,'type="number" inputmode="numeric"')}</div></div>`+area('Descrição',p+'descricao',h.descricao)}
const rodapeEditor=()=>`<div class="row"><button class="btn pri" data-act="dSave">💾 Salvar</button><button class="btn" data-act="dCancel">Cancelar</button></div>`;
function editorHab(){return `<h3 class="lh">${UI.draft.i<0?'Nova':'Editar'} habilidade</h3>`+habCampos('',UI.draft.data)+guiaHTML('hab')+rodapeEditor()}
function modsTexto(i){return MODK.filter(k=>i.modificadores[k]).map(k=>`${ATR_LBL(k)} ${sinal(i.modificadores[k])}`).join(' · ')}
function itensHTML(){
  if(UI.draft&&UI.draft.type==='item')return editorItem();
  const card=i=>`<div class="card"><b>${esc(i.nome)}</b>${modsTexto(i)?`<br><span class="eq">${modsTexto(i)}</span>`:''}${i.descricao?`<br><span class="mut">${esc(i.descricao)}</span>`:''}${i.habilidades.length?`<br>✦ ${i.habilidades.map(h=>esc(h.nome)).join(', ')}`:''}<div class="row"><button class="btn sm ${i.equipado?'':'pri'}" data-act="itEq" data-id="${esc(i.id)}">${i.equipado?'Desequipar':'Equipar'}</button><button class="btn sm" data-act="itEdit" data-id="${esc(i.id)}">✏️ Editar</button><button class="btn sm" data-act="itDel" data-id="${esc(i.id)}">🗑️</button></div></div>`;
  const eq=G.char.inventario.filter(i=>i.equipado),mo=G.char.inventario.filter(i=>!i.equipado);
  return `<div class="row"><button class="btn pri" data-act="itNew">➕ Novo item</button><button class="btn" data-act="asc" data-tipo="item">✨ Com o assistente</button></div><h3 class="lh">⚔️ Equipados (${eq.length})</h3>${eq.map(card).join('')||'<p class="mut">Nada equipado.</p>'}<h3 class="lh">🎒 Mochila (${mo.length})</h3>${mo.map(card).join('')||'<p class="mut">Mochila vazia.</p>'}`;
}
function editorItem(){
  const d=UI.draft.data;
  return `<h3 class="lh">${UI.draft.novo?'Novo':'Editar'} item</h3>`+campo('Nome','nome',d.nome)+area('Descrição','descricao',d.descricao)
   +`<label class="chk"><input type="checkbox" data-d="equipado" ${d.equipado?'checked':''}> Equipado</label><h3 class="lh">Modificadores</h3><div class="grid">${MODK.map(k=>`<div>${campo(ATR_LBL(k),'modificadores.'+k,d.modificadores[k],'type="number"')}</div>`).join('')}</div><h3 class="lh">Habilidades do item</h3>`
   +d.habilidades.map((h,i)=>`<div class="card">${habCampos('habilidades.'+i+'.',h)}<div class="row"><button class="btn sm" data-act="dHabDel" data-i="${i}">Remover habilidade</button></div></div>`).join('')
   +`<div class="row"><button class="btn sm" data-act="dHabAdd">➕ Adicionar habilidade</button></div>`+guiaHTML('item')+rodapeEditor();
}
function habEquipHTML(){
  const eq=G.char.inventario.filter(i=>i.equipado&&i.habilidades.length);
  return eq.length?eq.map(i=>`<h3 class="lh">${esc(i.nome)}</h3>`+i.habilidades.map(h=>`<div class="card"><b>${esc(h.nome)}</b><br>${habLinha(h)}<br>${esc(h.descricao)}<div class="row"><button class="btn sm pri" data-act="use" data-n="${esc(h.nome)}">Usar</button></div></div>`).join('')).join(''):'<p class="mut">Nenhum item equipado possui habilidades. Equipe ou edite um item na aba Itens.</p>';
}
function npcsHTML(){
  if(UI.draft&&UI.draft.type==='npc')return editorNpc();
  let h=`<div class="row"><button class="btn pri" data-act="npcNew" style="width:100%">➕ Adicionar Novo NPC</button><button class="btn" data-act="asc" data-tipo="npc" style="width:100%">✨ Criar NPC com o assistente</button></div>`;
  h+='<div class="row"><button class="btn sm" data-cs-act="izFile" style="width:100%">⬇️ Exportar .json (protagonista + NPCs)</button></div>';
  const EL=G.npcs.filter(ehElenco);h+=`<p class="hint">👥 ${EL.length} no elenco · só o elenco vai para o Modo Creator. Inimigos e NPCs de apoio ficam em 🐺 Bestiário & Apoio.</p>`;
  h+=EL.length?EL.map(n=>`<div class="card"><div class="nh">${avatar(n.retrato,n.nome)}<div><b>${esc(n.nome)}</b> ${n.presente_na_cena?'<span class="tag">presente</span>':''}${n.travado?' <span class="tag lk">🔒 fora</span>':''}${n.rascunho?' <span class="tag lk">🟡 rascunho</span>':''}${n.cat==='inimigo'?' <span class="tag lk">🐺 inimigo</span>':''} <span class="tag">v${n.ver}</span><div class="mut">${esc(n.papel)}</div></div></div>${npcStatusBars(n)}<div class="aff"><i style="width:${(n.afinidade+100)/2}%"></i></div>Afinidade ${n.afinidade} · ${esc(n.estado_emocional)}<label class="chk"><input type="checkbox" data-pres="${esc(n.id)}" ${n.presente_na_cena?'checked':''}> Presente na cena</label>${det('npc-'+n.id,'Detalhes',`Personalidade: ${esc(n.personalidade)}<br>Motivação/Trauma: ${esc(n.motivacao_ou_trauma)}<br>Descrição: ${esc(n.descricao_pt||'—')}<br>Falas: ${esc(n.falas||'—')}<br><span class="mut">Visual (EN): ${esc(n.visual_en||'—')}</span><br>${npcResumo(n)}${fichaHistHTML(n,n.id)}`)}<div class="row">${n.rascunho?`<button class="btn sm pri" data-act="npcKeep" data-id="${esc(n.id)}">✅ Manter</button>`:''}<button class="btn sm" data-act="asc" data-tipo="npc" data-id="${esc(n.id)}">✨ Visual</button><button class="btn sm" data-act="npcEdit" data-id="${esc(n.id)}">✏️ Editar</button><button class="btn sm" data-act="npcDel" data-id="${esc(n.id)}">🗑️ Excluir</button><button class="btn sm" data-cs-act="izNpcCopy" data-id="${esc(n.id)}">📤 JSON Isekai Zero</button><button class="btn sm" data-cs-act="izNpcSend" data-id="${esc(n.id)}">🛠️ Enviar ao Creator</button></div></div>`).join(''):'<p class="mut">Nenhum NPC de elenco ainda. O Coração cria fichas durante o jogo, ou adicione manualmente.</p>';
  return h;
}
function editorNpc(){
  if(UI.sub)return npcSubEditor();
  const d=UI.draft.data;
  return `<h3 class="lh">${UI.draft.novo?'Novo':'Editar'} NPC</h3>`+portrait('draft',d)+campo('Nome','nome',d.nome)+campo('Papel','papel',d.papel)+bestEditorHTML(d)+area('Personalidade','personalidade',d.personalidade)+area('Motivação ou trauma','motivacao_ou_trauma',d.motivacao_ou_trauma)+campo('Estado emocional','estado_emocional',d.estado_emocional)+area('Exemplos de fala (um por linha)','falas',d.falas)+guiaHTML('npc')
   +`<label>Afinidade: <b data-affv>${d.afinidade}</b></label><input type="range" min="-100" max="100" step="1" data-d="afinidade" value="${d.afinidade}"><label class="chk"><input type="checkbox" data-d="presente_na_cena" ${d.presente_na_cena?'checked':''}> Presente na cena</label><p class="hint">Desligar aqui trava o NPC fora de cena até você religar.</p>`
   +bilingue('draft',d,'data-d')+(d.cat==='apoio'?'<p class="hint">🧑‍🤝‍🧑 NPC de apoio não tem ficha de status. Para dar ficha, mude a categoria para Neutro/Aliado e reabra.</p>':npcFichaHTML(d))+rodapeEditor();
}
const TABS=[['pers','🧍 Personagem'],['atr','📊 Atributos'],['hab','✨ Habilidades'],['inv','🎒 Itens'],['heq','🗡️ Hab. de Equipamentos'],['npc','👥 NPCs'],['best','🐺 Bestiário & Apoio'],['gal','🖼️ Galeria'],['cod','📚 Códice'],['mem','🧠 Memória']];
function renderChar(){
  const c=G.char,t=calcularStatusTotais(c),k=UI.tab;
  $('#ftabs').innerHTML=TABS.map(([id,l])=>`<button class="tb ${id===k?'on':''}" data-act="tab" data-tab="${id}">${l}</button>`).join('');
  let h='';
  if(k==='pers')h=`<div class="card"><b>${esc(c.nome||'Sem nome')}</b> · Nv ${c.nivel}${c.classe?' · '+esc(c.classe):''}<br>HP ${c.hp}/${t.hp_max} · MP ${c.mp}/${t.mp_max} · XP ${c.xp}/${c.nivel*100}<br><span class="mut">${ATRS.map(a=>ATR_INFO[a][0]+' '+t[a]).join(' · ')}</span>${statsTxt(c)?'<br>'+esc(statsTxt(c)):''}${attrChips()}</div>`+identidadeHTML()+fichaHistHTML(c,'char');
  else if(k==='atr')h=atributosHTML()+attrValoresHTML();
  else if(k==='hab')h=habilidadesHTML();
  else if(k==='inv')h=itensHTML();
  else if(k==='heq')h=habEquipHTML();
  else if(k==='npc')h=npcsHTML();
  else if(k==='best')h=bestiarioHTML();
  else if(k==='cod')h=codiceHTML();
  else if(k==='gal')h=galeriaHTML();
  const b=$('#charbody');b.innerHTML=h;hydrate(b);
  $('#achlist').innerHTML=(G.achievements||[]).map(a=>`<div class="card"><b>🏆 ${esc(a.titulo)}</b><br><span class="mut">${esc(a.descricao)}</span></div>`).join('')||'<p class="mut">Nenhuma conquista ainda.</p>';
  $('#endlist').innerHTML=cartasHTML();
  $('#charrules').hidden=G.kind==='guide';
  $('#membody').hidden=k!=='mem'||G.kind==='guide';
  if(k==='mem'&&G.kind==='guide')b.innerHTML='<p class="mut">O Guia não usa crônica nem diário.</p>';
  else if(k==='mem')renderMemoria();
}
function renderStudioChar(){
  const e=$('#studiochar');
  e.innerHTML=identidadeHTML()+det('st-atr','📊 Atributos & Orientação (Point Buy)',atributosHTML(),true)
   +`<div class="row"><button class="btn sm" data-act="goTab" data-tab="hab">✨ Habilidades (${G.char.habilidades.length})</button><button class="btn sm" data-act="goTab" data-tab="inv">🎒 Itens (${G.char.inventario.length})</button><button class="btn sm" data-act="goTab" data-tab="npc">👥 NPCs (${G.npcs.filter(ehElenco).length})</button></div>`;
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
  if(j.descricao_pt)c.descricao_pt=String(j.descricao_pt);if(j.visual_en&&!(c.essencia&&c.visual_en))c.visual_en=String(j.visual_en);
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
    const res=await cascade(`${estiloArte()}, character portrait, head and shoulders, centered face, simple background, ${rf&&!o.essencia?rf.desc:o.visual_en}`.slice(0,2000),0,setBusy);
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
    if(o.visual_en.trim()&&!(await uiConfirm('Substituir o prompt completo atual pela tradução da descrição em português?','Substituir')))return;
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
      if(!d.novo)n.rascunho=false;
      if(d.novo){n.manual=true;n.travado=false}else if(old&&old.presente_na_cena!==n.presente_na_cena)n.travado=!n.presente_na_cena;
      {const nt=calcularStatusTotais(n),cheio=d.novo||!old||old.hp>=calcularStatusTotais(old).hp_max,cheioM=d.novo||!old||old.mp>=calcularStatusTotais(old).mp_max;n.hp=cheio?nt.hp_max:Math.min(n.hp,nt.hp_max);n.mp=cheioM?nt.mp_max:Math.min(n.mp,nt.mp_max)}
      if(!d.novo)fichaLog(n,'Editado manualmente');upsert(G.npcs,n,'id');emSnaps(s=>upsert(s.npcs,n,'id'));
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
   +det('np-atr','📊 Atributos & Multiclasse',npcAtrHTML(d)+guiaHTML('npcatr'),true)
   +det('np-hab',`✨ Habilidades do NPC (${d.habilidades.length})`,npcHabHTML(d))
   +det('np-inv',`🎒 Equipamentos & Itens (${d.inventario.length})`,npcInvHTML(d));
}
function npcSubEditor(){
  const s=UI.sub,d=s.data,foot=`<div class="row"><button class="btn pri" data-act="npcSubSave">💾 Salvar</button><button class="btn" data-act="npcSubCancel">Cancelar</button></div>`;
  if(s.type==='hab')return `<h3 class="lh">${s.i<0?'Nova':'Editar'} habilidade do NPC</h3>`+habCampos('',d)+guiaHTML('npchab')+foot;
  return `<h3 class="lh">${s.novo?'Novo':'Editar'} item do NPC</h3>`+campo('Nome','nome',d.nome)+area('Descrição','descricao',d.descricao)
   +`<label class="chk"><input type="checkbox" data-d="equipado" ${d.equipado?'checked':''}> Equipado</label><h3 class="lh">Modificadores</h3><div class="grid">${MODK.map(k=>`<div>${campo(ATR_LBL(k),'modificadores.'+k,d.modificadores[k],'type="number"')}</div>`).join('')}</div><h3 class="lh">Habilidades do item</h3>`
   +d.habilidades.map((h,i)=>`<div class="card">${habCampos('habilidades.'+i+'.',h)}<div class="row"><button class="btn sm" data-act="npcSubHabDel" data-i="${i}">Remover habilidade</button></div></div>`).join('')
   +`<div class="row"><button class="btn sm" data-act="npcSubHabAdd">➕ Adicionar habilidade</button></div>`+guiaHTML('npcitem')+foot;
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
  if(j.visual_en&&!(o.essencia&&o.visual_en)&&(!opt.manterTexto||!o.visual_en))o.visual_en=String(j.visual_en);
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
  endDiff:b=>{if(ngBloqueiaDif(b.dataset.v)){toast('No NG+ a dificuldade só pode subir (mínimo '+G.ng.difMin+'x).');return}G.studio.difficulty=normDif(b.dataset.v);save(true);fillStudio();fecharCarta();renderChat(false);toast(`Pós-Jogo ativado · dificuldade ${G.studio.difficulty}x`)},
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

/* ================= V4.3 · ASSISTENTE DE CRIAÇÃO E SUGESTÃO DE LORE SEGURA ================= */
const wizLog=()=>{const s=G.studio;if(!s.wiz||!Array.isArray(s.wiz.log))s.wiz={log:[]};return s.wiz.log};
const WIZ_VOZ={cerebro:['🧠','Cérebro'],narrador:['🎭','Narrador'],coracao:['❤️','Coração']};
const WIZ_TXT={lore:'Ambientação & Lore',plot:'Enredo',premise:'Premissa',scene1:'Cena 1',rules:'Regras de narração',reminder:'Lembrete da IA'};
const WIZ_LIN={codex:'Keyword Book',statRules:'Gatilhos por status'};
const WIZ_OBJ={evento:'Evento com gatilho',atributo:'Atributo personalizado',final:'Final da história',npc:'NPC',personagem:'Personagem do jogador'};
const wizEhObj=c=>Object.prototype.hasOwnProperty.call(WIZ_OBJ,c);
const wizEhTxt=c=>Object.prototype.hasOwnProperty.call(WIZ_TXT,c);
const wizEhLin=c=>Object.prototype.hasOwnProperty.call(WIZ_LIN,c);
const wizRotulo=c=>WIZ_TXT[c]||WIZ_LIN[c]||WIZ_OBJ[c]||c;
const wizVoz=v=>WIZ_VOZ[v]?v:'';

function wizProgresso(){
  const s=G.studio,t=k=>!!String(s[k]||'').trim();
  return [['Ambientação',t('lore')],['Keyword Book',t('codex')],['Regras',t('rules')],['Lembrete',t('reminder')],['Gatilhos',t('statRules')],['Personagem',!!String(G.char.nome||'').trim()],['NPCs',G.npcs.length>0],['Enredo',t('plot')],['Premissa',t('premise')],['Cena 1',t('scene1')],['Eventos',(s.events||[]).length>0],['Atributos',(s.attrs||[]).length>0],['Finais',(s.endings||[]).length>0]];
}
function wizCtx(){
  const s=G.studio,c=G.char,v=(t,n)=>{t=String(t||'').trim();return t?(t.length>n?t.slice(0,n)+'…':t):'(vazio)'};
  const lst=(arr,f)=>arr&&arr.length?arr.map(f).join('; '):'(nenhum)';
  return [
    `PERFIL DE REALIDADE: ${REAL[s.reality]}`,`MODO DE JOGO: ${MODES[s.mode]}`,`FINALIZAÇÃO: ${s.endMode} · DIFICULDADE: ${s.difficulty}x`,
    `AMBIENTAÇÃO & LORE: ${v(s.lore,1800)}`,`KEYWORD BOOK: ${v(s.codex,900)}`,`REGRAS DE NARRAÇÃO: ${v(s.rules,700)}`,`LEMBRETE DA IA: ${v(s.reminder,300)}`,`GATILHOS POR STATUS: ${v(s.statRules,500)}`,
    `ENREDO: ${v(s.plot,900)}`,`PREMISSA: ${v(s.premise,600)}`,`CENA 1: ${v(s.scene1,900)}`,
    `PERSONAGEM DO JOGADOR: ${String(c.nome||'').trim()||'(sem nome)'} — ${v(c.descricao_pt,400)}`,
    `NPCs: ${lst(G.npcs,n=>`${n.nome} (${n.papel||'sem papel'})`)}`,
    `EVENTOS: ${lst(s.events,e=>e.nome||'sem nome')}`,`ATRIBUTOS PERSONALIZADOS: ${lst(s.attrs,a=>a.nome||'sem nome')}`,`FINAIS: ${lst(s.endings,e=>e.titulo||'sem título')}`,
    `CAMPOS AINDA VAZIOS: ${wizProgresso().filter(x=>!x[1]).map(x=>x[0]).join(', ')||'nenhum'}`
  ].join('\n');
}
const WIZ_SYS=()=>`Você é o ASSISTENTE DE CRIAÇÃO do Isekai Engine. Ajuda o criador a montar uma história de RPG narrativo completa, do mundo até a Cena 1, conversando. Três vozes colaboram:
🧠 Cérebro — lógica e regras: Keyword Book, regras de narração, gatilhos por status, atributos personalizados, eventos com gatilho e finais.
🎭 Narrador — tom e narrativa: ambientação, enredo, premissa, Cena 1 e o Lembrete da IA.
❤️ Coração — pessoas: personagem do jogador, NPCs, personalidades, motivações, falas e vínculos.
REGRAS:
- Português do Brasil. Converse de forma curta e calorosa: no máximo 3 falas (uma por voz relevante), cada uma com 1 a 3 frases.
- Parta do que o criador já escreveu: o mundo, o tom e os nomes dele mandam. Nunca contradiga nem reescreva o que já existe; proponha complementos.
- No máximo 3 propostas por resposta, para campos vazios ou para acrescentar algo novo. Ordem natural: ambientação → regras e Keyword Book → personagem e NPCs → enredo → premissa → Cena 1 → extras (eventos, atributos, gatilhos, finais). Se o criador pediu algo específico, atenda isso primeiro.
- Termine com UMA pergunta curta que ajude o criador a decidir o próximo passo (campo "pergunta").
- Se o essencial (ambientação, personagem, enredo, premissa e Cena 1) já estiver preenchido, diga que a história está pronta para publicar e ofereça apenas refinamentos opcionais.
- Respeite o Perfil de Realidade: ${REAL[G.studio.reality]}. Personagens são adultos. Não use nomes de obras protegidas.
FORMATO DE "valor" POR CAMPO:
- lore, plot, premise: texto corrido em português. scene1: direção da primeira cena (onde está, o que acontece, quem está presente, gancho). reminder: no máximo 2 frases. rules: 3 a 6 regras numeradas, uma por linha ("1. ..."); se já existirem regras, continue a numeração.
- codex (Keyword Book): até 6 linhas "palavra1, palavra2: regra do mundo", uma por linha.
- statRules: até 4 linhas "Condição: comportamento", ex.: "HP < 30%: fica impaciente e evita lutar."
- evento: {"nome":"","gatilho":"quando acontece","acontece":"o que a IA deve fazer","repete":"sim|nao"}
- atributo: {"nome":"","min":0,"max":100,"inicial":50,"regra":"como muda","faixas":"0: efeito\\n30: efeito\\n70: efeito"}
- final: {"titulo":"","raridade":"N|R|SR|SSR","turnos_min":10,"condicao":"","epilogo":"","dica":""}
- npc: {"nome":"","papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","descricao_pt":"","visual_en":"tags em inglês","falas":"1 a 3 exemplos de fala, um por linha","presente":true}
- personagem: {"nome":"","descricao_pt":"","visual_en":"tags em inglês"}
Devolva SOMENTE JSON puro:
{"falas":[{"voz":"cerebro|narrador|coracao","texto":""}],"propostas":[{"voz":"cerebro|narrador|coracao","campo":"lore|plot|premise|scene1|rules|reminder|codex|statRules|evento|atributo|final|npc|personagem","titulo":"curto","motivo":"1 frase","valor":"texto ou objeto conforme o campo"}],"pergunta":""}`;

function wizNormProp(p,vozPadrao){
  if(!p||typeof p!=='object')return null;
  const campo=String(p.campo||'').trim();
  if(!(wizEhTxt(campo)||wizEhLin(campo)||wizEhObj(campo)))return null;
  let v=p.valor;
  if(wizEhObj(campo)){
    if(typeof v==='string'){try{v=JSON.parse(v)}catch(e){v=null}}
    if(!v||typeof v!=='object'||Array.isArray(v))return null;
    const t=k=>String(v[k]||'').trim();
    if(campo==='npc'&&!t('nome'))return null;
    if(campo==='evento'&&!(t('nome')&&t('gatilho')))return null;
    if(campo==='atributo'&&!t('nome'))return null;
    if(campo==='final'&&!t('titulo'))return null;
    if(campo==='personagem'&&!(t('nome')||t('descricao_pt')))return null;
  }else{
    if(Array.isArray(v))v=v.join('\n');
    v=String(v==null?'':v).replace(/\r/g,'').trim().slice(0,3000);
    if(campo==='codex')v=v.split('\n').map(x=>x.trim()).filter(x=>x.includes(':')).join('\n');
    if(!v)return null;
  }
  return {id:uid(),voz:wizVoz(p.voz)||vozPadrao||'',campo,titulo:String(p.titulo||wizRotulo(campo)).slice(0,80),motivo:String(p.motivo||'').slice(0,220),valor:v,estado:'novo'};
}
async function wizTurn(texto){
  if(UI.wizRun||!texto)return;
  const myG=G,log=wizLog();
  log.push({id:uid(),role:'user',voz:'',texto:String(texto).slice(0,1500),props:[]});
  let erro=null;
  UI.wizRun=true;renderWiz();setBusy('🧭 O assistente está pensando…');
  try{
    const recente=log.slice(-9).map(m=>m.role==='user'?`CRIADOR: ${m.texto}`:`${(WIZ_VOZ[m.voz]||['','Assistente'])[1]}: ${m.texto}${(m.props||[]).length?` [propôs: ${m.props.map(p=>`${p.titulo} (${p.estado})`).join(', ')}]`:''}`).join('\n');
    const j=await geminiJson({parts:[{text:`${wizCtx()}\n\nCONVERSA RECENTE:\n${recente}\n\nResponda à última mensagem do CRIADOR.`}],system:WIZ_SYS(),temp:0.9,think:0});
    if(G!==myG)return;
    const falas=(Array.isArray(j.falas)?j.falas:[]).filter(f=>f&&String(f.texto||'').trim()).slice(0,3).map(f=>({voz:wizVoz(f.voz)||'narrador',texto:String(f.texto).trim().slice(0,900)}));
    const props=(Array.isArray(j.propostas)?j.propostas:[]).map(p=>wizNormProp(p)).filter(Boolean).slice(0,3);
    const pergunta=String(j.pergunta||'').trim().slice(0,400);
    if(!falas.length&&props.length)falas.push({voz:props[0].voz||'narrador',texto:'Tenho estas sugestões para você:'});
    if(!falas.length&&!props.length&&!pergunta)throw new Error('O assistente não devolveu sugestões. Tente reformular o pedido.');
    const ents=falas.map(f=>({id:uid(),role:'ai',voz:f.voz,texto:f.texto,props:[]}));
    props.forEach(p=>{const alvo=ents.find(e=>e.voz===p.voz)||ents[ents.length-1];if(alvo){if(!p.voz)p.voz=alvo.voz;alvo.props.push(p)}});
    if(pergunta){const ult=ents[ents.length-1];ents.push({id:uid(),role:'ai',voz:ult?ult.voz:'narrador',texto:'❓ '+pergunta,props:[]})}
    ents.forEach(e=>log.push(e));
    while(log.length>40)log.shift();
    save(true);
  }catch(e){erro=e}
  finally{UI.wizRun=false;setBusy('');if(G===myG)renderWiz()}
  if(erro)await uiAlert(erro.message);
}
function wizObjResumo(p){
  const v=p.valor,t=k=>esc(String(v[k]==null?'':v[k]).trim()),L=[];
  if(p.campo==='evento')L.push('<b>'+t('nome')+'</b>','Gatilho: '+t('gatilho'),'Acontece: '+t('acontece'),'Repete: '+(v.repete===true||v.repete==='sim'?'sim':'não'));
  else if(p.campo==='atributo')L.push('<b>'+t('nome')+'</b> ('+esc(int(v.min,0))+' a '+esc(int(v.max,100))+', começa em '+esc(v.inicial==null?int(v.min,0):int(v.inicial))+')',t('regra')?'Como muda: '+t('regra'):'',t('faixas')?'Faixas:\n'+t('faixas'):'');
  else if(p.campo==='final')L.push('<b>['+t('raridade')+'] '+t('titulo')+'</b>','Condição: '+t('condicao'),'Epílogo: '+t('epilogo'),t('dica')?'Dica: '+t('dica'):'');
  else if(p.campo==='npc')L.push('<b>'+t('nome')+'</b> — '+t('papel'),'Personalidade: '+t('personalidade'),t('motivacao_ou_trauma')?'Motivação: '+t('motivacao_ou_trauma'):'',t('descricao_pt')?'Aparência: '+t('descricao_pt'):'',t('falas')?'Falas:\n'+t('falas'):'');
  else L.push('<b>'+t('nome')+'</b>',t('descricao_pt'),t('visual_en')?'(EN) '+t('visual_en'):'');
  return L.filter(Boolean).join('\n');
}
function wizPropHTML(m,p){
  const obj=wizEhObj(p.campo),cur=!obj&&String(G.studio[p.campo]||'').trim();
  const at=(mode,t,pri)=>`<button class="btn sm${pri?' pri':''}" data-act="wizApply" data-wmsg="${m.id}" data-wprop="${p.id}" data-wmod="${mode}">${t}</button>`;
  let b='';
  if(p.estado==='novo'){
    b=obj?at('usar','✅ Adicionar',1):cur?at('add','➕ Acrescentar',1)+at('rep','🔁 Substituir'):at('usar','✅ Usar',1);
    b+=`<button class="btn sm" data-act="wizIgnore" data-wmsg="${m.id}" data-wprop="${p.id}">✕ Ignorar</button>`;
  }else b=`<span class="tag t2">${p.estado==='aplicado'?'✓ aplicado':'ignorado'}</span>`;
  return `<div class="wzp ${p.estado}"><b>${esc(p.titulo)}</b> <span class="tag t2">${esc(wizRotulo(p.campo))}</span>${p.motivo?`<div class="mut">${esc(p.motivo)}</div>`:''}<div class="wzv">${obj?wizObjResumo(p):esc(p.valor)}</div><div class="row">${b}</div></div>`;
}
function renderWiz(){
  const pg=$('#wizprog'),lg=$('#wizlog');if(!pg||!lg)return;
  const pr=wizProgresso(),ok=n=>(pr.find(x=>x[0]===n)||[])[1],pronto=['Ambientação','Personagem','Enredo','Premissa','Cena 1'].every(ok);
  pg.innerHTML=`<div class="diffs">${pr.map(([n,f])=>`<span class="${f?'up':''}">${f?'✓':'○'} ${esc(n)}</span>`).join('')}</div>`
    +(pronto?`<div class="card"><b>🚀 O essencial está preenchido.</b><div class="hint">Você pode refinar mais ou publicar a Cena 1 agora.</div><div class="row"><button class="btn pri" data-act="wizPub">Gerar Estrutura &amp; Publicar Cena 1</button></div></div>`:'');
  const L=wizLog();
  let h=L.length?'':`<div class="wzm"><div class="wzh">🧭 Assistente</div>Olá! Conte a ideia da sua história em poucas linhas (basta o gênero e o clima). Junto com o 🧠 Cérebro, o 🎭 Narrador e o ❤️ Coração, vou sugerindo o que preencher em cada campo do Estúdio. Cada sugestão só entra na história se você tocar em aplicar. Se preferir, toque em 💡 Próximo passo.</div>`;
  h+=L.map(m=>m.role==='user'?`<div class="wzm wzu">${esc(m.texto)}</div>`:`<div class="wzm"><div class="wzh">${(WIZ_VOZ[m.voz]||['🧭','Assistente']).join(' ')}</div>${esc(m.texto)}${(m.props||[]).map(p=>wizPropHTML(m,p)).join('')}</div>`).join('');
  if(UI.wizRun)h+='<div class="wzm"><i>pensando…</i></div>';
  lg.innerHTML=h;
  const c=$('#wizcomp');if(c&&$('#sh-wiz').classList.contains('open'))c.scrollIntoView({block:'nearest'});
}
async function wizAplicar(mid,pid,modo){
  const m=wizLog().find(x=>x.id===mid),p=m&&(m.props||[]).find(x=>x.id===pid);
  if(!p||p.estado!=='novo')return;
  const s=G.studio,c=p.campo,v=p.valor,rot=wizRotulo(c);
  if(wizEhTxt(c)){
    const cur=String(s[c]||'').trim();
    if(modo==='rep'&&cur&&!(await uiConfirm(`Substituir o texto atual de "${rot}" pela sugestão? O texto atual será perdido.`,'Substituir')))return;
    s[c]=(modo==='add'&&cur)?cur+(c==='rules'?'\n':'\n\n')+v:v;
  }else if(wizEhLin(c)){
    const cur=String(s[c]||'').trim();
    if(modo==='rep'&&cur&&!(await uiConfirm(`Substituir "${rot}" pela sugestão? As linhas atuais serão perdidas.`,'Substituir')))return;
    let all=modo==='rep'?[]:cur.split('\n').map(x=>x.trim()).filter(Boolean);
    v.split('\n').map(x=>x.trim()).filter(x=>x&&(c!=='codex'||x.includes(':'))).forEach(l=>{if(!all.some(x=>x.toLowerCase()===l.toLowerCase()))all.push(l)});
    if(c==='statRules'&&all.length>4){all=all.slice(0,4);toast('Limite de 4 gatilhos por status')}
    s[c]=all.join('\n');
  }else if(c==='evento')s.events.push(normEvento(Object.assign({},v,{id:uid()})));
  else if(c==='atributo'){
    if((s.attrs||[]).length>=MAX_ATTRS){toast(`Máximo de ${MAX_ATTRS} atributos`);return}
    s.attrs.push(normAttr(Object.assign({},v,{id:uid()})));
  }else if(c==='final')s.endings.push(normEnding(Object.assign({},v,{id:uid()})));
  else if(c==='npc'){
    if(findNpc(v.nome)){toast('Já existe um NPC com esse nome');return}
    const o=normalizeNpc(Object.assign({},v,{id:uid(),manual:true,presente_na_cena:v.presente!==false,travado:false,retrato:''}));
    const t=calcularStatusTotais(o);o.hp=t.hp_max;o.mp=t.mp_max;G.npcs.push(o);
  }else if(c==='personagem'){
    const ch=G.char,nome=String(v.nome||'').trim();
    if(nome&&String(ch.nome||'').trim()&&norm(ch.nome)!==norm(nome)&&!(await uiConfirm(`Trocar o nome do personagem "${ch.nome}" por "${nome}"?`,'Trocar')))return;
    if(nome)ch.nome=nome;
    if(String(v.descricao_pt||'').trim())ch.descricao_pt=String(v.descricao_pt).trim();
    if(String(v.visual_en||'').trim())ch.visual_en=String(v.visual_en).trim();
    mirrorChar('nome','descricao_pt','visual_en');
  }
  p.estado='aplicado';save(true);fillStudio();renderStudioChar();renderWiz();toast('Aplicado: '+rot);
}

/* ---- sugestão de ambientação sem apagar o texto do criador ---- */
function renderLoreSug(){
  const e=$('#loresug');if(!e)return;
  const u=UI.loreSug;
  if(!u||u.id!==IDX.active||!String(u.texto||'').trim()){e.innerHTML='';return}
  e.innerHTML=`<div class="card"><b>✨ Sugestão da IA</b> <span class="tag t2">complemento</span><p class="hint">O seu texto não foi alterado. Escolha o que fazer com a sugestão:</p><div class="wzv">${esc(u.texto)}</div><div class="row"><button class="btn sm pri" data-act="loreAdd">➕ Acrescentar ao final</button><button class="btn sm" data-act="suglore">🔄 Outra sugestão</button><button class="btn sm" data-act="loreNo">✕ Descartar</button></div></div>`;
}

const A43={
  openDraft:b=>{const id=b.dataset.id;if(!id||busyGuard())return;switchStory(id);openSheet('studio')},
  suglore:b=>withBtn(b,async()=>{
    const s=G.studio,myG=G,cur=String(s.lore||'').trim();
    try{
      setBusy('🗺️ Sugerindo ambientação…');
      const base=`Enredo: ${s.plot||'—'}\nPremissa: ${s.premise||'—'}\nPersonagem: ${G.char.nome||'—'}\nCena 1: ${s.scene1||'—'}\nKeyword Book: ${s.codex||'—'}`;
      const sys=cur
        ?`Você ajuda a escrever a AMBIENTAÇÃO & LORE de um RPG narrativo em português do Brasil. O criador já escreveu um texto (abaixo). NÃO o reescreva e NÃO o repita: escreva apenas um COMPLEMENTO de 1 a 3 parágrafos curtos, sem títulos, com detalhes novos e coerentes (locais, facções, regras do mundo, conflitos), no mesmo tom e com os mesmos nomes. Respeite: ${REAL[s.reality]}`
        :`Você escreve a AMBIENTAÇÃO & LORE de um RPG narrativo em português do Brasil: mundo, época, regras, facções e tom, em 2 a 4 parágrafos curtos, sem títulos. Respeite: ${REAL[s.reality]}`;
      const t=await gemini({parts:[{text:cur?`${base}\n\nAMBIENTAÇÃO ATUAL DO CRIADOR (não alterar):\n${cur}`:base}],system:sys,temp:0.95,think:0});
      if(G!==myG)return;
      if(!cur){s.lore=t.trim();UI.loreSug=null;fillStudio();save(true);toast('Ambientação criada')}
      else{UI.loreSug={id:IDX.active,texto:t.trim()};renderLoreSug()}
    }catch(e){await uiAlert(e.message)}finally{setBusy('')}
  }),
  loreAdd:()=>{
    const u=UI.loreSug;if(!u||u.id!==IDX.active)return;
    const cur=String(G.studio.lore||'').trim();
    G.studio.lore=cur?cur+'\n\n'+u.texto:u.texto;UI.loreSug=null;save(true);fillStudio();toast('Sugestão acrescentada à Ambientação');
  },
  loreNo:()=>{UI.loreSug=null;renderLoreSug()},
  wizOpen:()=>{if(G.kind==='guide')newStory();openSheet('wiz')},
  wizSend:()=>{const i=$('#wizin'),t=i.value.trim();if(!t){toast('Escreva uma ideia ou um pedido');return}i.value='';wizTurn(t)},
  wizNext:()=>wizTurn('Qual é o próximo passo? Veja o que falta preencher e sugira.'),
  wizApply:b=>wizAplicar(b.dataset.wmsg,b.dataset.wprop,b.dataset.wmod),
  wizIgnore:b=>{const m=wizLog().find(x=>x.id===b.dataset.wmsg),p=m&&(m.props||[]).find(x=>x.id===b.dataset.wprop);if(!p)return;p.estado='ignorado';save();renderWiz()},
  wizClear:async()=>{if(!wizLog().length)return;if(!(await uiConfirm('Limpar a conversa do assistente? O que você já aplicou nos campos do Estúdio continua como está.','Limpar')))return;G.studio.wiz={log:[]};save(true);renderWiz()},
  wizPub:async()=>{
    if(await publishAdventure('')){closeSheet('wiz',true);setTimeout(()=>closeSheet('studio',true),120)}
  }
};
Object.assign(A,A43);

/* ================= V4.4 · RASCUNHOS AUTOMÁTICOS, CAPÍTULOS E LIVRO DE LORE ================= */
const LIVRO_TIPOS={item:['🗡️','Item'],habilidade:['✨','Habilidade'],lugar:['📍','Lugar'],faccao:['🏴','Facção'],conceito:['💠','Conceito'],evento:['📌','Evento']};
const lvTipo=t=>LIVRO_TIPOS[t]||['📄','Nota'];
const cortar=(s,n)=>{s=String(s||'').trim();return s.length>n?s.slice(0,n-1).trimEnd()+'…':s};
const livroPor=nome=>(G.livro||[]).find(e=>norm(e.nome)===norm(nome))||(G.livro||[]).find(e=>sameName(e.nome,nome));

/* contexto que vai para a IA: crônica em capítulos + entradas relevantes do Livro de Lore */
function cronicaContext(){
  const caps=G.caps||[];
  if(G.studio.chapters==='off'||!caps.length)return `CRÔNICA CUMULATIVA (resumo do que já aconteceu):\n${G.summary||'(ainda vazia)'}`;
  let t='CRÔNICA EM CAPÍTULOS (o passado da história, em ordem; é fato estabelecido — não o contradiga nem misture capítulos):';
  if(String(G.summary||'').trim())t+=`\n- Antes do primeiro capítulo: ${cortar(G.summary,900)}`;
  caps.slice(0,-3).slice(-30).forEach(c=>{t+=`\n- Cap. ${c.n} — ${c.titulo}: ${cortar(c.curto||c.resumo,140)}`});
  caps.slice(-3).forEach(c=>{t+=`\n- Cap. ${c.n} — ${c.titulo}: ${cortar(c.resumo,800)}`});
  return t;
}
function livroContext(){
  const L=G.livro||[];if(!L.length)return '';
  const cena=G.msgs.slice(-2).map(m=>m.text).join(' ')+' '+(G.local||'');
  const alvo=' '+norm(cena).replace(/[^a-z0-9]+/g,' ')+' ';
  const rel=L.filter(e=>{const n=norm(e.nome).replace(/[^a-z0-9]+/g,' ').trim();return n&&alvo.includes(' '+n+' ')});
  const rec=[...L].filter(e=>!rel.includes(e)).sort((a,b)=>(b.upd||0)-(a.upd||0)).slice(0,3);
  const lin=e=>`- [${lvTipo(e.tipo)[1]}${e.rascunho?', rascunho':''}] ${e.nome}: ${cortar(e.resumo,300)}${e.estado?' | estado atual: '+cortar(e.estado,160):''}${e.notas?' | intenções/notas: '+cortar(e.notas,200):''}`;
  return `\n\nLIVRO DE LORE (entradas relevantes agora; são fatos estabelecidos do mundo. Rascunhos podem ser aprofundados de forma coerente, nunca contrariados):\n${[...rel,...rec].slice(0,9).map(lin).join('\n')}`;
}

/* ---- rascunhos automáticos a partir do **foco** ---- */
function focosNovos(texto){
  if(G.studio.autoDraft==='off'||G.kind==='guide')return [];
  const vistos=G.focoVisto||[],hab=habilidadesDisponiveis(G.char).map(h=>norm(h.nome));
  return [...new Set(extractOps(texto).focos.map(f=>f.replace(/\s+/g,' ').trim()))]
    .filter(f=>f.length>=2&&f.length<=60&&!vistos.includes(norm(f))&&!findNpc(f)&&!livroPor(f)&&!G.char.inventario.some(i=>norm(i.nome)===norm(f))&&!hab.includes(norm(f))&&norm(f)!==norm(G.char.nome))
    .slice(0,4);
}
async function autoRascunhos(um,br,focos){
  const s=G.studio;
  const sys=`Você é o ARQUITETO DE LORE de um RPG narrativo (trabalha junto do Cérebro e do Narrador). O jogador marcou expressões com **foco** na ação dele. Para CADA expressão, classifique e, se for uma entidade do mundo, escreva um RASCUNHO MÍNIMO para o criador completar depois.
TIPOS: "npc" (pessoa ou criatura com vontade própria), "item" (arma, armadura, objeto, relíquia), "habilidade" (magia, técnica, poder), "lugar", "faccao" (grupo, organização), "conceito" (regra do mundo, lenda, intenção ou plano), "ignorar" (ferimentos, condições, ações, emoções, fatos soltos e qualquer coisa que não seja uma entidade: o Diário de Fatos já guarda isso).
REGRAS:
- Coerência total com a ambientação, o perfil de realidade e o que o jogador e o Cérebro já estabeleceram; não contradiga o que existe.
- Rascunhos curtos: sem histórico longo nem poderes exagerados; deixe espaço para o criador completar. Preserve as pistas dadas pelo jogador (nome, função, intenção).
- Nunca escreva falas, pensamentos ou ações do personagem do jogador. Não conceda poderes novos ao protagonista: item e habilidade viram rascunho do Livro de Lore, e o jogador decide depois se vão para a ficha.
- Personagens são adultos. Não use nomes de obras protegidas.
- "intencoes": objetivos ou planos de NPCs e facções, quando fizerem sentido (senão vazio).
Responda SOMENTE JSON puro:
{"entidades":[{"nome":"exatamente como marcado","tipo":"npc|item|habilidade|lugar|faccao|conceito|ignorar","resumo":"1 a 2 frases","intencoes":"","npc":{"papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","descricao_pt":"","visual_en":"em inglês","falas":["",""]},"item":{"descricao":"","tipo_item":"arma|armadura|acessorio|consumivel|outro"},"habilidade":{"tipo":"Ativa|Passiva","custo_mp":0,"descricao":""}}]}
Preencha só o subobjeto do tipo escolhido.`;
  const user=`AMBIENTAÇÃO & LORE: ${cortar(s.lore,1500)||'(livre)'}\nPERFIL DE REALIDADE: ${REAL[s.reality]}\nPERSONAGEM DO JOGADOR: ${G.char.nome||'—'}\nLOCAL: ${G.local||'—'}\n\nAÇÃO DO JOGADOR:\n${um.orig}\n\nRESULTADO LÓGICO DO TURNO (decidido pelo Cérebro):\n${br&&br.resultado||'—'}\n\nEXPRESSÕES MARCADAS EM **FOCO** (classifique cada uma):\n${focos.map(f=>'- '+f).join('\n')}\n\nJÁ EXISTEM (não repita): NPCs: ${G.npcs.map(n=>n.nome).join('; ')||'—'} | Livro de Lore: ${(G.livro||[]).map(e=>e.nome).join('; ')||'—'} | Itens do jogador: ${G.char.inventario.map(i=>i.nome).join('; ')||'—'}`;
  const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.7,think:0});
  return Array.isArray(j.entidades)?j.entidades:[];
}
function aplicarRascunhos(ents,focos){
  const criados=[],turno=turnoAtual(),L=G.livro=G.livro||[];
  (Array.isArray(ents)?ents:[]).forEach(e=>{
    if(!e||typeof e!=='object')return;
    const f0=focos.find(f=>norm(f)===norm(e.nome)||sameName(f,e.nome));if(!f0)return;
    const nome=f0,tipo=String(e.tipo||''),resumo=String(e.resumo||'').trim();
    if(tipo==='npc'){
      if(findNpc(nome))return;
      const d=e.npc&&typeof e.npc==='object'?e.npc:{};
      addNpc(Object.assign({},d,{nome,rascunho:true,descricao_pt:d.descricao_pt||resumo,motivacao_ou_trauma:d.motivacao_ou_trauma||String(e.intencoes||'')}));
      const o=findNpc(nome);if(o){o.rascunho=true;criados.push({k:'npc',id:o.id,tipo:'npc',nome:o.nome})}
    }else if(LIVRO_TIPOS[tipo]){
      if(livroPor(nome))return;
      const en={id:uid(),tipo,nome:trimNome(nome).slice(0,80),resumo:resumo.slice(0,700),notas:String(e.intencoes||'').trim().slice(0,500),estado:'',rascunho:true,editado:false,origem:'foco',turno,upd:Date.now()};
      if(tipo==='item'){const p=normalizeItem({nome:en.nome,descricao:String(e.item&&e.item.descricao||resumo)});if(p)en.payload=p}
      if(tipo==='habilidade'){const p=normalizeHab(Object.assign({descricao:resumo},e.habilidade&&typeof e.habilidade==='object'?e.habilidade:{},{nome:en.nome}));if(p)en.payload=p}
      L.push(en);criados.push({k:'livro',id:en.id,tipo,nome:en.nome});
    }
  });
  focos.forEach(f=>{if(!G.focoVisto.includes(norm(f)))G.focoVisto.push(norm(f))});
  G.focoVisto=G.focoVisto.slice(-200);
  if(L.length>150)G.livro=L.slice(-150);
  return criados;
}
const criadosHTML=m=>`<div class="cdx">🧩 <b>Rascunhos criados</b> a partir do seu foco: ${m.criados.map((c,i)=>`🟡 ${c.k==='npc'?'👤 NPC':lvTipo(c.tipo)[0]+' '+esc(lvTipo(c.tipo)[1])} <b>${esc(c.nome)}</b> <button class="btn sm" data-act="criadoDesfazer" data-id="${m.id}" data-i="${i}">↩️ Desfazer</button>`).join(' · ')} <button class="btn sm" data-act="criadoVer" data-id="${m.id}">Ver na Ficha</button></div>`;

/* ---- capítulos ---- */
function mesclarLore(l,cap){
  if(!l||typeof l!=='object'||!LIVRO_TIPOS[l.tipo])return;
  const nome=trimNome(l.nome).slice(0,80);if(!nome)return;
  const resumo=String(l.resumo||'').trim().slice(0,700),estado=String(l.estado||'').trim().slice(0,300),notas=String(l.intencoes||'').trim().slice(0,500);
  const ex=livroPor(nome);
  if(ex){
    if(estado)ex.estado=estado;
    if(!ex.editado){if(resumo)ex.resumo=resumo;if(notas)ex.notas=notas}
    else if(!ex.notas&&notas)ex.notas=notas;
    ex.upd=Date.now();
  }else G.livro.push({id:uid(),tipo:l.tipo,nome,resumo,notas,estado,rascunho:true,editado:false,origem:'capitulo',turno:cap,upd:Date.now()});
  if(G.livro.length>150)G.livro=G.livro.slice(-150);
}
async function fecharCapitulo(myG,from,old,manual){
  const caps=myG.caps;
  const sys=`Você é o ARQUIVISTA de um RPG narrativo. Feche um CAPÍTULO com as mensagens recebidas e atualize o Livro de Lore.
Responda SOMENTE JSON puro:
{"titulo":"título curto e evocativo (até 60 caracteres)","resumo":"fatos, decisões, locais, relações, itens, feridas, promessas e ganchos em aberto, em terceira pessoa, objetivo, em português do Brasil (até 700 caracteres)","curto":"uma frase com o essencial (até 120 caracteres)","lore":[{"nome":"","tipo":"item|habilidade|lugar|faccao|conceito|evento","resumo":"o que é, em 1 a 2 frases","estado":"situação atual após este capítulo","intencoes":"planos ou objetivos, se houver"}]}
REGRAS: seja fiel ao que foi escrito e não invente; nunca descreva falas, pensamentos ou ações novas do protagonista; "lore" tem no máximo 6 entidades importantes e recorrentes (NPCs ficam de fora: têm ficha própria); se a entrada já existir (lista abaixo), repita exatamente o mesmo nome para atualizá-la.`;
  const user=`${!caps.length&&String(myG.summary||'').trim()?`RESUMO ANTERIOR (antes dos capítulos):\n${cortar(myG.summary,1200)}\n\n`:''}CAPÍTULOS ANTERIORES:\n${caps.slice(-8).map(c=>`Cap. ${c.n} — ${c.titulo}: ${c.curto||cortar(c.resumo,160)}`).join('\n')||'(nenhum)'}\n\nENTRADAS JÁ EXISTENTES NO LIVRO DE LORE: ${myG.livro.map(e=>e.nome).join('; ')||'(nenhuma)'}\n\nPERSONAGEM DO JOGADOR: ${myG.char.nome||'—'}\n\nMENSAGENS DESTE CAPÍTULO:\n${old.map(m=>`${m.role==='user'?'JOGADOR':'NARRADOR'}: ${clip(m.text,900)}`).join('\n\n')}`;
  try{
    const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.3,think:0});
    if(G!==myG)return false;
    const resumo=String(j.resumo||'').trim();
    if(!resumo)throw new Error('o arquivista não devolveu o resumo do capítulo');
    const n=(caps.length?caps[caps.length-1].n:0)+1;
    caps.push({id:uid(),n,titulo:String(j.titulo||'Capítulo '+n).trim().slice(0,80),resumo:resumo.slice(0,1500),curto:String(j.curto||'').trim().slice(0,200),de:from,ate:from+old.length,ts:Date.now()});
    myG.sumN=from+old.length;
    (Array.isArray(j.lore)?j.lore:[]).slice(0,6).forEach(l=>mesclarLore(l,n));
    save(true);
    if(manual||$('#sh-char').classList.contains('open'))refreshChar();
    return true;
  }catch(e){console.warn('capítulo:',e.message);if(manual)throw e;return false}
}

/* ---- aba 🧠 Memória: capítulos e Livro de Lore ---- */
function renderMemoria(){
  renderTemp();
  const mg=$('#memguia');if(mg)mg.innerHTML=G.kind==='guide'?'':loteMemHTML();
  const c=$('#capbody'),l=$('#livrobody');if(!c||!l)return;
  const caps=G.caps||[],pend=Math.max(0,G.msgs.length-HIST_WIN-(G.sumN||0));
  c.innerHTML=(G.studio.chapters==='off'?'<p class="hint">A memória em capítulos está desligada nesta história (📖 Estúdio → Memória em capítulos). A crônica única continua valendo.</p>':'')
    +(caps.map(cp=>det('cap-'+cp.id,`Cap. ${cp.n} — ${esc(cp.titulo)}`,`<label>Título</label><input data-capf="titulo" data-cid="${cp.id}" value="${esc(cp.titulo)}"><label>Resumo (a IA usa este texto)</label><textarea data-capf="resumo" data-cid="${cp.id}">${esc(cp.resumo)}</textarea><label>Frase curta</label><input data-capf="curto" data-cid="${cp.id}" value="${esc(cp.curto)}"><div class="row"><button class="btn sm" data-act="capDel" data-id="${cp.id}">🗑️ Excluir capítulo</button></div>`,false)).join('')||'<p class="mut">Nenhum capítulo fechado ainda. O app fecha um quando 10 mensagens antigas saem da janela recente.</p>')
    +`<div class="row"><button class="btn sm" data-act="capNow">📖 Fechar capítulo agora</button></div><p class="hint">${pend} mensagem(ns) antiga(s) ainda fora de capítulo.</p>`;
  const L=[...(G.livro||[])].sort((a,b)=>(b.rascunho-a.rascunho)||((b.upd||0)-(a.upd||0)));
  l.innerHTML=(L.map(e=>{
    const tp=Object.keys(LIVRO_TIPOS).map(k=>`<option value="${k}" ${e.tipo===k?'selected':''}>${LIVRO_TIPOS[k][1]}</option>`).join('');
    return `<div class="card"><b>${lvTipo(e.tipo)[0]} ${esc(e.nome)}</b> <span class="tag t2">${esc(lvTipo(e.tipo)[1])}</span>${e.rascunho?' <span class="tag lk">🟡 rascunho</span>':''}${e.estado?`<div class="mut">Agora: ${esc(e.estado)}</div>`:''}`
      +det('lv-'+e.id,'Editar',`<label>Nome</label><input data-lvf="nome" data-lid="${e.id}" value="${esc(e.nome)}"><label>Tipo</label><select data-lvf="tipo" data-lid="${e.id}">${tp}</select><label>Resumo</label><textarea data-lvf="resumo" data-lid="${e.id}">${esc(e.resumo)}</textarea><label>Estado atual</label><input data-lvf="estado" data-lid="${e.id}" value="${esc(e.estado)}"><label>Intenções / notas</label><textarea data-lvf="notas" data-lid="${e.id}">${esc(e.notas)}</textarea>`,e.rascunho)
      +`<div class="row">${e.rascunho?`<button class="btn sm pri" data-act="lvKeep" data-id="${e.id}">✅ Manter</button>`:''}${e.tipo==='item'?`<button class="btn sm" data-act="lvItem" data-id="${e.id}">🎒 Pôr na mochila</button>`:''}${e.tipo==='habilidade'?`<button class="btn sm" data-act="lvHab" data-id="${e.id}">✨ Ensinar ao personagem</button>`:''}<button class="btn sm" data-act="lvDel" data-id="${e.id}">🗑️ Excluir</button></div></div>`;
  }).join('')||'<p class="mut">O Livro de Lore está vazio. Marque nomes com **negrito** na sua ação (ou deixe a IA fechar capítulos) para criar entradas.</p>')
    +`<div class="row"><button class="btn sm" data-act="lvNew">➕ Nova entrada</button></div>`;
}
const A44={
  npcKeep:b=>{const n=G.npcs.find(x=>x.id===b.dataset.id);if(!n)return;n.rascunho=false;emSnaps(s=>upsert(s.npcs,n,'id'));save(true);refreshChar();toast('NPC mantido')},
  lvKeep:b=>{const e=(G.livro||[]).find(x=>x.id===b.dataset.id);if(!e)return;e.rascunho=false;save(true);renderMemoria()},
  lvDel:async b=>{const e=(G.livro||[]).find(x=>x.id===b.dataset.id);if(!e||!(await uiConfirm(`Excluir "${e.nome}" do Livro de Lore?`,'Excluir')))return;G.livro=G.livro.filter(x=>x!==e);save(true);renderMemoria()},
  lvNew:()=>{G.livro.push({id:uid(),tipo:'conceito',nome:'Nova entrada',resumo:'',notas:'',estado:'',rascunho:false,editado:true,origem:'manual',turno:turnoAtual(),upd:Date.now()});save(true);UI.det['lv-'+G.livro[G.livro.length-1].id]=true;renderMemoria()},
  lvItem:async b=>{
    const e=(G.livro||[]).find(x=>x.id===b.dataset.id);if(!e)return;
    if(G.char.inventario.some(i=>norm(i.nome)===norm(e.nome))){toast('O personagem já tem esse item');return}
    if(!(await uiConfirm(`Pôr "${e.nome}" na mochila de ${G.char.nome||'seu personagem'}? Isso altera a ficha.`,'Pôr na mochila')))return;
    const it=normalizeItem(Object.assign({},e.payload||{nome:e.nome,descricao:e.resumo},{nome:e.nome,id:uid(),equipado:false}));
    G.char.inventario.push(it);emSnaps(s=>upsert(s.char.inventario,it,'id'));e.rascunho=false;save(true);refreshChar();renderMemoria();toast('Item na mochila');
  },
  lvHab:async b=>{
    const e=(G.livro||[]).find(x=>x.id===b.dataset.id);if(!e)return;
    if(G.char.habilidades.some(h=>norm(h.nome)===norm(e.nome))){toast('O personagem já tem essa habilidade');return}
    if(!(await uiConfirm(`Ensinar "${e.nome}" a ${G.char.nome||'seu personagem'}? Isso altera a ficha.`,'Ensinar')))return;
    const h=normalizeHab(Object.assign({descricao:e.resumo},e.payload||{},{nome:e.nome}));
    if(G.char.modo_isekai)h.livre=true;
    G.char.habilidades.push(h);emSnaps(s=>upsert(s.char.habilidades,h,'nome'));e.rascunho=false;save(true);refreshChar();renderMemoria();toast('Habilidade aprendida');
  },
  capDel:async b=>{const c=(G.caps||[]).find(x=>x.id===b.dataset.id);if(!c||!(await uiConfirm(`Excluir o capítulo "${c.titulo}"? A IA deixa de ter esse resumo do passado.`,'Excluir')))return;G.caps=G.caps.filter(x=>x!==c);save(true);renderMemoria()},
  capNow:b=>withBtn(b,async()=>{
    if(UI.run){toast('Aguarde a IA terminar o turno.');return}
    if(G.studio.chapters==='off'){toast('Ligue a Memória em capítulos no Estúdio');return}
    const antes=(G.caps||[]).length;
    try{setBusy('📖 Fechando capítulo…');await condenseMemory(true)}catch(e){await uiAlert('Não consegui fechar o capítulo: '+e.message);return}finally{setBusy('')}
    if((G.caps||[]).length>antes){renderMemoria();toast('Capítulo fechado')}
    else toast('Ainda não há mensagens suficientes fora da janela recente')
  }),
  criadoVer:b=>{const m=byId(b.dataset.id);if(!m)return;const n=(m.criados||[]).some(c=>c.k==='npc');goTab(n?'npc':'mem')},
  criadoDesfazer:async b=>{
    const m=byId(b.dataset.id),c=m&&(m.criados||[])[+b.dataset.i];if(!c)return;
    if(c.k==='npc'){const n=G.npcs.find(x=>x.id===c.id);if(n&&n.rascunho){G.npcs=G.npcs.filter(x=>x!==n);emSnaps(s=>s.npcs=s.npcs.filter(x=>x.id!==n.id))}}
    else G.livro=(G.livro||[]).filter(x=>!(x.id===c.id&&x.rascunho));
    m.criados=m.criados.filter(x=>x!==c);save(true);renderChat(false);refreshChar();toast('Rascunho desfeito')
  }
};
Object.assign(A,A44);
/* ================= V4.5 · TEMPERATURA DA HISTÓRIA ================= */
const TEMP_PERFIS={calmo:{calmos:7,quentes:3},normal:{calmos:4,quentes:5},intenso:{calmos:3,quentes:7}};
const TEMP_DIR_TXT={encontro:'Encontro introduzido pelo ritmo',virada:'Virada de tom introduzida pelo ritmo',respiro:'Respiro: a tensão baixa neste turno'};
const tempFase=v=>v<3?['calma','🌿']:v<6?['tensão','🌤️']:v<8.5?['quente','🔥']:['clímax','🌋'];
function tempSeq(){const h=G.temp.hist;let calm=0,hot=0;for(let i=h.length-1;i>=0&&h[i]<=3;i--)calm++;for(let i=h.length-1;i>=0&&h[i]>=7;i--)hot++;return {calm,hot}}
function decidirTemp(){
  const T=G.temp;T.dir=null;
  if(G.studio.temp!=='on'||G.kind==='guide')return;
  const p=TEMP_PERFIS[G.studio.tempPerfil]||TEMP_PERFIS.normal,t=turnoAtual(),{calm,hot}=tempSeq(),livre=G.studio.mode==='livre';
  let tipo=null,motivo='';
  const empurrar=livre?'virada':'encontro';
  if(T.pedido==='esfriar'){tipo='respiro';motivo='pedido do jogador'}
  else if(T.pedido==='esquentar'&&!G.pending){tipo=empurrar;motivo='pedido do jogador'}
  else if(!T.pedido){
    if(hot>=p.quentes&&t-T.ult>=2){tipo='respiro';motivo=hot+' turnos de tensão alta'}
    else if(calm>=p.calmos&&t-T.ult>=3&&!G.pending){tipo=empurrar;motivo=calm+' turnos de calma'}
  }
  if(T.pedido==='esfriar'||(T.pedido==='esquentar'&&!G.pending))T.pedido=null;
  if(tipo){T.dir={tipo,motivo};T.ult=t}
}
function tempContext(){
  if(G.studio.temp!=='on'||G.kind==='guide')return '';
  const T=G.temp,[f]=tempFase(T.v),kn=Number(normDif(G.studio.difficulty)),mx=kn<1.5?2:kn<2.5?3:kn<3.5?4:5;
  let d='Sem diretriz especial neste turno: deixe o ritmo fluir naturalmente.';
  if(T.dir){
    const m=T.dir.motivo?` (${T.dir.motivo})`:'';
    if(T.dir.tipo==='encontro')d=`ENCONTRO${m}: faça surgir agora, de forma coerente com o local, o Keyword Book e a história, uma ameaça ou desafio proporcional ao nível ${G.char.nivel} e à dificuldade ${normDif(G.studio.difficulty)}x, com 1 a ${mx} oponentes (grupo, líder com capangas ou um único inimigo forte; também vale um rival ou obstáculo não letal). Anuncie-o pelo ambiente ou pelos NPCs e pare antes de resolver: a reação é do jogador.${G.studio.mode==='dnd'?' No modo D&D, se houver risco imediato, peça o teste em "pedir_teste".':''}`;
    else if(T.dir.tipo==='virada')d=`VIRADA DE TOM${m}: introduza uma complicação, revelação, mudança de clima ou chegada inesperada que mude o rumo da cena, sem exigir combate.`;
    else d=`RESPIRO${m}: nenhuma ameaça nova neste turno; dê espaço a consequências, descanso, diálogo, descoberta ou vínculo, deixando a tensão baixar.`;
  }
  return `\n\nTEMPERATURA DA HISTÓRIA (ritmo opcional do criador) — tensão atual ${T.v.toFixed(1)}/10 (${f}). ${d}\nEsta diretriz só orienta o MUNDO e os NPCs: nunca fala, pensa ou age pelo protagonista, não anula a Agência acima e o jogador pode recusar, fugir ou contornar o que surgir.`;
}
function lerTensao(br){
  if(G.studio.temp!=='on'||G.kind==='guide')return;
  const x=parseFloat(br&&br.tensao);if(!Number.isFinite(x))return;
  const T=G.temp,t=Math.max(0,Math.min(10,x));
  T.v=Math.round((T.v*0.3+t*0.7)*10)/10;T.hist=[...T.hist,t].slice(-12);
}
const tempChip=()=>G.studio.temp==='on'&&G.kind!=='guide'?`<div class="diffs"><span class="tchip" data-act="tempAbrir">🌡️ ${tempFase(G.temp.v)[0]} ${G.temp.v.toFixed(1)}/10${G.temp.pedido?' · '+(G.temp.pedido==='esquentar'?'🔥 pedido':'🌿 pedido'):''}</span></div>`:'';
function renderTemp(){
  const c=$('#tempbody');if(!c)return;
  const T=G.temp;
  if(G.studio.temp!=='on'){c.innerHTML='<p class="hint">Desligada. Ative em 📖 Estúdio → 🌡️ Temperatura da história para o narrador alternar tensão, encontros e respiros.</p>';return}
  const [f,ic]=tempFase(T.v),sp=T.hist.map(x=>'▁▂▃▄▅▆▇█'[Math.min(7,Math.round(x*0.7))]).join('');
  const nomes={calmo:'Contemplativo',normal:'Equilibrado',intenso:'Intenso'};
  c.innerHTML=`<div class="card"><b>${ic} ${esc(f)}</b> · ${T.v.toFixed(1)}/10 <span class="tag t2">${esc(nomes[G.studio.tempPerfil]||'Equilibrado')}</span><div class="tbar"><i style="width:${T.v*10}%"></i></div>${sp?`<div class="mut">Últimas cenas: ${sp}</div>`:''}${T.pedido?`<div class="mut">Pedido para o próximo turno: ${T.pedido==='esquentar'?'🔥 esquentar':'🌿 respiro'}</div>`:''}<div class="row"><button class="btn sm" data-act="tempPedido" data-v="esquentar">🔥 Esquentar</button><button class="btn sm" data-act="tempPedido" data-v="esfriar">🌿 Respiro</button>${T.pedido?'<button class="btn sm" data-act="tempPedido" data-v="limpar">Cancelar pedido</button>':''}</div><p class="hint">Só orienta o mundo e os NPCs; o seu personagem continua sendo seu.</p></div>`;
}
const A45={
  tempAbrir:()=>{openSheet('char');goTab('mem')},
  tempPedido:b=>{const v=b.dataset.v;G.temp.pedido=v==='limpar'?null:v;save(true);renderStatus();renderTemp();toast(v==='limpar'?'Pedido cancelado':v==='esquentar'?'O próximo turno terá mais tensão':'O próximo turno será um respiro')}
};
Object.assign(A,A45);
/* ================= V4.6 · BESTIÁRIO E VERSÃO DAS FICHAS ================= */
const baseEspecie=nome=>norm(String(nome||'').replace(/\([^)]*\)/g,'')).replace(/\b(\d+|i{1,3}|iv|vi{0,3}|ix)\b/g,'').replace(/\s+/g,' ').trim();
function fichaLog(o,txt){if(!o)return;o.ver=(o.ver||1)+1;o.hist=[{t:turnoAtual(),txt:String(txt).slice(0,140)},...(o.hist||[])].slice(0,30)}
const fichaHistHTML=(o,k)=>det('hist-'+k,`📜 Versão v${o.ver||1} · histórico`,(o.hist||[]).length?o.hist.map(h=>`<div class="mut">Turno ${h.t} — ${esc(h.txt)}</div>`).join(''):'<div class="mut">Nenhuma alteração registrada ainda.</div>');
const inimigoTxt=n=>n.cat==='inimigo'?`\n    INIMIGO${n.especie?' ('+cortar(n.especie,40)+')':''}: ${n.derrotado?'DERROTADO; ':''}ataques: ${cortar(n.ataques||'—',140)} | tática: ${cortar(n.tatica||'—',140)} | fraquezas: ${cortar(n.fraquezas||'—',100)}`:'';
function bestiarioContext(){
  if(G.studio.bestiary==='off'||G.kind==='guide')return '';
  const g=new Map();
  G.npcs.filter(n=>n.cat==='inimigo'&&n.fichaGerada&&!n.presente_na_cena).forEach(n=>{const k=baseEspecie(n.especie||n.nome),e=g.get(k)||{nome:n.especie||n.nome,q:0,d:0,f:n.fraquezas};e.q++;if(n.derrotado)e.d++;g.set(k,e)});
  const L=[...g.values()].slice(-8);
  return L.length?`\n\nBESTIÁRIO CONHECIDO (inimigos já encontrados; mantenha a consistência se reaparecerem):\n${L.map(e=>`- ${e.nome} (×${e.q}, ${e.d} derrotado(s))${e.f?' | fraquezas: '+cortar(e.f,80):''}`).join('\n')}`:'';
}
function marcarDerrotas(){
  if(G.studio.mode==='livre')return;
  G.npcs.forEach(n=>{
    if(n.cat!=='inimigo')return;
    if(n.hp<=0&&!n.derrotado){n.derrotado=Math.max(1,turnoAtual());fichaLog(n,'Derrotado')}
    else if(n.hp>0&&n.derrotado){n.derrotado=0;fichaLog(n,'Voltou a lutar')}
  });
}
function copiarFicha(n,s){
  const nn=normalizeNpc(Object.assign({},n,{especie:s.especie||s.nome,nivel:s.nivel,classe:s.classe,atributos_base:clone(s.atributos_base),auto_recursos:false,hp_max:s.hp_max,mp_max:s.mp_max,hp:s.hp_max,mp:s.mp_max,
    habilidades:clone(s.habilidades),inventario:clone(s.inventario).map(i=>Object.assign(i,{id:uid()})),ataques:s.ataques,tatica:s.tatica,fraquezas:s.fraquezas,loot:s.loot.map(l=>Object.assign({},l,{pego:false})),
    personalidade:n.personalidade||s.personalidade,descricao_pt:n.descricao_pt||s.descricao_pt,visual_en:n.visual_en||s.visual_en,essencia:n.essencia||s.essencia,falas:n.falas||s.falas,fichaGerada:true,id:n.id}));
  Object.assign(n,nn);fichaLog(n,'Ficha copiada de '+s.nome);
}
function aplicarFichaInimigo(n,j,forcar){
  const livre=G.studio.mode==='livre',a={};
  ATRS.forEach(k=>a[k]=clamp(int(j.atributos_base&&j.atributos_base[k],10),1,30));
  const registrado=!forcar&&n.auto_recursos===false&&n.hp_max>1,rb=recursosBase(a),nivel=clamp(int(j.nivel,n.nivel),1,60);
  const hp_max=registrado?n.hp_max:clamp(int(j.hp_max,rb.hp+(nivel-1)*10),1,999),mp_max=clamp(int(j.mp_max,0),0,999);
  const tx=(v,v0)=>forcar||!v0?String(v||v0||''):v0;
  const nn=normalizeNpc(Object.assign({},n,{cat:'inimigo',especie:String(j.especie||n.especie||n.nome).slice(0,60),papel:/^inimigo$/i.test(n.papel)||!n.papel?String(j.papel||'Inimigo'):n.papel,
    descricao_pt:tx(j.descricao_pt,n.descricao_pt),visual_en:n.essencia&&n.visual_en?n.visual_en:tx(j.visual_en,n.visual_en),personalidade:tx(j.personalidade,n.personalidade),falas:tx(Array.isArray(j.falas)?j.falas.join('\n'):j.falas,n.falas),
    tatica:String(j.tatica||''),fraquezas:String(j.fraquezas||''),ataques:String(j.ataques||''),loot:normLoot(j.loot),nivel,classe:String(j.classe||n.classe||''),atributos_base:a,auto_recursos:false,
    hp_max,hp:registrado?Math.min(n.hp,hp_max):hp_max,mp_max,mp:mp_max,habilidades:normHabs(j.habilidades),fichaGerada:true,tent:0,id:n.id}));
  Object.assign(n,nn);fichaLog(n,forcar?'Ficha regerada':'Ficha de combate gerada');
  if(livre){n.hp_max=n.hp=1;n.mp_max=n.mp=0}
}
async function gerarFichaUm(n,br,forcar){
  const s=G.studio,k=normDif(s.difficulty),[dn,dr]=DIFS[k],base=baseEspecie(n.nome);
  if(!forcar&&base){const sib=G.npcs.find(x=>x!==n&&x.cat==='inimigo'&&x.fichaGerada&&baseEspecie(x.nome)===base);if(sib){copiarFicha(n,sib);return true}}
  const sys=`Você é o ARQUITETO DE BESTIÁRIO de um RPG narrativo (trabalha junto do Cérebro e do Narrador). Crie a FICHA DE COMBATE de UM inimigo.
REGRAS:
- Coerência total com a ambientação, os temas do enredo, o perfil de realidade e a cena; não contradiga o que o Cérebro já decidiu. A criatura deve nascer da cultura, da fauna e do tom deste mundo.
- Nível do inimigo entre (nível do jogador - 1) e (nível do jogador + 2); chefes e elites até +4. Atributos de 6 a 18 (chefes até 24). Aplique a dificuldade abaixo ao HP e ao dano.
- "ataques": 1 a 3 ataques com dano em notação de dado (ex.: "Mordida (1d6+2)"). "habilidades": 0 a 3 habilidades coerentes com a criatura. "fraquezas": 1 a 3. "tatica": como luta (1 a 2 frases). "loot": 0 a 3 itens plausíveis, sem equipamentos lendários.
- Nunca escreva falas, pensamentos ou ações do personagem do jogador. Personagens são adultos. Não use nomes de obras protegidas.
${s.mode==='livre'?'- Modo Narração Livre: foque em descrição, comportamento, tática e fraquezas; HP e atributos são apenas indicativos.':''}
Responda SOMENTE JSON puro:
{"especie":"nome da espécie no singular","papel":"Inimigo","descricao_pt":"","visual_en":"english visual tags","personalidade":"comportamento","tatica":"","fraquezas":"","ataques":"","nivel":1,"classe":"","atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10},"hp_max":0,"mp_max":0,"habilidades":[{"nome":"","tipo":"Ativa|Passiva","custo_mp":0,"descricao":""}],"loot":[{"nome":"","descricao":""}],"falas":[]}`;
  const user=`AMBIENTAÇÃO: ${cortar(s.lore,1200)||'(livre)'}\nENREDO E TEMAS: ${cortar(s.plot,600)||'—'}\nPERFIL DE REALIDADE: ${REAL[s.reality]}\nDIFICULDADE: ${k}x (${dn}). ${dr}${ngNotaBest()}\nJOGADOR: nível ${G.char.nivel}, HP ${calcularStatusTotais(G.char).hp_max}\nLOCAL: ${G.local||'—'}\n\nINIMIGO: ${n.nome}${n.papel?' ('+n.papel+')':''}\nDescrição atual: ${n.descricao_pt||'—'}\n${n.auto_recursos===false&&n.hp_max>1&&!forcar?`HP já registrado na cena: ${n.hp_max} (mantenha "hp_max" igual a isso).\n`:''}Resultado do turno (Cérebro): ${br&&br.resultado||'—'}\n\nJÁ NO BESTIÁRIO: ${G.npcs.filter(x=>x.cat==='inimigo'&&x!==n).map(x=>x.especie||x.nome).join('; ')||'—'}`;
  const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.8,think:0});
  if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('Resposta inválida do Arquiteto de Bestiário.');
  aplicarFichaInimigo(n,j,forcar);return true;
}
async function gerarFichas(br){
  if(G.studio.bestiary==='off'||G.kind==='guide')return [];
  const L=G.npcs.filter(n=>n.cat==='inimigo'&&!n.fichaGerada&&!n.manual&&n.tent<2).slice(0,3),out=[];
  for(const n of L){try{await gerarFichaUm(n,br);out.push({id:n.id,nome:n.nome})}catch(e){n.tent=(n.tent||0)+1;console.warn('bestiário:',e.message)}}
  return out;
}
function bestEditorHTML(d){
  const lt=d.lootTxt!==undefined?d.lootTxt:(d.loot||[]).map(l=>l.nome+(l.descricao?' — '+l.descricao:'')).join('\n');
  return det('np-bes','🐺 Categoria & Bestiário',`<label>Categoria</label><select data-d="cat">${[['inimigo','🐺 Inimigo'],['neutro','⚪ Neutro'],['aliado','🤝 Aliado'],['apoio','🧑‍🤝‍🧑 Apoio (civil, sem ficha)']].map(([v,l])=>`<option value="${v}" ${d.cat===v?'selected':''}>${l}</option>`).join('')}</select>`+campo('Espécie (agrupa no Bestiário)','especie',d.especie)+area('Ataques','ataques',d.ataques)+area('Tática de combate','tatica',d.tatica)+area('Fraquezas','fraquezas',d.fraquezas)+area('Saque (um por linha: Nome — descrição)','lootTxt',lt)+guiaHTML('npcbest'),d.cat==='inimigo');
}
function bestCard(n){
  const t=calcularStatusTotais(n),st=n.derrotado?'<span class="tag lk">💀 derrotado</span>':n.presente_na_cena?'<span class="tag">⚔️ em cena</span>':'<span class="tag lk">fora de cena</span>';
  const loot=(n.loot||[]).map((l,i)=>`<div>🎁 ${esc(l.nome)}${l.descricao?' — <span class="mut">'+esc(l.descricao)+'</span>':''} ${l.pego?'<span class="tag">pego</span>':n.derrotado?`<button class="btn sm" data-act="bestLoot" data-id="${esc(n.id)}" data-i="${i}">🎒 Pegar</button>`:'<span class="mut">(ao derrotar)</span>'}</div>`).join('')||'<span class="mut">sem saque</span>';
  const hab=n.habilidades.map(h=>`${esc(h.nome)} <span class="mut">[${esc(h.tipo)}${h.custo_mp?', '+h.custo_mp+' MP':''}]</span>: ${esc(h.descricao)}`).join('<br>')||'—';
  return `<div class="card"><div class="nh">${avatar(n.retrato,n.nome)}<div><b>${esc(n.nome)}</b> ${st} <span class="tag">v${n.ver}</span><div class="mut">${esc(n.especie||n.papel)}</div></div></div>${G.studio.mode==='livre'?'':npcStatusBars(n)}`
   +(n.fichaGerada?'':'<div class="mut">Sem ficha de combate ainda.</div>')
   +det('bs-'+n.id,'⚔️ Ficha de combate',`<div class="mut">${ATRS.map(k=>ATR_INFO[k][0]+' '+t[k]).join(' · ')}</div>Ataques: ${esc(n.ataques||'—')}<br>Habilidades: ${hab}<br>Fraquezas: ${esc(n.fraquezas||'—')}<br>Tática: ${esc(n.tatica||'—')}<br>Descrição: ${esc(n.descricao_pt||'—')}<br><b>Saque</b>${loot}`)
   +fichaHistHTML(n,'b'+n.id)
   +`<div class="row"><button class="btn sm" data-act="npcEdit" data-id="${esc(n.id)}">✏️ Editar</button><button class="btn sm" data-act="bestGen" data-id="${esc(n.id)}">✨ ${n.fichaGerada?'Regerar':'Gerar'} ficha</button><button class="btn sm" data-act="npcDel" data-id="${esc(n.id)}">🗑️ Excluir</button></div></div>`;
}
function bestiarioHTML(){
  if(UI.draft&&UI.draft.type==='npc')return editorNpc();
  const E=G.npcs.filter(n=>n.cat==='inimigo'),f=UI.bestF||'todos';
  const fl=[['todos','Todos'],['cena','Em cena'],['vivos','Vivos'],['derrot','Derrotados']].map(([k,l])=>`<button class="btn sm ${f===k?'pri':''}" data-act="bestF" data-f="${k}">${l}</button>`).join('');
  const L=E.filter(n=>f==='cena'?n.presente_na_cena&&!n.derrotado:f==='vivos'?!n.derrotado:f==='derrot'?!!n.derrotado:true);
  const g=new Map();L.forEach(n=>{const k=baseEspecie(n.especie||n.nome)||n.id;if(!g.has(k))g.set(k,[]);g.get(k).push(n)});
  let h=`<div class="row"><button class="btn pri" data-act="bestNew" style="width:100%">➕ Novo inimigo</button></div>`
   +(G.studio.bestiary==='off'?'<p class="hint">As fichas automáticas estão desligadas (📖 Estúdio → Bestiário); inimigos já registrados continuam aqui.</p>':'')
   +`<p class="hint">🐺 ${E.length} inimigo(s) conhecido(s) · 💀 ${E.filter(n=>n.derrotado).length} derrotado(s). O saque só entra na mochila quando você toca em Pegar.</p><div class="row">${fl}</div>`;
  h+=[...g.values()].map(a=>(a.length>1?`<div class="bgrp">🐺 ${esc(a[0].especie||a[0].nome)} · ×${a.length} · ${a.filter(n=>n.derrotado).length} derrotado(s)</div>`:'')+a.map(bestCard).join('')).join('')||'<p class="mut">Nenhum inimigo registrado. Eles aparecem aqui quando surgirem na história.</p>';
  const AP=G.npcs.filter(ehApoio);
  h+=`<h3 class="lh">🧑‍🤝‍🧑 Apoio · civis (${AP.length})</h3><p class="hint">Figurantes sem ficha de status, criados pela IA para dar vida a cidades e eventos. Não vão para o Modo Creator.</p><div class="row"><button class="btn pri" data-act="apoioNew" style="width:100%">➕ Novo NPC de apoio</button></div>`
   +(AP.map(apoioCard).join('')||'<p class="mut">Nenhum NPC de apoio ainda. A IA cria quando a cena pede gente comum.</p>');
  return h;
}
function apoioCard(n){
  return `<div class="card"><div class="nh">${avatar(n.retrato,n.nome)}<div><b>${esc(n.nome)}</b> ${n.presente_na_cena?'<span class="tag">presente</span>':'<span class="tag lk">fora de cena</span>'} <span class="tag lk">apoio</span><div class="mut">${esc(n.papel)}</div></div></div>${esc(n.descricao_pt||n.personalidade||'—')}${n.falas?'<br><span class="mut">“'+esc(n.falas.split('\n')[0])+'”</span>':''}<div class="row"><button class="btn sm" data-act="npcEdit" data-id="${esc(n.id)}">✏️ Editar</button><button class="btn sm" data-act="apoioPromo" data-id="${esc(n.id)}">⬆️ Promover ao elenco</button><button class="btn sm" data-act="npcDel" data-id="${esc(n.id)}">🗑️ Excluir</button></div></div>`;
}
const A46={
  bestF:b=>{UI.bestF=b.dataset.f;renderChar()},
  apoioNew:()=>abrirDraft({type:'npc',novo:true,data:normalizeNpc({id:uid(),nome:'Novo apoio',papel:'Civil',cat:'apoio',presente_na_cena:false})}),
  apoioPromo:b=>{const n=G.npcs.find(x=>x.id===b.dataset.id);if(!n)return;n.cat='neutro';n.ver=(n.ver||1)+1;emSnaps(x=>upsert(x.npcs,n,'id'));save(true);refreshChar();toast(n.nome+' agora é do elenco (edite para criar a ficha)')},
  bestVer:()=>{openSheet('char');goTab('best')},
  bestNew:()=>abrirDraft({type:'npc',novo:true,data:normalizeNpc({id:uid(),nome:'Novo inimigo',papel:'Inimigo',cat:'inimigo',presente_na_cena:false})}),
  bestGen:async b=>{
    const n=G.npcs.find(x=>x.id===b.dataset.id);if(!n)return;
    if(n.fichaGerada&&!(await uiConfirm(`Regerar a ficha de "${n.nome}"? Atributos, habilidades, ataques e saque serão substituídos.`,'Regerar')))return;
    toast('Gerando ficha…');
    try{await gerarFichaUm(n,null,true);save(true);emSnaps(s=>upsert(s.npcs,n,'id'));refreshChar();toast('Ficha pronta')}catch(e){uiAlert('Não foi possível gerar a ficha: '+(e.message||e))}
  },
  bestLoot:async b=>{
    const n=G.npcs.find(x=>x.id===b.dataset.id),l=n&&n.loot[+b.dataset.i];if(!l||l.pego)return;
    if(!(await uiConfirm(`Pegar "${l.nome}" de ${n.nome}? O item vai para a mochila de ${G.char.nome||'seu personagem'} (sem equipar).`,'Pegar')))return;
    const it=normalizeItem({nome:l.nome,descricao:l.descricao});if(!it)return;it.id=uid();it.equipado=false;
    if(!G.char.inventario.some(x=>norm(x.nome)===norm(it.nome)))G.char.inventario.push(it);
    l.pego=true;fichaLog(n,'Saque pego: '+l.nome);fichaLog(G.char,'Pegou saque: '+l.nome);save(true);refreshChar();toast('Item na mochila')
  }
};
Object.assign(A,A46);
/* ================= V4.7 · CÓDICE, MISSÕES E REPUTAÇÃO ================= */
const tok=s=>Math.max(1,Math.ceil(String(s||'').length/4));
const MS_EST={andamento:['🧭','Em andamento'],concluida:['✅','Concluída'],falhou:['❌','Falhou']};
const facRotulo=r=>r<=-60?'Hostil':r<=-20?'Desconfiada':r<20?'Neutra':r<60?'Amigável':'Aliada';
function missoesContext(){
  if(G.studio.quests!=='on'||G.kind==='guide')return '';
  const at=(G.missoes||[]).filter(q=>q.estado==='andamento').slice(-6),fim=(G.missoes||[]).filter(q=>q.estado!=='andamento').slice(-5);
  return at.length||fim.length?`\n\nMISSÕES (Quest Log; só o que o mundo ofereceu — o jogador decide se segue):\n${at.map(q=>`- ${q.nome}: ${cortar(q.objetivo,120)}${q.progresso?' | progresso: '+cortar(q.progresso,100):''}`).join('\n')||'(nenhuma em andamento)'}${fim.length?'\nEncerradas: '+fim.map(q=>q.nome+' ('+MS_EST[q.estado][1].toLowerCase()+')').join('; '):''}`:'';
}
function faccoesContext(){
  if(G.studio.factions!=='on'||G.kind==='guide'||!(G.facs||[]).length)return '';
  return `\n\nREPUTAÇÃO DAS FACÇÕES (como cada grupo vê o jogador; reaja de acordo):\n${G.facs.slice(-8).map(f=>`- ${f.nome}: ${facRotulo(f.rep)} (${f.rep})${f.notas?' | '+cortar(f.notas,80):''}`).join('\n')}`;
}
function aplicarCodice(b){
  const out=[];b=b||{};
  if(G.studio.quests==='on'&&G.kind!=='guide'&&Array.isArray(b.missoes))b.missoes.slice(0,4).forEach(m=>{
    if(!m||typeof m!=='object')return;const nome=trimNome(m.nome);if(!nome)return;
    const e=norm(m.estado),est=['concluida','falhou'].includes(e)?e:'andamento';
    let q=G.missoes.find(x=>sameName(x.nome,nome));
    if(!q){
      if(G.missoes.length>=40)return;
      q={id:uid(),nome,estado:'andamento',objetivo:'',progresso:'',recompensa:'',turno:turnoAtual(),upd:Date.now(),origem:'ia',editado:false};G.missoes.push(q);
      out.push('📜 Nova missão: '+nome);
    }
    if(!q.editado||!q.objetivo)q.objetivo=String(m.objetivo||q.objetivo||'').slice(0,300);
    if(m.progresso)q.progresso=String(m.progresso).slice(0,300);
    if(m.recompensa&&!q.recompensa)q.recompensa=String(m.recompensa).slice(0,160);
    if(q.estado==='andamento'&&est!=='andamento'){q.estado=est;out.push((est==='concluida'?'✅ Missão concluída: ':'❌ Missão falhou: ')+q.nome)}
    q.upd=Date.now();
  });
  if(G.studio.factions==='on'&&G.kind!=='guide'&&Array.isArray(b.faccoes))b.faccoes.slice(0,3).forEach(f=>{
    if(!f||typeof f!=='object')return;const nome=trimNome(f.nome);if(!nome)return;
    const d=clamp(int(f.delta),-15,15);let x=G.facs.find(y=>sameName(y.nome,nome));
    if(!x){if(G.facs.length>=20)return;x={id:uid(),nome,rep:0,notas:'',upd:0,origem:'ia'};G.facs.push(x)}
    if(!d&&x.upd)return;
    x.rep=clamp(x.rep+d,-100,100);x.upd=Date.now();if(f.motivo)x.notas=String(f.motivo).slice(0,300);
    out.push(`🏳️ ${x.nome}: ${d>0?'+':''}${d} (${facRotulo(x.rep)})`);
  });
  return out;
}
function marcarCodexVisto(nomes){
  const v=G.cdxVisto=G.cdxVisto||[];
  (Array.isArray(nomes)?nomes:[]).forEach(n=>{const k=norm(n);if(k&&!v.includes(k))v.push(k)});
  if(v.length>300)G.cdxVisto=v.slice(-300);
}
const CDX_TIPOS=[['todos','Tudo'],['missao','🧭 Missões'],['conquista','🏆 Conquistas'],['lore','📖 Lore'],['faccao','🏳️ Facções'],['bestiario','🐺 Bestiário'],['regra','📜 Regras']];
function codiceEntries(){
  const ocultar=G.studio.cdxSpoiler!=='mostrar',E=[];
  const add=(tipo,nome,txt,body,o)=>E.push(Object.assign({tipo,nome,txt:String(txt||''),body,live:false,locked:false},o||{}));
  const q=G.missoes||[],f=G.facs||[],en=G.npcs.filter(n=>n.cat==='inimigo');
  // ao vivo
  const qOn=G.studio.quests==='on'||q.length;
  add('missao','Quest Log',q.map(m=>m.nome+m.objetivo+m.progresso).join(' '),qOn?questLogHTML():null,{live:true,locked:!qOn&&ocultar});
  const fOn=G.studio.factions==='on'||f.length;
  add('faccao','Faction Standing',f.map(x=>x.nome+x.notas).join(' '),fOn?facLogHTML():null,{live:true,locked:!fOn&&ocultar});
  add('bestiario','Bestiário',en.map(n=>n.nome+n.ataques+n.tatica+n.fraquezas).join(' '),en.length||G.studio.bestiary!=='off'?`<p class="hint">${en.length} inimigo(s) · ${en.filter(n=>n.derrotado).length} derrotado(s).</p><div class="row"><button class="btn sm" data-act="goBest">🐺 Abrir o Bestiário</button></div>`:null,{live:true,locked:!en.length&&ocultar});
  // estáticas
  if(String(G.studio.lore||'').trim())add('lore','Ambientação & Lore do mundo',G.studio.lore,`<div class="lit">${esc(G.studio.lore)}</div>`);
  if(String(G.studio.rules||'').trim()||String(G.studio.reminder||'').trim())add('regra','Regras de narração',G.studio.rules+' '+G.studio.reminder,`<div class="lit">${esc(G.studio.rules||'')}</div>${G.studio.reminder?`<p class="hint">🔔 Lembrete: ${esc(G.studio.reminder)}</p>`:''}`);
  (G.livro||[]).filter(e=>e.tipo!=='faccao'||true).forEach(e=>add(e.tipo==='faccao'?'faccao':'lore',e.nome,e.resumo+e.notas+e.estado,`<div class="mut">${esc(lvTipo(e.tipo)[1])}${e.rascunho?' · 🟡 rascunho':''}</div><div class="lit">${esc(e.resumo)}</div>${e.estado?`<div>Agora: ${esc(e.estado)}</div>`:''}${e.notas?`<div class="mut">${esc(e.notas)}</div>`:''}<p class="hint">Edite na aba 🧠 Memória.</p>`));
  String(G.studio.codex||'').split('\n').forEach(l=>{
    const i=l.indexOf(':');if(i<1)return;
    const ch=l.slice(0,i).split(',').map(trimNome).filter(Boolean),regra=l.slice(i+1).trim();if(!ch.length||!regra)return;
    const visto=(G.cdxVisto||[]).includes(norm(ch[0]));
    add('lore',ch[0],regra,`<div class="mut">Lido quando a cena citar: ${esc(ch.join(', '))}</div><div class="lit">${esc(regra)}</div>`,{locked:!visto&&ocultar,gatilho:ch.join(', '),pend:!visto});
  });
  (G.studio.events||[]).forEach(ev=>{
    const fired=(G.firedEvents||[]).some(x=>x.id===ev.id&&x.run===G.run);
    add('lore','Evento: '+(ev.nome||'secreto'),ev.gatilho+ev.acontece,`<div class="mut">Quando: ${esc(ev.gatilho)}</div><div class="lit">${esc(ev.acontece)}</div>`,{locked:!fired&&ocultar,pend:!fired});
  });
  if(ngCiclo()>0||(G.ciclos||[]).length){
    const N=G.ng,eco=G.studio.ngEco==='off'?'':G.studio.ngEco==='nitido'?N.eco.nitido:N.eco.vago;
    add('ciclo','Memória do protagonista',eco,eco?`<div class="lit">${esc(eco)}</div><p class="hint">Só o protagonista sente isso; os outros personagens não se lembram.</p>`:'<p class="mut">Desligada em 📖 Estúdio → NG+.</p>',{live:true});
    if((G.ciclos||[]).length)add('ciclo','Ciclos anteriores',G.ciclos.map(c=>c.final+c.caps.map(x=>x.titulo).join(' ')).join(' '),G.ciclos.map(c=>`<div class="card"><b>Ciclo ${c.n}</b> <span class="mut">· nível ${c.nivel} · ${c.dif}x · ${c.turnos} turno(s)</span>${c.final?`<div>🏁 ${esc(c.final)}</div>`:''}${c.caps.length?`<div class="mut">${c.caps.map(x=>esc(x.titulo)).join(' › ')}</div>`:''}</div>`).join(''));
    if(G.studio.ngTwists!=='off'&&(N.twists||[]).length){
      const us=N.twists.filter(t=>t.usada),mostra=!ocultar;
      add('ciclo','Viradas do ciclo (secretas)',N.twists.map(t=>t.texto).join(' '),`${(mostra?N.twists:us).map(t=>`<div class="card">🎭 ${esc(t.texto)}${t.usada?' <span class="mut">· apareceu no turno '+t.usada+'</span>':' <span class="mut">· ainda oculta</span>'}</div>`).join('')}${!mostra&&N.twists.length>us.length?`<p class="hint">${N.twists.length-us.length} ainda oculta(s).</p>`:''}`,{live:true,locked:ocultar&&!us.length});
    }
  }
  // conquistas
  (G.achievements||[]).forEach(a=>add('conquista',a.titulo,a.descricao,`<div class="lit">${esc(a.descricao)}</div>`));
  (G.studio.endings||[]).forEach(e=>{
    const ok=(G.unlockedEndings||[]).some(x=>x.id===e.id&&x.run===G.run);
    add('conquista','Final: '+(e.titulo||'?'),e.titulo+(e.descricao||''),`<div class="mut">Raridade ${esc(e.raridade||'N')}</div><div class="lit">${esc(e.descricao||'')}</div>`,{locked:!ok&&ocultar,pend:!ok});
  });
  E.forEach(e=>{e.tokens=tok(e.nome+' '+e.txt)});
  return E;
}
function questLogHTML(){
  const q=G.missoes||[];
  return (G.studio.quests!=='on'?'<p class="hint">As missões automáticas estão desligadas (📖 Estúdio → Missões). Você ainda pode registrar à mão.</p>':'')
   +(q.map(m=>det('ms-'+m.id,`${MS_EST[m.estado][0]} ${esc(m.nome)} <span class="mut">${MS_EST[m.estado][1]}</span>`,
     `<label>Nome</label><input data-msf="nome" data-mid="${esc(m.id)}" value="${esc(m.nome)}"><label>Estado</label><select data-msf="estado" data-mid="${esc(m.id)}">${Object.keys(MS_EST).map(k=>`<option value="${k}" ${m.estado===k?'selected':''}>${MS_EST[k][1]}</option>`).join('')}</select><label>Objetivo</label><textarea data-msf="objetivo" data-mid="${esc(m.id)}">${esc(m.objetivo)}</textarea><label>Progresso</label><textarea data-msf="progresso" data-mid="${esc(m.id)}">${esc(m.progresso)}</textarea><label>Recompensa (só texto; nada é aplicado sozinho)</label><input data-msf="recompensa" data-mid="${esc(m.id)}" value="${esc(m.recompensa)}"><div class="row"><button class="btn sm" data-act="mDel" data-id="${esc(m.id)}">🗑️ Excluir</button></div>`)).join('')||'<p class="mut">Nenhuma missão registrada.</p>')
   +`<div class="row"><button class="btn sm" data-act="mNew">➕ Nova missão</button></div>`;
}
function facLogHTML(){
  const f=G.facs||[];
  return (G.studio.factions!=='on'?'<p class="hint">A reputação automática está desligada (📖 Estúdio → Reputação de facções). Você ainda pode registrar à mão.</p>':'')
   +(f.map(x=>`<div class="card"><b>${esc(x.nome)}</b> <span class="tag">${facRotulo(x.rep)} · ${x.rep}</span><div class="aff"><i style="width:${(x.rep+100)/2}%"></i></div>${x.notas?`<div class="mut">${esc(x.notas)}</div>`:''}`
     +det('fc-'+x.id,'Editar',`<label>Nome</label><input data-fcf="nome" data-fid="${esc(x.id)}" value="${esc(x.nome)}"><label>Reputação (-100 a 100)</label><input type="number" inputmode="numeric" data-fcf="rep" data-fid="${esc(x.id)}" value="${x.rep}"><label>Notas</label><textarea data-fcf="notas" data-fid="${esc(x.id)}">${esc(x.notas)}</textarea><div class="row"><button class="btn sm" data-act="fDel" data-id="${esc(x.id)}">🗑️ Excluir</button></div>`)+`</div>`).join('')||'<p class="mut">Nenhuma facção registrada.</p>')
   +`<div class="row"><button class="btn sm" data-act="fNew">➕ Nova facção</button></div>`;
}
function codiceHTML(){
  const E=codiceEntries(),f=UI.cdxF||'todos',qr=norm(UI.cdxQ||'');
  const desc=E.filter(e=>!e.locked&&!e.pend).length;
  const L=E.filter(e=>(f==='todos'||e.tipo===f)&&(!qr||e.locked===false&&norm(e.nome+' '+e.txt).includes(qr)));
  const rank=e=>e.locked?3:e.live?0:e.tipo==='conquista'?2:1;
  L.sort((a,b)=>rank(a)-rank(b));
  const ch=CDX_TIPOS.map(([k,l])=>`<button class="btn sm ${f===k?'pri':''}" data-act="cdxF" data-f="${k}">${l}</button>`).join('');
  return loteCodiceHTML()+`<p class="hint">📚 ${desc}/${E.length} descobertas${G.studio.cdxSpoiler==='mostrar'?' (spoilers visíveis)':''} · tokens são estimativas do que a entrada ocuparia no contexto.</p><input class="cdxq" data-cdxq placeholder="🔎 Buscar no Códice" value="${esc(UI.cdxQ||'')}"><div class="row">${ch}</div>`
   +(L.map(e=>e.locked?`<div class="card lockd">🔒 <b>???</b></div>`:`<div class="cdxe">${det('cx-'+norm(e.tipo+e.nome),`${e.live?'<span class="tag live">AO VIVO</span> ':''}<b>${esc(e.nome)}</b> <span class="mut">${e.tokens} tokens${e.pend?' · não descoberto':''}</span>`,e.body||'<p class="mut">Ainda sem registros.</p>')}</div>`).join('')||'<p class="mut">Nada por aqui.</p>');
}
const A47={
  cdxF:b=>{UI.cdxF=b.dataset.f;renderChar()},
  goBest:()=>goTab('best'),
  mNew:()=>{const q={id:uid(),nome:'Nova missão',estado:'andamento',objetivo:'',progresso:'',recompensa:'',turno:turnoAtual(),upd:Date.now(),origem:'manual',editado:true};G.missoes.push(q);espNovo('missoes',q);UI.det['ms-'+q.id]=true;save(true);renderChar()},
  fNew:()=>{const f={id:uid(),nome:'Nova facção',rep:0,notas:'',upd:Date.now(),origem:'manual'};G.facs.push(f);espNovo('facs',f);UI.det['fc-'+f.id]=true;save(true);renderChar()},
  mDel:async b=>{const q=G.missoes.find(x=>x.id===b.dataset.id);if(!q||!(await uiConfirm(`Excluir a missão "${q.nome}"?`,'Excluir')))return;G.missoes=G.missoes.filter(x=>x!==q);espFora('missoes',q.id);save(true);renderChar()},
  fDel:async b=>{const f=G.facs.find(x=>x.id===b.dataset.id);if(!f||!(await uiConfirm(`Excluir a facção "${f.nome}"?`,'Excluir')))return;G.facs=G.facs.filter(x=>x!==f);espFora('facs',f.id);save(true);renderChar()}
};
Object.assign(A,A47);
/* ================= V4.8 · PARTIDAS E CÓDICE MESTRE ================= */
const MODO_NOME={livre:'Narração Livre',rpg:'Narração com RPG',dnd:'RPG Dirigido (D&D)'};
const grupoDe=id=>(IDX.meta[id]||{}).grupo||id;
const pnDe=id=>[1,2,3].includes(parseInt((IDX.meta[id]||{}).pn))?parseInt(IDX.meta[id].pn):1;
const partidasDe=gid=>IDX.order.filter(i=>grupoDe(i)===gid).sort((a,b)=>pnDe(a)-pnDe(b)||IDX.order.indexOf(a)-IDX.order.indexOf(b));
const pnTag=id=>partidasDe(grupoDe(id)).length>1||(IDX.meta[id]||{}).grupo?String(pnDe(id)).padStart(2,'0')+' · ':'';
function ordemGrupos(){
  const gs=[...new Set(IDX.order.map(grupoDe))];
  const up=gid=>Math.max(...partidasDe(gid).map(i=>(IDX.meta[i]||{}).upd||0));
  return gs.sort((a,b)=>up(b)-up(a)).flatMap(partidasDe);
}
function detalheLinha(id){
  const m=IDX.meta[id]||{};if(m.empty)return 'rascunho · ainda sem partida';
  const r=m.res||(m.res=resumoDe(gameOf(id)));
  const prog=r.chap&&r.caps?`${r.caps} cap.`:`${r.turnos} turno(s)`;
  return [r.unif?'🌐 Unificado':null,MODO_NOME[r.modo]||'—',r.modo==='livre'?null:r.dif+'x',r.ng>0?'NG+'+r.ng:null,prog].filter(Boolean).join(' · ');
}
function rodapeGrupo(id){
  const gid=grupoDe(id),P=partidasDe(gid);if(P[P.length-1]!==id)return '';
  const ok=P.some(i=>!(IDX.meta[i]||{}).empty);
  return `<div class="row grprow">${P.length<3&&ok?`<button class="btn sm" data-act="novaPartida" data-id="${esc(id)}">➕ Nova partida (${P.length}/3)</button>`:''}${P.length>1?`<button class="btn sm" data-act="mestre" data-id="${esc(id)}">📚 Códice Mestre</button>${P.length<3?`<button class="btn sm" data-act="unificar" data-id="${esc(id)}">🌐 Mundo Unificado</button>`:''}`:''}</div>`;
}
const escolhaOk=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
function copiarMundo(src,o){
  const g=newGame('story'),s=src.studio,d=g.studio;
  ['lore','plot','premise','scene1','codex','rules','reminder','statRules','endMode','suggest','autoDraft','chapters','temp','tempPerfil','bestiary','quests','factions','cdxSpoiler','ngEco','ngTwists','reality'].forEach(k=>{if(s[k]!==undefined)d[k]=s[k]});
  ['events','attrs','endings','intros'].forEach(k=>d[k]=clone(s[k]||[]));
  d.refs=[];d.mode=o.mode;d.difficulty=o.dif;d.agency=o.agency;
  g.livro=(src.livro||[]).filter(e=>e.origem==='manual'&&!e.rascunho).map(e=>Object.assign(clone(e),{id:uid()}));
  g.npcs=(src.npcs||[]).filter(n=>n.manual||n.essencia).map(n=>{const x=normalizeNpc(Object.assign(clone(n),{id:uid(),presente_na_cena:false,travado:false,afinidade:0,derrotado:0,ver:1,hist:[],rascunho:false})),t=calcularStatusTotais(x);x.hp=t.hp_max;x.mp=t.mp_max;return x});
  return g;
}
/* V4.13.0: com qual personagem a nova partida começa (sempre nível 1). null = cancelou */
async function escolherPersonagemPartida(P){
  const daqui=[];
  P.forEach(id=>{const g=gameOf(id),n=String(g.char.nome||'').trim();if(n)daqui.push({g,rot:`${n} (partida ${String(pnDe(id)).padStart(2,'0')}) · nível 1`})});
  const salvos=cofreLer();
  if(!daqui.length&&!salvos.length)return {};
  const ops=daqui.map(x=>x.rot);
  if(salvos.length)ops.push('🎭 Um dos Meus Personagens');
  ops.push('Criar um do zero','Cancelar');
  const i=await uiChoice('Com qual personagem começar a nova partida?',ops);
  if(!escolhaOk(i,ops.length-1))return null;
  if(i===ops.length-2)return {};
  if(i<daqui.length){
    const g=daqui[i].g,c=fichaNivel1(montarRascunho(g),g.char,g.char.nome);
    c.retrato=g.char.retrato;c.cofre='partida';return {char:c};
  }
  const k=await uiChoice('Qual personagem salvo?',[...salvos.map(p=>(p.char.nome||'Sem nome')+(p.char.classe?' · '+p.char.classe:'')),'Cancelar']);
  if(!escolhaOk(k,salvos.length))return null;
  const c=cofreChar(salvos[k].char);c.cofre=salvos[k].id;return {char:c};
}
async function novaPartida(sid){
  if(busyGuard())return;
  const m=IDX.meta[sid];if(!m)return;
  const gid=grupoDe(sid),P=partidasDe(gid);
  if(P.length>=3){uiAlert('Cada história tem no máximo 3 partidas. Exclua uma para criar outra.');return}
  save(true);
  let src=sid;
  if(P.length>1){const i=await uiChoice('Copiar o mundo de qual partida?',[...P.map(id=>pnTag(id)+tituloLista(id)),'Cancelar']);if(!escolhaOk(i,P.length))return;src=P[i]}
  const mi=await uiChoice('Modo de jogo da nova partida:',['1 · Narração Livre','2 · Narração com Sistema de RPG','3 · RPG Dirigido Estilo D&D','Cancelar']);if(!escolhaOk(mi,3))return;
  const mode=['livre','rpg','dnd'][mi];let dif='1.0';
  if(mode!=='livre'){const ks=Object.keys(DIFS),di=await uiChoice('Dificuldade da nova partida:',[...ks.map(k=>k+'x · '+DIFS[k][0]),'Cancelar']);if(!escolhaOk(di,ks.length))return;dif=ks[di]}
  const ag=await uiChoice('Agência do Protagonista:',['Controle estrito (a IA nunca age por você)','Expansão guiada','Cancelar']);if(!escolhaOk(ag,2))return;
  const esc_=await escolherPersonagemPartida(P);if(!esc_)return;
  const g=copiarMundo(gameOf(src),{mode,dif,agency:ag?'cinema':'estrito'});
  P.forEach(i=>{const mm=IDX.meta[i];if(!mm.grupo)mm.grupo=gid;if(!mm.pn)mm.pn=1});
  const usados=P.map(pnDe),pn=[1,2,3].find(x=>!usados.includes(x))||P.length+1,id=uid();
  if(esc_.char){g.char=esc_.char;g.char.retrato=await copiarImagem(g.char.retrato,id,true);g.ini=normIni({kit:capturarKit(g.char)})}
  try{localStorage.setItem(LS_S+id,JSON.stringify(g))}catch(e){uiAlert('Sem espaço no aparelho para criar outra partida. Exporte um backup e exclua algo antes.');return}
  IDX.order.push(id);IDX.meta[id]={title:IDX.meta[src].title,upd:Date.now(),empty:true,grupo:gid,pn};
  IDX.active=id;G=g;persistIdx();closeSheet('list');afterSwitch();openSheet('studio');
  toast('Partida '+String(pn).padStart(2,'0')+' criada: publique a Cena 1 no Estúdio');
}
function resumoDe(g){
  const s=g.studio||{};
  return {modo:s.mode||'livre',dif:normDif(s.difficulty),ng:parseInt((g.ng||{}).ciclo)||0,unif:!!g.unif,caps:(g.caps||[]).length,turnos:(g.msgs||[]).filter(m=>m.role==='user').length,chap:s.chapters!=='off'};
}
/* ---- Códice Mestre: agrega as partidas de uma mesma história (sem IA) ---- */
function mestreDados(gid){
  const P=partidasDe(gid).filter(i=>!(IDX.meta[i]||{}).empty||gameOf(i).msgs.length);
  const D=P.map(id=>({id,pn:pnDe(id),m:IDX.meta[id],g:gameOf(id)}));
  const sec={lore:new Map(),npc:new Map(),faccao:new Map(),missao:new Map(),bestiario:new Map(),final:new Map()};
  const put=(t,nome,pn,txt,sig)=>{const k=norm(nome);if(!k)return;const M=sec[t];if(!M.has(k))M.set(k,{nome,itens:[]});const e=M.get(k);if(!e.itens.some(x=>x.pn===pn))e.itens.push({pn,txt:String(txt||'').slice(0,200),sig:String(sig===undefined?txt:sig)})};
  D.forEach(({pn,g})=>{
    const s=g.studio||{};
    if(String(s.lore||'').trim())put('lore','Ambientação do mundo',pn,cortar(s.lore,160),norm(s.lore).slice(0,80));
    (g.livro||[]).forEach(e=>put('lore',e.nome,pn,[e.resumo,e.estado].filter(Boolean).join(' · ')||'—',norm((e.estado||'')+(e.resumo||''))));
    String(s.codex||'').split('\n').forEach(l=>{const i=l.indexOf(':');if(i<1)return;const nm=trimNome(l.slice(0,i).split(',')[0]);put('lore',nm,pn,l.slice(i+1).trim(),norm(l.slice(i+1)))});
    (g.npcs||[]).filter(ehElenco).forEach(n=>{const b=n.afinidade<=-20?'hostil':n.afinidade>=20?'amistoso':'neutro';put('npc',n.nome,pn,`${n.papel||'—'} · afinidade ${n.afinidade}${n.estado_emocional?' · '+n.estado_emocional:''}`,norm(n.papel)+'|'+b)});
    (g.facs||[]).forEach(f=>put('faccao',f.nome,pn,`${facRotulo(f.rep)} (${f.rep})`,facRotulo(f.rep)));
    (g.missoes||[]).forEach(q=>put('missao',q.nome,pn,`${MS_EST[q.estado][1]}${q.objetivo?' · '+cortar(q.objetivo,80):''}`,q.estado));
    const gr=new Map();(g.npcs||[]).filter(n=>n.cat==='inimigo').forEach(n=>{const k=baseEspecie(n.especie||n.nome),e=gr.get(k)||{nome:n.especie||n.nome,q:0,d:0};e.q++;if(n.derrotado)e.d++;gr.set(k,e)});
    gr.forEach(e=>put('bestiario',e.nome,pn,`${e.q} indivíduo(s), ${e.d} derrotado(s)`,e.d>=e.q?'extinto':'vivo'));
    (g.unlockedEndings||[]).forEach(e=>put('final',e.titulo,pn,'alcançado'+(e.run?' (ciclo '+e.run+')':''),'ok'));
    (g.achievements||[]).forEach(a=>put('final','🏆 '+a.titulo,pn,a.descricao||'conquistado','ok'));
  });
  const out={};
  Object.keys(sec).forEach(t=>{
    out[t]=[...sec[t].values()].map(e=>({nome:e.nome,itens:e.itens.sort((a,b)=>a.pn-b.pn),conflito:e.itens.length>1&&new Set(e.itens.map(x=>x.sig)).size>1,multi:e.itens.length>1}))
      .sort((a,b)=>(b.conflito-a.conflito)||(b.multi-a.multi)||a.nome.localeCompare(b.nome));
  });
  return {partidas:D,secoes:out};
}
const MESTRE_TIPOS=[['lore','📖 Lore'],['npc','👥 NPCs'],['faccao','🏳️ Facções'],['missao','🧭 Missões'],['bestiario','🐺 Bestiário'],['final','🏁 Finais e conquistas']];
function mestreColuna(p){
  const g=p.g,r=resumoDe(g),c=g.char||{},caps=(g.caps||[]).slice(-3).map(x=>x.titulo).join(' › ');
  const lista=(a,f)=>a.length?a.slice(0,5).map(f).join(', ')+(a.length>5?'…':''):'—';
  return `<div class="mcol card"><b>${String(p.pn).padStart(2,'0')} · ${esc(p.m.title)}</b><div class="mut">${esc(detalheLinha(p.id))}</div>`
   +`<div>🧍 ${esc(c.nome||'—')} · Nv ${c.nivel||1}</div><div>📍 ${esc(g.local||'—')}</div><div>📚 ${esc(caps||'—')}</div>`
   +`<div>🏁 ${esc(lista(g.unlockedEndings||[],e=>e.titulo))}</div><div>🏆 ${(g.achievements||[]).length} conquista(s)</div>`
   +`<div>👥 ${esc(lista((g.npcs||[]).filter(ehElenco),n=>n.nome))}</div><div>🏳️ ${esc(lista(g.facs||[],f=>f.nome+' ('+facRotulo(f.rep)+')'))}</div>`
   +`<div>🧭 ${(g.missoes||[]).filter(q=>q.estado==='andamento').length} em andamento</div><div>🐺 ${(g.npcs||[]).filter(n=>n.cat==='inimigo').length} inimigo(s)</div></div>`;
}
function renderMestre(){
  const gid=UI.mestreG||grupoDe(IDX.active),d=mestreDados(gid),c=$('#mestrebody');if(!c)return;
  const f=UI.mestreF||'npc',L=(d.secoes[f]||[]);
  c.innerHTML=`<p class="hint">Visão só de leitura das partidas desta história. Cada partida continua com o seu próprio mundo; aqui você compara o que cada uma tem.</p>`
   +`<div class="mcols">${d.partidas.map(mestreColuna).join('')||'<p class="mut">Nenhuma partida iniciada ainda.</p>'}</div>`
   +`<div class="row">${MESTRE_TIPOS.map(([k,l])=>`<button class="btn sm ${f===k?'pri':''}" data-act="mestreF" data-f="${k}">${l} (${(d.secoes[k]||[]).length})</button>`).join('')}</div>`
   +(L.map(e=>`<div class="card mrow"><b>${esc(e.nome)}</b> ${e.conflito?'<span class="tag lk">⚠️ variantes</span>':e.multi?'<span class="tag">igual</span>':'<span class="tag lk">só em '+String(e.itens[0].pn).padStart(2,'0')+'</span>'}${e.itens.map(x=>`<div class="mut"><b>${String(x.pn).padStart(2,'0')}</b> ${esc(x.txt)}</div>`).join('')}</div>`).join('')||'<p class="mut">Nada registrado nesta categoria.</p>');
}
const A48={
  novaPartida:b=>novaPartida(b.dataset.id),
  mestre:b=>{UI.mestreG=grupoDe(b.dataset.id);openSheet('mestre')},
  mestreF:b=>{UI.mestreF=b.dataset.f;renderMestre()}
};
Object.assign(A,A48);
/* ================= V4.9 · NG+ (MODO VIDEOGAME) ================= */
const NG_DIFS=['1.0','1.5','2.5','4.0'];
const NG_CATS=[['alianca','aliança invertida: um grupo ou facção que era inimigo pode virar aliado em potencial (ou o contrário)'],['papel','NPC com papel trocado: um aliado do ciclo anterior agora é rival, ou um vilão ganha um motivo comovente'],['segredo','segredo antecipado: uma verdade que só aparecia no fim é revelada cedo, por outra fonte'],['evento','evento deslocado: um acontecimento marcante ocorre em outro lugar ou momento'],['ameaca','ameaça nova: um perigo que não existia no ciclo anterior'],['lore','revelação de lore: um detalhe do mundo muda o significado do que o protagonista achava saber'],['oculto','aliado oculto: alguém inesperado se mostra disposto a ajudar'],['dilema','dilema moral: uma escolha sem resposta certa que testa o que o protagonista aprendeu']];
const ngCiclo=()=>(G.ng&&G.ng.ciclo)||0;
const ngXpMult=()=>1+0.5*ngCiclo();
const ngBloqueiaDif=v=>ngCiclo()>0&&Number(normDif(v))<Number(G.ng.difMin);
function ngElegivel(){
  const s=G.studio;
  return G.kind==='story'&&!!G.msgs.length&&s.endMode!=='sandbox'&&(s.endings||[]).some(e=>e.titulo.trim()&&e.condicao.trim())&&(G.unlockedEndings||[]).some(x=>x.run===G.run);
}
function ngMotivo(){
  const s=G.studio;
  if(G.kind!=='story')return 'O NG+ só existe em histórias.';
  if(s.endMode==='sandbox')return 'O NG+ é só para histórias com final. O Sandbox Livre é um ciclo infinito até você decidir encerrar: troque o Modo de Finalização para "História com Fim" e cadastre finais.';
  if(!(s.endings||[]).some(e=>e.titulo.trim()&&e.condicao.trim()))return 'Cadastre ao menos um final (Estúdio → Finais) para liberar o NG+.';
  return 'Alcance um final neste ciclo para liberar o NG+.';
}
function ngContext(){
  const N=G.ng;if(!N||!N.ciclo||G.kind==='guide')return '';
  const e=G.studio.ngEco==='off'?'':G.studio.ngEco==='nitido'?N.eco.nitido:N.eco.vago;
  return `\n\nNG+ (ciclo ${N.ciclo}) — esta é a MESMA história jogada de novo: mesma estrutura de mundo (lore, Keyword Book, eventos e finais), ameaças mais fortes (dificuldade ${normDif(G.studio.difficulty)}x; o app já concede bônus de XP, não compense) e personagem evoluído. As relações com NPCs e facções recomeçaram e devem surgir de forma ORGÂNICA, a partir das ações do jogador neste ciclo; podem ser diferentes das do ciclo anterior. Não repita cenas idênticas: varie os detalhes.${e?`\nMEMÓRIA DO PROTAGONISTA (feitiço do tempo; só ele sente): ${e}\nOs outros personagens NÃO se lembram de nada, salvo se uma virada secreta disser o contrário. Use isso só como atmosfera (déjà-vu, intuição); NUNCA decida o que o jogador sente, diz ou faz por causa disso.`:''}`;
}
function ngViradasPrompt(){
  const N=G.ng;if(!N||!N.ciclo||G.studio.ngTwists==='off'||G.kind==='guide')return '';
  const L=N.twists.filter(t=>!t.usada);if(!L.length)return '';
  return `\n\nVIRADAS SECRETAS DO CICLO (só você sabe; o jogador não pode saber que existem):\n${L.map(t=>`- id "${t.id}" | ${t.texto} | quando: ${t.gatilho||'quando fizer sentido na história'}`).join('\n')}\nAcrescente ao JSON a chave "viradas_usadas": lista com o id da virada que você introduziu NESTE turno (incorporada ao "resultado"), ou []. Regras: no máximo UMA por turno; só quando o "quando" fizer sentido; introduza de forma orgânica e pontual, sem anunciar que é uma mudança; nunca antecipe o que ainda não chegou ao momento; nunca decida falas ou ações do jogador. Se pedir um teste, use [].`;
}
function aplicarViradas(b){
  const N=G.ng;if(!N||!N.ciclo||!b||!Array.isArray(b.viradas_usadas))return 0;
  let k=0;b.viradas_usadas.slice(0,1).forEach(id=>{const t=N.twists.find(x=>x.id===String(id)&&!x.usada);if(t){t.usada=turnoAtual()||1;k++}});
  return k;
}
const ngNotaBest=()=>ngCiclo()>0?`\nNG+${ngCiclo()}: campanha repetida em dificuldade elevada; crie ameaças mais fortes e táticas mais afiadas que as do ciclo anterior (nível até o do jogador +4).`:'';
function capturarIni(){return normIni({af:Object.fromEntries(G.npcs.map(n=>[n.id,n.afinidade])),pres:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.id),local:G.local})}
function iniDe(){
  const I=G.ini||normIni(null);
  if(Object.keys(I.af).length||I.pres.length||I.local)return I;
  const m=G.msgs.find(x=>x.scene1),nomes=(m&&m.presentes)||[];
  return {af:{},pres:G.npcs.filter(n=>nomes.some(x=>sameName(x,n.nome))).map(n=>n.id),local:''};
}
/* recomeço comum (Publicar de novo): limpa o que as versões 4.4–4.7 acumulam no ciclo */
function recomecoLimpo(){
  G.caps=[];G.facts=[];G.focoVisto=[];G.temp=normTemp(null);G.cdxVisto=[];
  G.missoes=(G.missoes||[]).filter(q=>q.origem==='manual');
  G.facs=(G.facs||[]).filter(f=>f.origem==='manual').map(f=>Object.assign(f,{rep:0,notas:''}));
  G.livro=(G.livro||[]).filter(e=>e.origem==='manual');
  G.ng=normNg(null);G.ciclos=[];
}
function ngEscalarInimigos(ciclo){
  G.npcs.filter(n=>n.cat==='inimigo').forEach(n=>{
    n.nivel=Math.min(99,n.nivel+2);ATRS.forEach(k=>n.atributos_base[k]=Math.min(30,n.atributos_base[k]+1));
    n.hp_max=Math.max(1,Math.round(n.hp_max*1.35));n.mp_max=Math.round(n.mp_max*1.2);
    n.derrotado=0;n.presente_na_cena=false;n.stats={};(n.loot||[]).forEach(l=>{l.pego=false});
    const t=calcularStatusTotais(n);n.hp=t.hp_max;n.mp=t.mp_max;
    fichaLog(n,'Escalado para NG+'+ciclo);
  });
}
async function ngArquiteto(prox,fim,cats){
  const s=G.studio,tw=s.ngTwists!=='off';
  const sys=`Você é o ARQUITETO DE CICLO de um RPG narrativo. O jogador terminou uma campanha e começa o NG+ (a mesma história, de novo, com o personagem evoluído). Crie:
1) A MEMÓRIA do protagonista (feitiço do tempo: só ele lembra) em duas versões: "eco_nitido" (lembranças concretas e específicas do ciclo anterior, até 500 caracteres) e "eco_vago" (só intuições, déjà-vu e sonhos, sem fatos concretos, até 250 caracteres). Escreva em terceira pessoa neutra, sem decidir o que o protagonista faz.
2) ${tw?`VIRADAS SECRETAS: uma por categoria indicada. São mudanças pontuais e surpreendentes que alteram nuances sem destruir a estrutura do mundo (lore, facções, NPCs e finais continuam existindo). Cada uma tem "tipo" (a chave da categoria), "texto" (o que muda, até 220 caracteres) e "gatilho" (quando surge, ex.: "quando o jogador visitar o porto", "a partir do segundo capítulo"; até 120 caracteres).`:'NÃO crie viradas: "viradas" deve ser [].'}
Regras: coerência com a ambientação; nunca decida falas, ações ou sentimentos do protagonista; não use nomes de obras protegidas; personagens são adultos.
Responda SOMENTE JSON puro: {"eco_nitido":"","eco_vago":"","viradas":[{"tipo":"","texto":"","gatilho":""}]}`;
  const caps=(G.caps||[]).slice(-12).map(c=>`${c.n}. ${c.titulo}: ${c.curto||''}`).join('\n');
  const user=`AMBIENTAÇÃO: ${cortar(s.lore,1200)||'(livre)'}\nENREDO: ${cortar(s.plot,500)||'—'}\nPREMISSA: ${cortar(s.premise,400)||'—'}\nCICLO QUE COMEÇA: NG+${prox}\nFINAL ALCANÇADO: ${fim?fim.titulo+' — '+cortar(fim.epilogo,300):'—'}\nCRÔNICA DO CICLO ANTERIOR:\n${caps||cortar(G.summary,700)||'—'}\nNPCs: ${G.npcs.filter(n=>n.cat!=='inimigo').slice(0,10).map(n=>`${n.nome} (${n.papel||'—'}, afinidade ${n.afinidade})`).join('; ')||'—'}\nFACÇÕES: ${(G.facs||[]).map(f=>f.nome+' '+f.rep).join('; ')||'—'}\n${tw?'CATEGORIAS DAS VIRADAS (uma virada para cada):\n'+cats.map(([k,d])=>`- ${k}: ${d}`).join('\n'):''}`;
  const j=await geminiJson({parts:[{text:user}],system:sys,temp:0.95,think:0});
  if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('Resposta inválida do Arquiteto de Ciclo.');
  return j;
}
async function iniciarNG(){
  if(busyGuard())return;
  if(!ngElegivel()){uiAlert(ngMotivo());return}
  const prox=ngCiclo()+1,i=NG_DIFS.indexOf(normDif(G.studio.difficulty)),nd=NG_DIFS[Math.min(NG_DIFS.length-1,i+1)];
  if(!(await uiConfirm(`Iniciar o NG+${prox}? A história recomeça do início com uma nova Cena 1.\n\nCONTINUA: mundo, lore, Keyword Book, Códice, finais, conquistas e o personagem (nível, XP, atributos, itens e habilidades; HP e MP voltam ao máximo).\n\nRECOMEÇA: a conversa, as relações com NPCs e facções (elas vão surgir de novo, organicamente) e as missões criadas pela IA. A crônica do ciclo fica guardada no Códice.\n\nMUDA: a dificuldade sobe para ${nd}x e não poderá mais baixar, os inimigos voltam mais fortes e a XP rende mais${G.studio.ngTwists!=='off'?'. A IA também prepara, em segredo, algumas mudanças pontuais na história':''}.\n\nExporte um backup antes se quiser guardar o ciclo atual.`,'Iniciar NG+')))return;
  const backup=clone(G);UI.run=true;fecharCarta();
  try{
    setBusy('⭐ Preparando o NG+…');
    const fim=(G.unlockedEndings||[]).filter(x=>x.run===G.run).pop()||null;
    const arq={n:ngCiclo()+1,nivel:G.char.nivel,final:fim?fim.titulo:'',turnos:turnoAtual(),dif:normDif(G.studio.difficulty),caps:(G.caps||[]).map(c=>({n:c.n,titulo:c.titulo,curto:c.curto})),ts:Date.now()};
    const cats=[...NG_CATS].sort(()=>Math.random()-0.5).slice(0,3+(Math.random()<0.5?1:0));
    let ia=null;
    if(G.studio.ngEco!=='off'||G.studio.ngTwists!=='off'){try{ia=await ngArquiteto(prox,fim,cats)}catch(e){console.warn('NG+:',e.message)}}
    const I=iniDe(),N=G.ng;
    G.ciclos=normCiclos([...(G.ciclos||[]),arq]);
    N.ciclo=prox;N.difMin=nd;G.studio.difficulty=nd;
    N.twists=G.studio.ngTwists==='off'||!ia?[]:normNg({twists:(Array.isArray(ia.viradas)?ia.viradas:[]).slice(0,4).map(t=>t&&typeof t==='object'?{tipo:t.tipo,texto:t.texto,gatilho:t.gatilho,usada:0}:null)}).twists;
    N.eco=normNg({eco:{nitido:ia&&ia.eco_nitido,vago:ia&&ia.eco_vago}}).eco;
    if(!N.eco.nitido)N.eco.nitido=(`No ciclo anterior você ${fim?'alcançou o final "'+fim.titulo+'"':'chegou ao fim da jornada'}.${arq.caps.length?' Capítulos: '+arq.caps.slice(-5).map(x=>x.titulo).join('; ')+'.':''}`).slice(0,600);
    if(!N.eco.vago)N.eco.vago='Uma sensação persistente de déjà-vu, como se você já tivesse vivido tudo isto antes.';
    G.run=(G.run||0)+1;G.arcEnded=null;G.firedEvents=[];G.attrValues={};G.pending=null;G.studio.endMode='campaign';
    G.summary='';G.sumN=0;G.caps=[];G.facts=[];G.focoVisto=[];G.temp=normTemp(null);G.hud=null;
    G.missoes=(G.missoes||[]).filter(q=>q.origem==='manual');
    G.facs.forEach(f=>{f.rep=0;f.notas='';f.upd=0});
    (G.livro||[]).forEach(e=>{if(e.origem!=='manual')e.estado=''});
    G.npcs.forEach(n=>{
      if(n.cat==='inimigo'||n.cat==='apoio')return;
      n.afinidade=clamp(int(I.af[n.id]),-100,100);n.estado_emocional='';n.presente_na_cena=I.pres.includes(n.id);n.stats={};
      const t=calcularStatusTotais(n);n.hp=t.hp_max;n.mp=t.mp_max;
    });
    ngEscalarInimigos(prox);
    G.local=I.local||'';
    const c=G.char,t=calcularStatusTotais(c);c.hp=t.hp_max;c.mp=t.mp_max;c.stats={};
    setBusy('📜 Narrador escrevendo a nova Cena 1…');
    const txt=await writeScene1();
    G.msgs=[{id:uid(),role:'ai',text:txt,scene1:true,presentes:G.npcs.filter(n=>n.presente_na_cena).map(n=>n.nome)}];anunciarNovaMsg(G.msgs[0]);
    UI.err=null;UI.show=20;save(true);
    toast(`⭐ NG+${prox} iniciado · dificuldade ${nd}x`);return true;
  }catch(e){G=backup;await uiAlert('Falha ao iniciar o NG+: '+(e.message||e));return false}
  finally{UI.run=false;setBusy('');renderAll();fillStudio()}
}
function renderNgBox(){
  const b=$('#ngbox');if(!b)return;
  const ok=ngElegivel(),c=ngCiclo();
  b.innerHTML=`<div class="card"><b>⭐ NG+ · Modo Videogame${c?' · você está no NG+'+c:''}</b><p class="hint">${ok?'Você alcançou um final: dá para recomeçar a mesma história com o personagem evoluído, inimigos mais fortes e pequenas viradas secretas.':esc(ngMotivo())}</p>${c?`<p class="hint">Dificuldade mínima deste ciclo: ${esc(G.ng.difMin)}x · bônus de XP +${c*50}%.</p>`:''}<div class="row"><button class="btn sm ${ok?'pri':''}" data-act="ngIniciar" ${ok?'':'disabled'}>⭐ Iniciar NG+${c+1}</button></div></div>`;
}
CDX_TIPOS.push(['ciclo','🔁 NG+']);
const A49={ngIniciar:()=>iniciarNG()};
Object.assign(A,A49);
/* ================= V4.10 · MUNDO UNIFICADO ================= */
function unifContext(){
  const u=G.unif;if(!u||G.kind==='guide')return '';
  return u.estilo==='multiverso'
    ?`\n\nMUNDO UNIFICADO (multiverso): este mundo funde ${u.fontes.length} linhas do tempo. As variantes coexistem como realidades paralelas, ecos e rumores (veja o Livro de Lore); nunca force uma única versão como a verdadeira.`
    :`\n\nMUNDO UNIFICADO (canon único): fusão de ${u.fontes.length} partidas em uma só realidade. O que antes divergia agora é lenda, rumor ou memória contraditória, nunca fato simultâneo.`;
}
const UNIF_TIPO={npc:['👥','NPC'],faccao:['🏳️','Facção'],lore:['📖','Lore'],missao:['🧭','Missão']};
const pad2=n=>String(n).padStart(2,'0');
async function unifIA(part,d,estilo){
  const dig=p=>{const g=p.g,s=g.studio||{};return `### PARTIDA ${pad2(p.pn)} (${MODO_NOME[s.mode]||'—'}, dificuldade ${normDif(s.difficulty)}x, protagonista ${g.char.nome||'—'} nv ${g.char.nivel})\nAmbientação: ${cortar(s.lore,700)||'—'}\nEnredo: ${cortar(s.plot,300)||'—'}\nCapítulos: ${(g.caps||[]).slice(-8).map(c=>c.titulo+': '+(c.curto||'')).join(' | ')||'—'}\nFinais: ${(g.unlockedEndings||[]).map(e=>e.titulo).join('; ')||'—'}\nNPCs: ${(g.npcs||[]).filter(n=>n.cat!=='inimigo').slice(0,12).map(n=>`${n.nome} (${n.papel||'—'}, afinidade ${n.afinidade})`).join('; ')||'—'}\nFacções: ${(g.facs||[]).map(f=>f.nome+' '+facRotulo(f.rep)).join('; ')||'—'}\nLore: ${(g.livro||[]).filter(e=>!e.rascunho).slice(0,15).map(e=>e.nome+': '+cortar(e.resumo,80)).join(' | ')||'—'}`};
  const conf=unifConflitos(d,part.map(p=>p.pn)).map(e=>`- [${e.tipo}] ${e.nome}: ${e.vars.map(x=>pad2(x.pn)+'='+cortar(x.txt,90)).join(' / ')}`).join('\n');
  const sys=`Você é o ARQUITETO DE MUNDO UNIFICADO de um RPG narrativo. Receberá 2 ou 3 partidas da MESMA história que divergiram. Funda-as em UM mundo coerente, no estilo ${estilo==='multiverso'?'MULTIVERSO (variantes coexistem como realidades paralelas, ecos e rumores)':'CANON ÚNICO (uma só realidade; as variantes viram lendas, rumores ou memórias contraditórias)'}.
Produza:
- "resumo": 3 a 5 frases comparando as partidas e dizendo o que a fusão faz.
- "lore": ambientação unificada (até 1800 caracteres), preservando o que é comum.
- "plot": enredo unificado (até 500 caracteres).
- "conflitos": para CADA diferença listada, {"nome" (igual ao dado),"sugestao" (como mesclar, até 200 caracteres),"texto_unificado" (texto para o Livro de Lore, até 280 caracteres)}.
- "livro": até 6 entradas novas que costurem o mundo, {"tipo":"item|habilidade|lugar|faccao|conceito|evento","nome":"","resumo":""}.
Regras: não contradiga o que é comum a todas as partidas; nunca decida falas, ações ou sentimentos dos protagonistas; personagens são adultos; não use nomes de obras protegidas.
Responda SOMENTE JSON puro: {"resumo":"","lore":"","plot":"","conflitos":[{"nome":"","sugestao":"","texto_unificado":""}],"livro":[]}`;
  const j=await geminiJson({parts:[{text:part.map(dig).join('\n\n')+'\n\nDIFERENÇAS ENCONTRADAS:\n'+(conf||'(nenhuma)')}],system:sys,temp:0.7,think:0});
  if(!j||typeof j!=='object'||Array.isArray(j))throw new Error('Resposta inválida do Arquiteto de Mundo.');
  return j;
}
function unifConflitos(d,pns){
  const L=[];
  ['npc','faccao','lore','missao'].forEach(t=>(d.secoes[t]||[]).filter(e=>e.conflito).slice(0,12).forEach(e=>{
    const vars=e.itens.filter(x=>pns.includes(x.pn)).map(x=>({pn:x.pn,txt:x.txt}));
    if(vars.length>1)L.push({tipo:t,nome:e.nome,vars});
  }));
  return L;
}
async function unificar(sid){
  if(busyGuard())return;
  const gid=grupoDe(sid),todas=partidasDe(gid),P=todas.filter(i=>!(IDX.meta[i]||{}).empty||gameOf(i).msgs.length);
  if(P.length<2){uiAlert('Para unificar são necessárias pelo menos 2 partidas já iniciadas.');return}
  if(todas.length>=3){uiAlert('O Mundo Unificado ocupa uma das 3 vagas desta história. Exporte um backup (lista de histórias) e exclua uma partida para liberar espaço.');return}
  save(true);
  const ei=await uiChoice('Como unificar o mundo?',['Canon único (uma só realidade; as diferenças viram lendas)','Multiverso (as variantes coexistem como realidades paralelas)','Cancelar']);if(!escolhaOk(ei,2))return;
  const pi=await uiChoice('Qual personagem será o protagonista do mundo unificado? A partida original dele não muda.',[...P.map(id=>pnTag(id)+(gameOf(id).char.nome||tituloLista(id))+' · Nv '+gameOf(id).char.nivel),'Cancelar']);if(!escolhaOk(pi,P.length))return;
  const estilo=ei?'multiverso':'canon',prot=P[pi],d=mestreDados(gid),part=d.partidas.filter(p=>P.includes(p.id));
  UI.run=true;setBusy('🌐 Comparando as partidas…');let j={},aviso='';
  try{j=await unifIA(part,d,estilo)}catch(e){console.warn('Unificar:',e.message);aviso='A IA não respondeu: você ainda pode mesclar à mão.'}
  finally{UI.run=false;setBusy('')}
  const gp=gameOf(prot),pns=part.map(p=>p.pn);
  const itens=unifConflitos(d,pns).map(e=>{
    const ia=(Array.isArray(j.conflitos)?j.conflitos:[]).find(c=>c&&sameName(c.nome,e.nome)),txtIA=ia?String(ia.texto_unificado||'').slice(0,300):'';
    return Object.assign(e,{sug:ia?String(ia.sugestao||'').slice(0,240):'',txtIA,dec:txtIA?'ia':estilo==='multiverso'?'multi':'p'+e.vars[0].pn});
  });
  UI.unif={gid,src:P,estilo,prot,resumo:String(j.resumo||'').slice(0,700),lore:String(j.lore||gp.studio.lore||'').slice(0,2400),plot:String(j.plot||gp.studio.plot||'').slice(0,800),
    livro:normLivro((Array.isArray(j.livro)?j.livro:[]).slice(0,6).map(e=>e&&typeof e==='object'?{tipo:e.tipo,nome:e.nome,resumo:e.resumo,origem:'manual',editado:true}:null).filter(Boolean)),itens,aviso};
  openSheet('unif');
}
function renderUnif(){
  const U=UI.unif,c=$('#unifbody');if(!c)return;
  if(!U){c.innerHTML='<p class="mut">Nada em preparo. Use 🌐 Mundo Unificado na lista de histórias.</p>';return}
  const d=mestreDados(U.gid),cols=d.partidas.filter(p=>U.src.includes(p.id)).map(mestreColuna).join('');
  const btn=(i,v,t)=>`<button class="btn sm ${U.itens[i].dec===v?'pri':''}" data-act="uniDec" data-i="${i}" data-v="${v}">${t}</button>`;
  c.innerHTML=`<p class="hint">Resumo lado a lado e sugestões da IA. Nada é criado até você tocar em ✅ Criar. As partidas originais não mudam.</p>${U.aviso?`<p class="hint">⚠️ ${esc(U.aviso)}</p>`:''}<div class="mcols">${cols}</div>`
   +`<div class="card"><b>🌐 ${U.estilo==='multiverso'?'Multiverso':'Canon único'}</b> · protagonista: ${esc(gameOf(U.prot).char.nome||'—')}<div class="lit">${esc(U.resumo||'(sem resumo da IA)')}</div></div>`
   +`<label>Ambientação do mundo unificado (editável)</label><textarea data-uni="lore" rows="8">${esc(U.lore)}</textarea>`
   +(U.itens.length?`<h3>Diferenças a resolver (${U.itens.length})</h3>`:'<p class="mut">Nenhuma diferença entre as partidas.</p>')
   +U.itens.map((it,i)=>`<div class="card mrow"><b>${esc(it.nome)}</b> <span class="tag">${UNIF_TIPO[it.tipo][0]} ${UNIF_TIPO[it.tipo][1]}</span>${it.vars.map(x=>`<div class="mut">${pad2(x.pn)}: ${esc(x.txt)}</div>`).join('')}${it.sug?`<div>🤖 ${esc(it.sug)}</div>`:''}<div class="row">${it.vars.map(x=>btn(i,'p'+x.pn,'Partida '+pad2(x.pn))).join('')}${btn(i,'multi','Coexistir')}${it.txtIA?btn(i,'ia','🤖 IA'):''}${btn(i,'nada','Ignorar')}</div></div>`).join('')
   +`<div class="row"><button class="btn pri" data-act="uniCriar">✅ Criar Mundo Unificado</button><button class="btn" data-act="uniCancelar">Cancelar</button></div>`;
}
async function uniCriar(){
  const U=UI.unif;if(!U||busyGuard())return;
  const todas=partidasDe(U.gid);
  if(todas.length>=3){uiAlert('Não há vaga livre: exclua uma partida antes.');return}
  if(!(await uiConfirm(`Criar o Mundo Unificado? Ele ocupa a vaga ${todas.length+1}/3 desta história e nasce como rascunho (você publica a Cena 1 no Estúdio). As partidas originais não são alteradas.`,'Criar')))return;
  const gs=U.src.map(id=>({id,pn:pnDe(id),g:gameOf(id)}));
  gs.sort((a,b)=>(b.id===U.prot)-(a.id===U.prot));
  /* V4.13.0: progresso só segue adiante se alguma das partidas estiver em NG+, e por escolha do jogador */
  let manter=false;
  if(gs.some(x=>((x.g.ng&&x.g.ng.ciclo)||0)>0)){
    const pc=gs[0].g.char,i=await uiChoice(`Há NG+ nestas partidas. Como ${pc.nome||'o protagonista'} começa no Mundo Unificado?`,[`Manter o progresso (Nv ${pc.nivel}, XP, itens e habilidades)`,'Começar no nível 1 (só o da criação)','Cancelar']);
    if(!escolhaOk(i,2))return;manter=i===0;
  }
  const pr=gs[0],pg=pr.g,g=copiarMundo(pg,{mode:pg.studio.mode,dif:normDif(pg.studio.difficulty),agency:pg.studio.agency});
  const lim=n=>{const x=normalizeNpc(Object.assign(clone(n),{id:uid(),manual:true,presente_na_cena:false,travado:false,afinidade:0,estado_emocional:'',derrotado:0,ver:1,hist:[],rascunho:false})),t=calcularStatusTotais(x);x.hp=t.hp_max;x.mp=t.mp_max;return x};
  const escolhido=nome=>{const it=U.itens.find(x=>x.tipo==='npc'&&sameName(x.nome,nome)),m=it&&/^p\d$/.test(it.dec)?+it.dec[1]:0;return m?gs.find(x=>x.pn===m):null};
  g.npcs=[];
  gs.forEach(({g:o})=>(o.npcs||[]).filter(n=>ehElenco(n)&&!n.rascunho).forEach(n=>{
    if(g.npcs.some(x=>sameName(x.nome,n.nome)))return;
    const e=escolhido(n.nome),fonte=e?(e.g.npcs||[]).find(x=>sameName(x.nome,n.nome))||n:n;
    g.npcs.push(lim(fonte));
  }));
  const livro=[],addL=(e,sobrescreve)=>{
    const k=norm(e.nome);if(!k)return;const i=livro.findIndex(x=>norm(x.nome)===k);
    if(i>=0){if(sobrescreve)livro[i]=e;return}livro.push(e);
  };
  const mk=(tipo,nome,resumo)=>({id:uid(),tipo,nome:String(nome).slice(0,80),resumo:String(resumo||'').slice(0,700),notas:'',estado:'',rascunho:false,editado:true,origem:'manual',turno:0,upd:Date.now()});
  gs.forEach(({g:o})=>(o.livro||[]).filter(e=>!e.rascunho).forEach(e=>addL(Object.assign(clone(e),{id:uid(),estado:'',origem:'manual',rascunho:false})),false));
  U.livro.forEach(e=>addL(Object.assign(mk(e.tipo,e.nome,e.resumo)),false));
  U.itens.forEach(it=>{
    if(it.dec==='nada')return;
    let r='';
    if(it.dec==='ia')r=it.txtIA;
    else if(it.dec==='multi')r='Variantes (realidades paralelas): '+it.vars.map(v=>`[${pad2(v.pn)}] ${v.txt}`).join(' | ');
    else{const v=it.vars.find(x=>'p'+x.pn===it.dec);r=v?v.txt:''}
    if(r)addL(mk({npc:'conceito',faccao:'faccao',lore:'conceito',missao:'evento'}[it.tipo]||'conceito',it.nome,r),true);
  });
  g.livro=normLivro(livro);
  const fac=new Map();gs.forEach(({g:o})=>(o.facs||[]).forEach(f=>{const k=norm(f.nome);if(k&&!fac.has(k))fac.set(k,{id:uid(),nome:f.nome,rep:0,notas:'',upd:0,origem:'manual'})}));
  g.facs=normFacs([...fac.values()]);
  const ds=g.studio;
  gs.forEach(({g:o})=>{
    const s=o.studio||{};
    (s.endings||[]).forEach(e=>{if(!ds.endings.some(x=>x.id===e.id||norm(x.titulo)===norm(e.titulo)))ds.endings.push(clone(e))});
    (s.events||[]).forEach(e=>{if(!ds.events.some(x=>x.id===e.id||(norm(x.nome)===norm(e.nome)&&norm(x.gatilho)===norm(e.gatilho))))ds.events.push(clone(e))});
    (s.attrs||[]).forEach(a=>{if(ds.attrs.length<5&&!ds.attrs.some(x=>norm(x.nome)===norm(a.nome)))ds.attrs.push(clone(a))});
    (o.achievements||[]).forEach(a=>{if(!g.achievements.some(x=>norm(x.titulo)===norm(a.titulo)))g.achievements.push(clone(a))});
  });
  ds.codex=[...new Set(gs.flatMap(({g:o})=>String((o.studio||{}).codex||'').split('\n').map(l=>l.trim()).filter(Boolean)))].join('\n');
  ds.lore=U.lore;ds.plot=U.plot;
  g.char=manter?normalizeChar(clone(pg.char)):fichaNivel1(montarRascunho(pg),pg.char,pg.char.nome);g.char.retrato=pg.char.retrato;{const t=calcularStatusTotais(g.char);g.char.hp=t.hp_max;g.char.mp=t.mp_max;g.char.stats={}}
  if(pg.ini&&pg.ini.kit)g.ini=normIni({kit:pg.ini.kit});
  else if(!manter)g.ini=normIni({kit:capturarKit(g.char)});
  g.unif=normUnif({fontes:gs.map(x=>x.pn).sort(),estilo:U.estilo,prot:pr.pn});
  const gid=U.gid,P=partidasDe(gid);
  P.forEach(i=>{const mm=IDX.meta[i];if(!mm.grupo)mm.grupo=gid;if(!mm.pn)mm.pn=1});
  const usados=P.map(pnDe),pn=[1,2,3].find(x=>!usados.includes(x))||P.length+1,id=uid();
  if(g.char.retrato)g.char.retrato=await copiarImagem(g.char.retrato,id,true)||g.char.retrato;
  try{localStorage.setItem(LS_S+id,JSON.stringify(g))}catch(e){uiAlert('Sem espaço no aparelho. Exporte um backup e exclua algo antes.');return}
  IDX.order.push(id);IDX.meta[id]={title:String((IDX.meta[U.prot]||{}).title||'História').slice(0,40)+' · Unificado',upd:Date.now(),empty:true,grupo:gid,pn};
  UI.unif=null;IDX.active=id;G=g;persistIdx();closeSheet('unif');closeSheet('list');afterSwitch();openSheet('studio');
  toast('Mundo Unificado criado na vaga '+pad2(pn)+': publique a Cena 1 no Estúdio');
}
const A50={
  unificar:b=>unificar(b.dataset.id),
  uniDec:b=>{const U=UI.unif,it=U&&U.itens[+b.dataset.i];if(!it)return;it.dec=b.dataset.v;renderUnif()},
  uniCriar:()=>uniCriar(),
  uniCancelar:()=>{UI.unif=null;closeSheet('unif')}
};
Object.assign(A,A50);
document.addEventListener('input',e=>{const el=e.target;if(el.dataset&&el.dataset.uni==='lore'&&UI.unif)UI.unif.lore=el.value});


function grupoMeta(h){return h&&/^[\w-]{1,40}$/.test(String(h.grupo||''))?{grupo:String(h.grupo),pn:[1,2,3].indexOf(parseInt(h.pn))>=0?parseInt(h.pn):1}:{}}

document.addEventListener('input',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.msf!==undefined){const q=G.missoes.find(x=>x.id===ds.mid);if(q&&ds.msf!=='estado'){q[ds.msf]=el.value;if(ds.msf!=='progresso')q.editado=true;q.upd=Date.now();espItem('missoes',q,ds.msf);save()}}
  else if(ds.fcf!==undefined){const f=G.facs.find(x=>x.id===ds.fid);if(f){const ant=f.rep;f[ds.fcf]=ds.fcf==='rep'?clamp(parseInt(el.value)||0,-100,100):el.value;f.upd=Date.now();espItem('facs',f,ds.fcf,ant);save()}}
  else if(ds.cdxq!==undefined){UI.cdxQ=el.value;const p=el.selectionStart;renderChar();const n=document.querySelector('[data-cdxq]');if(n){n.focus();try{n.setSelectionRange(p,p)}catch(x){}}}
});
document.addEventListener('change',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.msf==='estado'){const q=G.missoes.find(x=>x.id===ds.mid);if(q){q.estado=el.value;q.editado=true;q.upd=Date.now();espItem('missoes',q,'estado');save(true);renderChar()}}
  else if(ds.msf==='nome'||ds.fcf==='nome'||ds.fcf==='rep')renderChar();
});



document.addEventListener('input',e=>{
  const el=e.target,ds=el.dataset;if(!ds)return;
  if(ds.capf!==undefined){const c=(G.caps||[]).find(x=>x.id===ds.cid);if(c){c[ds.capf]=el.value;save()}}
  else if(ds.lvf!==undefined){const x=(G.livro||[]).find(y=>y.id===ds.lid);if(x){x[ds.lvf]=el.value;x.editado=true;x.upd=Date.now();save()}}
});
document.addEventListener('change',e=>{
  const el=e.target,ds=el.dataset;if(!ds||ds.lvf!=='tipo')return;
  const x=(G.livro||[]).find(y=>y.id===ds.lid);if(x&&LIVRO_TIPOS[el.value]){x.tipo=el.value;x.editado=true;save(true);renderMemoria()}
});


/* ================= V4.11 · MEUS PERSONAGENS ================= */
const LS_COFRE='isekai_engine_v33_cofre',COFRE_IMG='_cofre';
let impVaga=null;
function cofreLer(){
  try{const j=JSON.parse(localStorage.getItem(LS_COFRE)||'[]');return Array.isArray(j)?j.filter(p=>p&&p.id&&p.char):[]}catch(e){return []}
}
function cofreGravar(l){
  try{localStorage.setItem(LS_COFRE,JSON.stringify(l));return true}
  catch(e){uiAlert('Sem espaço no aparelho para guardar o personagem. Exporte um backup e exclua algo antes.');return false}
}
/* formato único do personagem guardado: sempre nível 1, sem XP, histórico ou atributos de história */
function cofreChar(src){
  const c=normalizeChar(clone(src));
  c.nivel=1;c.xp=0;c.stats={};c.ver=1;c.hist=[];delete c.cofre;
  const t=calcularStatusTotais(c);c.hp=t.hp_max;c.mp=t.mp_max;
  return c;
}
async function copiarImagem(id,historia,gal){
  if(!id)return '';
  try{
    const b=await Img.get(id);if(!b)return '';
    const x=Img.meta()[id]||{};
    return await Img.put(b,{historia,tipo:'personagem',nome:x.nome||'Personagem',gal});
  }catch(e){console.warn('retrato:',e.message);return ''}
}

/* ---- salvar ---- */
/* ganhos de atributo dos level ups registrados nas mensagens (histórias sem retrato da criação) */
function ganhosDeNivel(G){
  const g={};ATRS.forEach(k=>g[k]=0);
  G.msgs.forEach(m=>{
    if(!m.levelUp)return;
    ATRS.forEach(k=>{const r=String(m.levelUp).match(new RegExp('\\b'+ATR_INFO[k][0]+' \\+(\\d+)'));if(r)g[k]+=int(r[1])});
  });
  return g;
}
/* junta o kit da criação (marcado) com o que veio depois (desmarcado) */
function montarRascunho(G){
  const c=G.char,kit=G.ini&&G.ini.kit&&(!G.ini.kit.nome||norm(G.ini.kit.nome)===norm(c.nome))?G.ini.kit:null;
  const jogada=G.msgs.some(m=>m.role==='user')||c.nivel>1||((G.ng&&G.ng.ciclo)||0)>0;
  const ganhos=new Set();
  if(!kit&&jogada){
    (c.hist||[]).forEach(h=>{const r=String(h.txt||'').match(/^(?:Recebeu|Pegou saque:)\s+(.+)$/);if(r)ganhos.add(norm(r[1]))});
    (G.livro||[]).filter(e=>(e.tipo==='item'||e.tipo==='habilidade')&&e.turno>0).forEach(e=>ganhos.add(norm(e.nome)));
  }
  const juntar=(doKit,atual)=>{
    const out=[],tem=n=>out.some(x=>norm(x.v.nome)===norm(n));
    (doKit||[]).forEach(v=>{if(!tem(v.nome))out.push({v:clone(v),on:true})});
    (atual||[]).forEach(v=>{if(!tem(v.nome))out.push({v:clone(v),on:kit?false:!ganhos.has(norm(v.nome))})});
    return out;
  };
  let atr;
  if(kit)atr=clone(kit.atributos_base);
  else{atr=clone(c.atributos_base);if(c.nivel>1){const g=ganhosDeNivel(G);ATRS.forEach(k=>atr[k]=Math.max(1,atr[k]-g[k]))}}
  return {nome:c.nome,atr,kit,jogada,habs:juntar(kit&&kit.habilidades,c.habilidades),itens:juntar(kit&&kit.inventario,c.inventario)};
}
function abrirSalvar(){
  if(!String(G.char.nome||'').trim()){uiAlert('Dê um nome ao personagem antes de salvar.');return}
  UI.salvar=montarRascunho(G);openSheet('salvar');
}
function renderSalvar(){
  const R=UI.salvar,b=$('#salvarbody');if(!R||!b)return;
  const linha=(k,x,i)=>`<label class="chk"><input type="checkbox" data-slv="${k}" data-i="${i}" ${x.on?'checked':''}> ${esc(x.v.nome)}</label>`;
  const aviso=R.kit?'Já marquei o que o personagem tinha quando a história foi publicada. O que veio depois está desmarcado.'
    :R.jogada?'Essa história não guardou como o personagem era na criação. Confira os atributos e desmarque o que foi conquistado jogando.':'Confira o que vai junto.';
  b.innerHTML=`<div class="card">Será salvo no <b>nível 1</b>, sem XP. A história aberta não muda.<p class="hint">${aviso}</p></div>`
    +`<label>Nome</label><input id="slv-nome" value="${esc(R.nome)}" autocomplete="off">`
    +`<label>Atributos no nível 1</label><div class="grid g2">${ATRS.map(k=>`<div><label>${ATR_INFO[k][1]}</label><input type="number" inputmode="numeric" min="1" max="99" data-slvatr="${k}" value="${R.atr[k]}"></div>`).join('')}</div>`
    +`<label>✨ Habilidades</label>${R.habs.map((x,i)=>linha('habs',x,i)).join('')||'<p class="mut">Nenhuma.</p>'}`
    +`<label>🎒 Itens</label>${R.itens.map((x,i)=>linha('itens',x,i)).join('')||'<p class="mut">Nenhum.</p>'}`
    +`<div class="row"><button class="btn pri" data-act="cofreGravar" style="width:100%">💾 Salvar em Meus Personagens</button></div>`;
}
async function confirmarSalvar(){
  const R=UI.salvar;if(!R)return;
  const nome=trimNome(R.nome);if(!nome){uiAlert('Dê um nome ao personagem.');return}
  if(cofreLer().some(p=>norm(p.char.nome)===norm(nome))&&!(await uiConfirm(`Já existe um personagem chamado "${nome}". Salvar mais um, sem apagar o anterior?`,'Salvar outro')))return;
  const c=G.char,novo=fichaNivel1(R,c,nome);
  novo.retrato=await copiarImagem(c.retrato,COFRE_IMG,false);
  const origem=(IDX.meta[IDX.active]||{}).title||'';
  if(!cofreGravar([{id:uid(),criado:Date.now(),origem,char:novo},...cofreLer()])){if(novo.retrato)await Img.del(novo.retrato);return}
  UI.salvar=null;closeSheet('salvar',true);
  if($('#sh-cofre').classList.contains('open'))renderCofre();
  toast(`${nome} salvo em 🎭 Meus Personagens`);
}

/* monta a ficha de nível 1 a partir do rascunho (só o que está marcado) */
function fichaNivel1(R,c,nome){
  const atr={};ATRS.forEach(k=>atr[k]=clamp(int(R.atr[k],10),1,99));
  const mesmo=ATRS.every(k=>atr[k]===((R.kit||c).atributos_base[k]));
  let hp=recursosBase(atr).hp,mp=recursosBase(atr).mp,auto=true;
  const fonte=R.kit||(c.nivel===1?c:null);
  if(fonte&&mesmo&&!fonte.auto_recursos){hp=fonte.hp_max;mp=fonte.mp_max;auto=false}
  return cofreChar({nome,descricao_pt:c.descricao_pt,visual_en:c.visual_en,essencia:c.essencia,classe:(R.kit||c).classe,modo_isekai:(R.kit||c).modo_isekai,atributos_base:atr,hp_max:hp,mp_max:mp,auto_recursos:auto,
    habilidades:R.habs.filter(x=>x.on).map(x=>x.v),inventario:R.itens.filter(x=>x.on).map(x=>x.v)});
}

/* ---- biblioteca ---- */
const podeUsarAqui=()=>G.kind!=='guide'&&!G.msgs.length;
function renderCofre(){
  const b=$('#cofrebody');if(!b)return;
  const L=cofreLer();
  b.innerHTML=`<p class="hint">Personagens guardados no nível 1. Ao usar um deles, a história recebe uma cópia: o que acontecer lá não muda o que está aqui.</p>`
    +`<div class="row"><button class="btn" data-act="cofreImpFile">📥 Importar arquivo .json</button></div>`
    +det('cofre-colar','📋 Colar JSON (Isekai Zero)',`<textarea id="cofrejson" placeholder='{"isekaiStatSchema":1, …}'></textarea><div class="row"><button class="btn sm pri" data-act="cofreColar">Importar texto</button></div>`)
    +(L.length?L.map(p=>{const c=p.char,t=calcularStatusTotais(c),d=`data-id="${esc(p.id)}"`;
      return `<div class="card"><div class="nh">${avatar(c.retrato,c.nome)}<div><b>${esc(c.nome||'Sem nome')}</b> <span class="tag">Nv 1</span>${c.essencia?' <span class="tag">🔒 visual</span>':''}${c.classe?'<div class="mut">'+esc(c.classe)+'</div>':''}</div></div>`
        +`<div class="mut">HP ${t.hp_max} · MP ${t.mp_max} · ${ATRS.map(a=>ATR_INFO[a][0]+' '+t[a]).join(' · ')}</div>`
        +det('cf-'+p.id,`✨ ${c.habilidades.length} habilidade(s) · 🎒 ${c.inventario.length} item(ns)`,
          `${c.descricao_pt?'<div>'+esc(c.descricao_pt)+'</div>':''}<div><b>Habilidades:</b> ${c.habilidades.map(h=>esc(h.nome)).join(', ')||'—'}</div><div><b>Itens:</b> ${c.inventario.map(i=>esc(i.nome)).join(', ')||'—'}</div>`)
        +`<div class="row"><button class="btn sm pri" data-act="cofreNova" ${d}>▶️ Nova história</button>${podeUsarAqui()?`<button class="btn sm pri" data-act="cofreAqui" ${d}>📥 Usar nesta história</button>`:''}<button class="btn sm" data-act="cofreRen" ${d}>✏️ Renomear</button><button class="btn sm" data-act="cofreDup" ${d}>⧉ Duplicar</button><button class="btn sm" data-act="cofreExp" ${d}>⬇️ .json</button><button class="btn sm" data-act="cofreDel" ${d}>🗑️ Excluir</button></div></div>`}).join('')
      :'<p class="mut">Nenhum personagem salvo ainda. Abra 👥 Ficha e toque em 💾 Salvar personagem.</p>');
  hydrate(b);
}
const cofreItem=id=>cofreLer().find(p=>p.id===id);
async function personagemParaHistoria(p,sid){
  const c=cofreChar(p.char);c.cofre=p.id;
  c.retrato=await copiarImagem(p.char.retrato,sid,true);
  return c;
}
async function usarEmNova(id){
  const p=cofreItem(id);if(!p||busyGuard())return;
  save(true);
  const sid=uid(),g=newGame('story');g.char=await personagemParaHistoria(p,sid);
  try{localStorage.setItem(LS_S+sid,JSON.stringify(g))}catch(e){uiAlert('Sem espaço no aparelho para criar a história.');return}
  IDX.order.push(sid);IDX.meta[sid]={title:'Nova história',upd:Date.now(),empty:true};IDX.active=sid;G=g;persistIdx();
  ['cofre','char','list','studio'].forEach(s=>{if($('#sh-'+s).classList.contains('open'))closeSheet(s,true)});
  afterSwitch();openSheet('studio');
  toast(`Nova história com ${c_nome(p)}: monte o mundo e publique a Cena 1`);
}
const c_nome=p=>p.char.nome||'seu personagem';
async function usarAqui(id){
  const p=cofreItem(id);if(!p||busyGuard())return;
  if(!podeUsarAqui()){uiAlert('Só dá para trocar o personagem de uma história que ainda não começou.');return}
  const a=G.char;
  if((a.nome||a.inventario.length||a.habilidades.length)&&!(await uiConfirm(`Trocar o personagem desta história${a.nome?' ("'+a.nome+'")':''} por "${c_nome(p)}"?`,'Trocar')))return;
  G.char=await personagemParaHistoria(p,IDX.active);
  if(G.ini)G.ini.kit=null;
  UI.draft=null;UI.livreAtr=undefined;save(true);closeSheet('cofre',true);refreshChar();
  toast(`${c_nome(p)} entrou na história no nível 1`);
}
async function renomearSalvo(id){
  const p=cofreItem(id);if(!p)return;
  const n=trimNome(await uiPrompt('Novo nome do personagem:',p.char.nome)||'');if(!n)return;
  const L=cofreLer(),x=L.find(y=>y.id===id);x.char.nome=n;cofreGravar(L);renderCofre();
}
async function duplicarSalvo(id){
  const p=cofreItem(id);if(!p)return;
  const c=clone(p.char);c.nome=trimNome((c.nome||'Personagem')+' (cópia)');c.retrato=await copiarImagem(p.char.retrato,COFRE_IMG,false);
  cofreGravar([{id:uid(),criado:Date.now(),origem:p.origem,char:c},...cofreLer()]);renderCofre();
}
async function excluirSalvo(id){
  const p=cofreItem(id);if(!p||!(await uiConfirm(`Excluir "${c_nome(p)}" de Meus Personagens? As histórias que usam uma cópia dele não mudam.`,'Excluir')))return;
  cofreGravar(cofreLer().filter(x=>x.id!==id));
  if(p.char.retrato)await Img.del(p.char.retrato);
  renderCofre();
}
async function exportarSalvo(id){
  const p=cofreItem(id);if(!p)return;
  const o={app:'isekai-engine',tipo:'personagem',versao:'4.21.0',personagem:clone(p.char)};
  if(p.char.retrato){const b=await Img.get(p.char.retrato);if(b)o.retrato={mime:b.type||'image/jpeg',data:await blobToB64(b)}}
  const r=await deliverFile(new Blob([JSON.stringify(o)],{type:'application/json'}),`personagem-${(p.char.nome||'sem-nome').replace(/[^\p{L}\p{N}]+/gu,'-').slice(0,30)}.json`);
  if(r!=='cancelado')toast('Personagem '+r);
}

/* ---- importar ---- */
const ehPersonagemJson=o=>!!o&&typeof o==='object'&&(o.tipo==='personagem'||!!o.isekaiStatSchema||!!o.paste_schema||(Array.isArray(o.stats)&&(Array.isArray(o.skills)||Array.isArray(o.inventory))));
/* JSON do Isekai Zero (isekaiStatSchema) -> personagem da Engine, também no nível 1 */
function charDeIZ(o){
  const e=o.paste_schema||o,st={};
  (Array.isArray(e.stats)?e.stats:[]).forEach(s=>{if(s&&s.name!==undefined){const v=Number(s.base);if(!isNaN(v))st[norm(s.name)]=v}});
  const ap={forca:['str','for','forca','strength'],agilidade:['dex','agi','des','agilidade','destreza'],vigor:['con','vig','vigor','constituicao'],inteligencia:['int','inteligencia'],foco:['wis','foc','sab','foco','sabedoria'],carisma:['cha','car','carisma']};
  const atr={};ATRS.forEach(k=>{const n=ap[k].find(a=>st[a]!==undefined);atr[k]=clamp(int(n?st[n]:10,10),1,99)});
  const lerHab=(nome,desc)=>{
    const L=String(desc||'').split('\n'),h={nome,tipo:'Ativa',custo_mp:0,descricao:L.join('\n')};
    if(L.length>1&&/^(Ativa|Passiva)\b/.test(L[0])){
      const meta=L.shift();h.tipo=meta;h.custo_mp=int((meta.match(/(\d+)\s*MP/)||[])[1]);
      const nm=(meta.match(/Nível mín\.\s*(\d+)/)||[])[1];if(nm)h.nivel_minimo=int(nm);
      h.descricao=L.join('\n');if(/· Item: /.test(meta))h.doItem=true;
    }
    return h;
  };
  const itens=(Array.isArray(e.inventory)?e.inventory:[]).map(i=>{
    if(!i||!i.name)return null;
    const mods={},habs=[],desc=[];
    String(i.description||'').split('\n').forEach(l=>{
      let r;
      if((r=l.match(/^Modificadores:\s*(.+)$/))){MODK.forEach(k=>{const v=r[1].match(new RegExp(ATR_LBL(k)+' ([+-]\\d+)'));if(v)mods[k]=int(v[1])})}
      else if((r=l.match(/^Habilidade:\s*(.+?)\s*\((Ativa|Passiva)(?:,\s*(\d+) MP)?\)\s*—\s*(.*)$/)))habs.push({nome:r[1],tipo:r[2],custo_mp:int(r[3]),descricao:r[4]});
      else desc.push(l);
    });
    const q=int(i.quantity,1);
    return {nome:i.name,descricao:desc.join('\n')+(q>1?` (x${q})`:''),equipado:i.equipped===true,modificadores:mods,habilidades:habs};
  }).filter(Boolean);
  const habs=(Array.isArray(e.skills)?e.skills:[]).map(s=>s&&s.name?lerHab(s.name,s.description):null).filter(h=>h&&!h.doItem);
  let nome=o.name||'',classe='';const resto=[];
  String(e.custom||'').split('\n').forEach(l=>{
    const r=l.match(/^-\s*Identidade:\s*(.+?)(?:\s*\((.*)\))?\.?\s*$/);
    if(r){if(!nome&&r[1]!=='—')nome=r[1];const cl=(r[2]||'').match(/Classe:\s*([^,)]+)/);if(cl)classe=cl[1].trim();return}
    if(!/^-?\s*XP atual:|^-?\s*Modo Isekai:/i.test(l)&&l.trim())resto.push(l);
  });
  return {nome,classe,descricao_pt:o.appearance||resto.join('\n'),visual_en:o.visual_prompt_en||'',atributos_base:atr,habilidades:habs,inventario:itens,
    modo_isekai:/Modo Isekai:/i.test(String(e.custom||'')),auto_recursos:true,hp_max:recursosBase(atr).hp,mp_max:recursosBase(atr).mp,_nivel:int(st.lvl,1)};
}
async function importarPersonagem(txt){
  let o;
  try{o=JSON.parse(String(txt||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,''))}catch(e){return uiAlert('Isso não é um JSON válido.')}
  if(!ehPersonagemJson(o))return uiAlert('Esse JSON não é de um personagem (Isekai Zero ou Meus Personagens).');
  let raw,nivel=1;
  if(o.tipo==='personagem'){
    if(!o.personagem||typeof o.personagem!=='object')return uiAlert('Arquivo de personagem incompleto.');
    raw=clone(o.personagem);raw.retrato='';
  }else{raw=charDeIZ(o);nivel=raw._nivel;delete raw._nivel}
  if(!String(raw.nome||'').trim()){
    const n=await uiPrompt('O JSON não traz o nome. Como se chama o personagem?','');
    if(!n||!n.trim())return;raw.nome=n;
  }
  const c=cofreChar(raw);
  const r=o.retrato;
  if(r&&r.data&&/^image\//.test(r.mime||'')){try{c.retrato=await Img.put(b64ToBlob(r.data,r.mime),{historia:COFRE_IMG,tipo:'personagem',nome:c.nome,gal:false})}catch(e){console.warn('retrato:',e.message)}}
  if(!cofreGravar([{id:uid(),criado:Date.now(),origem:'Importado',char:c},...cofreLer()]))return;
  openSheet('cofre');renderCofre();
  const t=$('#cofrejson');if(t)t.value='';
  if(o.tipo!=='personagem')uiAlert(`${c.nome} importado no nível 1.${nivel>1?` O JSON era de nível ${nivel}: atributos, habilidades e itens vieram como estavam.`:''}\n\nEsse formato não traz retrato. Confira descrição e itens depois de usar em uma história.`);
}
document.addEventListener('input',e=>{
  const el=e.target,ds=el.dataset,R=UI.salvar;if(!R)return;
  if(el.id==='slv-nome')R.nome=el.value;
  else if(ds&&ds.slvatr)R.atr[ds.slvatr]=el.value;
  else if(ds&&ds.slv)R[ds.slv][+ds.i].on=el.checked;
});
$('#cofrefile').addEventListener('change',e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  const r=new FileReader();r.onload=()=>importarPersonagem(String(r.result));r.readAsText(f);
});
const A51={
  cofreSalvar:()=>abrirSalvar(),
  cofreGravar:b=>withBtn(b,()=>confirmarSalvar()),
  cofreNova:b=>usarEmNova(b.dataset.id),
  cofreAqui:b=>usarAqui(b.dataset.id),
  cofreRen:b=>renomearSalvo(b.dataset.id),
  cofreDup:b=>duplicarSalvo(b.dataset.id),
  cofreDel:b=>excluirSalvo(b.dataset.id),
  cofreExp:b=>exportarSalvo(b.dataset.id),
  cofreImpFile:()=>$('#cofrefile').click(),
  cofreColar:()=>importarPersonagem($('#cofrejson').value)
};
Object.assign(A,A51);

/* ================= V4.12 · IDENTIDADE VISUAL ================= */
const A52={
  visCopiar:async b=>{const o=alvoObj(b.dataset.t),t=o&&String(o[b.dataset.k]||'').trim();if(!t){toast('Campo vazio');return}toast(await copyText(t)?'Copiado!':'Não consegui copiar')},
  essResumir:b=>withBtn(b,async()=>{
    const t=b.dataset.t,o=alvoObj(t);if(!o)return;
    const base=String(o.visual_en||'').trim()||String(o.descricao_pt||'').trim();
    if(!base){uiAlert('Preencha o prompt completo ou a descrição primeiro.');return}
    if(essDe(o)&&!(await uiConfirm('Substituir a essência travada atual?','Substituir')))return;
    try{
      const j=await geminiJson({parts:[{text:`Condense a aparência abaixo em tags em INGLÊS separadas por vírgula, com no máximo ${ESS_MAX-20} caracteres, nesta ordem: idade aparente e gênero, rosto, cabelo, olhos, pele, corpo, marcas, roupas com cores, equipamentos principais. Só aparência: sem pose, fundo, estilo, iluminação nem nomes. Preserve os detalhes específicos (cores, lados, formatos). Devolva SOMENTE JSON: {"essencia":""}\n\n${base.slice(0,4000)}`}],temp:0.2,think:0});
      let e=String(j.essencia||'').trim();if(!e)throw new Error('sem resposta');
      if(e.length>ESS_MAX)e=e.slice(0,ESS_MAX).replace(/,[^,]*$/,'');
      o.essencia=e;if(t==='char'){mirrorChar('essencia');save()}else if(t!=='draft')save();
      UI.det['vis-'+t]=true;refreshChar();toast('Confira e edite a essência');
    }catch(e){uiAlert(e.message||String(e))}
  })
};
Object.assign(A,A52);

/* ================= V4.13 · ASSISTENTE DE CRIAÇÃO (conversa) ================= */
const LS_ASC='isekai_engine_v33_asc';
const ASC_TIPOS={char:'Personagem',npc:'NPC',item:'Item',hab:'Habilidade'};
const ASC_ETAPAS={
  conceito:{n:'Conceito',pede:'Conte a ideia: quem é, de onde vem, jeito, o que faz. Pode ser do seu jeito.'},
  visual:{n:'Aparência e prompt',pede:'Descreva a aparência (rosto, cabelo, olhos, corpo, roupas, equipamentos) ou diga "monte você".'},
  imagem:{n:'Imagem',pede:'Peça ajustes no visual, se quiser.'},
  atributos:{n:'Status',pede:'No que é bom e no que é fraco? Ou diga "monte você".'},
  habilidades:{n:'Habilidades',pede:'Que habilidades imagina? Ou diga "sugira".'},
  itens:{n:'Itens',pede:'Que equipamentos e objetos carrega? Ou diga "sugira".'},
  item:{n:'Item',pede:'Descreva o item: o que é, aparência, o que faz.'},
  hab:{n:'Habilidade',pede:'Descreva a habilidade: efeito, custo, limites.'}
};
const ASC_HAB='{"nome":"","tipo":"Ativa|Passiva","custo_mp":0,"descricao":""}';
const ASC_ITEM='{"nome":"","descricao":"","equipado":true,"modificadores":{"forca":0},"habilidades":['+ASC_HAB+']}';
const ASC_PEDIDO={
  char:'"nome":"","classe":"","descricao_pt":"aparência, origem e jeito, em português"',
  npc:'"nome":"","papel":"","descricao_pt":"aparência em português","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","falas":"2 exemplos de fala, um por linha"',
  visual:'"visual_en":"prompt técnico em INGLÊS, bem detalhado: idade aparente, rosto, cabelo, olhos, pele, corpo, marcas, cada peça de roupa com cor e material, equipamentos; sem fundo, pose, estilo artístico nem nomes","essencia":"resumo em inglês, tags separadas por vírgula, até 380 caracteres, mantendo os traços que mais identificam"',
  atributos:'"atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10}',
  habilidades:'"habilidades":['+ASC_HAB+']',
  itens:'"inventario":['+ASC_ITEM+']',
  item:'"nome":"","descricao":"","equipado":false,"modificadores":{"forca":0},"habilidades":[]',
  hab:'"nome":"","tipo":"Ativa|Passiva","custo_mp":0,"descricao":""'
};
let ASC=null;
function ascLer(){
  if(ASC&&ASC.sid===IDX.active)return ASC;
  try{const a=JSON.parse(localStorage.getItem(LS_ASC)||'null');ASC=a&&a.sid===IDX.active&&ASC_TIPOS[a.tipo]?a:null}catch(e){ASC=null}
  return ASC;
}
function ascGravar(){try{if(ASC)localStorage.setItem(LS_ASC,JSON.stringify(ASC));else localStorage.removeItem(LS_ASC)}catch(e){console.warn('assistente:',e.message)}}
const ascComecou=()=>G.msgs.length>0||G.char.nivel>1;
/* apaga a imagem de um rascunho abandonado (nunca uma que já esteja em uso) */
async function ascSoltarImagem(id){
  if(!id||G.char.retrato===id||G.npcs.some(n=>n.retrato===id))return;
  const x=Img.meta()[id];if(x&&!x.gal)await Img.del(id);
}
function ascNovo(tipo,npcId){
  const soVisual=tipo==='npc'&&!!npcId;
  let etapas,dados={};
  if(tipo==='char'){
    const c=G.char;
    /* com a história em andamento não mexe em status, habilidades nem itens (progresso) */
    etapas=ascComecou()?['conceito','visual','imagem']:['conceito','visual','imagem','atributos','habilidades','itens'];
    dados=clone({nome:c.nome,classe:c.classe,descricao_pt:c.descricao_pt,visual_en:c.visual_en,essencia:c.essencia,atributos_base:c.atributos_base,habilidades:c.habilidades,inventario:c.inventario,retrato:c.retrato});
  }else if(soVisual){
    const n=G.npcs.find(x=>x.id===npcId);if(!n)return null;
    etapas=['visual','imagem'];
    dados=clone({nome:n.nome,papel:n.papel,descricao_pt:n.descricao_pt,visual_en:n.visual_en,essencia:n.essencia,retrato:n.retrato});
  }else if(tipo==='npc')etapas=['conceito','visual','imagem','atributos','habilidades','itens'];
  else etapas=[tipo];
  return {sid:IDX.active,tipo,npcId:soVisual?npcId:'',etapas,i:0,dados,prop:false,msgs:[]};
}
async function abrirAssistente(tipo,npcId){
  if(G.kind==='guide'){toast('Abra uma história para usar o assistente');return}
  const a=ascLer();
  if(a&&(a.tipo!==tipo||a.npcId!==(npcId||''))){
    if(!(await uiConfirm(`Há uma criação em andamento (${ASC_TIPOS[a.tipo]}${a.dados.nome?' "'+a.dados.nome+'"':''}). Descartar e começar outra?`,'Descartar')))return openSheet('asc');
    await ascDescartar();
  }
  if(!ascLer()){ASC=ascNovo(tipo,npcId);ascGravar()}
  if(ASC)openSheet('asc');
}
async function ascDescartar(){
  const a=ascLer();ASC=null;ascGravar();
  if(a)await ascSoltarImagem(a.dados.retrato);
}

/* ---- tela ---- */
function ascResumo(e,d){
  const hab=h=>`<div>✨ <b>${esc(h.nome)}</b> <span class="mut">${esc(h.tipo)}${h.custo_mp?' · '+h.custo_mp+' MP':''}</span><br>${esc(h.descricao||'')}</div>`;
  const item=i=>`<div>🎒 <b>${esc(i.nome)}</b>${i.equipado?' <span class="tag">equipado</span>':''}<br>${esc(i.descricao||'')}${MODK.filter(k=>i.modificadores&&i.modificadores[k]).map(k=>` <span class="mut">${esc(ATR_LBL(k))} ${sinal(i.modificadores[k])}</span>`).join('')}${(i.habilidades||[]).map(hab).join('')}</div>`;
  const par=(r,v)=>v?`<div><b>${r}:</b> ${esc(v)}</div>`:'';
  if(e==='conceito')return par('Nome',d.nome)+par('Classe',d.classe)+par('Papel',d.papel)+par('Descrição',d.descricao_pt)+par('Personalidade',d.personalidade)+par('Motivação',d.motivacao_ou_trauma)+par('Estado',d.estado_emocional)+par('Falas',d.falas);
  if(e==='atributos')return ATRS.map(k=>`<div>${ATR_INFO[k][1]}: <b>${(d.atributos_base||{})[k]}</b></div>`).join('');
  if(e==='habilidades')return (d.habilidades||[]).map(hab).join('')||'<p class="mut">Nenhuma.</p>';
  if(e==='itens')return (d.inventario||[]).map(item).join('')||'<p class="mut">Nenhum.</p>';
  if(e==='item')return d.nome?item(d):'';
  if(e==='hab')return d.nome?hab(d):'';
  return '';
}
function renderAsc(){
  const b=$('#ascbody');if(!b)return;
  const a=ascLer();
  if(!a){b.innerHTML='<p class="mut">Nenhuma criação em andamento.</p>';return}
  const e=a.etapas[a.i],d=a.dados,fim=e==='revisao';
  let h=`<p class="mut">${ASC_TIPOS[a.tipo]}${d.nome?' · <b>'+esc(d.nome)+'</b>':''}${a.etapas.length>1?` · etapa ${Math.min(a.i+1,a.etapas.length)} de ${a.etapas.length}`:''}</p>`;
  h+=a.msgs.slice(-12).map(m=>`<div class="ascm ${m.r==='u'?'u':''}">${esc(m.t)}</div>`).join('');
  if(!fim){
    h+=`<h3 class="lh">${ASC_ETAPAS[e].n}</h3>`;
    if(e==='visual'||e==='imagem'){
      if(e==='imagem')h+=`<div class="portrait"><div class="pframe">${d.retrato?imgTag(d.retrato,'','Imagem'):'<span>🖼️<br>sem imagem</span>'}</div><div class="pbtns"><button class="btn sm pri" data-act="ascGerar">🎨 ${d.retrato?'Gerar outra':'Gerar imagem'}</button><button class="btn sm" data-act="ascCopiar">📋 Copiar prompt</button><button class="btn sm" data-act="ascEnviar">📁 Enviar imagem pronta</button></div></div>`;
      if(a.prop||e==='imagem')h+=`<label>Prompt completo (inglês)</label><textarea data-asc="visual_en" rows="6" placeholder="Pode colar aqui o prompt que você escreveu por fora">${esc(d.visual_en||'')}</textarea><label>🔒 Essência travada (usada nas cenas)</label><textarea data-asc="essencia" maxlength="${ESS_MAX}" rows="3">${esc(d.essencia||'')}</textarea>`;
    }else{const r=ascResumo(e,d);if(a.prop&&r)h+=`<div class="card">${r}</div>`}
    if(!a.prop&&e!=='imagem')h+=`<p class="hint">${ASC_ETAPAS[e].pede}</p>`;
    h+=`<textarea id="ascin" rows="3" placeholder="${a.prop?'O que quer mudar?':'Escreva aqui…'}">${esc(a.texto||'')}</textarea>`
      +`<div class="row"><button class="btn pri" data-act="ascEnviarTexto">${a.prop?'✏️ Ajustar':'➤ Enviar'}</button>`
      +(a.prop||e==='imagem'?`<button class="btn pri" data-act="ascOk">✅ Concordo</button>`:'')
      +(a.etapas.length>1&&e!=='conceito'&&e!=='imagem'?`<button class="btn sm" data-act="ascPular">Pular etapa</button>`:'')+`</div>`;
  }else{
    h+=`<h3 class="lh">Revisão final</h3><div class="card">${d.retrato?`<div class="nh">${avatar(d.retrato,d.nome)}<b>${esc(d.nome||'')}</b></div>`:''}${a.etapas.filter(x=>x!=='visual'&&x!=='imagem').map(x=>ascResumo(x,d)).join('<hr>')}${d.essencia?`<div><b>🔒 Essência:</b> ${esc(d.essencia)}</div>`:''}</div>`
      +`<p class="hint">Nada foi salvo na ficha ainda.</p><div class="row"><button class="btn pri" data-act="ascSalvar" style="width:100%">💾 Salvar na ficha</button></div>`;
  }
  h+=`<div class="row">${a.i>0?'<button class="btn sm" data-act="ascVoltar">← Etapa anterior</button>':''}<button class="btn sm" data-act="ascApagar">🗑️ Descartar</button></div>`;
  b.innerHTML=h;hydrate(b);
}

/* ---- conversa ---- */
function ascContexto(a){
  const d=clone(a.dados);delete d.retrato;
  return `AMBIENTAÇÃO: ${cortar(G.studio.lore,1500)||'(livre)'}\nPREMISSA: ${cortar(G.studio.premise,600)||'—'}\nPERFIL DE REALIDADE: ${REAL[G.studio.reality]}\n`
    +(a.tipo==='item'||a.tipo==='hab'?`PERSONAGEM QUE VAI RECEBER: ${G.char.nome||'—'} (nível ${G.char.nivel}${G.char.classe?', '+G.char.classe:''}); habilidades: ${G.char.habilidades.map(h=>h.nome).join(', ')||'—'}; itens: ${G.char.inventario.map(i=>i.nome).join(', ')||'—'}\n`:`FICHA EM CONSTRUÇÃO (${ASC_TIPOS[a.tipo]}): ${cortar(JSON.stringify(d),5000)}\n`)
    +`CONVERSA RECENTE:\n${a.msgs.slice(-8).map(m=>(m.r==='u'?'Jogador: ':'Você: ')+m.t).join('\n')||'—'}`;
}
/* aplica a proposta da IA no rascunho; devolve um aviso quando precisa ajustar */
function ascAplicar(a,e,j){
  const d=a.dados,txt=k=>{if(typeof j[k]==='string'&&j[k].trim())d[k]=j[k].trim()};
  if(e==='conceito'){['nome','classe','papel','descricao_pt','personalidade','motivacao_ou_trauma','estado_emocional'].forEach(txt);if(j.falas)d.falas=Array.isArray(j.falas)?j.falas.join('\n'):String(j.falas);d.nome=trimNome(d.nome)}
  else if(e==='visual'||e==='imagem'){
    txt('visual_en');
    if(typeof j.essencia==='string'&&j.essencia.trim()){let s=j.essencia.trim();if(s.length>ESS_MAX)s=s.slice(0,ESS_MAX).replace(/,[^,]*$/,'');d.essencia=s}
  }else if(e==='atributos'){
    if(!j.atributos_base)return '';
    const x={};ATRS.forEach(k=>x[k]=clamp(int(j.atributos_base[k],10),1,99));
    d.atributos_base=dentroPB(x)?x:ajustarPointBuy(x);
    return dentroPB(x)?'':'Ajustei os números para as regras do nível 1 (point buy).';
  }else if(e==='habilidades'){if(Array.isArray(j.habilidades))d.habilidades=normHabs(j.habilidades).slice(0,8)}
  else if(e==='itens'){if(Array.isArray(j.inventario))d.inventario=j.inventario.map(normalizeItem).filter(Boolean).slice(0,10)}
  else if(e==='item'){const it=normalizeItem(Object.assign({},d,j));if(it&&String(j.nome||d.nome||'').trim())Object.assign(d,it)}
  else if(e==='hab'){if(String(j.nome||d.nome||'').trim())Object.assign(d,normalizeHab(Object.assign({},d,j)))}
  return '';
}
function ascTemProposta(e,d){
  if(e==='conceito')return !!(d.nome&&d.descricao_pt);
  if(e==='visual')return !!(d.visual_en||d.essencia);
  if(e==='atributos')return !!d.atributos_base;
  if(e==='habilidades')return Array.isArray(d.habilidades);
  if(e==='itens')return Array.isArray(d.inventario);
  return !!d.nome;
}
async function ascFalar(){
  const a=ascLer();if(!a||busyGuard())return;
  const texto=String(a.texto||'').trim();if(!texto){toast('Escreva o que você imagina');return}
  const e=a.etapas[a.i],esquema=e==='conceito'?ASC_PEDIDO[a.tipo]:e==='imagem'?ASC_PEDIDO.visual:ASC_PEDIDO[e];
  const sys=`Você é o ASSISTENTE DE CRIAÇÃO de um RPG narrativo. Conversa em português do Brasil, curta e direta, e constrói a ficha junto com o jogador, uma etapa por vez. Etapa atual: ${ASC_ETAPAS[e].n}.
REGRAS: siga os detalhes que o jogador deu, sem contrariá-los; complete o que faltar; em ajustes, mude só o que foi pedido e devolva a etapa COMPLETA (listas inteiras); poder coerente com nível 1 e com a realidade (modificadores de item entre -2 e +3); personagens são sempre adultos.
Em "fala", diga em 1 a 3 frases o que montou e pergunte se ele concorda ou o que quer mudar.
Devolva SOMENTE JSON: {"fala":"","dados":{${esquema}}}`;
  UI.run=true;setBusy('✨ Assistente pensando…');
  try{
    const j=await geminiJson({parts:[{text:`${ascContexto(a)}\n\nPEDIDO DO JOGADOR: ${texto.slice(0,6000)}`}],system:sys,temp:0.7,think:0});
    if(ASC!==a)return;
    const aviso=ascAplicar(a,e,j&&j.dados||{});
    a.msgs.push({r:'u',t:texto.slice(0,1500)},{r:'a',t:[String(j.fala||'Pronto. Concorda?').slice(0,800),aviso].filter(Boolean).join(' ')});
    a.msgs=a.msgs.slice(-20);a.texto='';if(e!=='imagem')a.prop=ascTemProposta(e,a.dados);ascGravar();
  }catch(err){uiAlert(err.message||String(err))}
  finally{UI.run=false;setBusy('');renderAsc()}
}
function ascIr(a,i){
  a.i=i;a.texto='';
  if(i>=a.etapas.length)a.etapas=[...a.etapas,'revisao'];
  const e=a.etapas[a.i];
  a.prop=e!=='revisao'&&e!=='imagem'&&(a.voltou||e==='visual')&&ascTemProposta(e,a.dados);
  ascGravar();renderAsc();const s=$('#sh-asc .sb');if(s)s.scrollTop=s.scrollHeight;
}
function ascAvancar(){
  const a=ascLer();if(!a)return;
  const e=a.etapas[a.i];
  a.etapas=a.etapas.filter(x=>x!=='revisao');
  a.msgs.push({r:'a',t:`✅ ${ASC_ETAPAS[e].n}: aprovado.`});
  ascIr(a,a.i+1);
}
async function ascGerarImagem(){
  const a=ascLer();if(!a||busyGuard())return;
  const d=a.dados;if(!String(d.visual_en||'').trim()){uiAlert('Falta o prompt completo.');return}
  UI.run=true;
  try{
    const res=await cascade(`${estiloArte()}, character portrait, three-quarter body, simple background, ${d.visual_en}`.slice(0,2000),Math.floor(Math.random()*3),setBusy);
    const id=await Img.put(await resizeBlob(res.blob,768,'image/jpeg',0.88),{historia:a.sid,tipo:a.tipo==='npc'?'npc':'personagem',nome:d.nome||ASC_TIPOS[a.tipo],gal:false});
    if(ASC!==a){await Img.del(id);return}
    const velho=d.retrato;d.retrato=id;ascGravar();await ascSoltarImagem(velho);
  }catch(e){await uiAlert(e.message||String(e))}
  finally{UI.run=false;setBusy('');renderAsc()}
}

/* ---- salvar na ficha ---- */
async function ascSalvar(){
  const a=ascLer();if(!a||busyGuard())return;
  const d=a.dados,aprovou=e=>a.etapas.includes(e);
  if(!String(d.nome||'').trim()){uiAlert('Falta o nome. Volte à primeira etapa.');return}
  if(a.tipo==='item'){
    const it=normalizeItem(Object.assign({},d,{id:uid()}));
    mudarChar(c=>upsert(c.inventario,it,'id'));emSnaps(s=>upsert(s.char.inventario,it,'id'));
  }else if(a.tipo==='hab'){
    const h=normalizeHab(d);
    if(G.char.habilidades.some(x=>norm(x.nome)===norm(h.nome))){uiAlert('Já existe uma habilidade com esse nome.');return}
    G.char.habilidades.push(h);emSnaps(s=>upsert(s.char.habilidades,h,'nome'));
  }else if(a.tipo==='char'){
    const c=G.char,campos=['nome','classe','descricao_pt','visual_en','essencia','retrato'];
    campos.forEach(k=>{if(d[k])c[k]=d[k]});
    mirrorChar(...campos);
    if(aprovou('atributos')&&!ascComecou()){
      if(d.atributos_base){c.atributos_base=clone(d.atributos_base);c.auto_recursos=true;autoRecursos(c)}
      if(Array.isArray(d.habilidades))c.habilidades=normHabs(d.habilidades);
      if(Array.isArray(d.inventario))c.inventario=d.inventario.map(normalizeItem).filter(Boolean);
      const t=calcularStatusTotais(c);c.hp=t.hp_max;c.mp=t.mp_max;
    }
  }else if(a.npcId){
    const n=G.npcs.find(x=>x.id===a.npcId);if(!n){uiAlert('Esse NPC não existe mais.');return}
    ['visual_en','essencia','retrato'].forEach(k=>{if(d[k])n[k]=d[k]});n.manual=true;emSnaps(s=>upsert(s.npcs,n,'id'));
  }else{
    if(G.npcs.some(x=>norm(x.nome)===norm(d.nome))){uiAlert('Já existe um NPC com esse nome. Volte à primeira etapa e mude o nome.');return}
    const n=normalizeNpc(Object.assign({},d,{id:uid(),manual:true,presente_na_cena:true,nivel:1,auto_recursos:true}));
    const t=calcularStatusTotais(n);n.hp=t.hp_max;n.mp=t.mp_max;
    upsert(G.npcs,n,'id');emSnaps(s=>upsert(s.npcs,n,'id'));
  }
  if(d.retrato)Img.update(d.retrato,{gal:true});
  ASC=null;ascGravar();save(true);closeSheet('asc',true);refreshChar();
  toast(`${d.nome} salvo na ficha`);
}
document.addEventListener('input',e=>{
  const el=e.target;if(!ASC)return;
  if(el.id==='ascin'){ASC.texto=el.value;ascGravar()}
  else if(el.dataset&&el.dataset.asc){ASC.dados[el.dataset.asc]=el.value;ascGravar()}
});
$('#ascfile').addEventListener('change',async ev=>{
  const f=ev.target.files[0];ev.target.value='';const a=ascLer();if(!f||!a)return;
  try{
    const id=await Img.put(await resizeBlob(f,1024,'image/jpeg',0.9),{historia:a.sid,tipo:a.tipo==='npc'?'npc':'personagem',nome:a.dados.nome||ASC_TIPOS[a.tipo],gal:false});
    const velho=a.dados.retrato;a.dados.retrato=id;ascGravar();await ascSoltarImagem(velho);renderAsc();
  }catch(e){uiAlert('Não consegui ler essa imagem.')}
});
const A53={
  asc:b=>abrirAssistente(b.dataset.tipo,b.dataset.id||''),
  ascEnviarTexto:()=>ascFalar(),
  ascOk:()=>ascAvancar(),
  ascPular:()=>{const a=ascLer();if(!a)return;const e=a.etapas[a.i],orig=ascNovo(a.tipo,a.npcId).dados,k={atributos:'atributos_base',habilidades:'habilidades',itens:'inventario'}[e];
    a.etapas=a.etapas.filter(x=>x!=='revisao');if(k){if(orig[k])a.dados[k]=orig[k];else delete a.dados[k]}ascIr(a,a.i+1)},
  ascVoltar:()=>{const a=ascLer();if(!a||a.i<1)return;a.voltou=true;a.etapas=a.etapas.filter(x=>x!=='revisao');ascIr(a,a.i-1)},
  ascApagar:async()=>{if(!(await uiConfirm('Descartar esta criação? Nada dela vai para a ficha.','Descartar')))return;await ascDescartar();closeSheet('asc',true)},
  ascGerar:()=>ascGerarImagem(),
  ascCopiar:async()=>{const a=ascLer(),t=a&&String(a.dados.visual_en||'').trim();if(!t){toast('Campo vazio');return}toast(await copyText(t)?'Prompt copiado!':'Não consegui copiar')},
  ascEnviar:()=>$('#ascfile').click(),
  ascSalvar:()=>ascSalvar()
};
Object.assign(A,A53);

/* ================= V4.13.1 · GUIA DE EDIÇÃO (conversa que propõe; quem aplica é o jogador) ================= */
UI.guias={};
const GUIA_BASE={hab:'hab',npchab:'hab',item:'item',npcitem:'item',npc:'npc',npcatr:'atr',atr:'atr',vis:'vis',npcvis:'vis',npcbest:'best'};
const GUIA_VIVO=['atr','vis'];   /* aplicam na hora (com Desfazer); os demais só preenchem o formulário */
const GUIA_NPC=['npc','npcatr','npchab','npcitem','npcvis','npcbest'];
const GUIA_ROT={hab:'esta habilidade',npchab:'esta habilidade do NPC',item:'este item',npcitem:'este item do NPC',npc:'este NPC',npcatr:'os atributos do NPC',atr:'os seus atributos',vis:'a sua identidade visual (descrição, prompt completo e essência)',npcvis:'a identidade visual do NPC (descrição, prompt completo e essência)',npcbest:'a ficha de combate deste inimigo (espécie, ataques, tática, fraquezas e saque)'};
const GUIA_RAPIDO=['Complete o que estiver vazio e deixe tudo coerente com a ambientação e com o nível.','Revise e corrija o que destoar da ambientação ou passar do limite do nível, mudando o mínimo possível.'];
/* limites por nível: o app corta qualquer proposta que passe disto */
const limitesNivel=n=>{n=Math.max(1,int(n,1));const mod=Math.min(6,2+Math.floor(n/5));return {n,mod,hp:mod*10,mp:mod*5,soma:mod*2,custo:Math.min(80,5+n*3),habsItem:2}};
const guiaSolto=kind=>['npcatr','npchab','npcitem','npcbest'].includes(kind)&&!!UI.draft&&UI.draft.data.cat==='inimigo';
/* inimigos do Bestiário: a IA decide tudo pela ambientação, temas e dificuldade (sem limites numéricos do app) */
const guiaLimites=kind=>guiaSolto(kind)?{n:guiaNivel(kind),mod:99,hp:9999,mp:9999,soma:9999,custo:9999,habsItem:8,solto:true}:limitesNivel(guiaNivel(kind));
function guiaLimiteTxt(base,L){
  if(base==='vis')return 'prompt completo até 2000 caracteres e essência até '+ESS_MAX;
  if(L.solto)return 'sem limites fixos: a IA decide pela ambientação, pelos temas e pela dificuldade';
  if(base==='hab')return `custo de MP até ${L.custo}`;
  if(base==='item')return `bônus até ±${L.mod} por atributo (soma dos positivos até ${L.soma}), HP máx até ±${L.hp}, MP máx até ±${L.mp}, até ${L.habsItem} habilidades por item, custo de MP até ${L.custo}`;
  if(base==='atr')return 'nível 1 sem ajuste livre = Point Buy de 27 pontos; nos demais casos o guia só redistribui o total de pontos atual';
  return '';
}
function guiaCtx(kind){
  const D=UI.draft,S=UI.sub;
  if(kind==='atr')return G.kind==='guide'?null:{alvo:G.char,key:'atr'};
  if(kind==='vis')return G.kind==='guide'?null:{alvo:G.char,key:'vis'};
  if(!D)return null;
  if(kind==='hab')return D.type==='hab'?{alvo:D.data,key:'hab'+D.i}:null;
  if(kind==='item')return D.type==='item'?{alvo:D.data,key:'item'+D.data.id}:null;
  if(D.type!=='npc')return null;
  if(kind==='npc')return S?null:{alvo:D.data,key:'npc'+D.data.id};
  if(kind==='npcatr')return S?null:{alvo:D.data,key:'npcatr'+D.data.id};
  if(kind==='npcvis')return S?null:{alvo:D.data,key:'npcvis'+D.data.id};
  if(kind==='npcbest')return S||D.data.cat!=='inimigo'?null:{alvo:D.data,key:'npcbest'+D.data.id};
  if(kind==='npchab')return S&&S.type==='hab'?{alvo:S.data,key:'npchab'+D.data.id+'_'+S.i}:null;
  if(kind==='npcitem')return S&&S.type==='item'?{alvo:S.data,key:'npcitem'+D.data.id+'_'+S.data.id}:null;
  return null;
}
function guiaGet(kind){
  const c=guiaCtx(kind);if(!c){delete UI.guias[kind];return null}
  let g=UI.guias[kind];
  if(!g||g.key!==c.key)g=UI.guias[kind]={key:c.key,msgs:[],texto:'',prop:null,undo:null};
  return g;
}
const guiaNivel=kind=>GUIA_NPC.includes(kind)&&UI.draft?int(UI.draft.data.nivel,1):G.char.nivel;
const guiaAuto=el=>{if(!el)return;el.style.height='auto';el.style.height=Math.min(el.scrollHeight+4,Math.round(innerHeight*0.4))+'px'};
const guiaRender=kind=>{
  if(GUIA_VIVO.includes(kind))refreshChar();else renderChar();
  document.querySelectorAll('textarea[data-guia]').forEach(guiaAuto);
  const r=[...document.querySelectorAll('#charbody .guiaresp')].pop();
  if(r)setTimeout(()=>{try{r.scrollIntoView({block:'start'})}catch(e){}},60);
};
const guiaTxt=(v,n)=>String(v==null?'':v).replace(/\*\*/g,'').trim().slice(0,n);
/* o que a IA enxerga e pode mudar, por tipo */
function guiaAtual(kind,c){
  const b=GUIA_BASE[kind],a=c.alvo;
  if(b==='hab')return {nome:a.nome||'',tipo:a.tipo==='Passiva'?'Passiva':'Ativa',custo_mp:Math.max(0,int(a.custo_mp)),descricao:a.descricao||''};
  if(b==='item')return clone({nome:a.nome||'',descricao:a.descricao||'',modificadores:Object.assign({},...MODK.map(k=>({[k]:int(a.modificadores&&a.modificadores[k])}))),habilidades:(a.habilidades||[]).map(h=>({nome:h.nome||'',tipo:h.tipo==='Passiva'?'Passiva':'Ativa',custo_mp:Math.max(0,int(h.custo_mp)),descricao:h.descricao||''}))});
  if(b==='best')return {especie:a.especie||'',ataques:a.ataques||'',tatica:a.tatica||'',fraquezas:a.fraquezas||'',saque:a.lootTxt!==undefined?a.lootTxt:(a.loot||[]).map(l=>l.nome+(l.descricao?' — '+l.descricao:'')).join('\n')};
  if(b==='vis')return {descricao_pt:a.descricao_pt||'',visual_en:a.visual_en||'',essencia:a.essencia||''};
  if(b==='npc')return {nome:a.nome||'',papel:a.papel||'',personalidade:a.personalidade||'',motivacao_ou_trauma:a.motivacao_ou_trauma||'',estado_emocional:a.estado_emocional||'',falas:a.falas||'',descricao_pt:a.descricao_pt||''};
  return clone(a.atributos_base);
}
function guiaHab(cur,p,L,av){
  const o=Object.assign({},cur);
  if(p.nome!==undefined&&guiaTxt(p.nome,60))o.nome=guiaTxt(p.nome,60);
  if(p.tipo!==undefined)o.tipo=/passiv/i.test(p.tipo)?'Passiva':'Ativa';
  if(p.descricao!==undefined)o.descricao=guiaTxt(p.descricao,600);
  if(p.custo_mp!==undefined)o.custo_mp=Math.max(0,int(p.custo_mp));
  if(o.custo_mp!==cur.custo_mp&&o.custo_mp>L.custo){av.push(`Custo de MP de "${o.nome}" reduzido de ${o.custo_mp} para ${L.custo} (limite do nível ${L.n}).`);o.custo_mp=L.custo}
  return o;
}
function guiaItem(cur,p,L,av){
  const o=clone(cur);
  if(p.nome!==undefined&&guiaTxt(p.nome,60))o.nome=guiaTxt(p.nome,60);
  if(p.descricao!==undefined)o.descricao=guiaTxt(p.descricao,600);
  if(p.modificadores&&typeof p.modificadores==='object')MODK.forEach(k=>{
    if(p.modificadores[k]===undefined)return;
    const v=int(p.modificadores[k]);
    if(v===cur.modificadores[k]){o.modificadores[k]=v;return}
    const lim=k==='hp_max'?L.hp:k==='mp_max'?L.mp:L.mod,w=clamp(v,-lim,lim);
    if(w!==v)av.push(`${ATR_LBL(k)} limitado a ${w>0?'+':''}${w} (nível ${L.n}).`);
    o.modificadores[k]=w;
  });
  let cortou=false;
  for(let g=0;g<60&&ATRS.reduce((s,k)=>s+Math.max(0,o.modificadores[k]),0)>L.soma;g++){
    const k=ATRS.filter(x=>o.modificadores[x]>0&&o.modificadores[x]!==cur.modificadores[x]).sort((x,y)=>o.modificadores[y]-o.modificadores[x])[0];
    if(!k)break;o.modificadores[k]--;cortou=true;
  }
  if(cortou)av.push(`Soma dos bônus de atributo limitada a ${L.soma} (nível ${L.n}).`);
  if(Array.isArray(p.habilidades)){
    const lista=p.habilidades.map(h=>{
      if(!h||typeof h!=='object')return null;
      const base=cur.habilidades.find(x=>norm(x.nome)===norm(h.nome))||{nome:'',tipo:'Ativa',custo_mp:0,descricao:''};
      const r=guiaHab(base,h,L,av);return r.nome?r:null;
    }).filter(Boolean),max=Math.max(L.habsItem,cur.habilidades.length);
    if(lista.length>max)av.push(`Deixei só ${max} habilidades no item (limite do nível ${L.n}).`);
    o.habilidades=lista.slice(0,max);
  }
  return o;
}
function guiaNpc(cur,p){
  const o=Object.assign({},cur),n={nome:60,papel:80,personalidade:700,motivacao_ou_trauma:700,estado_emocional:80,descricao_pt:900};
  Object.keys(n).forEach(k=>{if(p[k]!==undefined&&guiaTxt(p[k],n[k]))o[k]=guiaTxt(p[k],n[k])});
  if(p.falas!==undefined){const f=Array.isArray(p.falas)?p.falas.join('\n'):String(p.falas);if(f.trim())o.falas=f.trim().slice(0,900)}
  return o;
}
function guiaVis(cur,p,av){
  const o=Object.assign({},cur);
  if(p.descricao_pt!==undefined&&guiaTxt(p.descricao_pt,900))o.descricao_pt=guiaTxt(p.descricao_pt,900);
  if(p.visual_en!==undefined&&guiaTxt(p.visual_en,2000))o.visual_en=guiaTxt(p.visual_en,2000);
  if(p.essencia!==undefined&&guiaTxt(p.essencia,2000)){
    let e=guiaTxt(p.essencia,2000);
    if(e.length>ESS_MAX){e=e.slice(0,ESS_MAX).replace(/,[^,]*$/,'');av.push(`A essência passou de ${ESS_MAX} caracteres e foi encurtada.`)}
    o.essencia=e;
  }
  return o;
}
function guiaBest(cur,p){
  const o=Object.assign({},cur),n={especie:60,ataques:300,tatica:300,fraquezas:200};
  Object.keys(n).forEach(k=>{const v=Array.isArray(p[k])?p[k].join('; '):p[k];if(v!==undefined&&guiaTxt(v,n[k]))o[k]=guiaTxt(v,n[k])});
  if(p.saque!==undefined){const t=(Array.isArray(p.saque)?p.saque.map(x=>x&&typeof x==='object'?x.nome+(x.descricao?' — '+x.descricao:''):x).join('\n'):String(p.saque)).trim();if(t)o.saque=t.split('\n').slice(0,8).join('\n').slice(0,900)}
  return o;
}
function guiaAtr(cur,p,livre,av,solto){
  const a={};ATRS.forEach(k=>a[k]=clamp(int(p&&p[k],cur[k]),1,99));
  if(solto)return a;
  if(!livre){const r=ajustarPointBuy(a);if(ATRS.some(k=>r[k]!==a[k]))av.push('Ajustei os números ao Point Buy de 27 pontos.');return r}
  const soma=x=>ATRS.reduce((s,k)=>s+x[k],0),teto=soma(cur);
  if(soma(a)>teto){for(let g=0;g<400&&soma(a)>teto;g++){const k=ATRS.filter(x=>a[x]>1).sort((x,y)=>a[y]-a[x])[0];a[k]--}av.push(`Mantive o total de ${teto} pontos: aqui o guia só redistribui (os atributos crescem com o nível).`)}
  return a;
}
function guiaMontar(kind,c,dados,L,av){
  const b=GUIA_BASE[kind],cur=guiaAtual(kind,c);
  if(b==='hab')return guiaHab(cur,dados,L,av);
  if(b==='item')return guiaItem(cur,dados,L,av);
  if(b==='npc')return guiaNpc(cur,dados);
  if(b==='best')return guiaBest(cur,dados);
  if(b==='vis')return guiaVis(cur,dados,av);
  return guiaAtr(cur,dados.atributos_base||dados,kind==='atr'?modoLivreAtr(G.char):npcLivreAtr(c.alvo),av,!!L.solto);
}
function guiaDifs(base,cur,novo){
  const cap=base==='vis'?500:300,out=[],fmt=v=>{v=v==null?'':String(v);return !v?'—':v.length>cap?v.slice(0,cap)+'…':v},cmp=(r,a,b)=>{if(String(a==null?'':a)!==String(b==null?'':b))out.push(`${r}: ${fmt(a)} → ${fmt(b)}`)};
  if(base==='hab'){cmp('Nome',cur.nome,novo.nome);cmp('Tipo',cur.tipo,novo.tipo);cmp('Custo de MP',cur.custo_mp,novo.custo_mp);cmp('Descrição',cur.descricao,novo.descricao)}
  else if(base==='item'){
    cmp('Nome',cur.nome,novo.nome);cmp('Descrição',cur.descricao,novo.descricao);
    MODK.forEach(k=>cmp(ATR_LBL(k),cur.modificadores[k],novo.modificadores[k]));
    const hs=l=>(l||[]).map(h=>`${h.nome} (${h.tipo}${h.custo_mp?', '+h.custo_mp+' MP':''}) ${String(h.descricao||'').slice(0,40)}`).join(' | ');
    cmp('Habilidades do item',hs(cur.habilidades),hs(novo.habilidades));
  }else if(base==='vis'){cmp('Descrição (PT)',cur.descricao_pt,novo.descricao_pt);cmp('Prompt completo (EN)',cur.visual_en,novo.visual_en);cmp('Essência 🔒',cur.essencia,novo.essencia)}
  else if(base==='npc'){[['nome','Nome'],['papel','Papel'],['personalidade','Personalidade'],['motivacao_ou_trauma','Motivação ou trauma'],['estado_emocional','Estado emocional'],['falas','Falas'],['descricao_pt','Descrição']].forEach(([k,r])=>cmp(r,cur[k],novo[k]))}
  else if(base==='best'){[['especie','Espécie'],['ataques','Ataques'],['tatica','Tática'],['fraquezas','Fraquezas'],['saque','Saque']].forEach(([k,r])=>cmp(r,cur[k],novo[k]))}
  else ATRS.forEach(k=>cmp(ATR_INFO[k][1],cur[k],novo[k]));
  return out;
}
function guiaContexto(kind,c,atual){
  const npc=GUIA_NPC.includes(kind),d=npc?UI.draft.data:G.char,b=GUIA_BASE[kind];
  const nomes=l=>(l||[]).map(x=>x.nome).filter(Boolean).join(', ')||'—';
  const dif=normDif(G.studio.difficulty),equip=(d.inventario||[]).filter(i=>i.equipado).map(i=>i.nome+(i.descricao?' — '+i.descricao:'')).join('; ');
  return `AMBIENTAÇÃO: ${cortar(G.studio.lore,1200)||'(livre)'}\nENREDO E TEMAS: ${cortar(G.studio.plot,600)||'—'}\nPERFIL DE REALIDADE: ${REAL[G.studio.reality]}\n${guiaSolto(kind)?`DIFICULDADE: ${dif}x (${DIFS[dif][0]})\n`:''}`
   +`${npc?'NPC':'PERSONAGEM DO JOGADOR'}: ${d.nome||'(sem nome)'}${npc&&d.papel?' ('+d.papel+')':''} · nível ${d.nivel} · classe ${d.classe||'—'} · atributos ${ATRS.map(k=>ATR_INFO[k][0]+' '+d.atributos_base[k]).join(', ')}\n`
   +`Habilidades: ${nomes(d.habilidades)}\nItens: ${nomes(d.inventario)}\n${b==='vis'?`Equipamentos equipados (devem aparecer no visual): ${equip||'—'}\n`:''}\n`
   +`${b==='vis'?'IDENTIDADE VISUAL ATUAL':b==='atr'?'ATRIBUTOS BASE':b==='npc'?'FICHA ATUAL DO NPC':b==='item'?'ITEM ATUAL':b==='best'?'FICHA DE COMBATE ATUAL':'HABILIDADE ATUAL'} (JSON): ${cortar(JSON.stringify(atual),3000)}`;
}
const GUIA_ESQ={
  hab:'{"nome":"","tipo":"Ativa|Passiva","custo_mp":0,"descricao":""}',
  item:'{"nome":"","descricao":"","modificadores":{"hp_max":0,"mp_max":0,"forca":0,"agilidade":0,"vigor":0,"inteligencia":0,"foco":0,"carisma":0},"habilidades":[{"nome":"","tipo":"Ativa|Passiva","custo_mp":0,"descricao":""}]}',
  npc:'{"nome":"","papel":"","personalidade":"","motivacao_ou_trauma":"","estado_emocional":"","falas":"uma fala por linha","descricao_pt":""}',
  vis:'{"descricao_pt":"aparência em português","visual_en":"prompt técnico em INGLÊS, bem detalhado: idade aparente, rosto, cabelo, olhos, pele, corpo, marcas, cada peça de roupa com cor e material, equipamentos; sem fundo, pose, estilo artístico nem nomes","essencia":"resumo em inglês, tags separadas por vírgula, até 380 caracteres, mantendo os traços que mais identificam"}',
  best:'{"especie":"","ataques":"","tatica":"","fraquezas":"","saque":"um item por linha: Nome — descrição"}',
  atr:'{"atributos_base":{"forca":10,"agilidade":10,"vigor":10,"inteligencia":10,"foco":10,"carisma":10}}'
};
async function guiaEnviar(kind,forcado){
  if(busyGuard())return;
  const g=guiaGet(kind);if(!g)return;
  const texto=String(forcado||g.texto||'').trim();if(!texto){toast('Escreva o que quer ajustar');return}
  const c=guiaCtx(kind),b=GUIA_BASE[kind],L=guiaLimites(kind),atual=guiaAtual(kind,c),lim=guiaLimiteTxt(b,L);
  const sys=`Você é o GUIA DE EDIÇÃO de um RPG narrativo. Conversa em português do Brasil, curta e direta, e ajuda o jogador a preencher e ajustar ${GUIA_ROT[kind]}. Você só CONVERSA e PROPÕE: nada é gravado até o jogador aplicar e salvar.
REGRAS: obedeça ao pedido e mude só o que foi pedido, completando campos vazios quando ele pedir; mantenha coerência com a ambientação, os temas do enredo, a realidade e o nível; personagens são sempre adultos; não invente nomes de obras protegidas.${b==='vis'?`\nIDENTIDADE VISUAL: a essência entra nas cenas palavra por palavra e o prompt completo é a referência para gerar imagens por fora; mantenha os dois coerentes com a descrição em português e com os equipamentos; só mude o que o jogador pedir.`:L.solto?`\nINIMIGO DO BESTIÁRIO: você tem liberdade total; decida força, bônus, custos e habilidades pela ambientação, pelos temas, pelo perfil de realidade e pela dificuldade, sem limites numéricos fixos.`:lim?`\nLIMITES DO NÍVEL ${L.n} (o app corta o que passar): ${lim}.`:''}
Se o jogador só perguntar ou pedir opinião, devolva "dados": null. Quando propuser, devolva os campos COMPLETOS do esquema (listas inteiras).
Em "fala", diga em 1 a 3 frases o que propõe e por quê.
Devolva SOMENTE JSON: {"fala":"","dados":null ou ${GUIA_ESQ[b]}}`;
  const user=`${guiaContexto(kind,c,atual)}\n\nCONVERSA RECENTE:\n${g.msgs.slice(-6).map(m=>(m.r==='u'?'Jogador: ':'Guia: ')+m.t).join('\n')||'—'}\n\nPEDIDO DO JOGADOR: ${texto.slice(0,3000)}`;
  UI.run=true;setBusy('🧭 Guia pensando…');
  try{
    const j=await textAI(sys,user,{json:true,temp:0.7})||{};
    const c2=guiaCtx(kind);if(UI.guias[kind]!==g||!c2||c2.key!==g.key)return;
    const av=[];let prop=null;
    if(j.dados&&typeof j.dados==='object'){const novo=guiaMontar(kind,c2,j.dados,L,av),difs=guiaDifs(b,atual,novo);if(difs.length)prop={novo,difs}}
    g.msgs.push({r:'u',t:texto.slice(0,3000)},{r:'a',t:[guiaTxt(j.fala||(prop?'Veja a proposta abaixo.':'Entendi.'),2000),...av].join(' ')});
    g.msgs=g.msgs.slice(-12);g.texto='';g.prop=prop;
  }catch(e){uiAlert(e.message||String(e))}
  finally{UI.run=false;setBusy('');guiaRender(kind)}
}
function guiaAplicar(kind){
  const g=guiaGet(kind);if(!g||!g.prop)return;
  const c=guiaCtx(kind),b=GUIA_BASE[kind],novo=clone(g.prop.novo);
  if(b==='vis'){
    if(kind==='vis'){g.undo=guiaAtual('vis',c);Object.assign(c.alvo,novo);mirrorChar('descricao_pt','visual_en','essencia');save()}
    else Object.assign(c.alvo,novo);
  }else if(b==='atr'){
    if(kind==='atr'){g.undo=clone(G.char.atributos_base);UI.livreAtr=modoLivreAtr(G.char);setAtributos(novo);save()}
    else{c.alvo.atributos_base=novo;if(c.alvo.auto_recursos)autoRecursos(c.alvo)}
  }else if(b==='best'){const {saque,...r}=novo;Object.assign(c.alvo,r,{lootTxt:saque,fichaGerada:true})}
  else Object.assign(c.alvo,novo);
  g.msgs.push({r:'a',t:GUIA_VIVO.includes(kind)?'✅ Aplicado na sua ficha.':'✅ Aplicado no formulário. Confira e toque em 💾 Salvar para gravar.'});
  g.prop=null;guiaRender(kind);toast(GUIA_VIVO.includes(kind)?'Ajustado':'Aplicado — falta 💾 Salvar');
}
function guiaHTML(kind){
  const g=guiaGet(kind);if(!g)return '';
  const b=GUIA_BASE[kind],L=guiaLimites(kind),lim=guiaLimiteTxt(b,L),pre=b==='vis'?'Regras':L.solto?'Inimigo':`Limites do nível ${L.n}`;
  let h=`<p class="hint">Converse para ajustar ${GUIA_ROT[kind]}. A IA só propõe: você confere e toca em ✅ Aplicar${GUIA_VIVO.includes(kind)?' (vale na hora, com ↩️ Desfazer)':'; nada é gravado até 💾 Salvar'}.${lim?` ${pre}: ${lim}.`:''}</p>`;
  const ult=g.msgs.slice(-2),ant=g.msgs.slice(0,-2);
  if(ant.length)h+=det('gh-'+kind,`Conversa anterior (${ant.length})`,ant.map(m=>`<div class="ascm ${m.r==='u'?'u':''}">${esc(m.t)}</div>`).join(''),false);
  h+=ult.map(m=>m.r==='u'?`<div class="guiaq">${esc(m.t)}</div>`:`<div class="guiaresp">${esc(m.t)}</div>`).join('');
  if(g.prop)h+=`<div class="card"><b>📝 Proposta</b><ul class="gdl">${g.prop.difs.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><div class="row"><button class="btn sm pri" data-act="guiaAplicar" data-k="${kind}">✅ Aplicar</button><button class="btn sm" data-act="guiaDescartar" data-k="${kind}">Descartar</button></div></div>`;
  if(g.undo)h+=`<div class="row"><button class="btn sm" data-act="guiaDesfazer" data-k="${kind}">↩️ Desfazer último ajuste</button></div>`;
  h+=`<textarea data-guia="${kind}" class="guiat" rows="6" placeholder="Ex.: deixe mais sombrio · troque por fogo · reduza o custo…">${esc(g.texto)}</textarea><div class="row"><button class="btn sm pri" data-act="guiaEnviar" data-k="${kind}">➤ Enviar</button><button class="btn sm" data-act="guiaRapido" data-k="${kind}" data-i="0">✨ Completar o que falta</button><button class="btn sm" data-act="guiaRapido" data-k="${kind}" data-i="1">⚖️ Revisar pelo nível</button></div>`;
  return det('gd-'+kind,'🧭 Guia de IA — ajustar conversando'+(g.prop?' · 📝':''),h,false);
}
const A4131={
  guiaEnviar:b=>guiaEnviar(b.dataset.k),
  guiaRapido:b=>guiaEnviar(b.dataset.k,GUIA_RAPIDO[+b.dataset.i]),
  guiaAplicar:b=>guiaAplicar(b.dataset.k),
  guiaDescartar:b=>{const g=guiaGet(b.dataset.k);if(g){g.prop=null;guiaRender(b.dataset.k)}},
  guiaDesfazer:b=>{const k=b.dataset.k,g=guiaGet(k);if(!g||!g.undo)return;
    if(k==='vis'){Object.assign(G.char,g.undo);mirrorChar('descricao_pt','visual_en','essencia')}else setAtributos(g.undo);
    g.undo=null;g.msgs.push({r:'a',t:k==='vis'?'↩️ Voltei à identidade visual de antes.':'↩️ Voltei aos atributos de antes.'});save();guiaRender(k)},
  studioSalvar:()=>{save(true);closeSheet('studio',true);toast('✅ Alterações salvas')}
};
Object.assign(A,A4131);
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.guia;if(!k)return;const g=guiaGet(k);if(g)g.texto=e.target.value;guiaAuto(e.target)});
document.addEventListener('toggle',e=>{if(e.target.open)e.target.querySelectorAll('textarea[data-guia]').forEach(guiaAuto)},true);
/* grava na hora ao minimizar ou fechar o app (o salvamento normal espera 250 ms) */
window.addEventListener('pagehide',()=>{try{save(true)}catch(e){}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){try{save(true)}catch(e){}}});

/* ================= V4.14 · EDIÇÕES DE MEMÓRIA E CÓDICE SOBREVIVEM AO RE-ROLAR ================= */
function espFatos(antes,depois){
  const sai=antes.filter(x=>!depois.includes(x)),entra=depois.filter(x=>!antes.includes(x));
  if(!sai.length&&!entra.length)return;
  G.msgs.forEach(m=>{const s=m.snap;if(!s||!Array.isArray(s.facts))return;
    sai.forEach((v,i)=>{const k=s.facts.indexOf(v);if(k<0)return;if(i<entra.length)s.facts[k]=entra[i];else s.facts.splice(k,1)});
    entra.slice(sai.length).forEach(x=>{if(!s.facts.includes(x))s.facts.push(x)});
  });
}
/* missões e facções: chave = 'missoes' | 'facs'. Reputação replica só a diferença */
function espItem(chave,obj,campo,antes){G.msgs.forEach(m=>{const x=m.snap&&(m.snap[chave]||[]).find(y=>y.id===obj.id);if(!x)return;
  if(campo==='rep')x.rep=clamp(x.rep+obj.rep-antes,-100,100);else x[campo]=obj[campo];
  if(chave==='missoes')x.editado=obj.editado;x.upd=obj.upd})}
function espNovo(chave,obj){G.msgs.forEach(m=>{const l=m.snap&&m.snap[chave];if(l&&!l.some(x=>x.id===obj.id))l.push(clone(obj))})}
function espFora(chave,id){G.msgs.forEach(m=>{if(m.snap&&m.snap[chave])m.snap[chave]=m.snap[chave].filter(x=>x.id!==id)})}

/* ================= V4.15 · GUIA DE MEMÓRIA E CÓDICE (correções item a item; o jogador marca e aplica) ================= */
const LOTE_ASSUNTOS={miss:['🧭','Missões','as missões'],fac:['🏳️','Facções','as facções e a reputação'],kw:['📖','Keyword Book','o Keyword Book'],regras:['🎬','Regras','as regras de narração e o lembrete'],amb:['🌍','Ambientação','a ambientação do mundo']};
const LOTE_REVISAR='Revise tudo: corrija erros de digitação, ortografia e acentuação e aponte incoerências (contradições, nomes escritos de formas diferentes, estados desatualizados). Mude o mínimo possível.';
const LOTE_COMPLETAR='Complete o que estiver vazio ou fraco e sugira acréscimos coerentes com a ambientação, sem reescrever o que já existe.';
UI.lotes={};UI.loteK='miss';
function loteGet(k){const key=IDX.active+':'+k;let g=UI.lotes[k];if(!g||g.key!==key)g=UI.lotes[k]={key,msgs:[],texto:'',prop:null,undo:null};return g}
/* cada campo sabe ler e gravar o próprio valor (sempre pelo id, para valer mesmo depois de um turno novo) */
function loteCampos(k){
  const L=[],add=c=>L.push(Object.assign({tipo:'texto',max:600},c));
  const studio=(ref,rot,campo,tipo,max)=>add({ref,rot,tipo,max,get:()=>String(G.studio[campo]||''),set:v=>{G.studio[campo]=v}});
  const obj=(ref,rot,achar,campo,extra,pos)=>add(Object.assign({ref,rot,get:()=>{const o=achar();return o?String(o[campo]==null?'':o[campo]):null},set:v=>{const o=achar();if(o)pos(o,campo,v)}},extra));
  if(k==='mem'){
    add({ref:'cronica',rot:'Crônica única',tipo:'linhas',max:2500,get:()=>String(G.summary||''),set:v=>{G.summary=v}});
    (G.facts||[]).forEach((f,i)=>{let atual=f,p=i;add({ref:'fato'+(i+1),rot:'Diário · fato '+(i+1),tipo:'fato',max:200,get:()=>G.facts.includes(atual)?atual:(atual?null:''),set:v=>{
      const old=G.facts.slice(),j=G.facts.indexOf(atual);
      if(j<0){if(!v)return;G.facts.splice(Math.min(p,G.facts.length),0,v)}else if(v)G.facts[j]=v;else{p=j;G.facts.splice(j,1)}
      atual=v;espFatos(old,G.facts)}})});
    (G.caps||[]).forEach(c=>{const a=()=>(G.caps||[]).find(x=>x.id===c.id),set=(o,cp,v)=>{o[cp]=v};
      [['titulo','título',80],['resumo','resumo',1500],['curto','frase curta',200]].forEach(([cp,r,max])=>obj(`cap${c.n}.${cp}`,`Cap. ${c.n} · ${r}`,a,cp,{max},set))});
    (G.livro||[]).forEach((e,i)=>{const a=()=>(G.livro||[]).find(x=>x.id===e.id),set=(o,cp,v)=>{o[cp]=v;o.editado=true;o.upd=Date.now()};
      [['nome','nome',80],['resumo','resumo',700],['estado','estado atual',300],['notas','intenções/notas',500]].forEach(([cp,r,max])=>{if(String(e[cp]||''))obj(`livro${i+1}.${cp}`,`Livro · ${e.nome} · ${r}`,a,cp,{max,nome:cp==='nome'},set)})});
  }else if(k==='miss'){
    (G.missoes||[]).forEach((q,i)=>{const a=()=>(G.missoes||[]).find(x=>x.id===q.id),set=(o,cp,v)=>{o[cp]=v;if(cp!=='progresso')o.editado=true;o.upd=Date.now();espItem('missoes',o,cp)};
      [['nome','nome',80],['estado','estado',20],['objetivo','objetivo',300],['progresso','progresso',300],['recompensa','recompensa',160]].forEach(([cp,r,max])=>obj(`missao${i+1}.${cp}`,`Missão "${q.nome}" · ${r}`,a,cp,{max,nome:cp==='nome',tipo:cp==='estado'?'enum':'texto',opts:Object.keys(MS_EST)},set))});
  }else if(k==='fac'){
    (G.facs||[]).forEach((f,i)=>{const a=()=>(G.facs||[]).find(x=>x.id===f.id),set=(o,cp,v)=>{const ant=o.rep;o[cp]=cp==='rep'?clamp(int(v),-100,100):v;o.upd=Date.now();espItem('facs',o,cp,ant)};
      [['nome','nome',60],['rep','reputação (-100 a 100)',4],['notas','notas',300]].forEach(([cp,r,max])=>obj(`faccao${i+1}.${cp}`,`Facção "${f.nome}" · ${r}`,a,cp,{max,nome:cp==='nome',tipo:cp==='rep'?'num':'texto'},set))});
  }else if(k==='kw')studio('keyword','Keyword Book','codex','linhas',20000);
  else if(k==='regras'){studio('regras','Regras de narração','rules','linhas',20000);studio('lembrete','Lembrete da IA','reminder','texto',600)}
  else if(k==='amb')studio('lore','Ambientação & Lore','lore','linhas',40000);
  return L;
}
/* calcula o novo valor de um campo; devolve null quando a mudança não se aplica */
function loteNovoValor(c,m){
  const v=c.get();if(v==null)return null;
  let ac=m.acao,d=String(m.depois==null?'':m.depois).replace(/\r/g,'');
  if(c.tipo==='num'||c.tipo==='enum'){
    if(ac==='remover'||!d.trim())return null;
    if(c.tipo==='num'){const n=parseInt(d,10);if(isNaN(n))return null;d=String(clamp(n,-100,100))}
    else{d=norm(d);if(!c.opts.includes(d))return null}
    return d===v?null:d;
  }
  let n=null;
  if(ac==='remover')n=c.tipo==='fato'?'':null;
  else if(ac==='trocar'){const a=String(m.antes||'');if(a&&v.includes(a))n=v.replace(a,()=>d)}
  else if(ac==='acrescentar'){const t=d.trim();if(t&&!v.includes(t))n=v?v.replace(/\s+$/,'')+(c.tipo==='linhas'?'\n':' ')+t:t}
  else if(ac==='definir'){if(d.trim()&&(!v.trim()||c.max<=600))n=d.trim()}   /* texto longo preenchido nunca é sobrescrito inteiro */
  if(n==null||n===v)return null;
  if(c.tipo==='fato')n=n.replace(/\s+/g,' ').trim();
  else if(c.nome&&!n.trim())return null;
  if(n.length>c.max&&n.length>v.length)return null;
  return n;
}
const LOTE_NOVOS={mem:['fato'],miss:['missao'],fac:['faccao']};
function loteNovoItem(k,x){
  if(!x||typeof x!=='object'||!(LOTE_NOVOS[k]||[]).includes(x.tipo))return null;
  const d=x.dados&&typeof x.dados==='object'?x.dados:{},t=(v,n)=>String(v==null?'':v).replace(/\*\*/g,'').trim().slice(0,n),motivo=t(x.motivo,200);
  if(x.tipo==='fato'){const f=t(d.texto||x.dados,200);if(!f||typeof(d.texto||x.dados)!=='string'||G.facts.some(y=>norm(y)===norm(f))||G.facts.length>=30)return null;return {novo:'fato',dados:{texto:f},rot:'Novo fato no Diário',txt:f,motivo}}
  const nome=t(d.nome,x.tipo==='missao'?80:60);if(!nome)return null;
  if(x.tipo==='missao'){if(G.missoes.some(y=>sameName(y.nome,nome))||G.missoes.length>=40)return null;
    const o={nome,estado:'andamento',objetivo:t(d.objetivo,300),progresso:t(d.progresso,300),recompensa:t(d.recompensa,160)};
    return {novo:'missao',dados:o,rot:'Nova missão',txt:[nome,o.objetivo,o.recompensa?'Recompensa: '+o.recompensa:''].filter(Boolean).join(' · '),motivo}}
  if(G.facs.some(y=>sameName(y.nome,nome))||G.facs.length>=20)return null;
  const o={nome,rep:clamp(int(d.rep),-100,100),notas:t(d.notas,300)};
  return {novo:'faccao',dados:o,rot:'Nova facção',txt:`${nome} · ${facRotulo(o.rep)} (${o.rep})${o.notas?' · '+o.notas:''}`,motivo};
}
/* cria o item e devolve a função que o desfaz */
function loteCriar(p){
  if(p.novo==='fato'){const f=p.dados.texto;if(G.facts.includes(f))return null;const old=G.facts.slice();G.facts.push(f);espFatos(old,G.facts);
    return ()=>{const o=G.facts.slice();G.facts=G.facts.filter(x=>x!==f);espFatos(o,G.facts)}}
  const chave=p.novo==='missao'?'missoes':'facs';
  if(G[chave].some(y=>sameName(y.nome,p.dados.nome)))return null;
  const o=Object.assign({id:uid(),upd:Date.now(),origem:'manual'},chave==='missoes'?{turno:turnoAtual(),editado:true}:{},p.dados);
  G[chave].push(o);espNovo(chave,o);
  return ()=>{G[chave]=G[chave].filter(x=>x.id!==o.id);espFora(chave,o.id)};
}
function loteContexto(k){
  const s=G.studio,nomes=l=>(l||[]).map(x=>x.nome).filter(Boolean).join(', ')||'—';
  let t=`${k==='amb'?'':`AMBIENTAÇÃO: ${cortar(s.lore,2500)||'(livre)'}\n`}ENREDO: ${cortar(s.plot,600)||'—'}\nPREMISSA: ${cortar(s.premise,400)||'—'}\nPERFIL DE REALIDADE: ${REAL[s.reality]}\nPERSONAGEM DO JOGADOR: ${G.char.nome||'—'}\nNPCs: ${nomes(G.npcs)}\nLOCAL ATUAL: ${G.local||'—'}`;
  if(k!=='kw'&&String(s.codex||'').trim())t+=`\nKEYWORD BOOK (referência): ${cortar(s.codex,1200)}`;
  if(k!=='mem'&&(G.facts||[]).length)t+=`\nFATOS CRÍTICOS: ${cortar(G.facts.join('; '),1200)}`;
  if((G.caps||[]).length)t+=`\nCAPÍTULOS (resumo): ${cortar(G.caps.slice(-20).map(c=>`${c.n}. ${c.curto||c.titulo}`).join(' | '),1500)}`;
  return t;
}
function loteBlocos(campos){
  const B=[];let cur='';
  campos.forEach(c=>{const l=`[${c.ref}] ${c.rot}: ${JSON.stringify(c.get()||'')}\n`;if(cur&&cur.length+l.length>18000){B.push(cur);cur=''}cur+=l});
  if(cur||!B.length)B.push(cur);
  return B;
}
const loteRender=k=>{
  if(k==='mem')renderMemoria();else renderChar();
  document.querySelectorAll('textarea[data-lotetxt]').forEach(guiaAuto);
  const r=[...document.querySelectorAll(`[data-k="lt-${k==='mem'?'mem':'cod'}"] .guiaresp`)].pop();
  if(r)setTimeout(()=>{try{r.scrollIntoView({block:'start'})}catch(e){}},60);
};
async function loteEnviar(k,forcado){
  if(busyGuard()||G.kind==='guide')return;
  const g=loteGet(k),texto=String(forcado||g.texto||'').trim();if(!texto){toast('Escreva o que quer ajustar');return}
  const campos=loteCampos(k),todos=loteBlocos(campos),blocos=todos.slice(0,6),alvo=k==='mem'?'a memória da história (crônica, Diário de Fatos, capítulos e Livro de Lore)':LOTE_ASSUNTOS[k][2];
  if(k==='mem'&&!campos.some(c=>String(c.get()||'').trim())){toast('A memória ainda está vazia');return}
  const tipos=LOTE_NOVOS[k]||[];
  const sys=`Você é o GUIA DE MEMÓRIA E CÓDICE de um RPG narrativo. Conversa em português do Brasil, curta e direta, e ajuda o jogador a preencher e revisar ${alvo}. Você só PROPÕE: nada muda até o jogador marcar e aplicar.
CAMPOS: cada linha vem como [ref] nome: "valor atual".
AÇÕES em "mudancas":
- "trocar": substitui um trecho. "antes" = cópia EXATA e curta de um trecho do valor atual (o suficiente para ser único); "depois" = o texto novo (vazio apaga o trecho). Use esta ação para corrigir; um item por correção.
- "acrescentar": "depois" é o texto a somar no fim do campo.
- "definir": valor completo, SOMENTE para campo vazio, número, estado ou campo curto.
- "remover": só para fatos do Diário repetidos ou falsos.
${tipos.length?`ITENS NOVOS em "novos" (só quando o jogador pedir para criar ou completar): tipo ${tipos.join(' ou ')}; dados: ${k==='miss'?'{"nome":"","objetivo":"","progresso":"","recompensa":""}':k==='fac'?'{"nome":"","rep":0,"notas":""}':'{"texto":""}'}.\n`:'Não crie itens novos: deixe "novos" vazio.\n'}REGRAS: mude só o que o pedido exigir e preserve o estilo do criador; nunca reescreva um texto inteiro; não invente acontecimentos da história; não altere nomes próprios a não ser para unificar grafias. Se houver contradição e não der para saber qual versão vale, NÃO proponha: pergunte em "fala".${k==='kw'?'\nKEYWORD BOOK: uma regra por linha, no formato "palavra1, palavra2: regra do mundo".':''}${k==='miss'?'\nESTADO de missão: andamento, concluida ou falhou.':''}
Responda SOMENTE JSON puro: {"fala":"","mudancas":[{"ref":"","acao":"trocar|acrescentar|definir|remover","antes":"","depois":"","motivo":""}],"novos":[{"tipo":"","dados":{},"motivo":""}]}`;
  UI.run=true;
  const itens=[],falas=[];let fora=0,erro=null;
  try{
    for(let i=0;i<blocos.length;i++){
      setBusy('🧭 Guia revisando…'+(blocos.length>1?` parte ${i+1} de ${blocos.length}`:''));
      const user=`${loteContexto(k)}\n\nCAMPOS PARA EDITAR${blocos.length>1?` (parte ${i+1} de ${blocos.length})`:''}:\n${blocos[i]||'(nenhum ainda)'}\nCONVERSA RECENTE:\n${g.msgs.slice(-6).map(m=>(m.r==='u'?'Jogador: ':'Guia: ')+m.t).join('\n')||'—'}\n\nPEDIDO DO JOGADOR: ${texto.slice(0,3000)}`;
      const j=await textAI(sys,user,{json:true,temp:0.3})||{};
      if(UI.lotes[k]!==g||g.key!==IDX.active+':'+k)return;
      const f=guiaTxt(j.fala,2000);if(f)falas.push(f);
      (Array.isArray(j.mudancas)?j.mudancas:[]).forEach(m=>{
        const c=m&&campos.find(x=>x.ref===String(m.ref||'').replace(/[\[\]]/g,''));
        const n=c?loteNovoValor(c,m):null;
        if(n==null){fora++;return}
        itens.push({c,m:{acao:m.acao,antes:m.antes,depois:m.depois},rot:c.rot,antes:m.acao==='trocar'?String(m.antes):m.acao==='acrescentar'?'':c.get(),depois:m.acao==='remover'?'':String(m.depois),motivo:guiaTxt(m.motivo,200),marcado:!(c.nome||(c.tipo==='fato'&&!n))});
      });
      (Array.isArray(j.novos)?j.novos:[]).slice(0,8).forEach(x=>{const n=loteNovoItem(k,x);if(n&&!itens.some(y=>y.novo===n.novo&&y.txt===n.txt))itens.push(Object.assign(n,{marcado:true}))});
    }
  }catch(e){erro=e}
  finally{UI.run=false;setBusy('')}
  if(erro&&!itens.length&&!falas.length){uiAlert(erro.message||String(erro));loteRender(k);return}
  if(fora)falas.push(`(${fora} sugestão(ões) não batiam com o texto atual e ficaram de fora.)`);
  if(erro)falas.push('(Parte da revisão falhou: '+(erro.message||erro)+')');
  if(todos.length>blocos.length)falas.push('(A memória é muito grande: revisei só o começo.)');
  g.msgs.push({r:'u',t:texto.slice(0,3000)},{r:'a',t:falas.join('\n')||(itens.length?'Veja as propostas abaixo.':'Não encontrei nada para mudar.')});
  g.msgs=g.msgs.slice(-12);g.texto='';g.prop=itens.length?itens:null;
  loteRender(k);
}
function loteAplicar(k){
  const g=loteGet(k);if(!g.prop||busyGuard())return;
  const sel=g.prop.filter(p=>p.marcado);if(!sel.length){toast('Marque ao menos uma mudança');return}
  const undo=[];let pulou=0;
  sel.forEach(p=>{
    if(p.novo){const u=loteCriar(p);if(u)undo.push(u);else pulou++;return}
    const n=loteNovoValor(p.c,p.m);if(n==null){pulou++;return}
    const v=p.c.get();p.c.set(n);undo.push(()=>p.c.set(v));
  });
  g.prop=null;g.undo=undo.length?undo:null;
  g.msgs.push({r:'a',t:`✅ ${undo.length} mudança(s) aplicada(s).${pulou?` ${pulou} não se aplicava(m) mais.`:''}`});
  save(true);fillStudio();loteRender(k);toast('Aplicado');
}
function loteDesfazer(k){
  const g=loteGet(k);if(!g.undo||busyGuard())return;
  g.undo.slice().reverse().forEach(f=>f());g.undo=null;g.msgs.push({r:'a',t:'↩️ Voltei ao que era antes.'});
  save(true);fillStudio();loteRender(k);
}
function loteCorpo(k){
  const g=loteGet(k),corta=s=>{s=String(s||'');return s.length>300?s.slice(0,300)+'…':s};
  let h=`<p class="hint">A IA só propõe. Você marca o que quer e toca em ✅ Aplicar; dá para desfazer.${k==='mem'?' As mensagens do chat não são alteradas. Trocas de nome e exclusões vêm desmarcadas.':k==='kw'||k==='regras'||k==='amb'?' Só os trechos listados mudam; o resto do texto fica como está.':''}</p>`;
  const ult=g.msgs.slice(-2),ant=g.msgs.slice(0,-2);
  if(ant.length)h+=det('lh-'+k,`Conversa anterior (${ant.length})`,ant.map(m=>`<div class="ascm ${m.r==='u'?'u':''}">${esc(m.t)}</div>`).join(''),false);
  h+=ult.map(m=>m.r==='u'?`<div class="guiaq">${esc(m.t)}</div>`:`<div class="guiaresp">${esc(m.t)}</div>`).join('');
  if(g.prop)h+=`<div class="card"><b>📝 ${g.prop.length} proposta(s)</b>${g.prop.map((p,i)=>`<label class="chk lti"><input type="checkbox" data-lote="${k}" data-i="${i}" ${p.marcado?'checked':''}><span><b>${esc(p.rot)}</b><br>${p.novo?esc(corta(p.txt)):p.m.acao==='acrescentar'?'➕ '+esc(corta(p.depois)):`<span class="mut">${esc(corta(p.antes))||'(vazio)'}</span> → ${esc(corta(p.depois))||'<i>(apagar)</i>'}`}${p.motivo?`<br><small class="mut">${esc(p.motivo)}</small>`:''}</span></label>`).join('')}<div class="row"><button class="btn sm pri" data-act="loteAplicar" data-k="${k}">✅ Aplicar marcadas</button><button class="btn sm" data-act="loteDescartar" data-k="${k}">Descartar</button></div></div>`;
  if(g.undo)h+=`<div class="row"><button class="btn sm" data-act="loteDesfazer" data-k="${k}">↩️ Desfazer último ajuste</button></div>`;
  h+=`<textarea data-lotetxt="${k}" class="guiat" rows="4" placeholder="${k==='mem'?'Ex.: o nome certo é Lyra, não Lira · a ponte caiu no capítulo 2…':'Ex.: crie uma facção de mercadores · deixe mais sombrio…'}">${esc(g.texto)}</textarea><div class="row"><button class="btn sm pri" data-act="loteEnviar" data-k="${k}">➤ Enviar</button><button class="btn sm" data-act="loteRevisar" data-k="${k}">🔍 Revisar erros e incoerências</button>${k==='mem'?'':`<button class="btn sm" data-act="loteCompletar" data-k="${k}">✨ Completar o que falta</button>`}</div>`;
  return h;
}
const loteMemHTML=()=>det('lt-mem','🧭 Guia de IA — revisar a memória'+(loteGet('mem').prop?' · 📝':''),loteCorpo('mem'),false);
function loteCodiceHTML(){
  if(G.kind==='guide')return '';
  const k=UI.loteK;
  return det('lt-cod','🧭 Guia de IA — preencher e revisar'+(loteGet(k).prop?' · 📝':''),`<div class="clsg">${Object.entries(LOTE_ASSUNTOS).map(([id,a])=>`<button type="button" class="cls ${id===k?'on':''}" data-act="loteAssunto" data-k="${id}">${a[0]} ${a[1]}</button>`).join('')}</div>`+loteCorpo(k),false);
}
Object.assign(A,{
  loteAssunto:b=>{UI.loteK=b.dataset.k;renderChar()},
  loteEnviar:b=>loteEnviar(b.dataset.k),
  loteRevisar:b=>loteEnviar(b.dataset.k,LOTE_REVISAR),
  loteCompletar:b=>loteEnviar(b.dataset.k,LOTE_COMPLETAR),
  loteAplicar:b=>loteAplicar(b.dataset.k),
  loteDescartar:b=>{loteGet(b.dataset.k).prop=null;loteRender(b.dataset.k)},
  loteDesfazer:b=>loteDesfazer(b.dataset.k)
});
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.lotetxt;if(!k)return;loteGet(k).texto=e.target.value;guiaAuto(e.target)});
document.addEventListener('change',e=>{const d=e.target.dataset;if(!d||!d.lote)return;const p=(loteGet(d.lote).prop||[])[+d.i];if(p)p.marcado=e.target.checked});
document.addEventListener('toggle',e=>{if(e.target.open)e.target.querySelectorAll('textarea[data-lotetxt]').forEach(guiaAuto)},true);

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