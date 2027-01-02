// =============================================================
//  DO ZERO AO IMPÉRIO — lógica do jogo e interface
// =============================================================

const SAVE_KEY = 'dzi_save_v2';
const $ = id => document.getElementById(id);
const ui = {
  hud: $('hud'), objetivos: $('objetivos'), dialogo: $('dialogo'),
  overlay: $('overlay'), tooltip: $('tooltip'), toasts: $('toasts'),
  obra: $('obra'), barra: $('barra'), dicaObra: $('dica-obra'), menuMovel: $('menu-movel'),
  relogio: $('relogio'),
};

// ---------- Estado ----------
function estadoInicial() {
  return {
    etapa: 'historia',          // 'jogo' depois de começar ('nome' só existe em jogos salvos antes da v2.63)
    dificuldade: 'normal',      // tranquilo | normal | desafiador
    bonusDiario: { ultimo: '', seq: 0 },   // bônus por voltar todo dia (data local AAAA-MM-DD)
    nome: '',
    perfil: perfilPadrao(),
    dinheiro: CONFIG.dinheiroInicial,
    dia: 1,
    reputacao: 0,
    energia: 100,
    segmento: null,
    sala: { conservacao: 5, reparos: {}, parede: null, piso: null, ponto: 'sala' },
    moveis: [],
    empresa: { nome: '', cnpj: false },
    negocio: novoNegocio(),
    equipe: { funcionarios: [], candidatos: [], semana: -1, avisouTio: false },
    marketing: { ativas: [], melhorias: [], historico: [], ultimaVez: {}, jaLancou: false },
    eventos: { mods: [], ultimo: 0, vistos: {} },
    filiais: [],
    expansao: { candidatos: {}, jaFilial: false },
    metas: { nivel: 0, conquistas: [], zerou: false, v: 2 },
    mensagens: [{ de: 'Tio Ernesto', texto: 'A chave tá embaixo do vaso. A sala é sua, capricha! 😉' }],
    naoLidas: 0,
    diario: [],
  };
}
// Limpa um save vindo de fora (backup colado, armazenamento alterado): tira chaves perigosas,
// caracteres que poderiam virar código na tela e números inválidos. Devolve null se não parece um save.
function sanearSave(s) {
  const PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
  const limpar = (v, prof) => {
    if (prof > 12) return null;
    if (typeof v === 'string') return v.slice(0, 2000).replace(/[<>]/g, '').replace(/["`]/g, "'");
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'boolean' || v === null) return v;
    if (Array.isArray(v)) return v.slice(0, 5000).map(x => limpar(x, prof + 1));
    if (typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) if (!PROIBIDAS.has(k) && k.length <= 64) o[k] = limpar(v[k], prof + 1);
      return o;
    }
    return null;   // funções, undefined etc.
  };
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const o = limpar(s, 0);
  const ok = typeof o.dinheiro === 'number' && typeof o.dia === 'number' && o.dia >= 1 && ['historia', 'nome', 'jogo'].includes(o.etapa);
  if (!ok) return null;
  const base = estadoInicial();
  // campos principais precisam ter o tipo certo; o que faltar vem do estado inicial
  for (const k of Object.keys(base)) {
    const esperado = Array.isArray(base[k]) ? 'array' : base[k] === null ? 'qualquer' : typeof base[k];
    const tem = Array.isArray(o[k]) ? 'array' : o[k] === null ? 'nulo' : typeof o[k];
    if (esperado !== 'qualquer' && k in o && tem !== esperado) o[k] = base[k];
    // v2.67: listas e grupos de dentro (histórico, equipe, campanhas...) que vieram estragados voltam ao valor inicial
    if (esperado === 'object' && o[k]) for (const j of Object.keys(base[k])) {
      const b = base[k][j], v = o[k][j];
      if (b && typeof b === 'object' && (!v || typeof v !== 'object' || Array.isArray(v) !== Array.isArray(b))) o[k][j] = b;
    }
  }
  // referências a coisas que não existem no jogo derrubariam a tela: descarta
  if (o.segmento != null && !SEGMENTOS.some(x => x.id === o.segmento)) o.segmento = null;
  if (Array.isArray(o.moveis)) o.moveis = o.moveis.filter(m => m && MOVEIS.some(x => x.id === m.tipo) && Number.isFinite(m.x) && Number.isFinite(m.y));
  if (o.metas && !Number.isFinite(o.metas.nivel)) o.metas.nivel = 0;
  if (!o.segmento && o.negocio && o.negocio.aberto) o.negocio.aberto = false;   // v2.67: sem ramo não há o que atender; o jogador escolhe de novo e continua com o caixa
  if (o.lives && !Array.isArray(o.lives.feitas)) o.lives.feitas = [];
  if (o.semanais && !Array.isArray(o.semanais.metas)) o.semanais.metas = [];
  o.dinheiro = Math.max(-1e9, Math.min(1e12, o.dinheiro));
  return { ...base, ...o };
}
function carregar() {
  try { const s = localStorage.getItem(SAVE_KEY); return s ? sanearSave(JSON.parse(s)) : null; } catch (e) { return null; }
}
// v2.67: o móvel que está sendo movido fica fora da sala até ser colocado; o jogo salvo sempre o inclui (antes, fechar o app nessa hora apagava o móvel)
function estadoCompleto() {
  const c = typeof colocando !== 'undefined' ? colocando : null;
  return c && c.original && c.dono === estado ? { ...estado, moveis: [...estado.moveis, c.original] } : estado;
}
function salvar() {
  if (estado.etapa === 'jogo' && !naTitulo) estado.ultimaVisita = Date.now();   // base dos ganhos enquanto fora
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(estadoCompleto())); } catch (e) {}
}

// v2.07: existe jogo de verdade? (salvamento parado na história, sem nome, não conta)
const temJogoSalvo = () => { const s = carregar(); return !!s && s.etapa !== 'historia'; };

let estado = carregar() || estadoInicial();
// completa campos que faltam (saves antigos e estados recém-criados)
function garantirTudo() {
  garantirEstadoReforma(); garantirEstadoNegocio(); garantirEstadoEquipe(); garantirEstadoDificuldade(); garantirEstadoImpostos(); garantirEstadoConforto(); garantirEstadoBonus(); garantirEstadoGestao(); garantirEstadoMarketing(); garantirEstadoLives(); garantirEstadoFreelas(); garantirEstadoGrupo(); if (typeof garantirEstadoBolsa === 'function') garantirEstadoBolsa(); if (typeof garantirEstadoPvp === 'function') garantirEstadoPvp(); if (typeof garantirEstadoVisitas === 'function') garantirEstadoVisitas();   // invasao.js carrega depois do game.js
  garantirEstadoEventos(); garantirEstadoExpansao(); garantirEstadoImperio(); garantirEstadoRivais(); garantirEstadoMetas(); if (typeof garantirConta === "function") garantirConta(); garantirEstadoPersonagem(); garantirEstadoSemanais(); garantirEstadoLegado(); garantirEstadoProblemas(); garantirEstadoContratos();
}
garantirTudo();
let naTitulo = true;
let filtros = { ordem: 'padrao', cabeNoCaixa: false };

// ---------- Utilidades ----------
const fmt = n => `${Math.round(n) < 0 ? '−' : ''}${CONFIG.moeda}\u00A0${Math.abs(Math.round(n)).toLocaleString('pt-BR')}`;   // v2.72: negativo vira −US$ 495 (antes US$ -495); v2.13: espaço que não quebra
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GRAUS = ['muito baixo', 'baixo', 'médio', 'alto', 'muito alto'];
const barra = (n, tipo) => `<span class="nota nota-${tipo}" title="${n} de 5"><span class="nota-pts">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(5 - n)}</span><em>${GRAUS[n - 1] || ''}</em></span>`;
const segAtual = () => SEGMENTOS.find(s => s.id === estado.segmento);
let visitaAtual = null;   // v1.39: escritório de outro jogador aberto (visita.js)
const emJogo = () => !naTitulo && !visitaAtual && estado.etapa === 'jogo';
// v2.08: o convite da conta (e os avisos de termos/nuvem) também param o relógio; antes o mês fechava por baixo deles
// v2.72: a caixa de fala fica acima da barra de botões (antes cobria os ícones dela)
function subirDialogo() {
  const b = $('barra'), d = ui.dialogo, p = d.offsetParent;
  d.style.bottom = p && b && !b.classList.contains('oculto') && b.offsetHeight ? Math.round(p.getBoundingClientRect().bottom - b.getBoundingClientRect().top + 12) + 'px' : '';
}
addEventListener('resize', () => { if (!ui.dialogo.classList.contains('oculto')) subirDialogo(); });
const ocupado = () => !ui.overlay.classList.contains('oculto') || !ui.dialogo.classList.contains('oculto') || !!document.querySelector('.overlay-estat');

function registrar(texto) { estado.diario.unshift({ dia: estado.dia, texto }); }

// fixo: fica na tela até ser tocado (ex.: aviso de versão nova)
function toast(texto, icone = '✨', fixo = false) {
  som(['🎯', '🏆', '🥳', '🎉', '🏅', '⬆️'].includes(icone) ? 'conquista' : 'notificacao');
  const t = document.createElement('div');
  t.className = 'toast' + (fixo ? ' toast-fixo' : '');
  t.innerHTML = `<span>${icone}</span>${esc(texto)}`;
  ui.toasts.appendChild(t);
  const comuns = () => [...ui.toasts.children].filter(x => !x.classList.contains('toast-fixo'));
  while (comuns().length > (window.innerWidth < 700 ? 2 : 3)) comuns()[0].remove();   // v2.00: no celular, no máximo 2 avisos de uma vez
  if (!fixo) {
    setTimeout(() => t.classList.add('saindo'), 3200);
    setTimeout(() => t.remove(), 3700);
  }
  return t;
}

