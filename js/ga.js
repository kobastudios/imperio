// =============================================================
//  BASE DOS PAINÉIS (metricas.html e tv.html) — login Google só de
//  leitura, Google Analytics Data API e contagens públicas do Firestore.
//  Nada disto roda no jogo dos jogadores.
// =============================================================

const GA = (() => {
  const PROPRIEDADE = 'properties/569475029';
  const ESCOPO = 'https://www.googleapis.com/auth/analytics.readonly';
  const API = 'https://analyticsdata.googleapis.com/v1beta/';
  const INICIO = '2026-12-01';   // antes disso o jogo não mandava estatísticas
  const CHAVE = 'mt_token';

  // ---------- login ----------
  // v1.61.1: o acesso fica guardado neste navegador (não só na aba) e, quando vence (o Google dá 1 h),
  // renova sozinho e sem tela, já dizendo ao Google qual conta usar (quem tem várias contas caía sempre).
  const CONTA = 'mt_conta';   // e-mail da conta que entrou: só fica neste navegador, para renovar sem perguntar
  const guardado = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  function lerToken() { try { return JSON.parse(guardado(CHAVE) || 'null'); } catch (e) { return null; } }
  const token = () => { const t = lerToken(); return t && t.ate > Date.now() + 60000 ? t.valor : null; };
  const venceEm = () => { const t = lerToken(); return t ? t.ate - Date.now() : 0; };
  const jaEntrou = () => !!guardado(CONTA) || !!lerToken();   // já entrou antes neste navegador: dá para tentar renovar sem tela
  const simples = () => guardado('mt_sem_idtoken') === '1';   // o Google recusou o id_token uma vez: usa só o token (renova sem dizer a conta)
  // modo: false = tela de escolher conta; true = sem tela nenhuma (prompt=none); "direto" = sem forçar a escolha (passa direto se o Google já souber a conta)
  function entrar(silencioso) {
    const estado = Math.random().toString(36).slice(2) + Date.now().toString(36), nonce = Math.random().toString(36).slice(2);
    sessionStorage.setItem('mt_estado', estado);
    if (silencioso) sessionStorage.setItem('mt_silencioso', silencioso === 'direto' ? '2' : '1'); else sessionStorage.removeItem('mt_silencioso');
    const conta = guardado(CONTA);
    const p = new URLSearchParams({ client_id: FIREBASE.googleClientId, redirect_uri: location.origin + location.pathname,
      response_type: simples() ? 'token' : 'token id_token', scope: simples() ? ESCOPO : `openid email ${ESCOPO}`, state: estado, nonce, include_granted_scopes: 'false',
      ...(silencioso === 'direto' ? {} : { prompt: silencioso ? 'none' : 'select_account' }), ...(silencioso && conta ? { login_hint: conta } : {}) });
    passo(`foi ao Google: ${silencioso === 'direto' ? 'direto' : silencioso ? 'sem tela' : 'escolher conta'}${conta && silencioso ? ', com a conta lembrada' : ''}${simples() ? ', modo simples' : ''}`);
    sessionStorage.setItem('mt_busca', location.search);   // o Google só volta para o endereço sem ?tv=1: guarda para restaurar
    location.href = `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
  }
  function sair() { try { localStorage.removeItem(CHAVE); localStorage.removeItem(CONTA); } catch (e) {} sessionStorage.removeItem(CHAVE); }
  function emailDoIdToken(t) {   // lê o e-mail de dentro do id_token (só para a próxima renovação; não sai daqui)
    try { const b = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(b)))).email || null; } catch (e) { return null; }
  }
  // diagnóstico: os últimos passos do login ficam neste navegador (sem token, sem e-mail) e aparecem na tela de entrar
  function passo(txt) {
    try { const l = JSON.parse(guardado('mt_passos') || '[]'); l.push(`${new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })} · ${txt}`); localStorage.setItem('mt_passos', JSON.stringify(l.slice(-10))); } catch (e) {}
  }
  const passos = () => { try { return JSON.parse(guardado('mt_passos') || '[]'); } catch (e) { return []; } };
  const INDO = 'indo';   // lerVolta já mandou para o Google de novo
  // volta do Google: devolve '' se deu certo, ou a mensagem de erro
  function lerVolta() {
    if (!location.hash.includes('access_token=') && !location.hash.includes('error=')) {
      if (sessionStorage.getItem('mt_estado')) { passo(`voltou do Google sem resposta${location.hash ? ' (endereço com #)' : ''}`); sessionStorage.removeItem('mt_estado'); }
      return null;
    }
    const h = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, '', location.pathname + (sessionStorage.getItem('mt_busca') || location.search));   // tira o token da barra de endereço e devolve o ?tv=1
    sessionStorage.removeItem('mt_busca');
    const esperado = sessionStorage.getItem('mt_estado'), silencioso = sessionStorage.getItem('mt_silencioso');
    sessionStorage.removeItem('mt_estado'); sessionStorage.removeItem('mt_silencioso');
    if (h.get('error')) {
      passo(`Google respondeu erro: ${h.get('error')} (etapa ${silencioso || 'escolher conta'})`);
      if (['unsupported_response_type', 'invalid_request'].includes(h.get('error')) && !simples()) { try { localStorage.setItem('mt_sem_idtoken', '1'); } catch (e) {} return 'O Google pediu outro jeito de entrar. Toque em Entrar de novo.'; }
      try { localStorage.setItem('mt_diag', JSON.stringify({ erro: h.get('error'), etapa: silencioso || '0', conta: !!guardado(CONTA), quando: new Date().toISOString() })); } catch (e) {}
      if (silencioso === '1') { entrar('direto'); return INDO; }   // sem tela não deu: tenta de novo deixando o Google mostrar o que precisar
      if (silencioso) { try { localStorage.removeItem(CHAVE); } catch (e) {} return `A sessão do Google expirou. Entre de novo. (código: ${h.get('error')})`; }
      return h.get('error') === 'access_denied' ? 'Login cancelado.' : 'Não deu para entrar com o Google. Tente de novo.';
    }
    if (!esperado || h.get('state') !== esperado) { passo(esperado ? 'login não bateu com o pedido' : 'login voltou numa aba que não pediu'); return 'Login não reconhecido. Tente de novo.'; }
    if (!(h.get('scope') || '').includes('analytics.readonly')) { passo('Google não liberou o Analytics'); return 'O Google não liberou a leitura do Analytics. Marque a permissão ao entrar.'; }
    try {
      localStorage.setItem(CHAVE, JSON.stringify({ valor: h.get('access_token'), ate: Date.now() + (+h.get('expires_in') || 3600) * 1000 }));
      const email = h.get('id_token') && emailDoIdToken(h.get('id_token'));
      if (email) localStorage.setItem(CONTA, email);
    } catch (e) { passo('o navegador não deixou guardar o login'); return 'Este navegador não deixou guardar o login.'; }
    passo(`entrou (vale ${Math.round((+h.get('expires_in') || 3600) / 60)} min${token() ? '' : ', mas o acesso não ficou guardado'})`);
    return '';
  }
  // renova antes de vencer (a página sai e volta num instante); usado pela TV e pelo painel aberto muito tempo
  function renovarSePreciso() { if (jaEntrou() && venceEm() < 5 * 60000) { entrar(true); return true; } return false; }

  // ---------- Analytics ----------
  class ErroApi extends Error { constructor(msg, status) { super(msg); this.status = status; } }
  // O Google limita quantos pedidos a propriedade atende ao mesmo tempo (erro 429 "concurrent requests").
  // Por isso vão no máximo 2 por vez, numa fila; e um 429 espera um pouco e tenta de novo (até 4 vezes).
  const MAX_JUNTOS = 2, ESPERAS_429 = [1500, 3000, 6000, 12000];
  let emAndamento = 0;
  const fila = [];
  const dorme = ms => new Promise(r => setTimeout(r, ms));
  async function vez() {
    if (emAndamento >= MAX_JUNTOS) await new Promise(r => fila.push(r));
    emAndamento++;
  }
  function liberar() { emAndamento--; const prox = fila.shift(); if (prox) prox(); }
  async function chamar(caminho, corpo) {
    for (let tentativa = 0; ; tentativa++) {
      await vez();
      let r, j;
      try {
        r = await fetch(API + caminho, {
          method: corpo ? 'POST' : 'GET',
          headers: { Authorization: `Bearer ${token()}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
          body: corpo ? JSON.stringify(corpo) : undefined,
        });
        j = await r.json().catch(() => ({}));
      } finally { liberar(); }
      if (r.ok) return j;
      if (r.status === 429 && tentativa < ESPERAS_429.length) { await dorme(ESPERAS_429[tentativa] + Math.random() * 500); continue; }
      throw new ErroApi((j.error && j.error.message) || `Erro ${r.status}`, r.status);
    }
  }
  const relatorio = corpo => chamar(`${PROPRIEDADE}:runReport`, corpo);
  const tempoReal = corpo => chamar(`${PROPRIEDADE}:runRealtimeReport`, corpo);
  // v2.62: testes automáticos em endereços *.localhost entraram no Analytics (23 a 26/12): ficam fora de todo relatório.
  // Se o Google recusar o filtro em algum relatório, pede de novo sem ele, para o painel nunca ficar vazio.
  const SEM_TESTES = { notExpression: { filter: { fieldName: 'hostName', stringFilter: { value: 'localhost', matchType: 'ENDS_WITH' } } } };
  let semFiltro = false;   // o Google recusou o filtro em algum relatório: o painel avisa
  const semTestes = q => ({ ...q, dimensionFilter: e(SEM_TESTES, q.dimensionFilter) });
  async function chamarLote(qs) {
    try { return await chamar(`${PROPRIEDADE}:batchRunReports`, { requests: qs.map(semTestes) }); }
    catch (erro) { if (erro.status !== 400) throw erro; semFiltro = true; return chamar(`${PROPRIEDADE}:batchRunReports`, { requests: qs }); }
  }
  async function lote(pedidos) {   // até 5 relatórios por chamada; pedidos nulos voltam nulos
    const validos = pedidos.map((p, i) => [p, i]).filter(([p]) => p);
    const partes = [];
    for (let i = 0; i < validos.length; i += 5) partes.push(validos.slice(i, i + 5));
    const out = new Array(pedidos.length).fill(null);
    const resps = await Promise.all(partes.map(p => chamarLote(p.map(([q]) => q))));
    resps.forEach((r, k) => (r.reports || []).forEach((rep, j) => { out[partes[k][j][1]] = rep; }));
    return out;
  }
  const linhas = resp => resp ? (resp.rows || []).map(r => ({ d: (r.dimensionValues || []).map(v => v.value), m: (r.metricValues || []).map(v => +v.value) })) : [];
  const filtroEvento = nome => ({ filter: { fieldName: 'eventName', stringFilter: { value: nome, matchType: 'EXACT' } } });
  const e = (...fs) => { const v = fs.filter(Boolean); return v.length ? (v.length === 1 ? v[0] : { andGroup: { expressions: v } }) : undefined; };

  let meta = null;
  async function campos() {
    if (meta) return meta;
    const m = await chamar(`${PROPRIEDADE}/metadata`);
    const dims = new Set((m.dimensions || []).map(d => d.apiName)), mets = new Set((m.metrics || []).map(d => d.apiName));
    meta = {
      dim: nome => [`customEvent:${nome}`, `customUser:${nome}`].find(n => dims.has(n)) || null,
      met: nome => mets.has(`customEvent:${nome}`) ? `customEvent:${nome}` : null,
    };
    return meta;
  }

  // ---------- Firestore (coleções públicas do ranking: não precisa de login) ----------
  const DOCS = () => `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
  async function contar(colecao, onde) {
    const r = await fetch(`${DOCS()}:runAggregationQuery?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: colecao }], ...(onde ? { where: onde } : {}) }, aggregations: [{ alias: 'n', count: {} }] } }) });
    const j = await r.json();
    const f = j && j[0] && j[0].result && j[0].result.aggregateFields && j[0].result.aggregateFields.n;
    return f ? +f.integerValue : 0;
  }
  async function maioresDoRanking(limite = 500) {
    const r = await fetch(`${DOCS()}:runQuery?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'ranking' }], orderBy: [{ field: { fieldPath: 'pontos' }, direction: 'DESCENDING' }], limit: limite } }) });
    const j = await r.json();
    return (Array.isArray(j) ? j : []).filter(l => l.document).map(l => {
      const f = l.document.fields || {}, num = x => x ? +(x.integerValue ?? x.doubleValue ?? 0) : 0;
      return { id: l.document.name.split('/').pop(), apelido: f.apelido ? f.apelido.stringValue : '', dia: num(f.dia), nivel: num(f.nivel), pontos: num(f.pontos), icone: f.icone ? f.icone.stringValue : '', atualizado: f.atualizado ? Date.parse(f.atualizado.timestampValue) : 0 };
    });
  }
  // v2.15: contador próprio do jogo (totais por dia, sem identificar ninguém): { 'AAAAMMDD': { abriu, novo, ... } }
  async function contagem() {
    const r = await fetch(`${DOCS()}/contagem?pageSize=400&key=${FIREBASE.apiKey}`);
    if (!r.ok) throw new Error(r.status);
    const j = await r.json(), out = {};
    (j.documents || []).forEach(doc => {
      const f = doc.fields || {}, dia = doc.name.split('/').pop();
      out[dia] = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, +(v.integerValue ?? v.doubleValue ?? 0)]));
    });
    return out;
  }
  // só um dia do contador (1 leitura): usado pelo número ao vivo; dia ainda sem ninguém = documento não existe
  async function contagemDoDia(dia) {
    const r = await fetch(`${DOCS()}/contagem/${dia}?key=${FIREBASE.apiKey}`, { cache: 'no-store' });
    if (r.status === 404) return {};
    if (!r.ok) throw new Error(r.status);
    return Object.fromEntries(Object.entries((await r.json()).fields || {}).map(([k, v]) => [k, +(v.integerValue ?? v.doubleValue ?? 0)]));
  }
  // v2.17: placar de um evento sazonal (pontos de cada participante, maior primeiro; até 1000)
  async function placarEvento(id) {
    const r = await fetch(`${DOCS()}/eventos/${encodeURIComponent(id)}:runQuery?key=${FIREBASE.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'placar' }], orderBy: [{ field: { fieldPath: 'pontos' }, direction: 'DESCENDING' }], limit: 1000 } }) });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    return (Array.isArray(j) ? j : []).filter(l => l.document).map(l => { const p = (l.document.fields || {}).pontos; return p ? +(p.integerValue ?? p.doubleValue ?? 0) : 0; });
  }
  const temporada = () => { const d = new Date(); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };
  async function firebase() {
    const [ranking, temp, pvp, escritorios, top] = await Promise.all([
      contar('ranking'), contar('ranking', { fieldFilter: { field: { fieldPath: 'temporada' }, op: 'EQUAL', value: { integerValue: String(temporada()) } } }),
      contar('pvp'), contar('escritorios'), maioresDoRanking(),
    ]);
    return { ranking, temp, pvp, escritorios, top };
  }

  // ---------- utilidades ----------
  const fmtN = n => Math.round(n || 0).toLocaleString('pt-BR');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmtTempo = s => { s = Math.round(s || 0); const m = Math.floor(s / 60); return m ? `${m} min${s % 60 ? ' ' + (s % 60) + 's' : ''}` : `${s}s`; };
  const diaISO = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const diaGA = n => diaISO(n).replace(/-/g, '');
  const rotuloDia = ga => `${+ga.slice(6, 8)}/${+ga.slice(4, 6)}`;

  return { filtroRecusado: () => semFiltro, PROPRIEDADE, INICIO, INDO, passo, passos, token, entrar, sair, lerVolta, renovarSePreciso, jaEntrou, chamar, relatorio, tempoReal, lote, linhas, filtroEvento, e, campos, firebase, contagem, contagemDoDia, placarEvento, fmtN, esc, fmtTempo, diaISO, diaGA, rotuloDia };
})();
