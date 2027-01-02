// =============================================================
//  PAINEL DE MÉTRICAS (metricas.html) — só para o desenvolvedor.
//  Painel completo, ou ?tv=1 para a TV do escritório. ?exemplo=1
//  mostra o layout com números inventados, sem login.
//  Login, Analytics e Firestore ficam em js/ga.js.
// =============================================================

const { fmtN, esc, fmtTempo, diaISO, diaGA, rotuloDia } = GA;
const $m = id => document.getElementById(id);
const erroVolta = GA.lerVolta();   // antes de ler o endereço: devolve o ?tv=1 depois do login
if (erroVolta === GA.INDO) throw new Error('indo para o Google');   // a página já está saindo: não desenha nada
if (erroVolta === '') sessionStorage.removeItem('mt_renovou');
const busca = new URLSearchParams(location.search);
const EXEMPLO = busca.has('exemplo'), TV = busca.has('tv');

let periodo = +(sessionStorage.getItem('mt_periodo') || 7);
let plataforma = sessionStorage.getItem('mt_plat') || '';
let dados = null;
let tema = 'escuro'; try { tema = localStorage.getItem('mt_tema') || tema; } catch (e) {}
document.documentElement.dataset.tema = tema;

// v2.17: evento sazonal acompanhado no painel (troque a cada evento novo)
// v2.27: o painel troca de evento sozinho na data de início
const EVENTOS_PAINEL = [
  { id: 'natal2026', icone: '🎄', inicio: 0, nome: 'Natal do Império', fim: '26/12', moeda: '🎁', marcos: [[300, '🦌 Rena de luz'], [500, '🎅 Noel dos Negócios']] },
  { id: 'anonovo2027', icone: '🎆', inicio: Date.UTC(2026, 11, 27, 3), nome: 'Virada do Império', fim: '06/01', moeda: '🥂', marcos: [[60, '🍾 Mesa do brinde'], [200, '🕛 Relógio da virada'], [500, '🎆 Virada de Ouro']] },
  { id: 'lancamento2027', icone: '🎉', inicio: Date.UTC(2027, 1, 25, 21), nome: 'Grande Inauguração', fim: '14/03', moeda: '🎈', marcos: [[200, '✂️ Troféu de inauguração'], [300, '🎉 Fita cortada'], [500, '🚀 Presente na estreia']] },
];
const EVENTO_ATUAL = EVENTOS_PAINEL.filter(e => Date.now() >= e.inicio).pop();
const PASSOS = ['notebook', 'reforma', 'movel', 'empresa', 'abertura', 'tempo', 'celular', 'camera', 'personagem', 'limpeza', 'energia', 'equipe', 'organizacao', 'metas', 'marketing'];
// só estes acontecem em ordem e com todo mundo; as outras dicas só aparecem quando a situação acontece
const PASSOS_EM_ORDEM = ['notebook', 'reforma', 'movel', 'empresa', 'abertura'];
const PASSO_DESDE = { movel: '20261221', empresa: '20261221' };   // primeiro dia inteiro com a dica no jogo
const BONUS_DESDE = '20261221', FLUXO_NOVO = '20261227';   // v2.17 (bônus contado) e v2.63 (início novo)
const META_LANCAMENTO = { total: 500, dia: '2027-02-25', nome: '25/02' };
const NOMES_PASSO = { personagem: '🪪 Personagem (opcional)', camera: '🎥 Mexer a câmera', notebook: '💻 Notebook', celular: '📱 Celular', reforma: '🔨 Reforma', movel: '🛋️ Equipamento', empresa: '📝 Nome e CNPJ', abertura: '🚀 Inauguração', tempo: '⏱️ Relógio', limpeza: '🧹 Limpeza', energia: '⚡ Energia', equipe: '👥 Equipe', organizacao: '📋 Organização', metas: '🏆 Metas', marketing: '📣 Marketing' };
// metas do lançamento em degraus (a última de cada lista é a meta final)
const METAS_ATIVOS = [100, 500, 1000, 5000, 10000, 25000, 50000, 100000];
const METAS_RECEITA = [1000, 5000, 10000, 25000, 50000, 100000];
const NOMES_DIF = { tranquilo: '😌 Tranquilo', normal: '💼 Normal', desafiador: '🔥 Desafiador' };
const NOMES_PLAT = { play: '📱 App da Play Store', app: '🏠 App instalado', web: '🌐 Navegador' };
const NOMES_PREMIO = { ausencia: '💤 Dobrar ganhos de quando esteve fora', energia: '⚡ Recarregar energia' };
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
// campos que o Analytics precisa conhecer (Administrador › Definições personalizadas)
const CAMPOS = [
  ['ramo', 'Evento', 'ramo escolhido'], ['dificuldade', 'Evento', 'dificuldade'], ['level', 'Evento', 'nível alcançado'], ['resultado', 'Evento', 'resultado da invasão'],
  ['description', 'Evento', 'texto do erro'], ['plataforma', 'Evento', 'Play, app ou navegador'], ['passo', 'Evento', 'dica do tutorial'], ['motivo', 'Evento', 'por que recomeçou'],
  ['premio', 'Evento', 'prêmio do anúncio'], ['nivel', 'Evento', 'nível na falência'], ['versao', 'Usuário', 'versão do jogo'],
];

// ---------- busca dos dados reais ----------
async function buscar(P, plat) {
  const c = await GA.campos();
  const d = {}; CAMPOS.forEach(([k]) => { d[k] = c.dim(k); });
  const minutos = c.met('minutos');
  const faltando = CAMPOS.filter(([k]) => !d[k]);
  if (!minutos) faltando.push(['minutos', 'Evento (métrica, unidade: padrão)', 'minutos de jogo até o nível']);

  const fPlat = plat && d.plataforma ? { filter: { fieldName: d.plataforma, stringFilter: { value: plat, matchType: 'EXACT' } } } : null;
  const F = (...x) => GA.e(fPlat, ...x);
  const atual = { startDate: `${P - 1}daysAgo`, endDate: 'today', name: 'atual' };
  const anterior = { startDate: `${2 * P - 1}daysAgo`, endDate: `${P}daysAgo`, name: 'anterior' };
  const R = (dims, mets, extra = {}) => ({ dateRanges: [atual], dimensions: dims.map(name => ({ name })), metrics: mets.map(name => ({ name })), ...extra });
  const ev = n => GA.filtroEvento(n);
  const porDim = (dim, evento, met = 'totalUsers', limit = 50) => dim ? R([dim], [met], { dimensionFilter: F(ev(evento)), orderBys: [{ metric: { metricName: met }, desc: true }], limit }) : null;
  const M4 = ['activeUsers', 'newUsers', 'averageSessionDuration', 'sessions'];

  const pedidos = [
    /* 0 */ { dateRanges: [atual, anterior], metrics: M4.map(name => ({ name })), dimensionFilter: F() },
    /* 1 */ { dateRanges: [{ startDate: 'today', endDate: 'today', name: 'atual' }, { startDate: 'yesterday', endDate: 'yesterday', name: 'anterior' }], metrics: [{ name: 'activeUsers' }, { name: 'newUsers' }], dimensionFilter: F() },
    /* 2 */ R(['date'], M4, { dimensionFilter: F(), orderBys: [{ dimension: { dimensionName: 'date' } }] }),
    /* 3 */ R(['eventName'], ['eventCount', 'totalUsers'], { dimensionFilter: F(), limit: 250 }),
    /* 4 */ porDim(d.level, 'level_up', 'totalUsers', 100),
    /* 5 */ porDim(d.ramo, 'escolher_ramo'),
    /* 6 */ porDim(d.dificuldade, 'escolher_ramo'),
    /* 7 */ porDim(d.resultado, 'invasao', 'eventCount'),
    /* 8 */ porDim(d.description, 'exception', 'eventCount', 8),
    /* 9 */ d.plataforma ? R([d.plataforma], ['totalUsers'], { orderBys: [{ metric: { metricName: 'totalUsers' }, desc: true }] }) : null,
    /* 10 */ { dateRanges: [{ startDate: GA.INICIO, endDate: 'today' }], metrics: [{ name: 'totalUsers' }], dimensionFilter: F() },
    /* 11 */ { dateRanges: [{ startDate: '29daysAgo', endDate: 'today' }], metrics: [{ name: 'activeUsers' }], dimensionFilter: F() },
    /* 12 */ d.versao ? R([d.versao], ['totalUsers'], { dimensionFilter: F(), orderBys: [{ dimension: { dimensionName: d.versao }, desc: true }], limit: 8 }) : null,
    /* 13 */ d.versao ? R([d.versao], ['eventCount'], { dimensionFilter: F(ev('exception')), limit: 20 }) : null,
    /* 14 */ R(['dayOfWeek', 'hour'], ['activeUsers'], { dimensionFilter: F(), limit: 200 }),
    /* 15 */ R(['region'], ['activeUsers'], { dimensionFilter: F({ filter: { fieldName: 'country', stringFilter: { value: 'Brazil', matchType: 'EXACT' } } }), orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }], limit: 10 }),
    /* 16 */ d.passo ? R([d.passo], ['totalUsers'], { dimensionFilter: F(ev('tutorial_passo')) }) : null,
    /* 17 */ d.passo ? R([d.passo], ['totalUsers'], { dimensionFilter: F(ev('tutorial_pular')) }) : null,
    /* 18 */ d.level && minutos ? R([d.level], [minutos, 'eventCount'], { dimensionFilter: F(ev('level_up')), limit: 100 }) : null,
    /* 19 */ d.nivel ? R([d.nivel], ['eventCount'], { dimensionFilter: F(ev('falencia')), orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }], limit: 8 }) : null,
    /* 20 */ d.premio ? R(['eventName', d.premio], ['eventCount'], { dimensionFilter: F({ filter: { fieldName: 'eventName', inListFilter: { values: ['ad_oferta', 'ad_reward'] } } }) }) : null,
    /* 21 */ d.motivo ? R([d.motivo], ['eventCount'], { dimensionFilter: F(ev('recomecar')) }) : null,
    /* 22 */ porDim(d.ramo, 'inaugurar'),
    /* 23 */ porDim(d.ramo, 'falencia'),
    /* 24 */ d.description && d.versao ? R([d.description, d.versao], ['eventCount'], { dimensionFilter: F(ev('exception')), limit: 200 }) : null,   // em que versão cada erro aconteceu
    /* 25 */ { dateRanges: [{ startDate: `${P}daysAgo`, endDate: 'yesterday', name: 'atual' }, { startDate: `${2 * P}daysAgo`, endDate: `${P + 1}daysAgo`, name: 'anterior' }], metrics: M4.map(name => ({ name })), dimensionFilter: F() },   // só dias completos: é daqui que saem as setas de comparação
  ];
  // v2.17: primeiros minutos por dia de entrada (pedido separado: se a API recusar, o resto do painel não cai junto)
  const pedEntrada = R(['firstSessionDate', 'eventName'], ['totalUsers'], { dimensionFilter: F({ filter: { fieldName: 'eventName', inListFilter: { values: ['first_visit', 'tutorial_begin', 'inicio_tocou', 'escolher_ramo', 'inicio_reforma', 'inicio_movel', 'inicio_empresa', 'inaugurar'] } } }), limit: 500 });
  // v2.69: por onde chegaram e em que aparelho jogam. Campos que o Google já tem prontos (não precisa registrar nada).
  // Dois pedidos por grupo: quem fez cada passo, e quem estava ativo em cada dia (daí sai a volta no dia seguinte)
  const grupos = dim => GA.lote([
    R([dim, 'eventName'], ['totalUsers'], { dimensionFilter: F({ filter: { fieldName: 'eventName', inListFilter: { values: ['first_visit', 'escolher_ramo', 'inaugurar'] } } }), limit: 1000 }),
    R([dim, 'firstSessionDate', 'date'], ['activeUsers'], { dimensionFilter: F(), limit: 20000 }),
    R([dim], ['activeUsers', 'averageSessionDuration'], { dimensionFilter: F() }),
  ]).then(juntarGrupos).catch(() => null);
  // retenção: começa um dia antes, para o dia da volta já estar completo (hoje pela metade puxava a conta para baixo)
  // coortes de 1 dia (exigência da API para granularidade diária)
  const coortes = (inicio, qtd, fim) => {
    const cs = [];
    for (let i = 0; i < qtd; i++) cs.push({ name: `c${String(i).padStart(2, '0')}`, dimension: 'firstSessionDate', dateRange: { startDate: diaISO(inicio + i), endDate: diaISO(inicio + i) } });
    return { dimensions: [{ name: 'cohort' }, { name: 'cohortNthDay' }], metrics: [{ name: 'cohortActiveUsers' }], cohortSpec: { cohorts: cs, cohortsRange: { granularity: 'DAILY', startOffset: 0, endOffset: fim } } };
  };
  const q = Math.min(P, 14);
  const [rep, ret, agora, fb, cont, natal, entrada, origens, aparelhos] = await Promise.all([
    GA.lote(pedidos),
    GA.lote([coortes(2, q, 1), coortes(8, q, 7), coortes(31, q, 30), coortes(0, 8, 7)]).catch(() => null),
    GA.tempoReal({ metrics: [{ name: 'activeUsers' }] }).catch(() => null),
    GA.firebase().catch(() => null),
    GA.contagem().catch(() => null),
    GA.placarEvento(EVENTO_ATUAL.id).catch(() => null),
    GA.lote([pedEntrada]).then(r => r[0]).catch(() => null),
    grupos('firstUserSource'), grupos('deviceCategory'),
  ]);
  const L = GA.linhas;
  const comparar = (r, mi) => {
    const out = { v: 0, ant: 0 }; if (!r) return out;
    const hd = (r.dimensionHeaders || []).findIndex(h => h.name === 'dateRange');
    L(r).forEach((l, k) => { const qual = hd >= 0 ? l.d[hd] : (k === 0 ? 'atual' : 'anterior'); if (qual === 'atual') out.v = l.m[mi]; else out.ant = l.m[mi]; });
    return out;
  };
  const D = { faltando, plat, origens, aparelhos };
  D.ativos = comparar(rep[0], 0); D.novos = comparar(rep[0], 1); D.tempo = comparar(rep[0], 2); D.sessoes = comparar(rep[0], 3);
  D.comp = [0, 1, 2, 3].map(i => comparar(rep[25], i));   // ativos, novos, tempo, sessões, sem o dia de hoje
  const meta = rep.filter(Boolean).map(r => r.metadata || {});
  D.fuso = (meta.find(m => m.timeZone) || {}).timeZone || '';
  D.escondeu = meta.some(m => m.subjectToThresholding);
  D.semFiltro = GA.filtroRecusado();
  D.hoje = comparar(rep[1], 0); D.novosHoje = comparar(rep[1], 1);
  const porData = Object.fromEntries(L(rep[2]).map(l => [l.d[0], l.m]));
  D.dias = [];
  for (let n = P - 1; n >= 0; n--) { const g = diaGA(n), m = porData[g] || [0, 0, 0, 0]; D.dias.push({ d: g, ativos: m[0], novos: m[1], tempo: m[2], sessoes: m[3] }); }
  D.eventos = Object.fromEntries(L(rep[3]).map(l => [l.d[0], { n: l.m[0], u: l.m[1] }]));
  const pares = i => rep[i] ? L(rep[i]).filter(l => l.d[0] && l.d[0] !== '(not set)').map(l => [l.d[0], l.m[0]]) : null;
  D.niveis = pares(4); D.ramos = pares(5); D.dif = pares(6); D.inv = pares(7); D.erros = pares(8); D.platLista = pares(9);
  D.erroVersoes = Object.create(null);   // texto do erro -> [[versão, vezes]]
  if (rep[24]) L(rep[24]).forEach(l => (D.erroVersoes[l.d[0]] = D.erroVersoes[l.d[0]] || []).push([nomeVersao(l.d[1]), l.m[0]]));
  D.total = L(rep[10])[0] ? L(rep[10])[0].m[0] : 0;
  D.mau = L(rep[11])[0] ? L(rep[11])[0].m[0] : 0;
  if (rep[12]) {
    const erros = Object.fromEntries((pares(13) || []).map(([v, n]) => [nomeVersao(v), n])), deFora = errosDeFora(D.erroVersoes);
    D.versoes = pares(12).map(([v, u]) => { const nv = nomeVersao(v); return [nv, u, Math.max(0, (erros[nv] || 0) - (deFora[nv] || 0))]; });
  }
  D.calor = L(rep[14]).map(l => [+l.d[0], +l.d[1], l.m[0]]);
  D.estados = pares(15);
  D.tutorial = pares(16); D.pulos = pares(17);
  D.tempoNivel = rep[18] ? L(rep[18]).filter(l => +l.d[0] > 1).map(l => [l.d[0], l.m[1] ? l.m[0] / l.m[1] : 0]) : null;
  D.falencias = pares(19); D.motivos = pares(21);
  D.ramosInaug = pares(22); D.ramosFal = pares(23);
  if (rep[20]) { D.ofertas = {}; L(rep[20]).forEach(l => { const k = l.d[1]; D.ofertas[k] = D.ofertas[k] || { oferta: 0, viu: 0 }; D.ofertas[k][l.d[0] === 'ad_oferta' ? 'oferta' : 'viu'] += l.m[0]; }); }
  D.ret = {}; D.coorte = [];
  if (ret) {
    [1, 7, 30].forEach((N, k) => { let base = 0, volta = 0; L(ret[k]).forEach(l => { const dia = +l.d[1]; if (dia === 0) base += l.m[0]; if (dia === N) volta += l.m[0]; }); D.ret[N] = { base, volta }; });
    const m = {}; L(ret[3]).forEach(l => { (m[l.d[0]] = m[l.d[0]] || [])[+l.d[1]] = l.m[0]; });
    for (let i = 0; i < 8; i++) { const lin = m[`c${String(i).padStart(2, '0')}`] || []; D.coorte.push({ dia: diaGA(i), dias: i, vals: lin }); }
  }
  D.agora = agora && agora.rows ? +agora.rows[0].metricValues[0].value : 0;
  D.fb = fb;
  D.cont = cont;
  D.natal = natal;
  // funil por dia de entrada: { AAAAMMDD: { first_visit, tutorial_begin, escolher_ramo, inaugurar } }
  D.entrada = entrada ? {} : null;
  if (entrada) L(entrada).forEach(l => { const dia = l.d[0]; if (!/^\d{8}$/.test(dia)) return; (D.entrada[dia] = D.entrada[dia] || {})[l.d[1]] = l.m[0]; });
  return D;
}