// ---------- Render geral ----------
function marcadorAtual() {
  if (!emJogo()) return null;
  if (!estado.segmento) return 'notebook';
  if (estado.naoLidas > 0) return 'celular';
  return null;
}

function render() {
  if (visitaAtual && typeof renderVisita === 'function') { renderVisita(); return; }
  const jogando = emJogo();
  ui.hud.classList.toggle('oculto', !jogando);
  ui.objetivos.classList.toggle('oculto', !jogando || obraAberta);
  const barraOculta = ui.barra.classList.contains('oculto');
  ui.barra.classList.toggle('oculto', !jogando);
  if (barraOculta && jogando) medirBarra();   // v2.33: a barra acabou de aparecer
  if (typeof ctlCamera !== 'undefined' && ctlCamera) ctlCamera.classList.toggle('oculto', !jogando);
  if (jogando) { verificarConquistas(); if (typeof verificarConjuntos === 'function') verificarConjuntos(); renderHud(); renderObjetivos(); renderBarra(); }
  renderRelogio();
  if (typeof atualizarLiveRapida === 'function') atualizarLiveRapida(jogando);   // v2.32
  const visEq = jogando ? visuaisEquipe() : [];
  if (typeof sincronizarRotinas === 'function') sincronizarRotinas(visEq);   // almoço, café e papo seguem o posto de cada um
  if (typeof Som !== 'undefined' && Som.ambiente) Som.ambiente(jogando && estado.segmento && !visitaAtual ? {   // v2.44: som de fundo do lugar
    tipo: estado.segmento, aberto: !!estado.negocio.aberto, noite: estado.negocio.aberto ? (estado.negocio.progressoDia || 0) : 0,
    gente: (typeof equipe === 'function' ? equipe().length : 0) + (estado.negocio.aberto ? 3 : 0) + 1,
  } : null);
  Iso.set({
    tamanho: pontoAtual().tamanho,
    terreno: { dims: dimsTerreno(), lotes: lotes().map(o => [o.x, o.y]) },   // v1.37
    mapa: jogando ? estado.filiais.length : 0,
    medalhas: jogando ? estado.metas.nivel : 0,
    interativo: jogando,
    conservacao: estado.sala.conservacao,
    sujeira: jogando ? Math.floor((estado.sala.sujeira || 0) / 7) : 0,
    nome: jogando ? estado.nome : '',
    jogador: estado.perfil,
    notificacao: jogando && estado.naoLidas > 0,
    marcador: marcadorAtual(),
    // na reforma, a amostra tocada aparece na sala antes de pagar (prévia)
    reparos: previaObra ? { ...estado.sala.reparos, [previaObra.reparo]: true } : estado.sala.reparos,
    corParede: CORES_PAREDE.find(c => c.id === (previaObra && previaObra.tipo === 'parede' ? previaObra.id : estado.sala.parede)) || null,
    piso: PISOS.find(p => p.id === (previaObra && previaObra.tipo === 'piso' ? previaObra.id : estado.sala.piso)) || null,
    moveis: estado.moveis,
    carro: typeof temItemConta === 'function' && temItemConta('carroLuxo'),   // v1.87
    entregas: (estado.entregas || []).map(e => ({ id: e.id, tipo: e.tipo, x: e.x, y: e.y, rot: e.rot, chegou: Date.now() >= e.fim })),   // v1.86
    porta: portaY(),
    construcao: obraAberta,
    funcionarios: visEq,
    parados: jogando && estado.segmento ? moveisEmOperacao().parados.map(m => {
      const [w, d] = tamanhoMovel(defMovel(m.tipo), m.rot);
      return { x: m.x + w / 2, y: m.y + d / 2 };
    }) : [],
    letreiro: jogando && temMelhoria('letreiro') ? (estado.empresa.nome || estado.nome) : '',
    corMarca: jogando ? (estado.empresa.uniforme || corDaMarca(estado.empresa.nome || estado.nome || '')) : null,   // v1.94: uniforme da equipe (v2.09: dá para escolher)
    voceFica: !!estado.voceFica,
    uniformeEscolhido: jogando && !!estado.empresa.uniforme,
    cartaz: jogando && mkt().ativas.length ? defCampanha(mkt().ativas[0].id).icone : '',
    alertas: jogando ? alertasNaSala() : [],
    poca: jogando && temMod('cano'),
    tema: jogando ? temaAtivo() : null,
    aoVivo: jogando && !!(liveHoje() && liveHoje().fase === 1),
  });
  if (window.reposicionarObjetivos) requestAnimationFrame(window.reposicionarObjetivos);
}

function renderBarra() {
  const ativo = objetivoAtivo();
  const livre = !obraAberta && !estado.naoLidas;
  const destaqueReforma = livre && ativo && ativo.id === 'reforma';
  const destaqueAbertura = livre && ativo && ['equipamentos', 'cnpj', 'inaugurar'].includes(ativo.id);
  const destaqueEquipe = livre && ativo && ativo.id === 'contratar';
  const destaqueMkt = livre && ativo && ativo.id === 'marketing';
  const nMkt = mkt().ativas.length;
  const destaqueExp = livre && ativo && ativo.id === 'expandir';
  const eqOk = estado.segmento && estado.empresa.cnpj;
  const n = estado.negocio, sem = estado.segmento ? '' : 'disabled title="Escolha um segmento primeiro"';
  const html = `
    <button class="ferramenta ${obraAberta ? 'ativa' : ''} ${destaqueReforma ? 'destaque' : ''}" id="b-reforma" ${sem}><span>🔨</span>Reforma</button>
    ${n.aberto
      ? '<button class="ferramenta" id="b-relatorios"><span>📊</span>Relatórios</button>'
      : `<button class="ferramenta ${destaqueAbertura ? 'destaque' : ''}" id="b-abertura" ${sem}><span>🚀</span>Abertura</button>`}
    <button class="ferramenta" id="b-banco"><span>🏦</span>Banco</button>
    ${n.aberto
      ? `<button class="ferramenta ${n.folgaAmanha ? 'ativa' : ''}" id="b-descansar" title="Fecha a loja amanhã e recupera energia"><span>😴</span>Folga amanhã</button>`
      : '<button class="ferramenta" id="b-descansar" title="Passa 1 dia e recupera energia"><span>😴</span>Descansar</button>'}
    <button class="ferramenta ${destaqueEquipe ? 'destaque' : ''}" id="b-equipe" ${eqOk ? '' : 'disabled title="Abra o CNPJ para poder contratar"'}><span>👥</span>Equipe${equipe().length ? `<em>${equipe().length}</em>` : ''}</button>
    <button class="ferramenta ${destaqueMkt ? 'destaque' : ''}" id="b-marketing" ${eqOk ? '' : 'disabled title="Abra o CNPJ primeiro"'}><span>📣</span>Marketing${nMkt ? `<em>${nMkt} no ar</em>` : ''}</button>
    <button class="ferramenta ${destaqueExp ? 'destaque' : ''}" id="b-expansao" ${n.aberto ? '' : 'disabled title="Inaugure o negócio primeiro"'}><span>🏙️</span>Expansão${estado.filiais.length ? `<em>${pl(estado.filiais.length, 'filial', 'filiais')}</em>` : ''}</button>
    ${temVantagem(8) || franquiasLiberadas() ? `<button class="ferramenta" id="b-imperio"><span>🌎</span>Império${unidadesRegionais() ? `<em>${unidadesRegionais()} un.</em>` : ''}</button>` : ''}
    ${typeof eventoAtivo === 'function' && eventoAtivo() && estado.negocio.aberto ? `<button class="ferramenta ferramenta-evento" id="b-evento"><span>${eventoAtivo().icone}</span>${eventoAtivo().curto}<em>${eventoAtivo().moeda} ${estado.conta && estado.conta.eventos && estado.conta.eventos[eventoAtivo().id] ? estado.conta.eventos[eventoAtivo().id].pts : 0}</em></button>` : ''}
    ${estado.rivais && estado.rivais.lista.length ? `<button class="ferramenta" id="b-rivais"><span>🥊</span>Rivais${rivaisAtivos().length ? `<em>${rivaisAtivos().length} na briga</em>` : ''}</button>` : ''}
    ${n.aberto && typeof turboDisponivel === 'function' && turboDisponivel() ? `<button class="ferramenta ${turboAtivo() ? 'ativa ferramenta-turbo' : ''}" id="b-turbo"><span>🚀</span>2x vendas<em>${turboAtivo() ? relogioTurbo() : '📺'}</em></button>` : ''}
    <button class="ferramenta ${!ativo && !estado.metas.zerou ? 'destaque' : ''}" id="b-metas"><span>🏆</span>Metas<em>nível ${estado.metas.nivel}</em></button>`;
  if (ui.barra._html === html) return;   // v2.32: barra igual não é redesenhada (cada render refazia os botões)
  ui.barra._html = html; ui.barra.innerHTML = html;
  if (!ui.barra.classList.contains('oculto')) medirBarra();   // v2.33
  $('b-reforma').onclick = () => obraAberta ? fecharObra() : abrirObra();
  if ($('b-abertura')) $('b-abertura').onclick = () => { if (obraAberta) fecharObra(); abrirAbertura(); };
  if ($('b-relatorios')) $('b-relatorios').onclick = abrirRelatorios;
  $('b-banco').onclick = abrirBanco;
  $('b-descansar').onclick = descansar;
  $('b-equipe').onclick = () => { if (obraAberta) fecharObra(); abrirEquipe(); };
  $('b-marketing').onclick = () => { if (obraAberta) fecharObra(); abrirMarketing(); };
  $('b-expansao').onclick = () => { if (obraAberta) fecharObra(); abrirExpansao(); };
  $('b-metas').onclick = () => { if (obraAberta) fecharObra(); abrirMetas(); };
  if ($('b-imperio')) $('b-imperio').onclick = () => { if (obraAberta) fecharObra(); abrirImperio(); };
  if ($('b-rivais')) $('b-rivais').onclick = () => { if (obraAberta) fecharObra(); abrirRivais(); };
  if ($('b-evento')) $('b-evento').onclick = () => { if (obraAberta) fecharObra(); abrirEvento(); };
  if ($('b-turbo')) $('b-turbo').onclick = () => { if (obraAberta) fecharObra(); abrirTurbo(); };
  ajustarRolagemBarra();
}
// v2.00: no celular a barra rola para o lado. O botão que o jogo está indicando sempre fica à vista,
// e a borda esmaece do lado que ainda tem botões escondidos (para o jogador saber que dá para arrastar)
let barraDestaqueAntes = null;
function ajustarRolagemBarra() {
  const b = ui.barra; if (!b) return;
  if (!b.dataset.rolagem) { b.dataset.rolagem = '1'; b.addEventListener('scroll', marcarBordasBarra, { passive: true }); window.addEventListener('resize', marcarBordasBarra); }
  const d = b.querySelector('.ferramenta.destaque');
  const id = d ? d.id : null;
  if (d && id !== barraDestaqueAntes && b.scrollWidth > b.clientWidth + 4) {
    const rb = b.getBoundingClientRect(), rd = d.getBoundingClientRect();
    if (rd.left < rb.left + 8 || rd.right > rb.right - 8) b.scrollTo({ left: b.scrollLeft + (rd.left + rd.width / 2) - (rb.left + rb.width / 2), behavior: 'smooth' });
  }
  barraDestaqueAntes = id;
  marcarBordasBarra();
}
function marcarBordasBarra() {
  const b = ui.barra; if (!b) return;
  const sobra = b.scrollWidth - b.clientWidth;
  b.classList.toggle('mais-dir', sobra > 4 && b.scrollLeft < sobra - 4);
  b.classList.toggle('mais-esq', sobra > 4 && b.scrollLeft > 4);
}

