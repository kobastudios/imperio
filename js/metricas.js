// =============================================================
//  PAINEL DE MÉTRICAS (metricas.html) — só para o desenvolvedor.
//  Lê os números direto da Google Analytics Data API com o login
//  Google de quem abre a página (escopo só de leitura). A página é
//  pública, mas sem uma conta com acesso à propriedade do Analytics
//  não mostra nada. ?exemplo=1 mostra o layout com dados inventados.
// =============================================================

const GA_PROPRIEDADE = 'properties/569475029';
const ESCOPO = 'https://www.googleapis.com/auth/analytics.readonly';
const API = 'https://analyticsdata.googleapis.com/v1beta/';
const EXEMPLO = new URLSearchParams(location.search).has('exemplo');

const $m = id => document.getElementById(id);
const fmtN = n => Math.round(n || 0).toLocaleString('pt-BR');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtTempo = s => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? `${m} min${s % 60 ? ' ' + (s % 60) + 's' : ''}` : `${s}s`; };
const diaISO = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const diaGA = n => diaISO(n).replace(/-/g, '');
const rotuloDia = ga => `${+ga.slice(6, 8)}/${+ga.slice(4, 6)}`;

let periodo = +(sessionStorage.getItem('mt_periodo') || 7);
let dados = null;