// [{ id, novos, escolheu, inaugurou, ativos, tempo, base, volta }] — base: quem entrou num dia cujo dia seguinte já acabou
function juntarGrupos([passos, dias, geral]) {
  const g = {}, de = k => g[k] = g[k] || { id: k, novos: 0, escolheu: 0, inaugurou: 0, ativos: 0, tempo: 0, base: 0, volta: 0 };
  GA.linhas(passos).forEach(l => { de(l.d[0])[{ first_visit: 'novos', escolher_ramo: 'escolheu', inaugurar: 'inaugurou' }[l.d[1]]] = l.m[0]; });
  GA.linhas(geral).forEach(l => { Object.assign(de(l.d[0]), { ativos: l.m[0], tempo: l.m[1] }); });
  const num = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) / 864e5, hoje = num(diaGA(0)), inicio = num(GA.INICIO.replace(/-/g, ''));
  GA.linhas(dias).forEach(l => {
    if (!/^\d{8}$/.test(l.d[1]) || !/^\d{8}$/.test(l.d[2])) return;
    const entrou = num(l.d[1]), dia = num(l.d[2]); if (entrou < inicio || entrou > hoje - 2) return;
    if (dia === entrou) de(l.d[0]).base += l.m[0]; else if (dia === entrou + 1) de(l.d[0]).volta += l.m[0];
  });
  return Object.values(g).sort((a, b) => b.novos - a.novos || b.ativos - a.ativos);
}

// ---------- dados de exemplo (só para ver o layout) ----------
function exemplo(P) {
  const r = (a, b) => Math.round(a + Math.random() * (b - a));
  const dias = []; for (let n = P - 1; n >= 0; n--) { const t = (P - n) / P; dias.push({ d: diaGA(n), ativos: Math.round(8 + 23 * t + r(-3, 3)), novos: r(2, 4) + Math.round(6 * t), tempo: r(500, 900), sessoes: r(15, 50) }); }
  const calor = []; for (let dw = 0; dw < 7; dw++) for (let h = 0; h < 24; h++) { const pico = (h >= 19 && h <= 23 ? 8 : h >= 12 && h <= 14 ? 4 : h < 7 ? 0 : 2) + (dw === 0 || dw === 6 ? 3 : 0); calor.push([dw, h, Math.max(0, pico + r(-1, 2))]); }
  const coorte = []; for (let i = 0; i < 8; i++) { const base = r(6, 14), vals = [base]; for (let k = 1; k <= 7 - i; k++) vals.push(Math.round(base * Math.max(0.12, 0.5 - k * 0.05) + r(-1, 1))); coorte.push({ dia: diaGA(i), dias: i, vals: i === 0 ? [base] : vals }); }
  return {
    exemplo: true, faltando: [], plat: plataforma, agora: 3, total: 1287, mau: 412,
    hoje: { v: 31, ant: 25 }, novosHoje: { v: 9, ant: 7 }, ativos: { v: 84 * P / 7, ant: 64 * P / 7 }, novos: { v: 41 * P / 7, ant: 45 * P / 7 }, tempo: { v: 842, ant: 760 }, sessoes: { v: 230 * P / 7, ant: 180 * P / 7 },
    comp: [{ v: 80 * P / 7, ant: 64 * P / 7 }, { v: 39 * P / 7, ant: 45 * P / 7 }, { v: 842, ant: 760 }, { v: 215 * P / 7, ant: 180 * P / 7 }],
    dias, calor, coorte,
    eventos: { denuncia_apelido: { n: 4, u: 4 }, denuncia_trapaca: { n: 2, u: 2 }, denuncia_escritorio: { n: 1, u: 1 }, jogador_bloqueado: { n: 5, u: 5 }, apelido_recusado: { n: 3, u: 3 }, bonus_dia_1: { n: 120, u: 70 }, bonus_dia_2: { n: 70, u: 44 }, bonus_dia_3: { n: 46, u: 31 }, bonus_dia_4: { n: 30, u: 22 }, bonus_dia_5: { n: 21, u: 16 }, bonus_dia_6: { n: 15, u: 12 }, bonus_dia_7: { n: 11, u: 9 },
      login: { n: 40, u: 31 }, convite_login: { n: 77, u: 70 }, nuvem_escolha: { n: 6, u: 5 }, first_visit: { n: 142, u: 142 }, avaliacao_5: { n: 9, u: 9 }, avaliacao_4: { n: 6, u: 6 }, avaliacao_3: { n: 2, u: 2 }, avaliacao_2: { n: 1, u: 1 }, avaliacao_1: { n: 0, u: 0 }, tutorial_begin: { n: 130, u: 118 }, escolher_ramo: { n: 125, u: 109 }, inaugurar: { n: 99, u: 97 }, tutorial_complete: { n: 41, u: 41 }, ad_reward: { n: 146, u: 38 }, ad_oferta: { n: 410, u: 80 }, fundador_oferta: { n: 64, u: 51 }, begin_checkout: { n: 9, u: 8 }, purchase: { n: 2, u: 2 }, visita: { n: 57, u: 19 }, forca: { n: 33, u: 14 }, invasao: { n: 41, u: 12 }, falencia: { n: 14, u: 13 }, recomecar: { n: 22, u: 19 }, trocar_ramo: { n: 6, u: 5 } },
    niveis: [['2', 96], ['3', 88], ['4', 74], ['5', 61], ['6', 52], ['7', 44], ['8', 37], ['9', 32], ['10', 28], ['11', 21], ['12', 15], ['15', 6]],
    ramos: [['cafeteria', 38], ['ecommerce', 27], ['marmitas', 22], ['software', 18], ['academia', 13], ['petshop', 9]],
    ramosInaug: [['cafeteria', 35], ['ecommerce', 21], ['marmitas', 20], ['software', 11], ['academia', 12], ['petshop', 9]],
    ramosFal: [['cafeteria', 3], ['ecommerce', 4], ['marmitas', 1], ['software', 4], ['academia', 1]],
    dif: [['normal', 71], ['tranquilo', 29], ['desafiador', 9]],
    platLista: [['play', 61], ['web', 34], ['app', 14]],
    inv: [['roubou', 25], ['pego', 16]],
    erros: [['Cannot read properties of undefined (reading \'x\') @iso3d.js:2210', 5], ['Failed to fetch @visita.js:88', 2], ['NetworkError @ranking.js:140', 1], ['Script error. @', 3]],
    erroVersoes: { 'Cannot read properties of undefined (reading \'x\') @iso3d.js:2210': [['1.42', 3], ['1.41', 2]], 'Failed to fetch @visita.js:88': [[VERSAO_APP, 1], ['1.42', 1]], 'NetworkError @ranking.js:140': [['(not set)', 1]], 'Script error. @': [[VERSAO_APP, 1], ['1.42', 2]] },
    ret: { 1: { base: 100, volta: 46 }, 7: { base: 100, volta: 22 }, 30: { base: 100, volta: 9 } },
    versoes: [['1.43', 64, 1], ['1.42', 51, 4], ['1.41', 12, 3], ['1.40.1', 6, 2]],
    origens: [['instagram', 31, 24, 17, 52, 610, 28, 9], ['(direct)', 22, 15, 9, 40, 820, 20, 5], ['tiktok', 14, 8, 4, 15, 300, 12, 2], ['amigo', 6, 6, 5, 9, 1100, 5, 3]].map(([id, novos, escolheu, inaugurou, ativos, tempo, base, volta]) => ({ id, novos, escolheu, inaugurou, ativos, tempo, base, volta })),
    aparelhos: [['mobile', 55, 40, 27, 88, 700, 49, 14], ['desktop', 18, 13, 8, 28, 1100, 16, 5]].map(([id, novos, escolheu, inaugurou, ativos, tempo, base, volta]) => ({ id, novos, escolheu, inaugurou, ativos, tempo, base, volta })),
    estados: [['State of São Paulo', 48], ['State of Minas Gerais', 17], ['State of Rio de Janeiro', 14], ['State of Paraná', 9], ['State of Bahia', 6], ['State of Rio Grande do Sul', 5]],
    tutorial: [['camera', 112], ['notebook', 106], ['celular', 101], ['reforma', 95], ['abertura', 88], ['tempo', 80], ['limpeza', 66], ['energia', 58], ['equipe', 51], ['organizacao', 30], ['metas', 47], ['marketing', 41]],
    pulos: [['reforma', 6], ['abertura', 4], ['limpeza', 3]],
    tempoNivel: [['2', 4], ['3', 9], ['4', 15], ['5', 24], ['6', 33], ['7', 45], ['8', 58], ['9', 74], ['10', 96], ['12', 140], ['15', 230]],
    falencias: [['4', 5], ['3', 4], ['6', 3], ['8', 2]], motivos: [['novo_jogo', 15], ['apagou', 7]],
    ofertas: { ausencia: { oferta: 260, viu: 104 }, energia: { oferta: 150, viu: 42 } },
    entrada: Object.fromEntries(Array.from({ length: P }, (_, i) => { const b = 8 + Math.round(Math.random() * 10), m = i < 3 ? 1.25 : 1; return [diaGA(i), { first_visit: b, tutorial_begin: Math.round(b * .85), inicio_tocou: Math.round(b * .55 * m), inicio_reforma: Math.round(b * .4 * m), inicio_movel: Math.round(b * .35 * m), inicio_empresa: Math.round(b * .31 * m), escolher_ramo: Math.round(b * .5 * m), inaugurar: Math.round(b * .27 * m * (i ? 1 : .7)) }]; })),
    natal: Array.from({ length: 23 }, (_, i) => Math.round(820 / (1 + i * .35))),
    cont: Object.fromEntries(Array.from({ length: P }, (_, i) => { const a = 70 + Math.round(Math.random() * 30); return [diaGA(i), { abriu: a, novo: Math.round(a * .35), termos: Math.round(a * .3), bloqueado: Math.round(a * .18), play: Math.round(a * .55), web: Math.round(a * .32), app: Math.round(a * .13) }]; })),
    fb: { ranking: 27, temp: 19, pvp: 11, escritorios: 24, top: [...Array.from({ length: 27 }, (_, i) => ({ id: 'ex' + i, apelido: 'Jogador ' + (i + 1), dia: 400 + i * 30, nivel: 10 + (i % 14), pontos: 2e5 * (1 + (i % 14)) * (1 + Math.random()), atualizado: Date.now() - i * 864e5 / 3 })),
      { id: 'exA', apelido: 'Turbo999', dia: 90, nivel: 35, pontos: 4e9, atualizado: Date.now() }, { id: 'exB', apelido: 'Milionario', dia: 800, nivel: 12, pontos: 9e11, atualizado: Date.now() }] },
  };
}