function bolha(id, icone, rotulo, valor, cor) {
  return `<div class="bolha bolha-${cor}" title="${rotulo}">
    <span class="bolha-icone">${icone}</span>
    <div><small>${rotulo}</small><strong id="${id}">${valor}</strong></div>
  </div>`;
}

// topo: valores grandes no formato curto para caber no celular (o valor exato aparece ao tocar/passar o mouse)
const fmtHud = v => { const a = Math.abs(v), f = (x, s) => `${v < 0 ? '−' : ''}US$ ${x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 2 : 1 })} ${s}`; return a >= 1e12 ? f(a / 1e12, 'tri') : a >= 1e9 ? f(a / 1e9, 'bi') : a >= 1e6 ? f(a / 1e6, 'mi') : fmt(v); };
const valoresHud = () => ({
  'hud-caixa': fmtHud(estado.dinheiro),
  'hud-dia': estado.dia,
  'hud-rep': Math.floor(estado.reputacao),
  'hud-energia': Math.round(estado.energia) + '%',
  'hud-sala': estado.sala.conservacao + '%',
});

function renderHud() {
  const s = segAtual(), v = valoresHud(), emp = estado.empresa.nome;
  ui.hud.innerHTML = `
    <div class="hud-perfil">
      <div class="hud-avatar" title="Nível ${estado.metas.nivel}: ${nivelAtual().nome}"><span class="hud-nivel">${estado.metas.nivel}</span></div>
      <div>
        <div class="hud-nome">${esc(emp || estado.nome)}</div>
        <div class="hud-sub">${emp ? esc(estado.nome) + ' · ' : ''}${nivelAtual().nome}${s ? ' · ' + s.icone + ' ' + s.nome : ''}</div>
      </div>
    </div>
    <div class="hud-bolhas">
      ${bolha('hud-caixa', '💵', 'Caixa', v['hud-caixa'], estado.dinheiro < 0 ? 'vermelho' : 'verde')}
      ${bolha('hud-dia', '📅', 'Dia', v['hud-dia'], 'azul')}
      ${bolha('hud-rep', '⭐', 'Reputação', v['hud-rep'], 'laranja')}
      ${bolha('hud-energia', '⚡', 'Energia', v['hud-energia'], 'roxo')}
      ${bolha('hud-sala', '🧹', 'Sala', v['hud-sala'], 'marrom')}
    </div>
    <button class="hud-menu" id="btn-menu" aria-label="Menu">☰</button>`;
  $('btn-menu').onclick = abrirMenu;
  if (typeof pilulaDiamantes === 'function') pilulaDiamantes();   // v1.86: 💎 no topo
  const bEnergia = $('hud-energia').closest('.bolha');
  bEnergia.classList.add('bolha-toque', 'bolha-energia');
  bEnergia.title = 'Energia: toque para ver como recuperar';
  bEnergia.onclick = abrirEnergia;
  // 🧹 Sala leva direto para a limpeza e os reparos
  const bSala = $('hud-sala').closest('.bolha');
  bSala.classList.add('bolha-toque', 'bolha-sala');
  bSala.title = 'Sala: toque para limpar e reformar';
  bSala.onclick = () => { if (!estado.segmento) return toast('Escolha o negócio no notebook primeiro', '💻'); abaObra = 'reparos'; if (obraAberta) renderObra(); else abrirObra(); };
}

// Atualiza só os números (chamado várias vezes por segundo com o tempo correndo)
function atualizarHud() {
  const v = valoresHud();
  for (const id in v) { const el = $(id); if (el) el.textContent = v[id]; }
}

const CHECKS = {
  segmento: () => !!estado.segmento,
  reforma: () => estado.sala.conservacao >= CONSERVACAO_ABRIR,   // v1.69: limpa já basta para abrir
  equipamentos: () => kitCompleto(),
  cnpj: () => !!estado.empresa.nome && estado.empresa.cnpj,
  inaugurar: () => estado.negocio.aberto,
  cliente: () => estado.negocio.totalClientes > 0,
  contratar: () => equipe().length > 0 || !!estado.equipe.jaContratou,
  marketing: () => mkt().jaLancou || mkt().melhorias.length > 0,
  expandir: () => estado.sala.ponto !== 'sala' || estado.expansao.jaFilial,
  meta_fat: () => Math.max(estado.negocio.melhorMes, estado.negocio.mes.receita) >= 5000,
  meta_rep: () => estado.reputacao >= 25,
};
const objetivoAtivo = () => OBJETIVOS.find(o => !CHECKS[o.id]());

// Depois do tutorial, o painel de objetivos passa a mostrar o próximo nível da carreira
function objetivoCarreira() {
  const prox = NIVEIS[estado.metas.nivel + 1];
  if (!prox) return '<li class="obj ativo"><span class="obj-icone">👑</span><div><strong>Império construído!</strong><small>Modo livre: até onde você consegue chegar?</small></div></li>';
  const falta = prox.req.filter(r => !reqOk(r));
  return `<li class="obj ativo"><span class="obj-icone">${prox.icone}</span><div><strong>Rumo a: ${prox.nome}</strong>
    <small>${falta.length ? 'Falta: ' + falta.map(r => r.texto.replace(/^[A-ZÀ-Ý](?=[a-zà-ý])/, l => l.toLowerCase())).join(' · ') : 'Tudo pronto! O nível sobe em instantes.'}</small></div></li>`;
}

function renderObjetivos() {
  estado.concluidos = estado.concluidos || [];
  const feitos = OBJETIVOS.filter(o => CHECKS[o.id]());
  feitos.forEach(o => {
    if (estado.concluidos.includes(o.id)) return;
    estado.concluidos.push(o.id);
    if (o.id !== 'segmento') toast(`Objetivo concluído: ${o.titulo}`, '🎯');
  });
  const pendentes = OBJETIVOS.filter(o => !CHECKS[o.id]());
  const li = (o, classe) => `<li class="obj ${classe}">
      <span class="obj-icone">${o.icone}</span>
      <div><strong>${o.titulo}</strong>${classe === 'ativo' && o.dica ? `<small>${o.dica}</small>` : ''}</div>
    </li>`;
  const itens =
    htmlObjProblemas() +   // v2.56: problema na rede vem primeiro, tem prazo
    (feitos.length ? `<li class="obj feito resumo"><span class="obj-icone">✅</span><div><strong>${feitos.length} de ${OBJETIVOS.length} concluídos</strong></div></li>` : '') +
    pendentes.slice(0, 3).map((o, i) => li(o, i === 0 ? 'ativo' : 'bloqueado')).join('') +
    (pendentes.length ? '' : objetivoCarreira()) +
    htmlHistoria() + htmlContratos() +   // v2.67
    (typeof htmlEncomenda === 'function' ? htmlEncomenda() : '') +
    (typeof htmlVolteAmanha === 'function' ? htmlVolteAmanha() : '') +
    htmlSemanais();
  const aberto = ui.objetivos.hasAttribute('open');
  ui.objetivos.innerHTML = `<summary>🎯 Objetivos</summary><ul>${itens}</ul>`;
  if (aberto) ui.objetivos.setAttribute('open', '');
}