// ---------- login Google (token só de leitura, guardado só nesta aba) ----------
function token() {
  try { const t = JSON.parse(sessionStorage.getItem('mt_token') || 'null'); return t && t.ate > Date.now() + 60000 ? t.valor : null; } catch (e) { return null; }
}
function entrar() {
  const estado = Math.random().toString(36).slice(2) + Date.now().toString(36);
  sessionStorage.setItem('mt_estado', estado);
  const p = new URLSearchParams({ client_id: FIREBASE.googleClientId, redirect_uri: location.origin + location.pathname,
    response_type: 'token', scope: ESCOPO, state: estado, prompt: 'select_account', include_granted_scopes: 'false' });
  location.href = `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}
function sair() { sessionStorage.removeItem('mt_token'); mostrarEntrar(''); }
function lerVolta() {
  if (!location.hash.includes('access_token=') && !location.hash.includes('error=')) return '';
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname + location.search);   // tira o token da barra de endereço
  const esperado = sessionStorage.getItem('mt_estado'); sessionStorage.removeItem('mt_estado');
  if (h.get('error')) return h.get('error') === 'access_denied' ? 'Login cancelado.' : 'Não deu para entrar com o Google. Tente de novo.';
  if (!esperado || h.get('state') !== esperado) return 'Login não reconhecido. Tente de novo.';
  if (!(h.get('scope') || '').includes('analytics.readonly')) return 'O Google não liberou a leitura do Analytics. Marque a permissão ao entrar.';
  sessionStorage.setItem('mt_token', JSON.stringify({ valor: h.get('access_token'), ate: Date.now() + (+h.get('expires_in') || 3600) * 1000 }));
  return '';
}

// ---------- API do Analytics ----------
class ErroApi extends Error { constructor(msg, status) { super(msg); this.status = status; } }
async function chamar(caminho, corpo) {
  const r = await fetch(API + caminho, {
    method: corpo ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token()}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroApi((j.error && j.error.message) || `Erro ${r.status}`, r.status);
  return j;
}
const linhas = resp => (resp.rows || []).map(r => ({ d: (r.dimensionValues || []).map(v => v.value), m: (r.metricValues || []).map(v => +v.value) }));
const filtroEvento = nome => ({ filter: { fieldName: 'eventName', stringFilter: { value: nome, matchType: 'EXACT' } } });

async function lote(pedidos) {   // batchRunReports aceita até 5 relatórios por chamada
  const partes = [];
  for (let i = 0; i < pedidos.length; i += 5) partes.push(pedidos.slice(i, i + 5));
  const resps = await Promise.all(partes.map(p => chamar(`${GA_PROPRIEDADE}:batchRunReports`, { requests: p })));
  return resps.flatMap(r => r.reports || []);
}

async function buscar(P) {
  const meta = await chamar(`${GA_PROPRIEDADE}/metadata`);
  const existe = new Set((meta.dimensions || []).map(d => d.apiName));
  const dim = nome => [`customEvent:${nome}`, `customUser:${nome}`].find(n => existe.has(n));
  const atual = { startDate: `${P - 1}daysAgo`, endDate: 'today', name: 'atual' };
  const anterior = { startDate: `${2 * P - 1}daysAgo`, endDate: `${P}daysAgo`, name: 'anterior' };
  const porDim = (d, evento, metrica = 'totalUsers', limite = 50) => d ? { dateRanges: [atual], dimensions: [{ name: d }], metrics: [{ name: metrica }],
    dimensionFilter: filtroEvento(evento), orderBys: [{ metric: { metricName: metrica }, desc: true }], limit: limite } : null;

  const D = { faltando: [] };
  const dims = { level: dim('level'), ramo: dim('ramo'), dificuldade: dim('dificuldade'), resultado: dim('resultado'), description: dim('description'), plataforma: dim('plataforma') };
  for (const [k, v] of Object.entries(dims)) if (!v) D.faltando.push(k);

  const pedidos = [
    { dateRanges: [atual, anterior], metrics: ['activeUsers', 'newUsers', 'averageSessionDuration', 'sessions'].map(name => ({ name })) },
    { dateRanges: [{ startDate: 'today', endDate: 'today', name: 'atual' }, { startDate: 'yesterday', endDate: 'yesterday', name: 'anterior' }], metrics: [{ name: 'activeUsers' }] },
    { dateRanges: [atual], dimensions: [{ name: 'date' }], metrics: ['activeUsers', 'newUsers', 'averageSessionDuration', 'sessions'].map(name => ({ name })), orderBys: [{ dimension: { dimensionName: 'date' } }] },
    { dateRanges: [atual], dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }], limit: 250 },
    porDim(dims.level, 'level_up', 'totalUsers', 100),
    porDim(dims.ramo, 'escolher_ramo'),
    porDim(dims.dificuldade, 'escolher_ramo'),
    porDim(dims.resultado, 'invasao', 'eventCount'),
    porDim(dims.description, 'exception', 'eventCount', 8),
    dims.plataforma ? { dateRanges: [atual], dimensions: [{ name: dims.plataforma }], metrics: [{ name: 'totalUsers' }], orderBys: [{ metric: { metricName: 'totalUsers' }, desc: true }] } : null,
  ];
  // retenção: coortes de 1 dia (exigência da API para granularidade diária), até 14 por medida
  const coortes = N => {
    const qtd = Math.min(P, 14), cs = [];
    for (let i = 0; i < qtd; i++) cs.push({ name: `c${i}`, dimension: 'firstSessionDate', dateRange: { startDate: diaISO(N + i), endDate: diaISO(N + i) } });
    return { dimensions: [{ name: 'cohort' }, { name: 'cohortNthDay' }], metrics: [{ name: 'cohortActiveUsers' }],
      cohortSpec: { cohorts: cs, cohortsRange: { granularity: 'DAILY', startOffset: 0, endOffset: N } } };
  };
  const validos = pedidos.map((p, i) => [p, i]).filter(([p]) => p);
  const [reps, ret, agora] = await Promise.all([
    lote(validos.map(([p]) => p)),
    lote([coortes(1), coortes(7), coortes(30)]).catch(() => null),
    chamar(`${GA_PROPRIEDADE}:runRealtimeReport`, { metrics: [{ name: 'activeUsers' }] }).catch(() => null),
  ]);
  const rep = {}; validos.forEach(([, i], k) => { rep[i] = reps[k]; });

  const comparar = (r, mi) => {
    const out = { v: 0, ant: 0 };
    const hd = (r.dimensionHeaders || []).findIndex(h => h.name === 'dateRange');
    linhas(r).forEach((l, k) => { const qual = hd >= 0 ? l.d[hd] : (k === 0 ? 'atual' : 'anterior'); if (qual === 'atual') out.v = l.m[mi]; else out.ant = l.m[mi]; });
    return out;
  };
  D.ativos = comparar(rep[0], 0); D.novos = comparar(rep[0], 1); D.tempo = comparar(rep[0], 2); D.sessoes = comparar(rep[0], 3);
  D.hoje = comparar(rep[1], 0);
  const porData = Object.fromEntries(linhas(rep[2]).map(l => [l.d[0], l.m]));
  D.dias = [];
  for (let n = P - 1; n >= 0; n--) { const g = diaGA(n), m = porData[g] || [0, 0, 0, 0]; D.dias.push({ d: g, ativos: m[0], novos: m[1], tempo: m[2], sessoes: m[3] }); }
  D.eventos = Object.fromEntries(linhas(rep[3]).map(l => [l.d[0], { n: l.m[0], u: l.m[1] }]));
  const pares = i => rep[i] ? linhas(rep[i]).filter(l => l.d[0] && l.d[0] !== '(not set)').map(l => [l.d[0], l.m[0]]) : null;
  D.niveis = pares(4); D.ramos = pares(5); D.dif = pares(6); D.inv = pares(7); D.erros = pares(8); D.plat = pares(9);
  D.ret = {};
  if (ret) [1, 7, 30].forEach((N, k) => {
    let base = 0, volta = 0;
    linhas(ret[k]).forEach(l => { const dia = +l.d[1]; if (dia === 0) base += l.m[0]; if (dia === N) volta += l.m[0]; });
    D.ret[N] = { base, volta };
  });
  D.agora = agora && agora.rows ? +agora.rows[0].metricValues[0].value : 0;
  return D;
}

// ---------- dados de exemplo (só para ver o layout) ----------
function exemplo(P) {
  const r = (a, b) => Math.round(a + Math.random() * (b - a));
  const dias = []; for (let n = P - 1; n >= 0; n--) { const t = (P - n) / P; dias.push({ d: diaGA(n), ativos: Math.round(8 + 23 * t + r(-3, 3)), novos: r(2, 4) + Math.round(6 * t), tempo: r(500, 900), sessoes: r(15, 50) }); }
  return {
    exemplo: true, faltando: [], agora: 3,
    hoje: { v: 31, ant: 25 }, ativos: { v: 84 * P / 7, ant: 64 * P / 7 }, novos: { v: 41 * P / 7, ant: 45 * P / 7 }, tempo: { v: 842, ant: 760 }, sessoes: { v: 230 * P / 7, ant: 180 * P / 7 },
    dias,
    eventos: { first_visit: { n: 142, u: 142 }, tutorial_begin: { n: 130, u: 118 }, escolher_ramo: { n: 125, u: 109 }, inaugurar: { n: 99, u: 97 }, ad_reward: { n: 146, u: 38 }, purchase: { n: 2, u: 2 }, visita: { n: 57, u: 19 }, forca: { n: 33, u: 14 }, invasao: { n: 41, u: 12 } },
    niveis: [['2', 96], ['3', 88], ['4', 74], ['5', 61], ['6', 52], ['7', 44], ['8', 37], ['9', 32], ['10', 28], ['11', 21], ['12', 15], ['15', 6]],
    ramos: [['cafeteria', 38], ['ecommerce', 27], ['marmitas', 22], ['software', 18], ['academia', 13], ['petshop', 9]],
    dif: [['normal', 71], ['tranquilo', 29], ['desafiador', 9]],
    plat: [['play', 61], ['web', 34], ['app', 14]],
    inv: [['roubou', 25], ['pego', 16]],
    erros: [['Cannot read properties of undefined (reading \'x\') @iso3d.js:2210', 5], ['Failed to fetch @visita.js:88', 2], ['NetworkError @ranking.js:140', 1]],
    ret: { 1: { base: 100, volta: 46 }, 7: { base: 100, volta: 22 }, 30: { base: 100, volta: 9 } },
  };
}

// ---------- desenho ----------
function linhaTendencia(vals, cor) {
  if (!vals.length) return '';
  const mx = Math.max(...vals), mn = Math.min(...vals), w = 100, h = 30;
  const pts = vals.map((v, i) => `${(vals.length === 1 ? 50 : i * w / (vals.length - 1)).toFixed(1)},${(h - 3 - ((v - mn) / ((mx - mn) || 1)) * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${cor}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
function delta(v, ant, tipo) {
  if (!ant && !v) return '<span class="mt-delta igual">–</span>';
  if (!ant) return '<span class="mt-delta sobe">▲ novo</span>';
  if (tipo === 'tempo') { const d = Math.round((v - ant) / 60); return `<span class="mt-delta ${d > 0 ? 'sobe' : d < 0 ? 'desce' : 'igual'}">${d > 0 ? '▲ +' : d < 0 ? '▼ ' : ''}${d} min</span>`; }
  const p = Math.round((v - ant) / ant * 100);
  return `<span class="mt-delta ${p > 0 ? 'sobe' : p < 0 ? 'desce' : 'igual'}">${p > 0 ? '▲ +' : p < 0 ? '▼ ' : ''}${p}%</span>`;
}
function desenharKpis(D, P) {
  const s = k => D.dias.map(d => d[k]);
  const K = [
    ['👥 Jogadores hoje', fmtN(D.hoje.v), delta(D.hoje.v, D.hoje.ant), 'vs. ontem', s('ativos')],
    [`📅 Jogadores em ${P} dias`, fmtN(D.ativos.v), delta(D.ativos.v, D.ativos.ant), 'vs. período anterior', s('ativos')],
    ['🆕 Novos jogadores', fmtN(D.novos.v), delta(D.novos.v, D.novos.ant), 'vs. período anterior', s('novos')],
    ['⏱️ Tempo médio por sessão', fmtTempo(D.tempo.v), delta(D.tempo.v, D.tempo.ant, 'tempo'), 'vs. período anterior', s('tempo')],
    ['🎮 Sessões', fmtN(D.sessoes.v), delta(D.sessoes.v, D.sessoes.ant), 'vs. período anterior', s('sessoes')],
  ];
  $m('mt-kpis').innerHTML = K.map(k => `<div class="mt-cartao mt-kpi"><small>${k[0]}</small><div class="mt-valor"><strong>${k[1]}</strong>${k[2]}</div>${linhaTendencia(k[4], '#ff9f1c')}<small>${k[3]}</small></div>`).join('');
}

function desenharDias(D) {
  const el = $m('mt-dia'), W = el.clientWidth || 600, H = el.clientHeight || 210, pe = 26, pd = 8, pt = 10, pb = 22;
  const n = D.dias.length, mx = Math.max(4, ...D.dias.map(d => Math.max(d.ativos, d.novos)));
  const topo = Math.ceil(mx / 4) * 4;
  const x = i => pe + (n === 1 ? (W - pe - pd) / 2 : i * (W - pe - pd) / (n - 1)), y = v => pt + (1 - v / topo) * (H - pt - pb);
  const linha = k => D.dias.map((d, i) => `${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(' ');
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = topo * i / 4; g += `<line x1="${pe}" x2="${W - pd}" y1="${y(v)}" y2="${y(v)}" stroke="#efe4cb"/><text x="${pe - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#7a7086">${fmtN(v)}</text>`; }
  const passo = Math.max(1, Math.ceil(n / 8));
  D.dias.forEach((d, i) => { if (i % passo === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 5}" text-anchor="middle" font-size="11" fill="#7a7086">${rotuloDia(d.d)}</text>`; });
  const area = `${x(0)},${y(0)} ${linha('ativos')} ${x(n - 1)},${y(0)}`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Jogadores ativos e novos por dia">${g}
    <polygon points="${area}" fill="rgba(255,159,28,.13)"/>
    <polyline points="${linha('ativos')}" fill="none" stroke="#ff9f1c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${linha('novos')}" fill="none" stroke="#2ea8e6" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>
    <line id="mt-guia" y1="${pt}" y2="${H - pb}" stroke="#a8743f" stroke-dasharray="3 3" visibility="hidden"/>
    <circle id="mt-p1" r="4.5" fill="#ff9f1c" stroke="#fff" stroke-width="2" visibility="hidden"/>
    <circle id="mt-p2" r="4" fill="#2ea8e6" stroke="#fff" stroke-width="2" visibility="hidden"/>
    <rect x="${pe}" y="0" width="${W - pe - pd}" height="${H}" fill="transparent" id="mt-alvo"/></svg><div class="mt-dica" id="mt-dica" hidden></div>`;
  const alvo = $m('mt-alvo'), dica = $m('mt-dica');
  const mostrar = ev => {
    const bx = el.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - bx.left;
    const i = Math.max(0, Math.min(n - 1, Math.round((px - pe) / ((W - pe - pd) / Math.max(1, n - 1))))), d = D.dias[i];
    for (const [id, k] of [['mt-p1', 'ativos'], ['mt-p2', 'novos']]) { const c = $m(id); c.setAttribute('cx', x(i)); c.setAttribute('cy', y(d[k])); c.setAttribute('visibility', 'visible'); }
    const gl = $m('mt-guia'); gl.setAttribute('x1', x(i)); gl.setAttribute('x2', x(i)); gl.setAttribute('visibility', 'visible');
    dica.hidden = false; dica.style.left = Math.max(70, Math.min(W - 70, x(i))) + 'px';
    dica.innerHTML = `<b>${rotuloDia(d.d)}</b> · ${fmtN(d.ativos)} ativos · ${fmtN(d.novos)} novos`;
  };
  const esconder = () => { dica.hidden = true; ['mt-p1', 'mt-p2', 'mt-guia'].forEach(id => $m(id).setAttribute('visibility', 'hidden')); };
  alvo.addEventListener('mousemove', mostrar); alvo.addEventListener('touchstart', mostrar, { passive: true }); alvo.addEventListener('mouseleave', esconder);
}

const vazio = txt => `<p class="mt-vazio">${txt}</p>`;
const semDim = nome => vazio(`O campo “${nome}” ainda não foi registrado no Analytics (Administrador › Definições personalizadas).`);
function barras(lista, { cor = '#ff9f1c', rotulo = k => k, pct = false } = {}) {
  if (!lista || !lista.length) return vazio('Ainda sem dados no período.');
  const mx = Math.max(...lista.map(l => l[1])) || 1, tot = lista.reduce((s, l) => s + l[1], 0) || 1;
  return lista.map(([k, v]) => `<div class="mt-linha"><span title="${esc(rotulo(k))}">${rotulo(k)}</span><div><div class="mt-barra fina" style="width:${Math.max(2, v / mx * 100)}%;background:${cor}"></div></div><span>${pct ? Math.round(v / tot * 100) + '%' : fmtN(v)}</span></div>`).join('');
}
function desenharFunil(D) {
  const u = e => (D.eventos[e] || {}).u || 0, nv = k => { const a = (D.niveis || []).find(l => l[0] === k); return a ? a[1] : 0; };
  const passos = [['Abriu o jogo (1ª vez)', u('first_visit')], ['Começou um jogo', u('tutorial_begin')], ['Escolheu o ramo', u('escolher_ramo')], ['Inaugurou', u('inaugurar')]];
  if (D.niveis) passos.push(['Chegou ao nível 5', nv('5')], ['Chegou ao nível 10', nv('10')]);
  const base = passos[0][1] || Math.max(...passos.map(p => p[1])) || 0;
  if (!base) { $m('mt-funil').innerHTML = vazio('Ainda sem jogadores novos no período.'); return; }
  let pior = null;
  for (let i = 1; i < passos.length; i++) { const a = passos[i - 1][1], b = passos[i][1]; if (a > 0) { const q = (a - b) / a; if (!pior || q > pior.q) pior = { q, de: passos[i - 1][0], para: passos[i][0] }; } }
  $m('mt-funil').innerHTML = passos.map(([n, v], i) => `<div class="mt-linha"><span>${n}</span><div><div class="mt-barra" style="width:${Math.max(4, Math.min(100, v / base * 100))}%;${i >= 4 ? 'background:#e8890c' : ''}">${fmtN(v)}</div></div><span>${Math.round(v / base * 100)}%</span></div>`).join('')
    + (pior && pior.q > 0 ? `<p class="mt-letra">Maior queda: de “${pior.de}” para “${pior.para}” (−${Math.round(pior.q * 100)}%).</p>` : '')
    + (D.niveis ? '' : `<p class="mt-letra">Os passos de nível aparecem quando o campo “level” for registrado no Analytics.</p>`);
}
function desenharRetencao(D) {
  const itens = [[1, 'No dia seguinte (D1)'], [7, 'Depois de 7 dias (D7)'], [30, 'Depois de 30 dias (D30)']];
  const html = itens.map(([N, nome]) => {
    const r = D.ret[N];
    if (!r || !r.base) return `<div class="mt-ret"><div class="mt-ret-topo"><span>${nome}</span><b style="color:#7a7086">–</b></div><div class="mt-trilho"><div style="width:0"></div></div></div>`;
    const p = Math.round(r.volta / r.base * 100);
    return `<div class="mt-ret"><div class="mt-ret-topo"><span>${nome}</span><b>${p}%</b></div><div class="mt-trilho"><div style="width:${p}%"></div></div></div>`;
  }).join('');
  const d1 = D.ret[1];
  $m('mt-ret').innerHTML = html + (d1 && d1.base ? `<p class="mt-letra">De cada 100 que começam, ${Math.round(d1.volta / d1.base * 100)} voltam no outro dia.</p>` : `<p class="mt-letra">Aparece quando houver jogadores novos há pelo menos 1, 7 e 30 dias.</p>`);
}
const nomeRamo = id => { const s = (typeof SEGMENTOS !== 'undefined' ? SEGMENTOS : []).find(x => x.id === id); return s ? `${s.icone} ${esc(s.nome)}` : esc(id); };
const NOMES_DIF = { tranquilo: '😌 Tranquilo', normal: '💼 Normal', desafiador: '🔥 Desafiador' };
const NOMES_PLAT = { play: '📱 App da Play Store', app: '🏠 App instalado', web: '🌐 Navegador' };

function desenhar() {
  const D = dados, P = periodo;
  desenharKpis(D, P);
  desenharDias(D);
  desenharRetencao(D);
  desenharFunil(D);
  $m('mt-ramos').innerHTML = D.ramos ? barras(D.ramos.slice(0, 8), { cor: '#7b61ff', rotulo: nomeRamo }) : semDim('ramo');
  $m('mt-niveis').innerHTML = D.niveis ? barras([...D.niveis].sort((a, b) => +a[0] - +b[0]).slice(-12).map(([k, v]) => [k, v]), { cor: '#e8890c', rotulo: k => `Nível ${esc(k)}` }) : semDim('level');
  $m('mt-dif').innerHTML = D.dif ? barras(D.dif, { cor: '#a8743f', rotulo: k => NOMES_DIF[k] || esc(k), pct: true }) : semDim('dificuldade');
  $m('mt-plat').innerHTML = D.plat ? barras(D.plat, { cor: '#2ea8e6', rotulo: k => NOMES_PLAT[k] || esc(k), pct: true }) : semDim('plataforma');
  const ev = e => D.eventos[e] || { n: 0, u: 0 };
  $m('mt-dinheiro').innerHTML = `<small class="mt-letra" style="margin:0">📺 Prêmios de anúncio</small><p class="mt-num">${fmtN(ev('ad_reward').n)}</p><p class="mt-letra" style="margin:0 0 .5rem">${fmtN(ev('ad_reward').u)} jogadores assistiram</p>
    <small class="mt-letra" style="margin:0">⭐ Pacotes Fundador</small><p class="mt-num">${fmtN(ev('purchase').n)}</p>`;
  if (!D.inv) $m('mt-inv').innerHTML = semDim('resultado');
  else {
    const ok = (D.inv.find(l => l[0] === 'roubou') || [0, 0])[1], pego = (D.inv.find(l => l[0] === 'pego') || [0, 0])[1], tot = ok + pego;
    $m('mt-inv').innerHTML = tot ? `<div class="mt-par"><div style="flex:${ok}"></div><div style="flex:${pego}"></div></div>
      <div class="mt-par-rotulos"><span>✅ ${Math.round(ok / tot * 100)}% deram certo</span><span>🚔 ${Math.round(pego / tot * 100)}% pegos</span></div>
      <p class="mt-letra">${fmtN(tot)} invasões · ${fmtN(ev('visita').n)} visitas · ${fmtN(ev('forca').n)} forças</p>` : vazio('Nenhuma invasão no período.') + `<p class="mt-letra">${fmtN(ev('visita').n)} visitas · ${fmtN(ev('forca').n)} forças</p>`;
  }
  $m('mt-erros').innerHTML = !D.erros ? semDim('description') : D.erros.length
    ? `<ul class="mt-erros">${D.erros.slice(0, 6).map(([t, n]) => `<li><span title="${esc(t)}">${esc(t)}</span><span class="mt-selo">${fmtN(n)}</span></li>`).join('')}</ul>` : `<p class="mt-vazio">🎉 Nenhum erro no período.</p>`;
  $m('mt-agora').querySelector('b').textContent = fmtN(D.agora);
  const avisos = [];
  if (D.exemplo) avisos.push('Dados de exemplo, só para ver o layout. <a href="metricas.html">Ver os dados reais</a>');
  else if (!D.ativos.v) avisos.push('Ainda não há jogadores no período. Os números do Analytics podem levar algumas horas para aparecer.');
  $m('mt-aviso').hidden = !avisos.length; $m('mt-aviso').innerHTML = avisos.join('<br>');
  const h = new Date();
  $m('mt-rodape').textContent = `${D.exemplo ? 'Exemplo' : 'Google Analytics'} · últimos ${P} dias · atualizado às ${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')} · “jogando agora” conta os últimos 30 minutos`;
}

// ---------- fluxo da página ----------
function mostrarEntrar(msg) {
  $m('mt-entrar').hidden = false; $m('mt-painel').hidden = true; $m('mt-sair').hidden = true; $m('mt-agora').hidden = true; $m('mt-periodos').hidden = true;
  $m('mt-erro').textContent = msg || '';
}
async function carregar() {
  document.body.classList.add('carregando');
  try {
    dados = EXEMPLO ? exemplo(periodo) : await buscar(periodo);
    $m('mt-entrar').hidden = true; $m('mt-painel').hidden = false; $m('mt-agora').hidden = false; $m('mt-periodos').hidden = false; $m('mt-sair').hidden = EXEMPLO;
    desenhar();
  } catch (e) {
    if (e.status === 401) { sessionStorage.removeItem('mt_token'); mostrarEntrar('A sessão expirou. Entre de novo.'); }
    else if (e.status === 403) mostrarEntrar(/has not been used|disabled/i.test(e.message)
      ? 'A Google Analytics Data API ainda não está ativada no Google Cloud.' : 'Esta conta não tem acesso ao Analytics do jogo. Entre com a conta certa.');
    else mostrarEntrar('Não deu para carregar os números: ' + e.message);
  } finally { document.body.classList.remove('carregando'); }
}

document.querySelectorAll('#mt-periodos button').forEach(b => {
  b.classList.toggle('ativo', +b.dataset.p === periodo);
  b.onclick = () => { periodo = +b.dataset.p; sessionStorage.setItem('mt_periodo', periodo); document.querySelectorAll('#mt-periodos button').forEach(x => x.classList.toggle('ativo', x === b)); carregar(); };
});
$m('mt-btn-entrar').onclick = entrar;
$m('mt-sair').onclick = sair;
let redim; addEventListener('resize', () => { clearTimeout(redim); redim = setTimeout(() => { if (dados && !$m('mt-painel').hidden) desenharDias(dados); }, 150); });
setInterval(async () => {   // "jogando agora" a cada minuto
  if (EXEMPLO || !dados || !token() || document.hidden) return;
  try { const r = await chamar(`${GA_PROPRIEDADE}:runRealtimeReport`, { metrics: [{ name: 'activeUsers' }] }); $m('mt-agora').querySelector('b').textContent = fmtN(r.rows ? +r.rows[0].metricValues[0].value : 0); } catch (e) {}
}, 60000);

(() => {
  const erroVolta = lerVolta();
  if (EXEMPLO || token()) carregar();
  else mostrarEntrar(erroVolta);
})();