// ---------- pedaços de desenho ----------
const vazio = txt => `<p class="mt-vazio">${txt}</p>`;
const semCampo = nome => vazio(`Falta registrar o campo “${nome}” no Analytics (veja no fim da página).`);
function linhaTendencia(vals, cor) {
  if (!vals.length) return '';
  const mx = Math.max(...vals), mn = Math.min(...vals), w = 100, h = 30;
  const pts = vals.map((v, i) => `${(vals.length === 1 ? 50 : i * w / (vals.length - 1)).toFixed(1)},${(h - 3 - ((v - mn) / ((mx - mn) || 1)) * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${h} ${pts} ${w},${h}" style="fill:${cor};opacity:.12"/><polyline points="${pts}" fill="none" style="stroke:${cor}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
}
// os dias do começo do período em que o jogo ainda não mandava estatísticas saem do gráfico,
// e as comparações com um período sem dados viram "sem comparação" em vez de "▲ novo"
function aparar(D) {
  const antes = D.dias.slice(0, -1);
  D.semOntem = antes.length > 0 && antes.every(d => !d.ativos);
  let k = 0; while (k < D.dias.length - 2 && !D.dias[k].ativos) k++;
  D.semAnterior = k > 0 || (!D.exemplo && diaISO(2 * periodo) < GA.INICIO);   // o período anterior precisa ter dados inteiros
  if (k) D.dias = D.dias.slice(k);
  return D;
}
const semComparar = '<span class="mt-delta igual">sem comparação</span>';
const desdeQuando = D => `dados desde ${rotuloDia(D.dias[0].d)}`;
function delta(v, ant, tipo) {
  if (!ant && !v) return '<span class="mt-delta igual">–</span>';
  if (!ant) return '<span class="mt-delta sobe">▲ novo</span>';
  if (tipo === 'tempo') { const d = Math.round((v - ant) / 60); return `<span class="mt-delta ${d > 0 ? 'sobe' : d < 0 ? 'desce' : 'igual'}">${d > 0 ? '▲ +' : d < 0 ? '▼ ' : ''}${d} min</span>`; }
  const p = Math.round((v - ant) / ant * 100);
  return `<span class="mt-delta ${p > 0 ? 'sobe' : p < 0 ? 'desce' : 'igual'}">${p > 0 ? '▲ +' : p < 0 ? '▼ ' : ''}${p}%</span>`;
}
function barras(lista, { cor = 'var(--s2)', rotulo = k => esc(k), pct = false, valor } = {}) {
  if (!lista || !lista.length) return vazio('Ainda sem dados no período.');
  const mx = Math.max(...lista.map(l => l[1])) || 1, tot = lista.reduce((s, l) => s + l[1], 0) || 1;
  return lista.map(([k, v]) => `<div class="mt-linha${valor ? ' larga' : ''}"><span title="${esc(String(k))}">${rotulo(k)}</span><div><div class="mt-barra fina" style="width:${Math.max(2, v / mx * 100)}%;background:${cor}"></div></div><span>${valor ? valor(v) : pct ? Math.round(v / tot * 100) + '%' : fmtN(v)}</span></div>`).join('');
}
const nomeRamo = id => { const s = (typeof SEGMENTOS !== 'undefined' ? SEGMENTOS : []).find(x => x.id === id); return s ? `${s.icone} ${esc(s.nome)}` : esc(id); };
const ACENTOS = { 'Sao Paulo': 'São Paulo', Parana: 'Paraná', Ceara: 'Ceará', Para: 'Pará', Goias: 'Goiás', Maranhao: 'Maranhão', Paraiba: 'Paraíba', Piaui: 'Piauí', 'Espirito Santo': 'Espírito Santo', Amapa: 'Amapá', Rondonia: 'Rondônia' };
const nomeEstado = s => { const n = String(s).replace(/^State of /, '').replace(/^Federal District$/, 'Distrito Federal'); return esc(ACENTOS[n] || n); };
// o Analytics guarda a versão como número e perde os zeros do fim: 2.60 chega como "2.6" e 2.00 como "2"
const nomeVersao = v => /^\d+$/.test(v) ? v + '.00' : /^\d+\.\d$/.test(v) ? v + '0' : v;
// "Script error." sem arquivo: o navegador esconde os detalhes porque o código é de outro endereço (script do Google, extensão, navegador de app).
// Os arquivos do jogo são todos do mesmo endereço, então um erro deles sempre chega com nome e linha.
const erroDeFora = texto => /^Script error\.?\s*@?\s*$/i.test(texto);
function errosDeFora(erroVersoes) {
  const soma = {};
  Object.keys(erroVersoes || {}).filter(erroDeFora).forEach(t => erroVersoes[t].forEach(([v, n]) => { soma[v] = (soma[v] || 0) + n; }));
  return soma;
}
// de qual versão veio o erro: separa o que ainda acontece do que já foi corrigido e só continua no período
function ondeErro(D, texto) {
  if (erroDeFora(texto)) return { nova: 0, fora: true, texto: 'Erro de fora do jogo: não conta nas versões' };
  const lista = ((D.erroVersoes || {})[texto] || []).filter(([v]) => v && v !== '(not set)').sort((a, b) => b[0].localeCompare(a[0], 'pt-BR', { numeric: true }));
  if (!lista.length) return { nova: 0, texto: 'Sem versão registrada' };
  const atual = typeof VERSAO_APP !== 'undefined' ? lista.find(([v]) => v === VERSAO_APP) : null, nomes = lista.slice(0, 3).map(([v]) => 'v' + esc(v)).join(', ') + (lista.length > 3 ? ' e outras' : '');
  return atual ? { nova: atual[1], texto: `Na versão no ar: ${fmtN(atual[1])} ${atual[1] === 1 ? 'vez' : 'vezes'}` } : { nova: 0, texto: `Só em versões antigas: ${nomes}` };
}
const ev = (D, e) => D.eventos[e] || { n: 0, u: 0 };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

function graficoLinhas(el, dias, { altura, rotulos = true, grosso = 2.5 } = {}) {
  const parcial = dias.length > 1 && dias[dias.length - 1].d === diaGA(0);   // hoje ainda não acabou: último trecho tracejado
  const W = el.clientWidth || 600, H = altura || el.clientHeight || 210, pe = rotulos ? 30 : 4, pd = 8, pt = 10, pb = rotulos ? 22 : 6;
  const n = dias.length, mx = Math.max(4, ...dias.map(d => Math.max(d.ativos, d.novos)));
  const topo = Math.ceil(mx / 4) * 4;
  const x = i => pe + (n === 1 ? (W - pe - pd) / 2 : i * (W - pe - pd) / (n - 1)), y = v => pt + (1 - v / topo) * (H - pt - pb);
  const ponto = (d, i, k) => `${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`;
  const linha = (k, ate = dias.length) => dias.slice(0, ate).map((d, i) => ponto(d, i, k)).join(' ');
  const fimHoje = k => parcial ? `<polyline points="${ponto(dias[n - 2], n - 2, k)} ${ponto(dias[n - 1], n - 1, k)}" fill="none" style="stroke:${k === 'ativos' ? 'var(--s1)' : 'var(--s2)'}" stroke-width="${grosso * (k === 'ativos' ? 1 : 0.8)}" stroke-dasharray="2 5" stroke-linecap="round" opacity=".75"/>` : '';
  const corte = parcial ? n - 1 : n;
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = topo * i / 4; g += `<line x1="${pe}" x2="${W - pd}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".12"/>${rotulos ? `<text x="${pe - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".6">${fmtN(v)}</text>` : ''}`; }
  if (rotulos) { const passo = Math.max(1, Math.ceil(n / 8)); dias.forEach((d, i) => { if (i % passo === 0 || i === n - 1) g += `<text x="${Math.min(W - 16, x(i))}" y="${H - 5}" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity=".6">${rotuloDia(d.d)}</text>`; }); }
  const area = `${x(0)},${y(0)} ${linha('ativos')} ${x(n - 1)},${y(0)}`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Jogadores ativos e novos por dia">${g}
    <polygon points="${area}" style="fill:var(--s1);opacity:.13"/>
    <polyline points="${linha('ativos', corte)}" fill="none" style="stroke:var(--s1)" stroke-width="${grosso}" stroke-linejoin="round" stroke-linecap="round"/>${fimHoje('ativos')}
    <polyline points="${linha('novos', corte)}" fill="none" style="stroke:var(--s2)" stroke-width="${grosso * 0.8}" stroke-dasharray="5 4" stroke-linejoin="round"/>${fimHoje('novos')}
    <line class="guia" y1="${pt}" y2="${H - pb}" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="3 3" visibility="hidden"/>
    <circle class="p1" r="4.5" style="fill:var(--s1);stroke:var(--cartao)" stroke-width="2" visibility="hidden"/>
    <circle class="p2" r="4" style="fill:var(--s2);stroke:var(--cartao)" stroke-width="2" visibility="hidden"/>
    <rect class="alvo" x="${pe}" y="0" width="${W - pe - pd}" height="${H}" fill="transparent"/></svg><div class="mt-dica" hidden></div>`;
  return { x, y, n, W, pe, pd };
}
function comDica(el, dias, geo) {
  const alvo = el.querySelector('.alvo'), dica = el.querySelector('.mt-dica');
  const mostrar = evt => {
    const bx = el.getBoundingClientRect(), px = (evt.touches ? evt.touches[0].clientX : evt.clientX) - bx.left;
    const i = Math.max(0, Math.min(geo.n - 1, Math.round((px - geo.pe) / ((geo.W - geo.pe - geo.pd) / Math.max(1, geo.n - 1))))), d = dias[i];
    [['.p1', 'ativos'], ['.p2', 'novos']].forEach(([s, k]) => { const c = el.querySelector(s); c.setAttribute('cx', geo.x(i)); c.setAttribute('cy', geo.y(d[k])); c.setAttribute('visibility', 'visible'); });
    const gl = el.querySelector('.guia'); gl.setAttribute('x1', geo.x(i)); gl.setAttribute('x2', geo.x(i)); gl.setAttribute('visibility', 'visible');
    dica.hidden = false; dica.style.left = Math.max(80, Math.min(geo.W - 80, geo.x(i))) + 'px';
    dica.innerHTML = `<b>${rotuloDia(d.d)}${d.d === diaGA(0) ? ' (hoje, parcial)' : ''}</b> · ${fmtN(d.ativos)} ativos · ${fmtN(d.novos)} novos`;
  };
  const esconder = () => { dica.hidden = true; ['.p1', '.p2', '.guia'].forEach(s => el.querySelector(s).setAttribute('visibility', 'hidden')); };
  alvo.addEventListener('mousemove', mostrar); alvo.addEventListener('touchstart', mostrar, { passive: true }); alvo.addEventListener('mouseleave', esconder);
}

// ---------- painel ----------
// quantos jogadores novos por dia faltam para chegar à meta até o lançamento, contra o ritmo dos 7 últimos dias completos
function ritmoLancamento(D) {
  const M = META_LANCAMENTO, falta = M.total - D.total, dias = Math.ceil((new Date(M.dia + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
  if (D.plat || dias <= 0) return '';
  if (falta <= 0) return `<p class="mt-letra">🎉 A meta de ${fmtN(M.total)} jogadores antes do lançamento foi batida.</p>`;
  const ult = D.dias.filter(d => d.d !== diaGA(0)).slice(-7), ritmo = ult.length ? ult.reduce((s, d) => s + d.novos, 0) / ult.length : 0, dec = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `<p class="mt-letra">🎯 Para ter ${fmtN(M.total)} jogadores no total até ${M.nome}: <b>${dec(falta / dias)}</b> novos por dia. Ritmo dos últimos ${ult.length} dias: <b>${dec(ritmo)}</b>.</p>`;
}
function desenharPainel() {
  const D = dados, P = periodo;
  const fb = D.fb;
  // metas em degraus: mostra o próximo degrau (mais perto) e a escada até a meta final
  const ladder = (valor, degraus, fmt) => {
    const prox = degraus.find(d => valor < d) || degraus[degraus.length - 1];
    const ant = degraus[degraus.indexOf(prox) - 1] || 0;
    const pct = Math.max(0, Math.min(100, (valor - ant) / (prox - ant) * 100));
    const chips = degraus.map(d => `<span class="mt-degrau${valor >= d ? ' feito' : d === prox ? ' agora' : ''}">${valor >= d ? '✓ ' : ''}${fmt(d)}</span>`).join('');
    return { prox, pct, chips, falta: Math.max(0, prox - valor), tudo: valor >= degraus[degraus.length - 1] };
  };
  const am = ladder(D.mau, METAS_ATIVOS, fmtN), rc = ladder(0, METAS_RECEITA, v => 'R$ ' + fmtN(v));
  $m('mt-metas').innerHTML = `<div class="mt-ret"><div class="mt-ret-topo"><span>Ativos no mês · próxima meta</span><b>${fmtN(D.mau)} de ${fmtN(am.prox)}</b></div><div class="mt-trilho"><div style="width:${am.pct}%;background:var(--s1)"></div></div></div>
    <p class="mt-letra">${am.tudo ? '🎉 Meta final batida!' : `Faltam <b>${fmtN(am.falta)}</b> jogadores ativos para o próximo degrau.`}</p>
    <div class="mt-degraus">${am.chips}</div>
    ${ritmoLancamento(D)}
    <div class="mt-ret" style="margin-top:1rem"><div class="mt-ret-topo"><span>Receita · primeira meta</span><b>R$ ${fmtN(METAS_RECEITA[0])}</b></div></div>
    <div class="mt-degraus">${rc.chips.replace(' agora', '')}</div>
    <p class="mt-letra">A receita vem do Play Console e do AdSense (o painel ainda não lê esses valores). Pacotes Fundador no período: <b>${fmtN(ev(D, 'purchase').n)}</b>.</p>`;

  const s = k => D.dias.map(d => d[k]);
  const K = [
    ['Jogadores hoje', fmtN(D.hoje.v), D.semOntem ? semComparar : D.hoje.v > D.hoje.ant ? delta(D.hoje.v, D.hoje.ant) : '<span class="mt-delta igual">até agora</span>', D.semOntem ? 'primeiro dia com dados' : `ontem, o dia todo: ${fmtN(D.hoje.ant)}`, s('ativos')],   // dia pela metade não é queda
    [`Jogadores em ${P} dias`, fmtN(D.ativos.v), D.semAnterior ? semComparar : delta(D.comp[0].v, D.comp[0].ant), D.semAnterior ? desdeQuando(D) : 'vs. período anterior, sem contar hoje', s('ativos')],
    ['Novos jogadores', D.plat ? '–' : fmtN(D.novos.v), D.semAnterior || D.plat ? semComparar : delta(D.comp[1].v, D.comp[1].ant), D.semAnterior ? desdeQuando(D) : 'vs. período anterior, sem contar hoje', s('novos')],
    ['Tempo médio por sessão', D.plat ? '–' : fmtTempo(D.tempo.v), D.semAnterior || D.plat ? semComparar : delta(D.comp[2].v, D.comp[2].ant, 'tempo'), D.semAnterior ? desdeQuando(D) : 'vs. período anterior, sem contar hoje', s('tempo')],
    ['Sessões', fmtN(D.sessoes.v), D.semAnterior ? semComparar : delta(D.comp[3].v, D.comp[3].ant), D.semAnterior ? desdeQuando(D) : 'vs. período anterior, sem contar hoje', s('sessoes')],
  ];
  $m('mt-kpis').innerHTML = K.map(k => `<div class="mt-cartao mt-kpi"><small>${k[0]}</small><div class="mt-valor"><strong>${k[1]}</strong>${k[2]}</div>${linhaTendencia(k[4], 'var(--s1)')}<small>${k[3]}</small></div>`).join('');

  desenharDias();
  desenharRetencao(D);
  desenharFunil(D);
  desenharCoorte(D);
  desenharTutorial(D);
  $m('mt-tempo-nivel').innerHTML = !D.tempoNivel ? semCampo('minutos') : D.tempoNivel.length
    ? barras([...D.tempoNivel].sort((a, b) => +a[0] - +b[0]).slice(0, 14), { cor: 'var(--s2)', rotulo: k => `Nível ${esc(k)}`, valor: v => `${Math.round(v)} min` }) + '<p class="mt-letra">Média de minutos reais de jogo até chegar em cada nível (só conta a partir da v1.44).</p>'
    : vazio('Ainda sem níveis com tempo medido (começa na v1.44).');
  $m('mt-ramos').innerHTML = D.ramos ? barras(D.ramos, { cor: 'var(--s2)', rotulo: nomeRamo }) : semCampo('ramo');
  $m('mt-niveis').innerHTML = D.niveis ? barras([2, 3, 5, 8, 10, 15, 20, 30, 40, 50].map(k => [k, Math.max(0, ...D.niveis.filter(l => +l[0] >= k).map(l => l[1]))]).filter(l => l[1]), { cor: 'var(--s2)', rotulo: k => `Nível ${k}` }) + (D.niveis.length ? `<p class="mt-letra">Quantos jogadores chegaram a cada nível no período. O maior foi o <b>${Math.max(...D.niveis.map(l => +l[0]))}</b>.</p>` : '') : semCampo('level');
  $m('mt-dif').innerHTML = D.dif ? barras(D.dif, { cor: 'var(--s2)', rotulo: k => NOMES_DIF[k] || esc(k), pct: true }) : semCampo('dificuldade');
  desenharCalor(D);
  desenharRamos(D);
  $m('mt-estados').innerHTML = D.estados && D.estados.length ? barras(D.estados, { cor: 'var(--s2)', rotulo: nomeEstado }) + '<p class="mt-letra">Local aproximado, pela internet de cada um. Quem usou redes de dois estados conta nos dois.</p>' : vazio('Ainda sem dados de região no período.');
  desenharOfertas(D);
  const fal = ev(D, 'falencia'), rec = ev(D, 'recomecar'), troca = ev(D, 'trocar_ramo');
  $m('mt-falencias').innerHTML = `<div class="mt-duo"><div><small>Falências</small><p class="mt-num">${fmtN(fal.n)}</p></div><div><small>Recomeços</small><p class="mt-num">${fmtN(rec.n)}</p></div><div><small>Trocas de ramo</small><p class="mt-num">${fmtN(troca.n)}</p></div></div>`
    + (D.falencias && D.falencias.length ? `<p class="mt-letra">Níveis em que mais quebram:</p>${barras(D.falencias.slice(0, 5), { cor: 'var(--critico)', rotulo: k => `Nível ${esc(k)}` })}` : !D.falencias ? semCampo('nivel') : '')
    + (D.motivos && D.motivos.length ? `<p class="mt-letra">Recomeços: ${D.motivos.map(([k, v]) => `${k === 'apagou' ? 'apagou o progresso' : k === 'novo_jogo' ? 'começou outro jogo' : esc(k)} ${fmtN(v)}`).join(' · ')}</p>` : '');
  $m('mt-plat-bloco').innerHTML = D.platLista ? barras(D.platLista, { cor: 'var(--s2)', rotulo: k => NOMES_PLAT[k] || esc(k), pct: true }) : semCampo('plataforma');
  desenharGrupos(D); desenharVersoes(D); desenharNotas(D);
  const errosTela = (D.erros || []).map(([t, n]) => [t, n, ondeErro(D, t)]).sort((a, b) => b[2].nova - a[2].nova || !!a[2].fora - !!b[2].fora || b[1] - a[1]);   // os da versão no ar vêm primeiro; os de fora do jogo, por último
  $m('mt-erros').innerHTML = !D.erros ? semCampo('description') : D.erros.length
    ? `<ul class="mt-erros">${errosTela.slice(0, 6).map(([t, n, o]) => `<li class="${o.nova ? '' : 'antigo'}"><span title="${esc(t)}">${esc(t)}</span><span class="mt-selo">${fmtN(n)}</span><small>${o.texto}</small></li>`).join('')}</ul>` : `<p class="mt-vazio">🎉 Nenhum erro no período.</p>`;
  desenharFirebase(D);
  desenharSeguranca(D);
  desenharContagem(D, P);
  desenharEntrada(D, P); desenharBonus(D); desenharHabito(D); desenharContas(D); desenharEvento(D);
  $m('mt-agora').textContent = fmtN(vivo.agora ?? D.agora);
  desenharVivo();

  const avisos = [];
  if (D.exemplo) avisos.push('Dados de exemplo, só para ver o layout. <a href="metricas.html">Ver os dados reais</a>');
  else if (!D.ativos.v) avisos.push('Ainda não há jogadores no período. Os números do Analytics podem levar algumas horas para aparecer.');
  const novaV = typeof VERSAO_APP !== 'undefined' && (D.versoes || []).find(([v]) => v === VERSAO_APP), errosNova = novaV ? novaV[2] : 0;
  if (errosNova) avisos.push(`⚠️ <b>A versão mais nova (v${esc(VERSAO_APP)}) teve ${fmtN(errosNova)} erro${errosNova > 1 ? 's' : ''} no período.</b> <a href="#mt-erros">Ver os erros</a>`);
  $m('mt-erros').closest('.mt-cartao').classList.toggle('mt-alerta', errosNova > 0);
  if (D.plat) avisos.push(`Mostrando só <b>${NOMES_PLAT[D.plat] || esc(D.plat)}</b>. Retenção, ranking e “jogando agora” contam todas as plataformas. Novos jogadores e tempo por sessão não dá para separar: o Google recebe a primeira abertura sem a plataforma.`);
  const fusoAqui = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const hora = z => { try { return new Date().toLocaleString('sv-SE', { timeZone: z }).slice(0, 16); } catch (e) { return ''; } };
  if (D.fuso && hora(D.fuso) !== hora(fusoAqui)) avisos.push(`⚠️ O Analytics está no fuso <b>${esc(D.fuso)}</b>, diferente deste computador: o dia vira em outra hora e “hoje” pode não bater. Dá para trocar em Administrador › Detalhes da propriedade.`);
  if (D.escondeu) avisos.push('⚠️ O Google escondeu parte dos números deste período porque há poucos jogadores. O total real pode ser maior.');
  if (D.semFiltro) avisos.push('⚠️ O Google recusou o filtro de testes em algum relatório: números de 23 a 26/12 podem incluir testes internos.');
  $m('mt-aviso').hidden = !avisos.length; $m('mt-aviso').innerHTML = avisos.join('<br>');
  const cfgEl = $m('mt-config');
  cfgEl.hidden = !D.faltando.length;
  if (D.faltando.length) cfgEl.innerHTML = `<h2>⚙️ Campos para registrar no Analytics</h2><p class="mt-letra">Em <b>Administrador › Definições personalizadas › Criar dimensão personalizada</b> (ou métrica, quando indicado), cadastre cada um com o nome do parâmetro exatamente como abaixo. Os números começam a aparecer para os eventos novos, de 24 a 48 h depois.</p>
    <table class="mt-tabela"><tr><th>Parâmetro</th><th>Escopo</th><th>O que é</th></tr>${D.faltando.map(([k, esc_, o]) => `<tr><td><code>${k}</code></td><td>${esc_}</td><td>${o}</td></tr>`).join('')}</table>`;
  const h = new Date();
  $m('mt-rodape').textContent = `${D.exemplo ? 'Exemplo' : 'Google Analytics + Firebase'} · últimos ${P} dias · atualizado às ${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')} · “jogando agora” conta os últimos 30 minutos · o Google pode levar algumas horas para somar um jogador novo ao total`;
}
function desenharDias() { const el = $m('mt-dia'); comDica(el, dados.dias, graficoLinhas(el, dados.dias)); }
function desenharRetencao(D) {
  const itens = [[1, 'No dia seguinte (D1)'], [7, 'Depois de 7 dias (D7)'], [30, 'Depois de 30 dias (D30)']];
  $m('mt-ret').innerHTML = itens.map(([N, nome]) => {
    const r = D.ret[N], p = r && r.base ? pct(r.volta, r.base) : null;
    return `<div class="mt-ret"><div class="mt-ret-topo"><span>${nome}</span><b${p === null ? ' style="color:var(--tinta-2)"' : ''}>${p === null ? '–' : `${p}% <small class="mt-taxa">${fmtN(r.volta)} de ${fmtN(r.base)}</small>`}</b></div><div class="mt-trilho"><div style="width:${p || 0}%"></div></div></div>`;
  }).join('') + (D.ret[1] && D.ret[1].base ? `<p class="mt-letra">De cada 100 que começam, ${pct(D.ret[1].volta, D.ret[1].base)} voltam no outro dia. Mede quem entrou nos ${Math.min(periodo, 14)} dias mais recentes que já dá para medir.</p>` : `<p class="mt-letra">Aparece quando houver jogadores novos há pelo menos 1, 7 e 30 dias.</p>`);
}
function desenharFunil(D) {
  const u = e => ev(D, e).u, nv = k => { const a = (D.niveis || []).find(l => l[0] === k); return a ? a[1] : 0; };
  const passos = [['Entrou no jogo (1ª vez)', u('first_visit')], ['Começou um jogo', u('tutorial_begin')], ['Escolheu o ramo', u('escolher_ramo')], ['Inaugurou', u('inaugurar')]];
  if (D.niveis) passos.push(['Chegou ao nível 5', nv('5')], ['Chegou ao nível 10', nv('10')]);
  const base = passos[0][1] || Math.max(...passos.map(p => p[1])) || 0;
  if (!base) { $m('mt-funil').innerHTML = vazio('Ainda sem jogadores novos no período.'); return; }
  let pior = null;
  for (let i = 1; i < passos.length; i++) { const a = passos[i - 1][1], b = passos[i][1]; if (a > 0) { const q = (a - b) / a; if (!pior || q > pior.q) pior = { q, de: passos[i - 1][0], para: passos[i][0] }; } }
  $m('mt-funil').innerHTML = passos.map(([n, v], i) => `<div class="mt-linha"><span>${n}</span><div><div class="mt-barra" style="width:${Math.max(4, Math.min(100, v / base * 100))}%;${i >= 4 ? 'background:var(--s1-cheia)' : ''}">${fmtN(v)}</div></div><span>${pct(v, base)}%</span></div>`).join('')
    + (pior && pior.q > 0 ? `<p class="mt-letra">Maior queda: de “${pior.de}” para “${pior.para}” (−${Math.round(pior.q * 100)}%).</p>` : '') + '<p class="mt-letra">O Google só conta quem aceitou os Termos. Quem abriu e saiu antes aparece no contador próprio.</p>';
}
function desenharCoorte(D) {
  const linhasC = D.coorte.filter(c => c.vals[0]);
  if (!linhasC.length) { $m('mt-coorte').innerHTML = vazio('Aparece quando houver jogadores novos nos últimos 8 dias.'); return; }
  const cab = `<tr><th>Entrou</th><th>Jogadores</th>${[1, 2, 3, 4, 5, 6, 7].map(k => `<th>D${k}</th>`).join('')}</tr>`;
  const cor = p => `background:rgba(57,135,229,${(0.08 + p / 100 * 0.85).toFixed(2)});color:${p > 55 ? '#fff' : 'var(--tinta)'}`;
  $m('mt-coorte').innerHTML = `<div class="mt-rolar"><table class="mt-coorte">${cab}${linhasC.map(c => `<tr><td>${rotuloDia(c.dia)}</td><td>${fmtN(c.vals[0])}</td>${[1, 2, 3, 4, 5, 6, 7].map(k => k > c.dias ? '<td class="fut"></td>' : (() => { const p = pct(c.vals[k] || 0, c.vals[0]); return `<td style="${cor(p)}"${k === c.dias ? ' title="Hoje ainda não acabou: pode subir"' : ''}>${p}%${k === c.dias ? '*' : ''}</td>`; })()).join('')}</tr>`).join('')}</table></div>
    <p class="mt-letra">Cada linha é um dia de entrada; cada coluna, quantos % ainda jogavam N dias depois. * = é o dia de hoje, que ainda não acabou.</p>`;
}
function desenharTutorial(D) {
  if (!D.tutorial) { $m('mt-tutorial').innerHTML = semCampo('passo'); return; }
  const por = Object.fromEntries(D.tutorial), pulos = Object.fromEntries(D.pulos || []);
  const comeco = ev(D, 'tutorial_begin').u || Math.max(0, ...Object.values(por));
  if (!comeco || !D.tutorial.length) { $m('mt-tutorial').innerHTML = vazio('Ainda sem dicas concluídas no período (começa na v1.44).'); return; }
  // dica que entrou no jogo depois: a base é só quem chegou desde então
  const baseDe = p => { const d = PASSO_DESDE[p]; if (!d || !D.entrada || !D.dias.length || D.dias[0].d >= d) return comeco; return Object.entries(D.entrada).reduce((t, [g, x]) => t + (g >= d ? x.tutorial_begin || 0 : 0), 0) || comeco; };
  const parte = p => Math.min(1, (por[p] || 0) / baseDe(p));
  let pior = null, ant = 1;
  PASSOS_EM_ORDEM.forEach(p => { const v = parte(p); if (!v) return; const q = 1 - v / ant; if (!pior || q > pior.q) pior = { q, p }; ant = v; });
  const html = PASSOS.map(p => `<div class="mt-linha"><span>${NOMES_PASSO[p]}</span><div><div class="mt-barra fina" style="width:${Math.max(2, parte(p) * 100)}%;background:var(--s2)"></div></div><span>${Math.round(parte(p) * 100)}%${pulos[p] ? ` <small title="pularam as dicas aqui">⏭${pulos[p]}</small>` : ''}</span></div>`).join('');
  $m('mt-tutorial').innerHTML = html + `<p class="mt-letra">% de quem começou um jogo e concluiu cada dica. ${pior && pior.q > 0.05 ? `Maior perda até a inauguração: antes de <b>${NOMES_PASSO[pior.p]}</b> (−${Math.round(pior.q * 100)}%).` : ''} Da Limpeza em diante, a dica só aparece quando a situação acontece, então número baixo não é desistência. ⏭ = pularam as dicas ali. Terminaram tudo: <b>${fmtN(ev(D, 'tutorial_complete').u)}</b>.</p>`;
}
function desenharCalor(D) {
  if (!D.calor.length) { $m('mt-calor').innerHTML = vazio('Ainda sem dados no período.'); return; }
  const g = {}; let mx = 0; D.calor.forEach(([dw, h, v]) => { g[dw + '-' + h] = v; mx = Math.max(mx, v); });
  let html = '<div class="mt-calor"><span></span>' + Array.from({ length: 24 }, (_, h) => `<span class="h">${h % 3 === 0 ? h + 'h' : ''}</span>`).join('');
  for (let dw = 0; dw < 7; dw++) {
    html += `<span class="d">${DIAS_SEMANA[dw]}</span>`;
    for (let h = 0; h < 24; h++) { const v = g[dw + '-' + h] || 0; html += `<i style="background:${v ? `rgba(57,135,229,${(0.18 + v / mx * 0.82).toFixed(2)})` : 'var(--trilho)'}" title="${DIAS_SEMANA[dw]} ${h}h: ${fmtN(v)} jogadores"></i>`; }
  }
  let pico = null; D.calor.forEach(([dw, h, v]) => { if (!pico || v > pico[2]) pico = [dw, h, v]; });
  $m('mt-calor').innerHTML = html + `</div><p class="mt-letra">Horário de pico: <b>${DIAS_SEMANA[pico[0]]} às ${pico[1]}h</b>. Bom momento para soltar novidades.</p>`;
}
function desenharRamos(D) {   // escolheram → inauguraram → faliram, por ramo (campo "ramo" dos eventos)
  const el = $m('mt-ramo-desemp');
  if (!D.ramos) { el.innerHTML = semCampo('ramo'); return; }
  const esc_ = Object.fromEntries(D.ramos), ina = Object.fromEntries(D.ramosInaug || []), fal = Object.fromEntries(D.ramosFal || []);
  const ids = [...new Set([...Object.keys(esc_), ...Object.keys(ina), ...Object.keys(fal)])].sort((a, b) => (esc_[b] || 0) - (esc_[a] || 0) || (ina[b] || 0) - (ina[a] || 0));
  if (!ids.length) { el.innerHTML = vazio('Ainda sem ramos escolhidos no período.'); return; }
  const taxa = (v, base, ruim) => { if (!base) return '<td>–</td>'; const p = pct(v || 0, base); const cls = ruim ? (p <= 10 ? 'bom' : p <= 25 ? 'medio' : '') : (p >= 70 ? 'bom' : p >= 45 ? 'medio' : ''); return `<td><span class="mt-selo ${cls}">${p}%</span> <small>${fmtN(v || 0)}</small></td>`; };
  el.innerHTML = `<div class="mt-rolar"><table class="mt-tabela"><tr><th>Ramo</th><th>Escolheram</th><th>Inauguraram</th><th>Faliram</th></tr>${ids.map(id => {
    const e = esc_[id] || 0, i = ina[id] || 0;
    return `<tr><td>${nomeRamo(id)}</td><td>${fmtN(e)}</td>${taxa(i, e, false)}${taxa(fal[id], i, true)}</tr>`;
  }).join('')}</table></div><p class="mt-letra">Inauguraram: % de quem escolheu o ramo. Faliram: % de quem inaugurou. Todos contam jogadores no período; quem escolheu antes do período pode inaugurar ou falir dentro dele.</p>`;
}
function desenharOfertas(D) {
  const anuncio = Object.entries(D.ofertas || {});
  const fo = ev(D, 'fundador_oferta').n, ck = ev(D, 'begin_checkout').n, cp = ev(D, 'purchase').n;
  const tot = anuncio.reduce((s, [, o]) => ({ oferta: s.oferta + o.oferta, viu: s.viu + o.viu }), { oferta: 0, viu: 0 });
  $m('mt-ofertas').innerHTML = `<small class="mt-letra" style="margin:0">Anúncios assistidos</small><p class="mt-num">${fmtN(ev(D, 'ad_reward').n)} <small class="mt-taxa">${tot.oferta ? pct(tot.viu, tot.oferta) + '% das ofertas' : ''}</small></p>`
    + (anuncio.length ? anuncio.map(([k, o]) => `<p class="mt-letra" style="margin:.2rem 0">${NOMES_PREMIO[k] || esc(k)}: ${fmtN(o.viu)} de ${fmtN(o.oferta)} (${pct(o.viu, o.oferta)}%)</p>`).join('') : D.ofertas ? '' : semCampo('premio'))
    + `<small class="mt-letra" style="margin:.6rem 0 0;display:block">Pacote Fundador</small><div class="mt-funil-mini"><span>${fmtN(fo)} viram</span><span>→ ${fmtN(ck)} tocaram em comprar</span><span>→ <b>${fmtN(cp)} compraram</b></span></div>`
    + `<p class="mt-letra">${fo ? `Conversão: ${pct(cp, fo)}% de quem viu a oferta.` : 'As ofertas são medidas a partir da v1.44.'}</p>`;
}
// v1.62: nota de 1 a 5 que o jogador dá no jogo (convite nos níveis 5, 12 e 22 e no feedback)
function desenharNotas(D) {
  const q = [5, 4, 3, 2, 1].map(n => [n, ev(D, `avaliacao_${n}`).u]), tot = q.reduce((s, [, u]) => s + u, 0);
  if (!tot) { $m('mt-notas').innerHTML = vazio('Ainda ninguém deu nota no período. O jogo pede a nota nos níveis 5, 12 e 22 (a partir da v1.62).'); return; }
  const media = q.reduce((s, [n, u]) => s + n * u, 0) / tot;
  const cor = n => n >= 4 ? 'var(--bom)' : n === 3 ? 'var(--alerta)' : 'var(--critico)';
  $m('mt-notas').innerHTML = `<div class="mt-nota-topo"><strong>${media.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong><span class="mt-nota-estrelas" style="--p:${media / 5 * 100}%">★★★★★</span><small>${fmtN(tot)} nota${tot > 1 ? 's' : ''}</small></div>`
    + q.map(([n, u]) => `<div class="mt-linha"><span>${n} ★</span><div><div class="mt-barra fina" style="width:${Math.max(2, u / tot * 100)}%;background:${cor(n)}"></div></div><span>${fmtN(u)}</span></div>`).join('')
    + `<p class="mt-letra">${pct(q[0][1] + q[1][1], tot)}% deram 4 ou 5 estrelas. Os comentários chegam pelo feedback.</p>`;
}
// v2.69: por onde chegaram e em que aparelho jogam
const NOMES_ORIGEM = { instagram: '📸 Instagram', tiktok: '🎵 TikTok', youtube: '▶️ YouTube', facebook: '👍 Facebook', linkedin: '💼 LinkedIn', x: '🐦 X', whatsapp: '💬 WhatsApp', google: '🔎 Busca do Google', site: '🌐 Site do estúdio', amigo: '🤝 Código de amigo', convite: '🤝 Convite de jogador', '(direct)': '🔗 Sem origem conhecida' };
const NOMES_APARELHO = { mobile: '📱 Celular', desktop: '💻 Computador', tablet: '📲 Tablet', 'smart tv': '📺 TV' };
function desenharGrupos(D) {
  const quadro = (lista, titulo, nomes, tempo) => !lista ? vazio('Não deu para ler esses números agora.') : !lista.length ? vazio('Ainda sem dados no período.')
    : `<div class="mt-rolar"><table class="mt-tabela"><tr><th>${titulo}</th><th>Novos</th><th>Inauguraram</th><th>Voltaram no dia seguinte</th>${tempo ? '<th>Por sessão</th>' : ''}</tr>${lista.slice(0, 10).map(g => `<tr><td>${nomes[g.id] || (g.id === '(not set)' ? 'Sem registro' : esc(g.id))}</td><td>${fmtN(g.novos)}</td><td>${g.novos ? `${Math.min(100, pct(g.inaugurou, g.novos))}% <small>${fmtN(g.inaugurou)}</small>` : '–'}</td><td>${g.base ? `${Math.min(100, pct(g.volta, g.base))}% <small>${fmtN(g.volta)} de ${fmtN(g.base)}</small>` : '–'}</td>${tempo ? `<td>${fmtTempo(g.tempo)}</td>` : ''}</tr>`).join('')}</table></div>`;
  $m('mt-origem').innerHTML = quadro(D.origens, 'Origem', NOMES_ORIGEM) + '<p class="mt-letra">A origem começou a ser registrada na v2.69. Quem entrou antes, digitou o endereço ou abriu um link sem marcação aparece como “Sem origem conhecida”.</p>';
  $m('mt-aparelho').innerHTML = quadro(D.aparelhos, 'Aparelho', NOMES_APARELHO, true) + '<p class="mt-letra">“Inauguraram” compara com os novos do período; quem entrou antes também pode inaugurar nele. Com poucos jogadores, uma pessoa muda bastante a porcentagem.</p>';
}
function desenharVersoes(D) {
  if (!D.versoes) { $m('mt-versoes').innerHTML = semCampo('versao'); return; }
  if (!D.versoes.length) { $m('mt-versoes').innerHTML = vazio('Ainda sem dados no período.'); return; }
  $m('mt-versoes').innerHTML = `<table class="mt-tabela"><tr><th>Versão</th><th>Jogadores</th><th>Erros</th><th>Erros a cada 100</th></tr>${D.versoes.map(([v, u, e]) => {
    const t = u ? e / u * 100 : 0;
    return `<tr><td><b>v${esc(v)}</b></td><td>${fmtN(u)}</td><td>${fmtN(e)}</td><td><span class="mt-selo ${t < 2 ? 'bom' : t < 8 ? 'medio' : ''}">${t.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span></td></tr>`;
  }).join('')}</table><p class="mt-letra">Compare uma versão nova com a anterior para ver se a atualização trouxe ou corrigiu erros. Quem atualizou conta em cada versão que usou, então a soma passa do total de jogadores.</p>`;
}
function desenharFirebase(D) {
  const fb = D.fb;
  if (!fb) { $m('mt-ranking').innerHTML = vazio('Não deu para ler o ranking agora.'); $m('mt-pvp').innerHTML = vazio('Não deu para ler as invasões agora.'); return; }
  const semana = fb.top.filter(l => Date.now() - l.atualizado < 7 * 864e5).length;
  const faixas = [['10–14', 10, 14], ['15–24', 15, 24], ['25–39', 25, 39], ['40+', 40, 999]].map(([n, a, b]) => {
    const g = fb.top.filter(l => l.nivel >= a && l.nivel <= b);
    return [n, g.length ? g.reduce((s, l) => s + l.pontos, 0) / g.length : 0, g.length];
  }).filter(f => f[2]);
  $m('mt-ranking').innerHTML = `<div class="mt-duo"><div><small>Contas no ranking</small><p class="mt-num">${fmtN(fb.ranking)}</p></div><div><small>Na temporada do mês</small><p class="mt-num">${fmtN(fb.temp)}</p></div><div><small>Ativos em 7 dias</small><p class="mt-num">${fmtN(semana)}</p></div></div>`
    + (faixas.length ? `<p class="mt-letra">Patrimônio médio por nível${fb.top.length >= 500 ? ' (entre os 500 maiores)' : ''}:</p>${barras(faixas.map(f => [f[0], f[1]]), { cor: 'var(--s2)', rotulo: k => `Nível ${k}`, valor: v => 'US$ ' + (v >= 1e9 ? (v / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' bi' : v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : fmtN(v / 1e3) + ' mil') })}` : '')
    + `<p class="mt-letra">Só entra no ranking quem chega ao nível 10 e cria conta.</p>`;
  const ok = D.inv ? (D.inv.find(l => l[0] === 'roubou') || [0, 0])[1] : 0, pego = D.inv ? (D.inv.find(l => l[0] === 'pego') || [0, 0])[1] : 0, tot = ok + pego;
  $m('mt-pvp').innerHTML = `<div class="mt-duo"><div><small>Nas invasões</small><p class="mt-num">${fmtN(fb.pvp)}</p></div><div><small>Escritórios abertos a visita</small><p class="mt-num">${fmtN(fb.escritorios)}</p></div></div>
    <p class="mt-letra" style="margin-bottom:.3rem">No período: <b>${fmtN(ev(D, 'invasao').n)}</b> invasões · <b>${fmtN(ev(D, 'visita').n)}</b> visitas · <b>${fmtN(ev(D, 'forca').n)}</b> forças</p>`
    + (tot ? `<div class="mt-par"><div style="flex:${ok}"></div><div style="flex:${pego}"></div></div><div class="mt-par-rotulos"><span>✅ ${pct(ok, tot)}% deram certo</span><span>🚔 ${pct(pego, tot)}% pegos</span></div>` : !D.inv ? semCampo('resultado') : '');
}

// v2.46: segurança — denúncias e bloqueios (eventos do Analytics) e contas com números impossíveis no ranking público
const MOTIVOS_PAINEL = { apelido: 'Apelido ofensivo', empresa: 'Empresa ofensiva', escritorio: 'Escritório impróprio', trapaca: 'Trapaça', assedio: 'Assédio' };
// patrimônio que o nível pede (mesma escada do jogo: ~27% por nível até o 50, 18% depois)
const pedidoNivel = n => n < 2 ? 0 : n <= 50 ? 10000 * Math.pow(1e5, (n - 2) / 48) : 1e9 * Math.pow(1.18, n - 50);
// o nível 13 pede 6 meses de operação e o 21 pede 1 ano (o jogo começa no dia 1 e inaugura perto do dia 18)
function motivoSuspeita(l) {
  if (l.nivel >= 21 && l.dia && l.dia < 365) return `dia ${l.dia} de jogo (o nível 21 pede 1 ano)`;
  if (l.nivel >= 13 && l.dia && l.dia < 180) return `dia ${l.dia} de jogo (o nível 13 pede 6 meses)`;
  const x = l.pontos / Math.max(5e6, pedidoNivel(l.nivel));
  if (x > 300) return `patrimônio ${fmtN(Math.round(x))}× o que o nível pede`;
  if (l.apelido && typeof temPalavrao === 'function' && temPalavrao(l.apelido)) return 'apelido ofensivo (anterior ao filtro)';
  return '';
}
function desenharSeguranca(D) {
  const elD = $m('mt-denuncias'), elS = $m('mt-suspeitos'); if (!elD || !elS) return;
  const proj = FIREBASE.projectId, consoleDoc = c => `https://console.firebase.google.com/project/${proj}/firestore/databases/-default-/data/~2F${c}`;
  const motivos = Object.keys(MOTIVOS_PAINEL).map(k => [k, ev(D, `denuncia_${k}`).n]).filter(m => m[1]);
  const den = motivos.reduce((s, m) => s + m[1], 0), bloq = ev(D, 'jogador_bloqueado').n, rec = ev(D, 'apelido_recusado').n;
  elD.innerHTML = `<div class="mt-duo"><div><small>Denúncias</small><p class="mt-num">${fmtN(den)}</p></div><div><small>Bloqueios</small><p class="mt-num">${fmtN(bloq)}</p></div><div><small>Apelidos recusados</small><p class="mt-num">${fmtN(rec)}</p></div></div>`
    + (motivos.length ? barras(motivos.sort((a, b) => b[1] - a[1]), { cor: 'var(--critico)', rotulo: k => MOTIVOS_PAINEL[k] || esc(k) }) : vazio('Nenhuma denúncia no período.'))
    + `<p class="mt-letra">Quem foi denunciado e por quem fica só no Firebase: <a href="${consoleDoc('denuncias')}" target="_blank" rel="noopener">abrir as denúncias</a>. Contagem a partir da v2.46; quem desligou as estatísticas não entra.</p>`;
  elD.closest('.mt-cartao').classList.toggle('mt-atencao', den > 0);
  const fb = D.fb;
  if (!fb) { elS.innerHTML = vazio('Não deu para ler o ranking agora.'); return; }
  const sus = fb.top.map(l => ({ ...l, motivo: motivoSuspeita(l) })).filter(l => l.motivo);
  elS.innerHTML = `<div class="mt-duo"><div><small>Suspeitas</small><p class="mt-num">${fmtN(sus.length)}</p></div><div><small>Contas verificadas</small><p class="mt-num">${fmtN(fb.top.length)}</p></div></div>`
    + (sus.length ? `<ul class="mt-erros mt-suspeitos">${sus.slice(0, 8).map(l => `<li><span title="${esc(l.id || '')}">${esc(l.apelido || '?')} · nível ${l.nivel} · ${esc(l.motivo)}</span><span class="mt-selo">${l.id ? `<a href="${consoleDoc('ranking~2F' + encodeURIComponent(l.id))}" target="_blank" rel="noopener">ver</a>` : ''}</span></li>`).join('')}</ul>` : vazio('Nenhuma conta com números impossíveis. 👍'))
    + `<p class="mt-letra">Confere nível × dias de jogo e patrimônio × nível. Para tirar alguém, apague o documento dele em ranking, pvp, escritorios e liga (o nome é o mesmo nos quatro).</p>`;
  elS.closest('.mt-cartao').classList.toggle('mt-atencao', sus.length > 0);
}

// v2.15: contador próprio do jogo (Firebase), comparado com o Google Analytics nos mesmos dias
// v2.62: de 23 a 26/12 os testes automáticos somaram neste contador, que não guarda de onde veio a abertura: dias descartados
const DIAS_COM_TESTES = ['20261223', '20261224', '20261225', '20261226'], CONT_INICIO = '20261221';   // o contador entrou no ar na noite de 20/12: primeiro dia inteiro é 21
const diaValido = (D, g) => !!D.cont[g] && (EXEMPLO || (g >= CONT_INICIO && !DIAS_COM_TESTES.includes(g)));
// média de aparelhos por dia nos 7 últimos dias completos e nos 7 antes deles, só com dias válidos. Dia sem documento depois do início = ninguém abriu
function tendenciaContagem(D, campo) {
  const media = de => { const v = []; for (let n = de; n < de + 7; n++) { const g = diaGA(n); if (EXEMPLO ? D.cont[g] : g >= CONT_INICIO && !DIAS_COM_TESTES.includes(g)) v.push((D.cont[g] || {})[campo] || 0); } return { n: v.length, m: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }; };
  return [media(1), media(8)];
}
function desenharContagem(D, P) {
  const el = $m('mt-contagem'); if (!el) return;
  if (!D.cont) { el.innerHTML = vazio('Não deu para ler o contador agora.'); return; }
  const dias = []; let fora = 0; for (let n = P; n >= 1; n--) { const g = diaGA(n); if (!D.cont[g]) continue; if (!EXEMPLO && DIAS_COM_TESTES.includes(g)) fora++; else if (diaValido(D, g)) dias.push(g); }   // só dias completos: o Google demora a somar o de hoje
  if (!dias.length && fora) { el.innerHTML = vazio('Os dias 23 a 26/12 ficaram de fora porque testes internos somaram neles. Escolha um período maior.'); return; }
  if (!dias.length) { el.innerHTML = vazio('O contador começa a somar na v2.15. Os primeiros números aparecem quando alguém abrir o jogo.'); return; }
  const soma = k => dias.reduce((s, g) => s + (D.cont[g][k] || 0), 0);
  const abriu = soma(D.plat || 'abriu'), novo = soma('novo'), termos = soma('termos'), bloq = soma('bloqueado');
  const gaPorDia = Object.fromEntries((D.dias || []).map(d => [d.d, d.ativos]));
  const ga = dias.reduce((s, g) => s + (gaPorDia[g] || 0), 0);
  const viu = Math.min(100, pct(ga, abriu));
  const [t7, t14] = tendenciaContagem(D, D.plat || 'abriu'), dec = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const plat = [['play', soma('play')], ['app', soma('app')], ['web', soma('web')]].filter(p => p[1]).sort((a, b) => b[1] - a[1]);
  el.innerHTML = `<div class="mt-cont"><div><div class="mt-duo">
      <div><small>Aparelhos por dia (média)</small><p class="mt-num">${dec(abriu / dias.length)}</p></div>
      <div><small>Aparelhos novos</small><p class="mt-num">${fmtN(novo)}</p></div>
      <div><small>O Analytics viu</small><p class="mt-num">${abriu ? viu + '%' : '–'}</p></div>
    </div>
    <div class="mt-ret"><div class="mt-ret-topo"><span>Analytics × contador (soma dos dias)</span><b>${fmtN(ga)} de ${fmtN(abriu)}</b></div><div class="mt-trilho"><div style="width:${viu}%;background:var(--s2)"></div></div></div>
    ${t7.n && t14.n ? `<p class="mt-letra">📈 Últimos 7 dias completos: <b>${dec(t7.m)}</b> aparelhos por dia. Nos 7 anteriores: <b>${dec(t14.m)}</b>${t14.n < 7 ? ` (só ${t14.n} ${t14.n === 1 ? 'dia válido' : 'dias válidos'})` : ''}. ${t14.m && t14.n >= 5 ? delta(t7.m, t14.m) : ''}</p>` : ''}
    <p class="mt-letra">🛡️ Com bloqueador do Analytics: <b>${pct(bloq, soma('abriu'))}%</b> das aberturas (${fmtN(bloq)}).
      ${novo ? `<br>📜 Passaram da tela dos Termos: <b>${Math.min(100, pct(termos, novo))}%</b> dos aparelhos novos (${fmtN(termos)} de ${fmtN(novo)}).` : ''}</p></div>
    <div>${plat.length ? `<p class="mt-letra" style="margin-top:0">Onde abriram (contador):</p>${barras(plat, { cor: 'var(--s2)', rotulo: k => NOMES_PLAT[k] || esc(k), pct: true })}` : ''}
    <p class="mt-letra">Conta cada aparelho uma vez por dia, sem identificar ninguém, direto no nosso Firebase: bloqueador não barra. Quem desligou as estatísticas e os aparelhos da equipe não entram. Ele soma também quem fecha antes de aceitar os Termos, que o Google não vê. De ${rotuloDia(dias[0])} até ontem.${fora ? ' Os dias 23 a 26/12 ficaram de fora: testes internos somaram neles.' : ''}</p></div></div>`;
}

// ---------- v2.17: primeiros minutos, bônus, hábito, contas e evento ----------
const somaDias = (D, k) => (D.dias || []).reduce((s, d) => s + (d[k] || 0), 0);
function desenharEntrada(D, P) {
  const el = $m('mt-entrada');
  if (!D.entrada) { el.innerHTML = vazio('Não deu para ler os primeiros minutos agora.'); return; }
  const dias = []; for (let n = P - 1; n >= 0; n--) { const g = diaGA(n), x = D.entrada[g]; if (x && (x.first_visit || x.tutorial_begin)) dias.push([g, x]); }
  if (!dias.length) { el.innerHTML = vazio('Ainda sem jogadores novos no período.'); return; }
  const base = x => x.first_visit || x.tutorial_begin || 0;
  const cel = (v, b) => `<td>${b ? pct(v, b) + '%' : '–'}</td>`;
  // [evento, coluna, primeiro dia em que o jogo passou a contar]
  const COLUNAS = [['tutorial_begin', 'Começou', ''], ['inicio_tocou', 'Tocou num ramo', '20261227'], ['escolher_ramo', 'Escolheu', ''], ['inicio_reforma', 'Limpou a sala', '20261227'], ['inicio_movel', 'Equipou', '20261227'], ['inicio_empresa', 'Abriu CNPJ', '20261227'], ['inaugurar', 'Inaugurou', '']];
  const tot = { b: 0, r: 0, i: 0 }, nv = { b: 0, r: 0, i: 0 };   // nv: só quem já entrou pelo início novo
  const linhas = dias.map(([g, x]) => {
    const b = base(x); tot.b += b; tot.r += x.escolher_ramo || 0; tot.i += x.inaugurar || 0; if (g >= FLUXO_NOVO) { nv.b += b; nv.r += x.escolher_ramo || 0; nv.i += x.inaugurar || 0; }
    return `<tr><td>${rotuloDia(g)}${g === diaGA(0) ? ' <small>(hoje)</small>' : ''}</td><td>${fmtN(b)}</td>${COLUNAS.map(c => g < c[2] ? '<td>–</td>' : cel(x[c[0]] || 0, b)).join('')}</tr>`;
  }).reverse().join('');
  el.innerHTML = `<p class="mt-letra" style="margin-top:0">No período: <b>${pct(tot.r, tot.b)}%</b> escolheram o ramo e <b>${pct(tot.i, tot.b)}%</b> inauguraram. Antes das correções (v2.05, 20/12) eram 50% e 27%.${nv.b && nv.b < tot.b ? `<br>Só quem entrou pelo início novo (v2.63, desde 27/12): <b>${pct(nv.r, nv.b)}%</b> e <b>${pct(nv.i, nv.b)}%</b>, com ${fmtN(nv.b)} jogadores.` : ''}</p>
    <div class="mt-rolar"><table class="mt-tabela mt-num-tab"><tr><th>Entrou em</th><th>Novos</th>${COLUNAS.map(c => `<th>${c[1]}</th>`).join('')}</tr>${linhas}</table></div>
    <p class="mt-letra">Cada linha é quem entrou no jogo (aceitou os Termos) pela primeira vez naquele dia. Os dias mais recentes ainda podem subir: tem gente que inaugura no dia seguinte. Os passos com traço (–) começaram a ser contados em 27/12 (v2.63). Quem escolhe pela lista com todos os ramos não passa por “Tocou num ramo”.</p>`;
}
function desenharBonus(D) {
  const el = $m('mt-bonus');
  const porDia = Array.from({ length: 7 }, (_, i) => [i + 1, ev(D, `bonus_dia_${i + 1}`)]);
  const pegos = porDia.reduce((s, [, e]) => s + e.n, 0);
  if (!pegos) { el.innerHTML = vazio('O bônus começa a ser contado na v2.17. Os números aparecem quando os jogadores pegarem o bônus.'); return; }
  const ativos = somaDias({ dias: (D.dias || []).filter(d => d.d >= BONUS_DESDE) }, 'ativos');   // antes disso o bônus não era contado
  el.innerHTML = `<div class="mt-duo"><div><small>Bônus pegos</small><p class="mt-num">${fmtN(pegos)}</p></div>
      <div><small>Pegam num dia típico</small><p class="mt-num">${ativos ? Math.min(100, pct(pegos, ativos)) + '%' : '–'}</p></div>
      <div><small>Chegaram ao 7º dia</small><p class="mt-num">${fmtN(porDia[6][1].u)}</p></div></div>
    <p class="mt-letra">Jogadores por dia da sequência (quem pega todo dia vai subindo; quem falta um dia volta para o 1):</p>
    ${barras(porDia.map(([n, e]) => [n, e.u]), { cor: 'var(--s2)', rotulo: n => n === 7 ? 'Dia 7 🎁' : `Dia ${n}` })}`;
}
function desenharHabito(D) {
  const el = $m('mt-habito');
  const completos = (D.dias || []).filter(d => d.d !== diaGA(0));
  const dau = completos.length ? completos.reduce((s, d) => s + d.ativos, 0) / completos.length : 0;
  const ativos = somaDias(D, 'ativos'), sessoes = somaDias(D, 'sessoes'), ads = ev(D, 'ad_reward').n;
  const fid = D.mau ? Math.min(100, pct(dau, D.mau)) : 0;
  el.innerHTML = `<div class="mt-duo"><div><small>Fidelidade</small><p class="mt-num">${D.mau && dau ? fid + '%' : '–'}</p></div>
      <div><small>Sessões por jogador/dia</small><p class="mt-num">${ativos ? (sessoes / ativos).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '–'}</p></div>
      <div><small>Anúncios por jogador/dia</small><p class="mt-num">${ativos ? (ads / ativos).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '–'}</p></div></div>
    <p class="mt-letra"><b>Fidelidade</b> = jogadores num dia comum ÷ jogadores do mês (${fmtN(dau)} de ${fmtN(D.mau)}). Mostra se voltam quase todo dia ou só de vez em quando; jogos de celular costumam mirar acima de 20%.</p>
    <p class="mt-letra"><b>Anúncios por jogador/dia</b> vira a receita por jogador quando o AdSense estiver ligado (${fmtN(ads)} anúncios assistidos no período).</p>`;
}
function desenharContas(D) {
  const el = $m('mt-contas');
  const login = ev(D, 'login'), convite = ev(D, 'convite_login'), nuvem = ev(D, 'nuvem_escolha');
  const ativos = D.ativos ? D.ativos.v : 0;
  el.innerHTML = `<div class="mt-duo"><div><small>Entraram numa conta</small><p class="mt-num">${fmtN(login.u)}</p></div>
      <div><small>Dos jogadores do período</small><p class="mt-num">${ativos ? Math.min(100, pct(login.u, ativos)) + '%' : '–'}</p></div></div>
    <p class="mt-letra">📨 Responderam ao convite para criar conta: <b>${fmtN(convite.u)}</b><br>
      ☁️ Escolheram entre o jogo do aparelho e o da conta: <b>${fmtN(nuvem.u)}</b>${D.fb ? `<br>🏆 Contas no ranking (total): <b>${fmtN(D.fb.ranking)}</b>` : ''}</p>
    <p class="mt-letra">Ter conta guarda o jogo na nuvem e libera ranking, visitas e invasões.</p>`;
}
function desenharEvento(D) {
  const el = $m('mt-evento'), E = EVENTO_ATUAL;
  $m('mt-evento-titulo').textContent = E.nome;
  if (!D.natal) { el.innerHTML = vazio('Não deu para ler o placar do evento agora.'); return; }
  const n = D.natal.length;
  if (!n) { el.innerHTML = vazio('Ninguém no placar ainda.'); return; }
  const media = D.natal.reduce((s, v) => s + v, 0) / n;
  el.innerHTML = `<div class="mt-duo"><div><small>No placar</small><p class="mt-num">${fmtN(n)}${n >= 1000 ? '+' : ''}</p></div>
      <div><small>Média de ${E.moeda}</small><p class="mt-num">${fmtN(media)}</p></div>
      <div><small>Maior</small><p class="mt-num">${fmtN(D.natal[0])}</p></div></div>
    ${barras(E.marcos.map(([pts, nome]) => [`${nome} (${pts})`, D.natal.filter(v => v >= pts).length]), { cor: 'var(--s2)', rotulo: k => esc(k) })}
    <p class="mt-letra">Quantos chegaram a cada prêmio. Só entra no placar quem tem conta. O evento termina em ${E.fim}.</p>`;
}

// ---------- contador ao vivo (topo do painel) ----------
// Três medidas, cada uma com a sua fonte:
//   total = pessoas que já jogaram (Analytics, conferido a cada minuto; o Google pode demorar a somar alguém novo)
//   agora = quem jogou nos últimos 30 minutos (tempo real do Analytics, a cada 20 s)
//   hoje  = aparelhos que abriram o jogo hoje (contador próprio no Firebase, a cada 10 s nesta aba e 30 s nas outras)
const MEDIDAS = {
  total: { nome: 'jogadores no total', graf: 'Crescimento', sub: 'Total de jogadores, últimos 28 dias' },
  agora: { nome: 'jogando agora', graf: 'Minuto a minuto', sub: 'Jogadores ativos em cada um dos últimos 30 minutos' },
  hoje: { nome: 'aparelhos abriram o jogo hoje', graf: 'Aberturas por dia', sub: 'Aparelhos por dia, últimos 14 dias' },
};
const vivo = { m: 'total', total: null, agora: null, hoje: null, novosHoje: null, minutos: null, novosDia: null, eventos: null, ok: {}, falhou: {}, ligado: false, visto: {} };
try { const m = localStorage.getItem('mt_vivo'); if (MEDIDAS[m]) vivo.m = m; } catch (e) {}

// número com rodas que giram: cada algarismo é uma fita de 0 a 9; as casas são contadas da direita para a esquerda
function odometro(el, valor) {
  const txt = fmtN(valor), casas = [...txt].reverse();
  if (!el.querySelector('.od-c')) el.innerHTML = '';
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', txt);
  const tem = [...el.children].reverse();
  casas.forEach((c, i) => {
    let casa = tem[i]; const num = /\d/.test(c);
    if (casa && casa.classList.contains('od-p') === num) { casa.remove(); casa = null; }
    if (!casa) {
      casa = document.createElement('span'); casa.className = num ? 'od-c' : 'od-c od-p';
      casa.innerHTML = num ? `<span class="od-f">${'0123456789'.split('').map(n => `<i>${n}</i>`).join('')}</span>` : c;
      el.insertBefore(casa, el.children[el.children.length - i] || null);
      void casa.offsetWidth;   // nasce no zero e gira até o número
    }
    if (num) casa.firstChild.style.transform = `translateY(${-10 * +c}%)`;
  });
  while (el.children.length > casas.length) el.firstChild.remove();
  el.style.setProperty('--casas', casas.length);
}

function pontosVivo() {
  if (vivo.m === 'agora') return vivo.minutos && { barras: true, pts: vivo.minutos.map((v, i) => { const h = 29 - i; return { v, r: h % 10 === 9 ? `há ${h + 1} min` : h === 0 ? 'agora' : '', d: h ? `há ${h} min` : 'agora' }; }) };
  if (vivo.m === 'hoje') {
    if (!dados || !dados.cont) return null;
    const dias = []; for (let n = 13; n >= 0; n--) { const g = diaGA(n), c = dados.cont[g]; if (n === 0) dias.push([g, vivo.hoje ?? (c ? c.abriu || 0 : 0)]); else if (!EXEMPLO && DIAS_COM_TESTES.includes(g)) { if (dias.length) dias.push([g, 0, 1]); } else if ((c && (EXEMPLO || g >= CONT_INICIO)) || dias.length) dias.push([g, c ? c.abriu || 0 : 0]); }
    return { barras: true, pts: dias.map(([g, v, teste]) => ({ v, r: rotuloDia(g), d: g === diaGA(0) ? 'hoje, até agora' : rotuloDia(g), t: teste ? `${rotuloDia(g)}: fora da conta (testes internos)` : '' })) };
  }
  if (!vivo.novosDia || vivo.total === null) return null;
  let soma = vivo.total; const out = [];   // de hoje para trás: tira os novos de cada dia
  for (let n = 0; n < 28; n++) { const g = diaGA(n); out.unshift({ v: Math.max(0, soma), r: rotuloDia(g), d: n ? rotuloDia(g) : 'hoje' }); soma -= vivo.novosDia[g] || 0; }
  while (out.length > 2 && !out[1].v) out.shift();
  return { pts: out };
}
function graficoVivo(el, serie) {
  if (!serie || !serie.pts.length) { el.innerHTML = vazio('Carregando o gráfico…'); return; }
  const { pts, barras: emBarras } = serie, n = pts.length, W = el.clientWidth || 600, H = el.clientHeight || 130, pd = 40, pb = 22, pt = 8;
  const mx = Math.max(...pts.map(p => p.v)), mn = emBarras ? 0 : Math.min(...pts.map(p => p.v));
  const passoN = (() => { const b = Math.max(1, (mx - mn) / 3), p = 10 ** Math.floor(Math.log10(b)); return Math.max(1, [1, 2, 5, 10].map(k => k * p).find(k => k >= b)); })();
  const base = emBarras ? 0 : Math.floor(mn / passoN) * passoN, topo = Math.max(base + passoN * 2, Math.ceil(mx / passoN) * passoN);
  const larg = (W - pd) / n, x = i => emBarras ? i * larg + larg / 2 : 4 + i * (W - pd - 8) / Math.max(1, n - 1), y = v => pt + (1 - (v - base) / (topo - base)) * (H - pt - pb);
  let g = ''; for (let v = base; v <= topo; v += passoN) g += `<line x1="0" x2="${W - pd}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" stroke-opacity=".1"/><text x="${W - pd + 8}" y="${y(v) + 4}" font-size="11" fill="currentColor" fill-opacity=".6">${fmtN(v)}</text>`;
  const cada = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(W / 85))));
  pts.forEach((p, i) => { if (p.r && (n === 30 ? true : (n - 1 - i) % cada === 0)) g += `<text x="${Math.max(p.r.length * 3.2, Math.min(W - pd - 12, x(i)))}" y="${H - 5}" text-anchor="middle" font-size="11" fill="currentColor" fill-opacity=".6">${p.r}</text>`; });
  const lb = Math.max(2, Math.min(34, larg - 2));
  const corpo = emBarras
    ? pts.map((p, i) => p.v ? (() => { const h = y(0) - y(p.v), r = Math.min(4, lb / 2, h), a = x(i) - lb / 2, b = a + lb, c = y(p.v); return `<path d="M${a},${y(0)}V${c + r}Q${a},${c} ${a + r},${c}H${b - r}Q${b},${c} ${b},${c + r}V${y(0)}Z" style="fill:var(--s1)"${i === n - 1 ? '' : ' opacity=".55"'}/>`; })() : `<line x1="${x(i) - lb / 2}" x2="${x(i) + lb / 2}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/>`).join('')
    : (() => { const l = pts.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '); return `<polygon points="${x(0)},${y(base)} ${l} ${x(n - 1)},${y(base)}" style="fill:var(--s1);opacity:.13"/><polyline points="${l}" fill="none" style="stroke:var(--s1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle class="vivo-ponta" cx="${x(n - 1)}" cy="${y(pts[n - 1].v)}" r="4.5" style="fill:var(--s1)"/>`; })();
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${MEDIDAS[vivo.m].sub}. Mais recente: ${fmtN(pts[n - 1].v)}">${g}${corpo}<line class="guia" y1="${pt}" y2="${H - pb}" stroke="currentColor" stroke-opacity=".4" visibility="hidden"/></svg><div class="mt-dica" hidden></div>`;
  const dica = el.querySelector('.mt-dica'), guia = el.querySelector('.guia');
  el.onpointermove = e => {
    const px = e.clientX - el.getBoundingClientRect().left, i = Math.max(0, Math.min(n - 1, emBarras ? Math.floor(px / larg) : Math.round((px - 4) / ((W - pd - 8) / Math.max(1, n - 1)))));
    guia.setAttribute('x1', x(i)); guia.setAttribute('x2', x(i)); guia.setAttribute('visibility', emBarras ? 'hidden' : 'visible');
    dica.hidden = false; dica.innerHTML = pts[i].t || `<b>${fmtN(pts[i].v)}</b> · ${pts[i].d}`; dica.style.left = Math.max(50, Math.min(W - 50, x(i))) + 'px';
  };
  el.onpointerleave = () => { dica.hidden = true; guia.setAttribute('visibility', 'hidden'); };
}
let graficoAntes = '';
function desenharVivo() {
  const M = MEDIDAS[vivo.m], v = vivo[vivo.m];
  document.querySelectorAll('#vivo-abas button').forEach(b => { const a = b.dataset.m === vivo.m; b.classList.toggle('ativo', a); b.setAttribute('aria-pressed', a); });
  $m('vivo-nome').textContent = v === 1 ? M.nome.replace('jogadores', 'jogador').replace('aparelhos abriram', 'aparelho abriu') : M.nome;
  $m('vivo-graf-nome').textContent = M.graf; $m('vivo-graf-sub').textContent = M.sub + (vivo.m === 'hoje' && !EXEMPLO && diaGA(13) <= '20261226' ? ' · 23 a 26/12 fora da conta (testes internos)' : '');
  $m('vivo-sub').innerHTML = vivo.m === 'total' ? (vivo.novosHoje === null ? '' : `<b>+${fmtN(vivo.novosHoje)}</b> hoje`)
    : vivo.m === 'agora' ? 'nos últimos 30 minutos' : 'sem contar aparelhos da equipe';
  if (v === null) { $m('vivo-num').textContent = '–'; }
  else {
    odometro($m('vivo-num'), v);
    const antes = vivo.visto[vivo.m];
    if (antes !== undefined && v > antes) { const e = $m('vivo-mais'); e.textContent = `+${fmtN(v - antes)}`; e.classList.remove('anima'); void e.offsetWidth; e.classList.add('anima'); }
    vivo.visto[vivo.m] = v;
  }
  if (vivo.agora !== null) $m('mt-agora').textContent = fmtN(vivo.agora);
  const el = $m('vivo-graf'), serie = pontosVivo(), chave = JSON.stringify([vivo.m, el.clientWidth, el.clientHeight, serie]);
  if (chave !== graficoAntes) { graficoAntes = chave; graficoVivo(el, serie); }   // sem redesenhar à toa: a dica do mouse não some
  $m('vivo-eventos').innerHTML = vivo.eventos === null ? '<li class="calmo">Carregando…</li>' : vivo.eventos.length
    ? [...vivo.eventos].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, n]) => `<li><span>${NOMES_EVENTO_TV[k][1]}</span><b>${fmtN(n)}</b></li>`).join('') : `<li class="calmo">${vivo.agora > 0 ? 'Nenhuma novidade nos últimos 30 minutos. Inaugurações, níveis e visitas aparecem aqui.' : 'Ninguém jogou nos últimos 30 minutos. Quando alguém entrar, aparece aqui.'}</li>`;
  estadoVivo();
}
function estadoVivo() {
  const m = vivo.m, quando = vivo.ok[m], s = quando ? Math.round((Date.now() - quando) / 1000) : null;
  const ruim = !!vivo.falhou[m];
  $m('vivo-selo').classList.toggle('ruim', ruim);
  $m('vivo-estado').textContent = EXEMPLO ? 'Exemplo' : ruim ? 'Reconectando' : s === null ? 'Conectando' : `Ao vivo · ${s < 3 ? 'agora' : s < 60 ? `há ${s} s` : `há ${Math.floor(s / 60)} min`}`;
}
const BUSCAS_VIVO = {
  async agora() {
    const [a, mi, e] = await Promise.all([GA.tempoReal({ metrics: [{ name: 'activeUsers' }] }), GA.tempoReal({ dimensions: [{ name: 'minutesAgo' }], metrics: [{ name: 'activeUsers' }] }),
      GA.tempoReal({ dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], limit: 50 })]);
    const min = new Array(30).fill(0); GA.linhas(mi).forEach(l => { const k = 29 - +l.d[0]; if (k >= 0 && k < 30) min[k] = l.m[0]; });
    vivo.agora = a.rows ? +a.rows[0].metricValues[0].value : 0; vivo.minutos = min;
    vivo.eventos = GA.linhas(e).filter(l => NOMES_EVENTO_TV[l.d[0]]).map(l => [l.d[0], l.m[0]]);
  },
  async hoje() { const c = await GA.contagemDoDia(diaGA(0)); vivo.hoje = c.abriu || 0; },
  async total() {
    const [t, d] = await GA.lote([{ dateRanges: [{ startDate: GA.INICIO, endDate: 'today' }], metrics: [{ name: 'totalUsers' }] },
      { dateRanges: [{ startDate: '27daysAgo', endDate: 'today' }], dimensions: [{ name: 'date' }], metrics: [{ name: 'newUsers' }] }]);
    const L = GA.linhas; vivo.total = L(t)[0] ? L(t)[0].m[0] : 0;
    vivo.novosDia = Object.fromEntries(L(d).map(l => [l.d[0], l.m[0]])); vivo.novosHoje = vivo.novosDia[diaGA(0)] || 0;
  },
};
const RITMO_VIVO = { agora: () => 20000, hoje: () => vivo.m === 'hoje' ? 10000 : 30000, total: () => 60000 };
const buscandoVivo = {}, tentouVivo = {};
async function buscarVivo(m) {
  if (buscandoVivo[m]) return;
  buscandoVivo[m] = true; tentouVivo[m] = Date.now();
  try { await BUSCAS_VIVO[m](); vivo.ok[m] = Date.now(); vivo.falhou[m] = false; }
  catch (e) { vivo.falhou[m] = true; }   // fica o último número na tela; tenta de novo no próximo ciclo
  finally { buscandoVivo[m] = false; }
  desenharVivo();
}
function ligarVivo() {
  if (vivo.ligado) return; vivo.ligado = true;
  if (EXEMPLO) {
    Object.assign(vivo, { total: dados.total, agora: dados.agora, hoje: (dados.cont[diaGA(0)] || {}).abriu || 0, novosHoje: dados.novosHoje.v, minutos: Array.from({ length: 30 }, () => Math.floor(Math.random() * 4)), eventos: exemploTV().eventos });
    vivo.novosDia = Object.fromEntries(Array.from({ length: 28 }, (_, n) => [diaGA(n), n ? 18 + Math.round(Math.random() * 40) : dados.novosHoje.v]));
    desenharVivo();
    setInterval(() => { const s = Math.random(); if (s < .5) { vivo.total++; vivo.novosHoje++; vivo.novosDia[diaGA(0)]++; } vivo.hoje += s < .6 ? 1 : 0; vivo.agora = Math.max(1, vivo.agora + (s < .5 ? 1 : -1)); vivo.minutos = [...vivo.minutos.slice(1), vivo.agora]; desenharVivo(); }, 3000);
    return;
  }
  const passo = () => {
    if (document.hidden || $m('modo-painel').hidden || !GA.token()) return;
    Object.keys(RITMO_VIVO).forEach(m => { if (Date.now() - (tentouVivo[m] || 0) >= RITMO_VIVO[m]()) buscarVivo(m); });
    estadoVivo();
  };
  passo(); setInterval(passo, 1000);
}
function iniciarVivo() {
  document.querySelectorAll('#vivo-abas button').forEach(b => { b.onclick = () => { vivo.m = b.dataset.m; delete vivo.visto[vivo.m]; try { localStorage.setItem('mt_vivo', vivo.m); } catch (e) {} desenharVivo(); }; });
  const cx = $m('s-geral'), bt = $m('vivo-cheia');
  bt.hidden = !cx.requestFullscreen;
  bt.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else cx.requestFullscreen().then(manterTelaAcesa).catch(() => {}); };
  document.addEventListener('fullscreenchange', () => { bt.title = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; bt.setAttribute('aria-label', bt.title); if (!document.fullscreenElement && wake) { wake.release().catch(() => {}); wake = null; } setTimeout(desenharVivo, 120); });
}