// ---------- Overlay ----------
// Quando um botão redesenha a mesma janela (ex.: dar aumento na Equipe), ela continua onde estava:
// mesma rolagem, mesma posição na tela e sem a animação de abrir de novo.
const posJanelas = {};   // posição arrastada de cada tipo de janela (vale até recarregar o jogo)
const chaveJanela = el => el ? el.className.replace(/\b(janela-movel|arrastando)\b/g, '').replace(/\s+/g, ' ').trim() : '';
const chaveRolagem = el => el.tagName + '.' + el.className;
function rolagensDe(raiz) {
  const r = [];
  if (raiz) [raiz, ...raiz.querySelectorAll('*')].forEach(el => { if (el.scrollTop > 0 || el.scrollLeft > 0) r.push([chaveRolagem(el), el.scrollTop, el.scrollLeft]); });
  return r;
}
function restaurarRolagens(raiz, rol) {
  if (!raiz || !rol.length) return;
  const todos = [raiz, ...raiz.querySelectorAll('*')], usados = new Set();
  rol.forEach(([k, top, left]) => {
    const el = todos.find(e => !usados.has(e) && chaveRolagem(e) === k);
    if (el) { usados.add(el); el.scrollTop = top; el.scrollLeft = left; }
  });
}
const janelaMovel = (classe, el) => el && !/overlay-home|overlay-escolha/.test(classe) && !el.classList.contains('card-titulo');

function abrirOverlay(html, classe = '') {
  const antes = ui.overlay.classList.contains('oculto') ? null : ui.overlay.firstElementChild;
  const chaveAntes = chaveJanela(antes), rol = rolagensDe(antes);
  ui.overlay.className = 'overlay ' + classe;
  ui.overlay.innerHTML = html;
  ui.tooltip.classList.add('oculto'); ui.menuMovel.classList.add('oculto');   // v2.27: menu de móvel ou da porta não fica por cima da janela
  const janela = ui.overlay.firstElementChild, chave = chaveJanela(janela);
  const mesma = !!antes && chave === chaveAntes;
  if (mesma) ui.overlay.classList.add('sem-anim');
  if (janelaMovel(classe, janela)) prepararArraste(janela, chave);
  if (mesma) restaurarRolagens(janela, rol);
}

// ---------- Janelas arrastáveis ----------
// Pega pela barrinha do topo ou pelo título. A posição fica guardada por tipo de janela.
function prepararArraste(janela, chave) {
  janela.classList.add('janela-movel');
  const pega = document.createElement('div');
  pega.className = 'janela-pega';
  pega.title = 'Arraste para mover a janela';
  const alvo = janela.classList.contains('laptop') ? janela.querySelector('.laptop-tampa') || janela : janela;
  alvo.prepend(pega);
  aplicarPosJanela(janela, chave);
  const alcas = [pega, ...janela.querySelectorAll(':scope > h1, :scope > h2, .cel-topo, .laptop-topo')];
  alcas.forEach(a => {
    a.classList.add('janela-alca');
    a.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button, a, input, select, textarea, label')) return;
      e.preventDefault();
      const p = posJanelas[chave] || { x: 0, y: 0 }, ini = { x: e.clientX - p.x, y: e.clientY - p.y };
      janela.classList.add('arrastando');
      const mover = ev => { posJanelas[chave] = { x: ev.clientX - ini.x, y: ev.clientY - ini.y }; aplicarPosJanela(janela, chave); };
      const soltar = () => { janela.classList.remove('arrastando'); removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar); };
      addEventListener('pointermove', mover);
      addEventListener('pointerup', soltar);
      addEventListener('pointercancel', soltar);
    });
  });
}
// Nunca deixa a janela sumir da tela: sobra sempre um pedaço do topo para pegar de volta
function aplicarPosJanela(janela, chave) {
  const p = posJanelas[chave];
  if (!p) return;
  janela.style.transform = '';
  const r = janela.getBoundingClientRect(), sobra = 80;
  p.x = Math.max(sobra - r.right, Math.min(innerWidth - sobra - r.left, p.x));
  p.y = Math.max(-r.top, Math.min(innerHeight - 50 - r.top, p.y));
  janela.style.transform = `translate(${p.x}px, ${p.y}px)`;
}
addEventListener('resize', () => {
  if (ui.menuMovel) ui.menuMovel.classList.add('oculto');   // v2.25: girou o celular: o menu do móvel ou da porta ficaria fora da tela
  const j = ui.overlay.firstElementChild;
  if (j && j.classList.contains('janela-movel')) aplicarPosJanela(j, chaveJanela(j));
});

let ultimaJanelaFechada = 0;
function fecharOverlay() {
  ui.overlay.className = 'overlay oculto';
  ultimaJanelaFechada = Date.now();   // v2.00.1: para avisos grandes não virem um atrás do outro
  ui.overlay.innerHTML = '';
}
ui.overlay.addEventListener('click', e => {
  if (e.target === ui.overlay && ui.overlay.classList.contains('fechavel')) fecharOverlay();
});

// ---------- Diálogo (estilo visual novel) ----------
let fila = [], fimDialogo = null, timerFala = null, textoAtual = '', podePular = false;

function falar(linhas, fim, opcoes = {}) {
  fila = [...linhas];
  fimDialogo = fim || null;
  podePular = !!opcoes.pular;
  ui.dialogo.classList.remove('oculto'); subirDialogo();
  proximaFala();
}

function proximaFala() {
  clearInterval(timerFala); timerFala = null;
  const l = fila.shift();
  if (!l) {
    ui.dialogo.classList.add('oculto');
    const f = fimDialogo; fimDialogo = null;
    if (f) f();
    return;
  }
  if (l.aoMostrar) l.aoMostrar();
  textoAtual = l.texto;
  ui.dialogo.innerHTML = `
    <div class="retrato">${l.retrato}</div>
    <div class="fala-corpo">
      <div class="fala-quem">${esc(l.quem)}</div>
      <p class="fala-texto" id="fala-texto"></p>
      <div class="fala-rodape">
        ${podePular ? '<button class="btn-link" id="pular-fala">Pular introdução ▸▸</button>' : '<span></span>'}
        <span class="fala-dica">${matchMedia('(pointer: coarse)').matches ? 'toque' : 'clique'} para continuar ▾</span>
      </div>
    </div>`;
  const alvo = $('fala-texto');
  let i = 0;
  timerFala = setInterval(() => {
    i += 2;
    alvo.textContent = textoAtual.slice(0, i);
    if (i >= textoAtual.length) { clearInterval(timerFala); timerFala = null; }
  }, 18);
  const pular = $('pular-fala');
  if (pular) pular.onclick = e => { e.stopPropagation(); fila = []; Iso.set({ escuro: 0 }); proximaFala(); };
}

function avancarDialogo() {
  if (timerFala) { clearInterval(timerFala); timerFala = null; $('fala-texto').textContent = textoAtual; }
  else proximaFala();
}
ui.dialogo.addEventListener('click', avancarDialogo);

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && ui.overlay.classList.contains('fechavel')) { fecharOverlay(); return; }
  if (e.target.tagName === 'INPUT') return;
  if ((e.key === 'r' || e.key === 'R') && colocando) { girarColocacao(); return; }
  if (e.key === 'Escape' && colocando) { cancelarColocacao(); return; }
  if (e.key === 'Escape' && obraAberta && ui.overlay.classList.contains('oculto')) { fecharObra(); return; }
  if ((e.key === ' ' || e.key === 'Enter') && !ui.dialogo.classList.contains('oculto') && ui.overlay.classList.contains('oculto')) {
    e.preventDefault(); avancarDialogo(); return;
  }
  if (emJogo() && estado.negocio.aberto && !ocupado()) {
    if (e.key === ' ') { e.preventDefault(); mudarVelocidade(estado.negocio.velocidade ? 0 : 1); }
    if (['1', '2', '3', '4'].includes(e.key)) mudarVelocidade(+e.key);
  }
});

// ---------- Fluxo: título, história, nome ----------
function telaTitulo() {
  if (obraAberta) fecharObra();
  naTitulo = true;
  Iso.set({ escuro: 0.12, orbita: true });
  render();
  const salvo = temJogoSalvo() ? carregar() : null;
  if (!salvo && !Estatisticas.termosAceitos() && !/vitrine|tv=1|oobCode/.test(location.href)) return telaEntrada();   // link de login por email segue pela tela de sempre
  const resumo = salvo && salvo.etapa === 'jogo'
    ? `<div class="home-save"><strong>${Fundador.ativo() ? '<span class="selo-fundador" title="Fundador(a)">👑</span> ' : ''}${esc(salvo.empresa && salvo.empresa.nome || salvo.nome)}</strong>
        <small>Dia ${salvo.dia} · ${fmt(salvo.dinheiro)} · ⭐ ${Math.floor(salvo.reputacao)} · ${(DIFICULDADES[salvo.dificuldade] || DIFICULDADES.normal).icone} ${(DIFICULDADES[salvo.dificuldade] || DIFICULDADES.normal).nome}</small></div>` : '';
  abrirOverlay(`
    <div class="card card-titulo card-home">
      <div class="selo-titulo">Business Tycoon</div>
      <h1>Do Zero ao Império</h1>
      <p>US$ 10.000, uma sala abandonada, um notebook e um celular.<br>Você consegue construir um negócio de sucesso?</p>
      ${resumo}
      <div class="acoes coluna">
        ${salvo ? '<button class="btn btn-primario" id="continuar">▶ Continuar</button>' : ''}
        <button class="btn ${salvo ? '' : 'btn-primario'}" id="novo">✨ Novo jogo</button>
        ${typeof Pwa !== 'undefined' && Pwa.temAtualizacao() ? '<button class="btn btn-instalar" id="home-atualizar">⬆️ Atualizar o jogo</button>' : ''}
        <button class="btn" id="home-config">⚙️ Configurações</button>
        ${BETA.ativo ? '<button class="btn" id="home-feedback">🧪 Feedback do beta</button>' : ''}
        <button class="btn" id="home-sobre">ℹ️ Sobre</button>
        ${typeof Pwa !== 'undefined' && Pwa.podeInstalar() ? '<button class="btn btn-instalar" id="home-instalar">📲 Instalar app</button>' : ''}
      </div>
      <p class="home-versao">v${VERSAO_APP}${BETA.ativo ? '<span class="home-beta">BETA</span>' : ''} · ${ESTUDIO}</p>
    </div>`, 'overlay-home');
  $('novo').onclick = () => {
    if (!salvo || salvo.etapa !== 'jogo') return novoJogo();
    $('novo').outerHTML = `<div class="confirmar-novo"><p class="confirmar">Começar do zero apaga o jogo salvo.${salvo.metas && salvo.metas.nivel >= LEGADO.nivelMin ? ' Seu império vale pontos de Legado: continue o jogo e abra Metas › Legado para vender antes.' : ''}</p><button class="btn btn-perigo" id="novo-sim">Começar mesmo assim</button></div>`;
    $('novo-sim').onclick = () => { evento('recomecar', { motivo: 'novo_jogo', nivel: salvo.metas ? salvo.metas.nivel : 0 }); novoJogo(); };
  };
  if (salvo) $('continuar').onclick = continuar;
  $('home-config').onclick = () => abrirConfiguracoes(telaTitulo);
  if ($('home-instalar')) $('home-instalar').onclick = () => Pwa.instalar();
  if ($('home-atualizar')) $('home-atualizar').onclick = () => { $('home-atualizar').textContent = '⬆️ Atualizando...'; Pwa.atualizarAgora(); };
  $('home-sobre').onclick = () => abrirSobre(telaTitulo);
  if ($('home-feedback')) $('home-feedback').onclick = () => abrirFeedback(telaTitulo);
  if (typeof botaoContaNaHome === 'function') botaoContaNaHome();   // v1.69 (ranking.js)
}

// v2.62: primeira abertura. Antes a janela dos Termos cobria a tela inicial e escondia o jogo;
// agora a sala fica à mostra e o aceite é o próprio botão Jogar.
function telaEntrada() {
  Iso.set({ escuro: 0, escuroJa: 0, orbita: true });   // já abre clara, sem a transição do escuro
  const link = (href, txt) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
  abrirOverlay(`
    <div class="card card-titulo card-home card-entrada">
      <h1>Do Zero ao Império</h1>
      <p>Você herdou esta sala abandonada e tem US$ 10.000. Que negócio vai abrir aqui?</p>
      <div class="acoes coluna"><button class="btn btn-primario btn-grande" id="novo">Jogar</button></div>
      <p class="entrada-termos">Ao continuar, você confirma que tem 13 anos ou mais e aceita os ${link('termos.html', 'Termos de Uso')} e a ${link('politica-privacidade.html', 'Política de Privacidade')}. Usamos estatísticas anônimas, que você pode desligar em Configurações.</p>
    </div>`, 'overlay-home overlay-entrada');
  $('novo').onclick = () => { Estatisticas.aceitarTermos(); novoJogo(); };
  if (typeof botaoContaNaHome === 'function') botaoContaNaHome();
}

function editarPersonagem() { abrirCriacao(() => { if (estado.inicio === 'personagem') { delete estado.inicio; concluirPasso('personagem'); } fecharOverlay(); render(); }, true); }

function sairDaHome() {
  Iso.set({ orbita: false });
  if (Iso.camera) Iso.camera('centro');
}

function novoJogo() {
  comecarJogo('normal');   // v1.38: a dificuldade vem do ramo, escolhido no começo do jogo
}

function comecarJogo(dificuldade) {
  estado = estadoInicial();
  estado.dificuldade = DIFICULDADES[dificuldade] ? dificuldade : "normal";
  garantirTudo();
  aplicarVantagens('livre');   // v2.55: o que foi comprado no Legado vale em todo jogo novo
  evento('tutorial_begin');
  limparAndantes();
  naTitulo = false;
  sairDaHome();
  salvar();
  fecharOverlay();
  render();
  comecarNaSala();
}

function continuar() {
  naTitulo = false;
  sairDaHome();
  fecharOverlay();
  if (estado.etapa !== 'jogo') comecarNaSala();   // jogo salvo no meio da abertura antiga
  else if (estado.inicio === 'negocio' && !estado.segmento) { render(); abrirEscolha(); }
  else { Iso.set({ escuro: 0 }); render(); if (typeof verificarAusencia === 'function') verificarAusencia(); else window.addEventListener('load', () => verificarAusencia(), { once: true }); }
}

// v2.63: "Jogar" já abre a escolha do negócio. Antes vinham a história e a ficha do personagem, e metade
// dos jogadores novos saía ali. O personagem começa pronto e vira um convite depois da primeira venda.
// estado.inicio: 'negocio' (escolhendo) → 'personagem' (convite pendente) → apagado
function comecarNaSala() {
  estado.etapa = 'jogo';
  estado.nome = estado.nome || 'Alex';
  estado.inicio = 'negocio';
  registrar('Você chegou à sala comercial do Tio Ernesto com US$ 10.000, um notebook e um celular.');
  salvar();
  Iso.set({ escuro: 0, escuroJa: 0 });   // a entrada já é clara
  render();
  abrirEscolha();
}

function abrirEscolha() {
  const ramos = RAMOS_INICIO.map(id => SEGMENTOS.find(s => s.id === id)).filter(Boolean);
  let escolhido = null, contou = false;
  abrirOverlay(`
    <div class="card card-escolha">
      <h2>Que negócio você vai abrir?</h2>
      <p>O Tio Ernesto emprestou a sala. Estes três cabem nos seus ${fmt(estado.dinheiro)}.</p>
      <div class="grade grade-inicio">${ramos.map(cartaoInicio).join('')}</div>
      <div class="acoes coluna">
        <button class="btn btn-primario btn-grande" id="escolha-ok" disabled>Toque em um negócio</button>
        <button class="btn-link" id="escolha-todos">Ver os ${SEGMENTOS.length} ramos</button>
      </div>
    </div>`, 'overlay-escolha');
  ui.overlay.querySelectorAll('.cartao').forEach(el => {
    el.setAttribute('aria-pressed', 'false');
    el.onclick = () => {
      escolhido = ramos.find(s => s.id === el.dataset.id);
      ui.overlay.querySelectorAll('.cartao').forEach(x => { x.classList.toggle('escolhido', x === el); x.setAttribute('aria-pressed', x === el); });
      $('escolha-ok').disabled = false; $('escolha-ok').textContent = 'Começar com este';
      if (!contou) { contou = true; evento('inicio_tocou', { ramo: escolhido.id }); }
    };
  });
  $('escolha-ok').onclick = () => { if (escolhido) escolherSegmento(escolhido); };
  $('escolha-todos').onclick = () => { filtros.todos = true; evento('inicio_ver_todos'); abrirNotebook(); };
}

// ---------- Interação com a sala ----------
function aoClicar(id, x, y) {
  if (!emJogo() || ocupado()) return;
  ui.tooltip.classList.add('oculto');
  if (!obraAberta && tocarSegredo(id)) return;   // v2.51
  if (typeof modoFoto !== 'undefined' && modoFoto) return;   // no modo foto, tocar na sala não abre janelas
  if (id[0] === 'm' && /^m\d+$/.test(id)) {
    if (obraAberta) abrirMenuMovel(+id.slice(1), x, y);
    else toast('Abra 🔨 Reforma para mover ou vender móveis', '💡');
    return;
  }
  if (id === 'porta') {
    if (obraAberta) abrirMenuPorta(x, y);
    else toast('Abra 🔨 Reforma para mudar a porta de lugar', '💡');
    return;
  }
  if (/^f\d+$/.test(id)) return abrirEquipe();
  if (id === 'notebook') return abrirNotebook();
  if (id === 'celular') return abrirCelular();
  if (id === 'voce') {   // v2.09: tocar em você: senta e fica na mesa / levanta e circula
    estado.voceFica = !estado.voceFica;
    if (estado.voceFica) { Iso.voceSentar(); toast('Indo para a mesa trabalhar. Toque de novo para levantar.', '💻'); }
    else { Iso.voceLevantar(); toast('Dando uma volta pela sala. Toque de novo para sentar.', '🚶'); }
    render(); salvar();
    return;
  }
  if (FALAS_OBJETOS[id]) {
    falar([{ quem: estado.nome, retrato: id === 'voce' ? '😤' : '🤔', texto: FALAS_OBJETOS[id] }]);
  }
}