// ---------- menu das seções e tema ----------
function iniciarNavegacao() {
  const bts = [...document.querySelectorAll('#mt-menu button')], alvos = bts.map(b => $m('s-' + b.dataset.s));
  let travado = 0;
  const marcar = i => bts.forEach((b, k) => { const a = k === i; if (a !== b.classList.contains('ativo')) { b.classList.toggle('ativo', a); if (a) { const nav = b.parentElement; if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - 12, behavior: 'smooth' }); } } if (a) { $m('mt-onde').textContent = b.textContent.trim(); b.setAttribute('aria-current', 'true'); } else b.removeAttribute('aria-current'); });
  bts.forEach((b, i) => { b.onclick = () => { travado = Date.now() + 900; marcar(i); const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches; if (i) alvos[i].scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'start' }); else scrollTo({ top: 0, behavior: calmo ? 'auto' : 'smooth' }); }; });
  addEventListener('scroll', () => {
    if (Date.now() < travado) return;
    let i = 0; alvos.forEach((a, k) => { if (a.getBoundingClientRect().top < innerHeight * .35) i = k; });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) i = alvos.length - 1;
    marcar(i);
  }, { passive: true });
  const bt = $m('mt-tema'), nome = () => { bt.querySelector('span').textContent = tema === 'escuro' ? 'Tema claro' : 'Tema escuro'; };
  nome(); bt.onclick = () => { tema = tema === 'escuro' ? 'claro' : 'escuro'; document.documentElement.dataset.tema = tema; try { localStorage.setItem('mt_tema', tema); } catch (e) {} nome(); };
}