function aoPassar(id, x, y) {
  if (!id || !emJogo() || ocupado()) { ui.tooltip.classList.add('oculto'); return; }
  let texto = id === 'voce' ? `${estado.nome} · toque para ${estado.voceFica ? 'levantar' : 'sentar na mesa'}` : ROTULOS_OBJETOS[id];
  if (id === 'porta') texto = obraAberta ? 'Porta de entrada — clique para mudar de lugar' : 'Porta de entrada';
  if (/^m\d+$/.test(id)) {
    const m = estado.moveis[+id.slice(1)];
    texto = m ? nomeMovel(m) + (obraAberta ? (podeVender(defMovel(m.tipo)) ? ' — clique para mover ou vender' : defMovel(m.tipo).troca && !m.estilo ? ' — clique para mover ou trocar' : ' — clique para mover') : '') : '';
  }
  if (/^f\d+$/.test(id)) {
    const f = equipe()[+id.slice(1)];
    texto = f ? `${f.nome} · ${flexDe(f.nome, cargo().cargo)} · satisfação ${Math.round(f.satisfacao)}%` : '';
  }
  if (id === 'notebook' && !estado.segmento) texto += ' — pesquisar segmentos';
  if (id === 'celular' && estado.naoLidas) texto += ` — ${estado.naoLidas} mensagem nova`;
  ui.tooltip.textContent = texto;
  ui.tooltip.style.left = x + 16 + 'px';
  ui.tooltip.style.top = y + 16 + 'px';
  ui.tooltip.classList.remove('oculto');
}

// ---------- Notebook ----------
function abrirNotebook() {
  const url = estado.segmento ? 'painel.meunegocio.app' : 'pesquisamercado.com/segmentos-promissores';
  abrirOverlay(`
    <div class="laptop">
      <div class="laptop-tampa">
        <div class="laptop-tela">
          <div class="navegador">
            <span class="nav-bolas"><i></i><i></i><i></i></span>
            <div class="nav-url">🔒 ${url}</div>
            <button class="nav-fechar" id="fechar-laptop" aria-label="Fechar">✕</button>
          </div>
          <div class="laptop-conteudo" id="lc"></div>
        </div>
      </div>
      <div class="laptop-base"><span></span></div>
    </div>`, 'fechavel');
  $('fechar-laptop').onclick = fecharOverlay;
  estado.segmento ? telaPainel() : telaLista();
}

// v1.69: na primeira vez, 3 ramos bons para começar (cabem no caixa, risco e dificuldade moderados); o resto fica em "ver todos"
const RAMOS_INICIO = ['marketing', 'marmitas', 'assistencia'];
const NOME_INICIO = { marketing: 'Agência de marketing', marmitas: 'Marmitas saudáveis', assistencia: 'Assistência de celulares' };   // cabem numa linha no celular
const FRASE_INICIO = { marketing: 'Divulgar outras empresas na internet.', marmitas: 'Comida saudável entregue em casa.', assistencia: 'Consertar celulares e vender acessórios.' };
function telaLista() {
  if (!filtros.todos) {
    const lc = $('lc');
    lc.innerHTML = `
      <div class="site-cabeca">
        <div>
          <h2>Bons negócios para começar</h2>
          <p>Os três cabem no seu caixa.</p>
        </div>
      </div>
      <div class="grade grade-inicio">${RAMOS_INICIO.map(id => SEGMENTOS.find(s => s.id === id)).filter(Boolean).map(cartaoInicio).join('')}</div>
      <div class="acoes"><button class="btn" id="ver-todos">Ver todos os ${SEGMENTOS.length} ramos</button></div>`;
    lc.scrollTop = 0;
    lc.querySelectorAll('.cartao').forEach(el => el.onclick = () => telaDetalhe(el.dataset.id));
    $('ver-todos').onclick = () => { filtros.todos = true; telaLista(); };
    return;
  }
  let lista = [...SEGMENTOS];
  if (filtros.cabeNoCaixa) lista = lista.filter(s => s.investimento <= estado.dinheiro);
  const ordens = {
    investimento: (a, b) => a.investimento - b.investimento,
    potencial: (a, b) => b.potencial - a.potencial,
    risco: (a, b) => a.risco - b.risco,
    dificuldade: (a, b) => a.dificuldade - b.dificuldade,
  };
  if (ordens[filtros.ordem]) lista.sort(ordens[filtros.ordem]);

  const lc = $('lc');
  lc.innerHTML = `
    <div class="site-cabeca">
      <div>
        <div class="site-marca">📈 PesquisaMercado</div>
        <h2>Os ${SEGMENTOS.length} segmentos mais promissores</h2>
        <p>Compare investimento, potencial e risco. Seu caixa atual: <strong>${fmt(estado.dinheiro)}</strong></p>
      </div>
    </div>
    <div class="filtros">
      <label>Ordenar por
        <select id="ordem">
          <option value="padrao">Padrão</option>
          <option value="investimento">Menor investimento</option>
          <option value="potencial">Maior potencial</option>
          <option value="risco">Menor risco</option>
          <option value="dificuldade">Mais fácil</option>
        </select>
      </label>
      <label class="check"><input type="checkbox" id="cabe"> Só o que cabe no meu caixa</label>
      <span class="contagem">${pl(lista.length, 'segmento')}</span>
    </div>
    <div class="grade">${lista.map(cartaoSegmento).join('')}</div>`;
  lc.scrollTop = 0;

  const sel = $('ordem');
  sel.value = filtros.ordem;
  sel.onchange = () => { filtros.ordem = sel.value; telaLista(); };
  const cb = $('cabe');
  cb.checked = filtros.cabeNoCaixa;
  cb.onchange = () => { filtros.cabeNoCaixa = cb.checked; telaLista(); };
  lc.querySelectorAll('.cartao').forEach(el => el.onclick = () => telaDetalhe(el.dataset.id));
}

// v2.50: cartão curto, para os três caberem na tela do celular sem rolar
const cartaoInicio = s => `
    <button class="cartao cartao-curto" data-id="${s.id}">
      <span class="cartao-icone">${s.icone}</span>
      <span class="curto-txt"><strong>${NOME_INICIO[s.id] || s.nome}</strong><small>${FRASE_INICIO[s.id] || s.descricao}</small><b>Gasto até abrir: ${fmt(s.investimento)}</b></span>
    </button>`;

function cartaoSegmento(s) {
  const acima = s.investimento > estado.dinheiro;
  return `
    <button class="cartao" data-id="${s.id}">
      <div class="cartao-topo"><span class="cartao-icone">${s.icone}</span><span class="tag">${s.categoria}</span></div>
      <h3>${s.nome}</h3>
      <dl class="stats">
        <dt>Potencial</dt><dd>${barra(s.potencial, 'potencial')}</dd>
        <dt>Dificuldade</dt><dd>${barra(s.dificuldade, 'dificuldade')} <small class="dif-ramo">${rotuloDifRamo(s.id)}</small></dd>
        <dt>Risco</dt><dd>${barra(s.risco, 'risco')}</dd>
      </dl>
      <div class="cartao-rodape">
        <span class="invest ${acima ? 'acima' : ''}">${fmt(s.investimento)}</span>
        ${acima ? '<span class="alerta">Acima do caixa</span>' : '<span class="ok">Cabe no caixa</span>'}
      </div>
    </button>`;
}

function telaDetalhe(id) {
  const s = SEGMENTOS.find(x => x.id === id);
  const falta = s.investimento - estado.dinheiro;
  const lc = $('lc');
  lc.innerHTML = `
    <button class="btn-link voltar" id="voltar">← Voltar para a lista</button>
    <div class="detalhe-cabeca">
      <span class="detalhe-icone">${s.icone}</span>
      <div><span class="tag">${s.categoria}</span><h2>${s.nome}</h2></div>
    </div>
    <p>${s.descricao}</p>
    <div class="detalhe-numeros">
      <div><small>Gasto estimado até abrir</small><strong>${fmt(s.investimento)}</strong></div>
      <div><small>Retorno estimado</small><strong>${s.retorno}</strong></div>
      <div><small>Reforma da sala</small>${barra(s.reforma, 'risco')}</div>
    </div>
    <dl class="stats stats-grandes">
      <dt>Potencial de crescimento</dt><dd>${barra(s.potencial, 'potencial')}</dd>
      <dt>Dificuldade</dt><dd>${barra(s.dificuldade, 'dificuldade')} <small class="dif-ramo">${rotuloDifRamo(s.id)}</small></dd>
      <dt>Risco</dt><dd>${barra(s.risco, 'risco')}</dd>
    </dl>
    ${typeof htmlTraco === 'function' ? htmlTraco(s.id) : ''}
    <div class="duas-colunas">
      <div><h4>👍 Pontos fortes</h4><ul>${s.fortes.map(f => `<li>${f}</li>`).join('')}</ul></div>
      <div><h4>⚠️ Desafios</h4><ul>${s.desafios.map(f => `<li>${f}</li>`).join('')}</ul></div>
    </div>
    ${falta > 0
      ? `<div class="aviso">💡 Faltam <strong>${fmt(falta)}</strong> para abrir as portas. Você vai precisar de um empréstimo, um sócio ou começar menor.</div>`
      : `<div class="aviso aviso-ok">✅ Cabe no seu caixa de ${fmt(estado.dinheiro)}. Nada é cobrado agora: o dinheiro sai aos poucos, a cada reforma e compra. Pela estimativa, você abre com cerca de <strong>${fmt(-falta)}</strong>.</div>`}
    <div class="acoes" id="acoes-detalhe">
      <button class="btn btn-primario" id="escolher">Escolher este segmento</button>
    </div>`;
  lc.scrollTop = 0;
  $('voltar').onclick = telaLista;
  $('escolher').onclick = () => {
    if (falta <= 0) return escolherSegmento(s);   // v2.50: só pergunta de novo quando o dinheiro não dá
    $('acoes-detalhe').innerHTML = `
      <p class="confirmar">Essa decisão vai definir toda a sua jornada. Tem certeza?</p>
      <button class="btn btn-primario" id="sim">Sim, vou com tudo!</button>
      <button class="btn" id="nao">Deixa eu pensar mais</button>`;
    $('nao').onclick = telaLista;
    $('sim').onclick = () => escolherSegmento(s);
  };
}

function escolherSegmento(s) {
  estado.segmento = s.id;
  estado.dificuldade = difDoRamo(s.id);   // v1.38: cada ramo tem a sua dificuldade
  evento('escolher_ramo', { ramo: s.id, dificuldade: estado.dificuldade }); Estatisticas.propriedades({ ramo: s.id, dificuldade: estado.dificuldade });
  const primeira = estado.inicio === 'negocio';
  if (primeira) estado.inicio = 'personagem';
  registrar(`Você decidiu: seu negócio será de ${s.nome}.`);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `${s.nome}? Gostei! 👏 Mas antes de abrir as portas, dá um jeito nessa sala, hein. Tá precisando!` });
  estado.naoLidas++;
  salvar();
  fecharOverlay();
  render();
  if (!primeira) toast(`Segmento escolhido: ${s.nome}`, s.icone);
  falar([
    primeira ? { quem: 'Tio Ernesto', retrato: '👴', texto: `${NOME_INICIO[s.id] || s.nome}? Gostei! A sala é sua, sem aluguel por enquanto. Seu dinheiro só sai quando você reformar ou comprar algo. Comece dando um jeito nela.` } :
    { quem: 'Narrador', retrato: s.icone, texto: `Decisão tomada: ${s.nome}! Agora é deixar a sala pronta e abrir as portas.` },
  ]);
}

function telaPainel() {
  const s = segAtual();
  const falta = s.investimento - estado.dinheiro, n = estado.negocio, aberto = !!(n && n.aberto), o = n && n.ontem;   // v2.67: com a loja aberta, o painel fala do dia a dia
  $('lc').innerHTML = `
    <div class="site-cabeca"><div>
      <div class="site-marca">🏢 Painel do Negócio</div>
      <h2>${s.icone} ${s.nome}</h2>
      <p>${s.descricao}</p>
    </div></div>
    <div class="detalhe-numeros">
      <div><small>Caixa</small><strong>${fmt(estado.dinheiro)}</strong></div>
      ${aberto ? `<div><small>Vendas de ontem</small><strong>${o && !o.fechado ? fmt(o.receita) : 'Loja fechada'}</strong></div>
      <div><small>Clientes desde a inauguração</small><strong>${n.totalClientes.toLocaleString('pt-BR')}</strong></div>`
    : `<div><small>Gasto estimado até abrir</small><strong>${fmt(s.investimento)}</strong></div>
      <div><small>Situação</small><strong class="${falta > 0 ? 'alerta' : 'ok'}">${falta > 0 ? 'Faltam ' + fmt(falta) : 'Caixa suficiente'}</strong></div>`}
    </div>
    <h4>📒 Diário</h4>
    <ul class="diario">${estado.diario.map(d => `<li><b>Dia ${d.dia}</b> — ${esc(d.texto)}</li>`).join('')}</ul>
    ${aberto ? '<div class="acoes"><button class="btn" id="lc-rel">📊 Relatórios</button><button class="btn" id="lc-metas">🏆 Metas</button></div>' : ''}`;
  if (aberto) { $('lc-rel').onclick = () => abrirRelatorios(); $('lc-metas').onclick = () => abrirMetas(); }
}

// ---------- Celular ----------
// Conversa com o tio: a última mensagem dele ganha respostas prontas, e ele responde de volta.
// O assunto da mensagem escolhe as respostas (a primeira regra que casar vale).
const CONVERSAS = [
  { assunto: /esquema|histórias|não gostei|Operação/i, opcoes: [
    ['Calma, tio, tá tudo sob controle.', 'Controle de quem, criança? Polícia não avisa antes. Pensa bem no que tá fazendo.'],
    ['O senhor tem razão. Vou cortar isso.', 'Isso me deixa em paz. Nome limpo vale mais que qualquer lucro rápido. 🙏'],
  ] },
  { assunto: /sozinho|Contrat/i, opcoes: [
    ['Tô de olho nos candidatos, tio.', 'Contrata gente melhor que você. Esse é o truque que ninguém conta.'],
    ['Ainda não cabe no caixa…', 'Então começa com um. Um bom funcionário paga o próprio salário rapidinho.'],
  ] },
  { assunto: /verão|ar-condicionado|calor|frio/i, opcoes: [
    ['Vou ver um ar-condicionado já!', 'Faz isso. Equipe derretendo não atende ninguém direito. 🥵'],
    ['Dá pra aguentar mais um pouco…', 'Aguentar dá. Render é que não rende. Depois não diz que não avisei!'],
  ] },
  { assunto: /bate-cabeça|ninguém sabe|quem cuida/i, opcoes: [
    ['Preciso organizar isso, né?', 'Precisa! Cada um com sua tarefa e alguém olhando o todo. Dá uma olhada na gestão.'],
    ['Eles vão se entender sozinhos.', 'Hmm… em trinta anos de comércio, nunca vi isso acontecer. 😅'],
  ] },
  { assunto: /prêmio de móvel|já está liberad/i, opcoes: [   // v2.67: antes caía na conversa da reforma da salinha
    ['Oba, vou lá escolher o lugar!', 'Coloca onde todo cliente vê. Prêmio é para mostrar! 😄'],
    ['Nem lembrava disso, valeu!', 'É para isso que tio serve: lembrar das coisas boas.'],
  ] },
  { assunto: /sala|reforma|dá um jeito|teia/i, opcoes: [
    ['Pode deixar, já tô arregaçando as mangas!', 'Esse é o espírito! Começa pela faxina que o resto vem. 🧹'],
    ['Tá feia assim mesmo, tio? 😅', 'Feia não, tá… "com potencial". Uma pintura e ninguém reconhece!'],
  ] },
  { assunto: /chave|capricha/i, opcoes: [
    ['Achei a chave! Obrigado(a) pela chance, tio.', 'Obrigado nada, faz render! Qualquer coisa me chama aqui. 😉'],
    ['Que sala é essa, tio? Tá cheia de tralha!', 'Hahaha! Tralha com história. Joga fora o que não presta e fica com o que serve.'],
  ] },
  { assunto: /prêmio|nível|subido/i, opcoes: [
    ['Valeu, tio! Bora pro próximo nível.', 'É assim que se fala! Degrau por degrau. 🪜'],
    ['Nem acredito que cheguei aqui.', 'Eu acredito. Sempre acreditei, desde a salinha.'],
  ] },
  { assunto: /parab|orgulho|inaugura|reconheci|Gostei|jornal|Magnata|FILIAL|Bilion|Outro país|TV|cidade/i, opcoes: [
    ['Valeu, tio! Sem o senhor nada disso existia. 🙏', 'Que nada! O mérito é todo seu. Mas aceito um cafezinho de graça aí. ☕'],
    ['Obrigado(a)! Ainda tem muito chão pela frente.', 'Isso! Pé no chão e olho no caixa. Esse é o segredo.'],
    ['Vem conhecer pessoalmente!', 'Vou sim! Domingo passo aí com a sua tia. 😄'],
  ] },
];
const CONVERSA_PADRAO = [
  ['Valeu pela força, tio! 💪', 'Tô sempre aqui. Qualquer coisa, me liga.'],
  ['Pode deixar, vou ficar de olho.', 'Bom! Quem cuida do próprio negócio não precisa de sorte.'],
];
const doTio = m => !m.de || m.de === 'Tio Ernesto';
const opcoesConversa = m => ((CONVERSAS.find(c => c.assunto.test(m.texto)) || {}).opcoes || CONVERSA_PADRAO).map(([eu, tio]) => [flex(eu), flex(tio)]);
let tioDigitando = false, tioPensando = null;   // tioPensando: resposta já guardada, que aparece depois do "digitando"

function abrirCelular() {
  estado.naoLidas = 0;
  salvar();
  render();
  const msgs = estado.mensagens;
  // só a última mensagem do tio espera resposta; as antigas ficam como "vistas"
  const ultima = msgs.length && doTio(msgs[msgs.length - 1]) && !msgs[msgs.length - 1].resposta ? msgs[msgs.length - 1] : null;
  const opcoes = ultima ? opcoesConversa(ultima) : [];
  const html = msgs.map(m => `
    <div class="msg${m.minha ? ' msg-minha' : ''}">${doTio(m) || m.minha ? '' : `<b class="msg-de">${esc(m.de)}</b>`}${esc(m.texto)}</div>
    ${m.resposta ? `<div class="msg msg-minha">${esc(m.resposta)}</div>` : ''}
    ${m.volta && m !== tioPensando ? `<div class="msg">${esc(m.volta)}</div>` : ''}`).join('');
  abrirOverlay(`
    <div class="celular-ui">
      <div class="cel-topo"><span>${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span class="cel-sinais"><svg viewBox="0 0 44 12" width="44" height="12" aria-hidden="true"><path d="M0 8h3v4H0zM5 5.5h3V12H5zM10 3h3v9h-3zM15 0h3v12h-3z"/><rect x="23.5" y="1" width="17" height="10" rx="2.5" fill="none" stroke="currentColor"/><rect x="25.5" y="3" width="11" height="6" rx="1"/><path d="M42 4.2h1.6v3.6H42z"/></svg></span></div>
      <div class="cel-contato">
        <span class="cel-avatar">👴</span>
        <div><strong>Tio Ernesto</strong><small>${tioDigitando ? 'digitando…' : 'online'}</small></div>
        <button class="nav-fechar" id="fechar-cel" aria-label="Fechar">✕</button>
      </div>
      <div class="cel-msgs" id="cel-msgs">${html}${tioDigitando ? '<div class="msg msg-digitando"><i></i><i></i><i></i></div>' : ''}</div>
      ${opcoes.length && !tioDigitando ? `<div class="cel-respostas">${opcoes.map(([eu], i) => `<button class="cel-resposta" data-resp="${i}">${esc(eu)}</button>`).join('')}</div>` : ''}
      ${!opcoes.length && !tioDigitando ? `<div class="cel-respostas"><small>Falar com o tio</small>${assuntosDoTio().map(a => `<button class="cel-resposta" data-assunto="${a.id}">${a.rotulo}</button>`).join('')}</div>` : ''}
      <div class="cel-barra"></div>
    </div>`, 'fechavel');
  const caixa = $('cel-msgs'); caixa.scrollTop = caixa.scrollHeight;   // conversa sempre aberta no fim
  $('fechar-cel').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-assunto]').forEach(b => b.onclick = () => {   // v2.67: puxar conversa
    tioPensando = puxarAssunto(b.dataset.assunto);
    tioDigitando = true;
    abrirCelular();
    setTimeout(() => {
      tioDigitando = false; tioPensando = null;
      if (ui.overlay.querySelector('.celular-ui')) { abrirCelular(); som('notificacao'); }
    }, 1100 + Math.random() * 600);
  });
  ui.overlay.querySelectorAll('[data-resp]').forEach(b => b.onclick = () => {
    const [eu, tio] = opcoes[+b.dataset.resp];
    ultima.resposta = eu;
    tioDigitando = true;
    abrirCelular();
    setTimeout(() => {
      tioDigitando = false;
      ultima.volta = tio;
      salvar();
      if (ui.overlay.querySelector('.celular-ui')) { abrirCelular(); som('notificacao'); }
    }, 1400 + Math.random() * 900);
  });
}