// ---------- TV do escritório ----------
const NOMES_EVENTO_TV = { first_visit: ['🆕', 'jogadores novos'], level_up: ['⬆️', 'níveis subidos'], inaugurar: ['🎉', 'inaugurações'], escolher_ramo: ['🏪', 'negócios escolhidos'], ad_reward: ['📺', 'anúncios assistidos'], invasao: ['🦹', 'invasões'], visita: ['🏢', 'visitas'], forca: ['💪', 'forças'], purchase: ['⭐', 'Pacotes Fundador'], falencia: ['💸', 'falências'], tutorial_complete: ['🎓', 'tutoriais completos'] };
let tvTotal = null;
async function buscarTV() {
  const [rep, agora, fb] = await Promise.all([
    GA.lote([
      { dateRanges: [{ startDate: GA.INICIO, endDate: 'today' }], metrics: [{ name: 'totalUsers' }] },
      { dateRanges: [{ startDate: 'today', endDate: 'today', name: 'atual' }, { startDate: 'yesterday', endDate: 'yesterday', name: 'anterior' }], metrics: [{ name: 'activeUsers' }, { name: 'newUsers' }] },
      { dateRanges: [{ startDate: '13daysAgo', endDate: 'today' }], dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'newUsers' }] },
      { dateRanges: [{ startDate: '29daysAgo', endDate: 'today' }], metrics: [{ name: 'activeUsers' }] },
    ]),
    buscarAgoraTV(),
    GA.firebase().catch(() => null),
  ]);
  const L = GA.linhas, hj = { v: 0, ant: 0, novos: 0 };
  const hd = (rep[1].dimensionHeaders || []).findIndex(h => h.name === 'dateRange');
  L(rep[1]).forEach((l, k) => { const q = hd >= 0 ? l.d[hd] : (k ? 'anterior' : 'atual'); if (q === 'atual') { hj.v = l.m[0]; hj.novos = l.m[1]; } else hj.ant = l.m[0]; });
  const porData = Object.fromEntries(L(rep[2]).map(l => [l.d[0], l.m]));
  const dias = []; for (let n = 13; n >= 0; n--) { const g = diaGA(n), m = porData[g] || [0, 0]; dias.push({ d: g, ativos: m[0], novos: m[1] }); }
  while (dias.length > 2 && !dias[0].ativos) dias.shift();   // dias antes das estatísticas não entram
  return { total: L(rep[0])[0] ? L(rep[0])[0].m[0] : 0, hoje: hj, dias, mau: L(rep[3])[0] ? L(rep[3])[0].m[0] : 0, ...agora, ranking: fb ? fb.ranking : null };
}
async function buscarAgoraTV() {
  const [a, e] = await Promise.all([
    GA.tempoReal({ metrics: [{ name: 'activeUsers' }] }),
    GA.tempoReal({ dimensions: [{ name: 'eventName' }], metrics: [{ name: 'eventCount' }], limit: 50 }),
  ]);
  return { agora: a.rows ? +a.rows[0].metricValues[0].value : 0, eventos: GA.linhas(e).filter(l => NOMES_EVENTO_TV[l.d[0]]).map(l => [l.d[0], l.m[0]]) };
}
function exemploTV() {
  const D = exemplo(14);
  return { total: 1287 + Math.floor((Date.now() / 20000) % 50), hoje: { v: 31, ant: 25, novos: 9 }, dias: D.dias, mau: 412, agora: 3 + Math.floor(Math.random() * 4), ranking: 27,
    eventos: [['level_up', 18], ['first_visit', 4], ['inaugurar', 3], ['ad_reward', 7], ['invasao', 2], ['visita', 5]] };
}
function desenharTV(T) {
  const totalEl = $m('tv-total');
  odometro(totalEl, T.total);
  if (tvTotal !== null && T.total !== tvTotal) {
    if (T.total > tvTotal) { const f = $m('tv-festa'); f.textContent = `+${fmtN(T.total - tvTotal)} 🎉`; f.hidden = false; f.classList.remove('anima'); void f.offsetWidth; f.classList.add('anima'); setTimeout(() => { f.hidden = true; }, 6000); }
  }
  tvTotal = T.total;
  $m('tv-novos').textContent = `+${fmtN(T.hoje.novos)} novos hoje`;
  desenharAgoraTV(T);
  $m('tv-hoje').textContent = fmtN(T.hoje.v);
  const dh = T.hoje.ant ? Math.round((T.hoje.v - T.hoje.ant) / T.hoje.ant * 100) : null;
  $m('tv-hoje-d').textContent = dh === null ? '' : dh > 0 ? `▲ +${dh}% vs. ontem` : `ontem, o dia todo: ${fmtN(T.hoje.ant)}`;   // dia pela metade não é queda
  $m('tv-hoje-d').className = dh > 0 ? 'sobe' : '';
  $m('tv-ranking').textContent = T.ranking === null ? '–' : fmtN(T.ranking);
  const meta = METAS_ATIVOS.find(d => T.mau < d) || METAS_ATIVOS[METAS_ATIVOS.length - 1], antes = METAS_ATIVOS[METAS_ATIVOS.indexOf(meta) - 1] || 0;   // próximo degrau
  $m('tv-mau').textContent = fmtN(T.mau);
  $m('tv-meta-barra').style.width = Math.max(0, Math.min(100, (T.mau - antes) / (meta - antes) * 100)) + '%';
  $m('tv-meta').textContent = `próxima meta: ${fmtN(meta)}`;
  const el = $m('tv-dias'); graficoLinhas(el, T.dias, { altura: el.clientHeight || 160, grosso: 4 });
}
function desenharAgoraTV(T) {
  $m('tv-agora').textContent = fmtN(T.agora);
  $m('tv-eventos').innerHTML = T.eventos.length
    ? T.eventos.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `<span><i>${NOMES_EVENTO_TV[k][0]}</i><b>${fmtN(n)}</b> ${NOMES_EVENTO_TV[k][1]}</span>`).join('')
    : '<span class="tv-calmo">Tudo calmo por enquanto…</span>';
}
function relogioTV() { const h = new Date(); $m('tv-relogio').textContent = h.toLocaleString('pt-BR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }); }
let tvDados = null;
async function ciclarTV(tudo) {
  try {
    if (GA.renovarSePreciso()) return;
    if (EXEMPLO) tvDados = exemploTV();
    else if (tudo || !tvDados) tvDados = await buscarTV();
    else Object.assign(tvDados, await buscarAgoraTV());
    if (tudo || EXEMPLO) desenharTV(tvDados); else desenharAgoraTV(tvDados);
    $m('tv-status').textContent = '';
  } catch (e) {
    if (e.status === 401) { renovarOuEntrar('A sessão expirou. Entre de novo.'); return; }
    $m('tv-status').textContent = 'Sem conexão com o Analytics agora. Tentando de novo…';
  }
}
let wake = null;
async function manterTelaAcesa() { try { if ('wakeLock' in navigator && !document.hidden) wake = await navigator.wakeLock.request('screen'); } catch (e) {} }

// ---------- fluxo da página ----------
function mostrarEntrar(msg) {
  ['modo-painel', 'modo-tv'].forEach(id => { $m(id).hidden = true; });
  $m('mt-entrar').hidden = false;
  $m('mt-erro').textContent = msg || '';
  const l = EXEMPLO ? [] : GA.passos(), caixa = $m('mt-passos');
  if (caixa) { caixa.hidden = !l.length; caixa.querySelector('ol').innerHTML = l.slice().reverse().map(p => `<li>${GA.esc(p)}</li>`).join(''); }
  $m('mt-exemplo').href = TV ? '?tv=1&exemplo=1' : '?exemplo=1';
}
// v1.61.1: sessão caída (401) renova sozinha uma vez; se falhar de novo logo em seguida, pede o login
function renovarOuEntrar(msg) {
  const ultima = +sessionStorage.getItem('mt_renovou') || 0;
  GA.passo(`o Analytics recusou o acesso (401)${GA.jaEntrou() && Date.now() - ultima > 2 * 60000 ? ': renovando' : ': pedindo login de novo'}`);
  if (GA.jaEntrou() && Date.now() - ultima > 2 * 60000) { sessionStorage.setItem('mt_renovou', Date.now()); GA.entrar(true); return; }
  GA.sair(); mostrarEntrar(msg);
}
function tratarErro(e) {
  if (e.status !== 401) GA.passo(`o Analytics respondeu ${e.status || 'sem status'}: ${String(e.message || '').slice(0, 90)}`);
  if (e.status === 401) renovarOuEntrar('A sessão expirou. Entre de novo.');
  else if (e.status === 403) mostrarEntrar(/has not been used|disabled/i.test(e.message) ? 'A Google Analytics Data API ainda não está ativada no Google Cloud.' : 'Esta conta não tem acesso ao Analytics do jogo. Entre com a conta certa.');
  else mostrarEntrar('Não deu para carregar os números: ' + e.message);
}
async function carregarPainel() {
  document.body.classList.add('carregando');
  try {
    dados = aparar(EXEMPLO ? exemplo(periodo) : await buscar(periodo, plataforma)); ultimaCarga = Date.now();
    $m('mt-entrar').hidden = true; $m('modo-painel').hidden = false;
    desenharPainel(); ligarVivo();
  } catch (e) { tratarErro(e); } finally { document.body.classList.remove('carregando'); }
}
function iniciarPainel() {
  document.title = 'Métricas · Do Zero ao Império';
  document.querySelectorAll('#mt-periodos button').forEach(b => {
    b.classList.toggle('ativo', +b.dataset.p === periodo);
    b.onclick = () => { periodo = +b.dataset.p; sessionStorage.setItem('mt_periodo', periodo); document.querySelectorAll('#mt-periodos button').forEach(x => x.classList.toggle('ativo', x === b)); carregarPainel(); };
  });
  $m('mt-plat').value = plataforma;
  $m('mt-plat').onchange = e => { plataforma = e.target.value; sessionStorage.setItem('mt_plat', plataforma); carregarPainel(); };
  $m('mt-sair').hidden = EXEMPLO;
  $m('mt-sair').onclick = () => { GA.sair(); mostrarEntrar(''); };
  $m('mt-link-tv').href = EXEMPLO ? '?tv=1&exemplo=1' : '?tv=1';
  let redim; addEventListener('resize', () => { clearTimeout(redim); redim = setTimeout(() => { if (dados && !$m('modo-painel').hidden) { desenharDias(); desenharVivo(); } }, 150); });
  setInterval(() => { if (!EXEMPLO && dados && !document.hidden) GA.renovarSePreciso(); }, 60000);   // renova o login antes de vencer
  // tudo de novo a cada 5 min enquanto a aba estiver à vista (e logo ao voltar para ela, se passou disso)
  setInterval(() => { if (!document.hidden) atualizarQuieto(); }, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultimaCarga > 5 * 60000) atualizarQuieto(); });
  iniciarNavegacao(); iniciarVivo();
  carregarPainel();
}
// recarrega sem tela de "carregando" e sem tirar o que está na tela se a internet falhar
let ultimaCarga = Date.now(), atualizando = false;
async function atualizarQuieto() {
  if (EXEMPLO || !dados || atualizando || $m('modo-painel').hidden || document.body.classList.contains('carregando')) return;
  if (GA.renovarSePreciso()) return;
  atualizando = true;
  try { dados = aparar(await buscar(periodo, plataforma)); ultimaCarga = Date.now(); desenharPainel(); }
  catch (e) { if (e.status === 401 || e.status === 403) tratarErro(e); }   // sem conexão: fica com os números de antes
  finally { atualizando = false; }
}
function iniciarTV() {
  document.title = 'TV · Do Zero ao Império';
  document.body.classList.add('corpo-tv');
  $m('mt-entrar').hidden = true; $m('modo-tv').hidden = false;
  relogioTV(); setInterval(relogioTV, 15000);
  ciclarTV(true);
  setInterval(() => ciclarTV(false), 30000);         // jogando agora e últimos 30 min
  setInterval(() => ciclarTV(true), 5 * 60000);      // total, hoje, gráfico e ranking
  manterTelaAcesa(); document.addEventListener('visibilitychange', manterTelaAcesa);
  let redim; addEventListener('resize', () => { clearTimeout(redim); redim = setTimeout(() => { if (tvDados) desenharTV(tvDados); }, 200); });
  document.addEventListener('dblclick', () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); });
}

document.addEventListener('visibilitychange', () => { if (!document.hidden && !EXEMPLO && (dados || tvDados)) GA.renovarSePreciso(); });
$m('mt-btn-entrar').onclick = () => GA.entrar(false);
if (EXEMPLO || GA.token()) (TV ? iniciarTV : iniciarPainel)();
else if (erroVolta === null && GA.jaEntrou()) GA.entrar(true);   // já entrou antes neste navegador: renova sem tela
else {
  if (!EXEMPLO) GA.passo(erroVolta === '' ? 'voltou com login, mas sem acesso guardado' : erroVolta === null ? 'tela de entrar (sem login guardado)' : 'tela de entrar com aviso');
  mostrarEntrar(erroVolta || '');
}