// ---------- Menu ----------
function abrirMenu() {
  abrirOverlay(`
    <div class="card card-menu">
      <h2>☰ Menu</h2>
      <div class="acoes coluna" id="menu-acoes">
        <button class="btn btn-primario" id="m-voltar">Voltar ao jogo</button>
        <button class="btn" id="m-ranking">🏆 Ranking${rankingLiberado() ? "" : ` <small>🔒 nível ${RANKING_NIVEL}</small>`}</button>
        <button class="btn" id="m-foto">📷 Modo foto</button>
        ${misterioLiberado() ? `<button class="btn" id="m-misterio">🕵️ O mistério de 1998 <small>${pistasAchadas()} de ${TOTAL_PISTAS}</small></button>` : ''}
        <button class="btn" id="m-personagem">✏️ Editar personagem</button>
        <button class="btn" id="m-som">${cfg.mudo ? '🔊 Ligar o som' : '🔇 Desligar o som'}</button>
        <button class="btn" id="m-config">⚙️ Configurações</button>
        <button class="btn btn-fundador" id="m-fundador">👑 Pacote Fundador</button>
        <button class="btn" id="m-sobre">ℹ️ Sobre o jogo</button>
        <button class="btn" id="m-home">🏠 Tela inicial</button>
        <button class="btn btn-perigo" id="m-reiniciar">Recomeçar do zero</button>
      </div>
    </div>`, 'fechavel');
  $('m-voltar').onclick = fecharOverlay;
  $('m-ranking').onclick = () => abrirRanking(abrirMenu);
  $('m-config').onclick = () => abrirConfiguracoes();
  $('m-foto').onclick = () => { if (typeof abrirModoFoto === 'function') abrirModoFoto(); };
  if ($('m-misterio')) $('m-misterio').onclick = () => abrirMisterio();
  $('m-som').onclick = () => {   // v2.09: testadores não achavam como tirar a música (ficava só em Configurações)
    cfg.mudo = !cfg.mudo; salvarCfg(); aplicarVolumes();
    $('m-som').textContent = cfg.mudo ? '🔊 Ligar o som' : '🔇 Desligar o som';
    if (!cfg.mudo) som('clique');
  };
  $('m-sobre').onclick = () => abrirSobre(abrirMenu);
  $('m-fundador').onclick = () => abrirFundador(abrirMenu);
  $('m-home').onclick = () => { salvar(); telaTitulo(); };
  $('m-personagem').onclick = editarPersonagem;
  $('m-reiniciar').onclick = () => {
    $('menu-acoes').innerHTML = `
      <p class="confirmar">Apagar todo o progresso?</p>
      <button class="btn btn-perigo" id="m-sim">Sim, apagar</button>
      <button class="btn" id="m-nao">Cancelar</button>`;
    $('m-nao').onclick = fecharOverlay;
    $('m-sim').onclick = () => {
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
      estado = estadoInicial();
      garantirTudo();
      limparAndantes();
      fecharOverlay();
      telaTitulo();
    };
  };
}

// ---------- Controles de câmera na tela (além de roda, arrasto e pinça) ----------
// v2.33: a coluna da câmera usa a altura real da barra de baixo (em alguns Galaxy a barra é mais alta e as duas se encostavam)
function medirBarra() { const r = ui.barra.getBoundingClientRect(); if (r.height) document.documentElement.style.setProperty('--barra-alto', Math.round(innerHeight - r.top) + 'px'); if (!ui.dialogo.classList.contains('oculto')) subirDialogo(); }
if (window.ResizeObserver) new ResizeObserver(medirBarra).observe(ui.barra);
addEventListener('resize', medirBarra);
const ctlCamera = (() => {
  if (!Iso.camera) return null;
  const el = document.createElement('div');
  el.className = 'camera-ctl oculto';
  el.innerHTML = `
    <button data-cam="zoom" data-v="1.25" title="Aproximar (roda do mouse)">＋</button>
    <button data-cam="zoom" data-v="0.8" title="Afastar">－</button>
    <button data-cam="girar" data-v="0.785" title="Girar 45° (ou botão direito arrastando)">⟲</button>
    <button data-cam="girar" data-v="-0.785" title="Girar 45° para o outro lado">⟳</button>
    <button data-cam="centro" title="Voltar à vista padrão">⌂</button>
    <button class="cam-mais" title="Mais controles da câmera" aria-expanded="false">⋮</button>`;
  $('cena').parentElement.appendChild(el);
  // v2.00.1: no celular só aparecem ⌂ e ⋮ (os gestos já giram e aproximam); ⋮ abre o resto e fecha sozinho
  let fechaCam = null;
  const abrirCam = abrir => { el.classList.toggle('aberto', abrir); el.querySelector('.cam-mais').setAttribute('aria-expanded', abrir); clearTimeout(fechaCam); if (abrir) fechaCam = setTimeout(() => abrirCam(false), 5000); };
  el.querySelectorAll('button[data-cam]').forEach(b => b.onclick = () => { Iso.camera(b.dataset.cam, +b.dataset.v || 0); if (el.classList.contains('aberto')) abrirCam(true); });
  el.querySelector('.cam-mais').onclick = () => abrirCam(!el.classList.contains('aberto'));
  return el;
})();

// ---------- Início ----------
if (window.innerWidth >= 900) ui.objetivos.setAttribute('open', '');
Iso.init($('cena'), {
  click: aoClicar, hover: aoPassar,
  colocar: colocarMovel, cancelar: cancelarColocacao, podeColocar, previa: previaColocacao, limitar: limitarPrevia,
  tick: tickNegocio,
  caminho: (de, para) => { try { return caminhoBFS(de, para, comClientesParados(tilesLivres())) || caminhoBFS(de, para, tilesLivres()); } catch (e) { return null; } },
  visita: (tipo, que) => aoVisitar(tipo, que),   // v2.51: gato e nave
  segurar: () => ocupado() || (typeof modoFoto !== 'undefined' && modoFoto),
  abrirCaixa: id => abrirEntrega(id),   // v1.86: você chegou na caixa do móvel
});
Iso.set({ andantes, bolhas });
if (Iso.qualidade) Iso.qualidade(cfg.qualidade);
// v1.72: quem já tem jogo salvo entra direto na loja (a tela inicial fica no ☰ → 🏠 Tela inicial)
if (estado && estado.etapa === 'jogo' && carregar()) continuar();
else telaTitulo();

// No celular o relógio ocupa a largura toda: os Objetivos ficam sempre logo abaixo dele,
// qualquer que seja a altura do relógio (efeitos de campanha, fonte maior, tela estreita).
(() => {
  const reposicionar = window.reposicionarObjetivos = () => {
    const rel = $('relogio'), obj = ui.objetivos;
    if (!rel || !obj) return;
    const deitado = window.matchMedia('(max-height: 500px) and (orientation: landscape)').matches;
    if (window.innerWidth > 760 || deitado || rel.classList.contains('oculto')) { obj.style.top = ''; return; }
    obj.style.top = (rel.offsetTop + rel.offsetHeight + 8) + 'px';
  };
  if ('ResizeObserver' in window) new ResizeObserver(reposicionar).observe($('relogio'));
  window.addEventListener('resize', reposicionar);
  new MutationObserver(reposicionar).observe($('relogio'), { attributes: true, attributeFilter: ['class'] });
})();

// v1.94: cor da marca, tirada do nome da empresa (sempre a mesma para o mesmo nome); vira o uniforme da equipe
function corDaMarca(nome) {
  const CORES_MARCA = ['#2b4c7e', '#2fb36d', '#e84a5f', '#7b4fd6', '#1f8a9e', '#ff9f1c', '#3d4a5c', '#d9578f'];
  let h = 7; for (const ch of String(nome).trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CORES_MARCA[h % CORES_MARCA.length];
}
