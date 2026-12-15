// =============================================================
//  RANKING ONLINE — Firebase pela API REST (sem biblioteca extra)
//  · login sem senha: o jogador recebe um link no email
//  · no ranking aparece só o apelido (o email nunca é mostrado)
//  · pontuação = patrimônio; reenviada a cada fechamento de mês
//  Fica desligado enquanto FIREBASE (js/config.js) estiver vazio.
// =============================================================

const RK_KEY = 'dzi_ranking';   // à parte do save: não vai junto no backup nem some no "recomeçar"
const rankingAtivo = () => !!(FIREBASE.apiKey && FIREBASE.projectId);
const rk = (() => { try { return JSON.parse(localStorage.getItem(RK_KEY)) || {}; } catch (e) { return {}; } })();
const salvarRk = () => { try { localStorage.setItem(RK_KEY, JSON.stringify(rk)); } catch (e) {} };
const logado = () => !!(rk.uid && rk.refresh);
const URL_AUTH = metodo => `https://identitytoolkit.googleapis.com/v1/accounts:${metodo}?key=${FIREBASE.apiKey}`;
const URL_DOCS = () => `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
const APELIDO_OK = /^[\p{L}\p{N} ._-]{3,20}$/u;
const RK_LIMITE = 50;

// erros do Firebase em português, para o jogador entender o que houve
// v1.35: a mensagem leva o código do erro, para quem testa conseguir avisar o que houve
function erroFirebase(e) {
  const c = String((e && e.message) || e), cod = (c.match(/[A-Z][A-Z_]{3,}/) || [''])[0];
  const msg = (() => {
    if (/INVALID_EMAIL|MISSING_EMAIL/.test(c)) return 'Esse email não parece válido.';
    if (/INVALID_OOB_CODE|EXPIRED_OOB_CODE/.test(c)) return 'Esse link já foi usado ou expirou. Peça um novo.';
    if (/QUOTA_EXCEEDED/.test(c)) return 'O limite diário de emails de login foi atingido. Tente de novo amanhã.';
    if (/TOO_MANY_ATTEMPTS/.test(c)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    if (/TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED|INVALID_ID_TOKEN|UNAUTHENTICATED/.test(c)) return 'Sua sessão expirou. Entre de novo pelo link do email.';
    if (/PERMISSION_DENIED/.test(c)) return 'O servidor recusou os dados. Confira o apelido e tente de novo.';
    if (/UNAUTHORIZED_DOMAIN|OPERATION_NOT_ALLOWED|CONFIGURATION_NOT_FOUND/.test(c)) return 'O login do ranking está fora do ar. Já estamos vendo isso.';
    if (/Failed to fetch|NetworkError|network|Load failed/i.test(c)) return 'Sem conexão com a internet.';
    return 'Não deu certo agora. Tente de novo daqui a pouco.';
  })();
  return cod ? `${msg} (código: ${cod})` : msg;
}
// Acha o código do login num link colado: direto (?oobCode=) ou embrulhado em outro link (continueUrl, link...)
function codigoDoLink(texto) {
  let t = String(texto || '').trim();
  for (let i = 0; i < 3; i++) {
    const m = t.match(/[?&]oobCode=([^&#\s]+)/);
    if (m) return decodeURIComponent(m[1]);
    try { t = decodeURIComponent(t); } catch (e) { break; }
  }
  return '';
}
async function chamar(url, corpo, extra = {}) {
  const r = await fetch(url, { method: extra.metodo || 'POST', headers: { 'Content-Type': 'application/json', ...(extra.headers || {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((dados.error && (dados.error.message || dados.error.status)) || r.status);
  return dados;
}

// ---------- login por link no email ----------
async function enviarLinkLogin(email) {
  await chamar(URL_AUTH('sendOobCode'), {
    requestType: 'EMAIL_SIGNIN', email, canHandleCodeInApp: true,
    continueUrl: location.origin + location.pathname,
  }, { headers: { 'X-Firebase-Locale': 'pt-BR' } });
  rk.pendente = email; salvarRk();
}
function guardarSessao(d) {
  rk.uid = d.localId || d.user_id; rk.refresh = d.refreshToken || d.refresh_token;
  rk.token = d.idToken || d.id_token; rk.expira = Date.now() + (+(d.expiresIn || d.expires_in || 3600) - 60) * 1000;
  if (d.email) rk.email = d.email;
  salvarRk();
}
async function entrarComLink(email, oobCode) {
  guardarSessao(await chamar(URL_AUTH('signInWithEmailLink'), { email, oobCode }));
  evento('login', { method: 'email' });
  delete rk.pendente; salvarRk();
  if (typeof aoEntrarNaConta === 'function') aoEntrarNaConta();   // v1.67: traz o jogo da conta
}
// ---------- v1.38: login com Google (redirecionamento, sem script de fora) ----------
// O Google devolve um id_token no fim do endereço (#id_token=...); o Firebase troca por uma sessão normal.
const googleAtivo = () => rankingAtivo() && !!FIREBASE.googleClientId;
const voltaGoogle = () => location.origin + location.pathname;
function entrarComGoogle() {
  const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36), estadoG = Math.random().toString(36).slice(2);
  rk.gNonce = nonce; rk.gEstado = estadoG; salvarRk();
  if (typeof salvar === 'function' && estado) salvar();   // o jogo sai da página por um instante
  const p = new URLSearchParams({ client_id: FIREBASE.googleClientId, redirect_uri: voltaGoogle(), response_type: 'id_token',
    scope: 'openid email', nonce, state: estadoG, prompt: 'select_account' });
  location.href = `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}
async function verificarVoltaGoogle() {
  if (!location.hash.includes('id_token=') && !location.hash.includes('error=')) return;
  const h = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname + location.search);   // tira o token da barra de endereço
  const esperado = rk.gEstado; delete rk.gEstado; delete rk.gNonce; salvarRk();
  if (h.get('error')) { if (h.get('error') !== 'access_denied') toast('Não deu para entrar com o Google. Tente de novo.', '⚠️'); return; }
  if (!googleAtivo() || !esperado || h.get('state') !== esperado) return;   // não foi este jogo que pediu
  try {
    guardarSessao(await chamar(URL_AUTH('signInWithIdp'), { postBody: `id_token=${encodeURIComponent(h.get('id_token'))}&providerId=google.com`,
      requestUri: voltaGoogle(), returnSecureToken: true }));
    delete rk.pendente; salvarRk();
    evento('login', { method: 'google' });
    if (typeof aoEntrarNaConta === 'function') aoEntrarNaConta();   // v1.67: traz o jogo da conta
    toast(rk.apelido ? 'Conectado ao ranking com o Google!' : 'Conectado! Abra o 🏆 Ranking e escolha seu apelido.', '🏆');
  } catch (e) { toast(erroFirebase(e), '⚠️'); }
}
async function tokenValido() {
  if (rk.token && Date.now() < rk.expira) return rk.token;
  const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(rk.refresh)}`,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { sairRanking(); throw new Error((d.error && d.error.message) || 'TOKEN'); }
  guardarSessao(d);
  return rk.token;
}
function sairRanking() { if (typeof nv === 'object') nv.conferida = ''; ['uid', 'refresh', 'token', 'expira', 'email', 'apelido', 'rkDia', 'rankingEscolhido', 'nuvemMarca', 'nuvemQuando'].forEach(k => delete rk[k]); salvarRk(); }

// ---------- pontuação ----------
// ---------- temporadas mensais (v1.36.1) ----------
// Cada mês do calendário real é uma temporada. Conta quanto o patrimônio cresceu, em %, desde a primeira
// vez que o jogo viu a temporada. Quem começa com menos de R$ 1 milhão conta como 1 milhão (senão quem
// começa do zero teria crescimentos de milhares de %).
const TEMP_PISO = 1e6;
const temporadaAtual = () => { const d = new Date(); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };   // ex.: 202612
const MESES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeTemporada = id => MESES_NOME[id % 100 - 1] + ' de ' + Math.floor(id / 100);
function crescimentoTemporada() {
  const id = temporadaAtual(), pat = Math.max(0, patrimonio());
  if (!estado.temporada || estado.temporada.id !== id) { estado.temporada = { id, base: pat }; salvar(); }
  return Math.round((pat - estado.temporada.base) / Math.max(estado.temporada.base, TEMP_PISO) * 1000) / 10;   // % com uma casa
}
function diasParaFimTemporada() {
  const d = new Date(), fim = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  return Math.max(1, Math.ceil((fim - d.getTime()) / 86400000));
}

function minhaPontuacao() {
  const nv = estado.metas ? estado.metas.nivel : 0, seg = SEGMENTOS.find(s => s.id === (typeof segMatriz === 'function' ? segMatriz() : estado.segmento));   // v1.63: o ranking mostra o ramo da matriz
  return { apelido: rk.apelido, pontos: Math.max(0, patrimonio()), nivel: nv, titulo: nv ? nivelAtual().nome : 'Começando',
    icone: seg ? seg.icone : '🏁', dificuldade: estado.dificuldade || 'normal', dia: estado.dia,
    temporada: temporadaAtual(), crescimento: crescimentoTemporada() };
}
const campo = v => typeof v === 'number' ? (Number.isInteger(v) && Math.abs(v) < 9e15 ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: String(v) };
async function enviarPontuacao() {
  if (!rankingAtivo() || !logado() || !rk.apelido || estado.etapa !== 'jogo') return false;   // vale também na tela inicial (link aberto de fora)
  if (typeof rankingPodeEnviar === 'function' && !rankingPodeEnviar()) return false;   // v1.67: confere a nuvem antes e não deixa um jogo mais atrasado sobrescrever
  const p = minhaPontuacao(), fields = {};
  Object.entries(p).forEach(([k, v]) => { fields[k] = campo(v); });
  fields.pontos = { doubleValue: p.pontos };   // sempre número com vírgula: patrimônio pode passar de bilhões
  fields.atualizado = { timestampValue: new Date().toISOString() };
  fields.crescimento = { doubleValue: p.crescimento };
  try { await chamar(`${URL_DOCS()}/ranking/${rk.uid}`, { fields }, { metodo: 'PATCH', headers: { Authorization: `Bearer ${await tokenValido()}` } }); }
  catch (e) {   // regras antigas no Firebase (sem temporada): manda só o ranking geral
    if (!/PERMISSION/i.test(String(e.message))) throw e;
    delete fields.temporada; delete fields.crescimento;
    await chamar(`${URL_DOCS()}/ranking/${rk.uid}`, { fields }, { metodo: 'PATCH', headers: { Authorization: `Bearer ${await tokenValido()}` } });
  }
  if (typeof publicarEscritorio === 'function') publicarEscritorio().catch(() => {});   // v1.39: planta para as visitas
  rk.rkDia = Math.max(rk.rkDia || 0, p.dia);
  rk.ultimoEnvio = Date.now(); salvarRk();
  return true;
}
// chamado no fechamento de cada mês: atualiza sem incomodar (se falhar, tenta no próximo)
function rankingMes() { if (estado && estado.etapa === 'jogo') crescimentoTemporada(); enviarPontuacao().catch(() => {}); }

async function lerRanking(temporada) {
  const consulta = temporada
    ? { from: [{ collectionId: 'ranking' }], where: { fieldFilter: { field: { fieldPath: 'temporada' }, op: 'EQUAL', value: { integerValue: String(temporada) } } }, limit: 500 }
    : { from: [{ collectionId: 'ranking' }], orderBy: [{ field: { fieldPath: 'pontos' }, direction: 'DESCENDING' }], limit: RK_LIMITE };
  const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: consulta });
  const valor = f => f ? (f.stringValue ?? (f.integerValue !== undefined ? +f.integerValue : f.doubleValue)) : undefined;
  const lista = linhas.filter(l => l.document).map(l => {
    const f = l.document.fields || {}, o = { uid: l.document.name.split('/').pop() };
    Object.keys(f).forEach(k => { o[k] = valor(f[k]); });
    return o;
  });
  return temporada ? lista.sort((a, b) => (b.crescimento || 0) - (a.crescimento || 0)).slice(0, RK_LIMITE) : lista;
}
async function apagarMeusDados(conta) {
  const token = await tokenValido();
  await fetch(`${URL_DOCS()}/ranking/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  await fetch(`${URL_DOCS()}/pvp/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});   // sai das invasões também
  await fetch(`${URL_DOCS()}/escritorios/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});   // e tira o escritório das visitas
  await fetch(`${URL_DOCS()}/saves/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});   // v1.67: e o jogo salvo na conta
  if (estado && estado.pvp) { estado.pvp.ativo = false; salvar(); }
  if (conta) await chamar(URL_AUTH('delete'), { idToken: token });
  sairRanking();
}

// ---------- tela ----------
// O ranking abre junto com as invasões (nível 10): antes disso o jogador ainda está aprendendo.
// Quem já tinha entrado no ranking antes desta regra continua dentro.
const RANKING_NIVEL = 10;
const rankingLiberado = () => temVantagem(RANKING_NIVEL) || (logado() && !!rk.apelido);
let rkLista = null, rkErro = '', rkCarregando = false, rkAba = 'temporada';
function abrirRanking(voltar) {
  const fechar = voltar || fecharOverlay;
  let corpo;
  if (!rankingAtivo()) {
    corpo = '<div class="aviso aviso-info">🏗️ O ranking online ainda está sendo preparado. Volte numa próxima atualização!</div>';
  } else if (!rankingLiberado()) {
    const nv = (estado && estado.metas && estado.metas.nivel) || 0;
    corpo = `<div class="aviso aviso-info">🔒 O ranking abre no <strong>nível ${RANKING_NIVEL}: ${NIVEIS[RANKING_NIVEL].icone} ${NIVEIS[RANKING_NIVEL].nome}</strong>, junto com as invasões entre jogadores. Primeiro firme o seu negócio; depois é hora de medir forças com os outros.</div>
      <p class="sub-card">Você está no nível ${nv}${nv && NIVEIS[nv] ? ` (${NIVEIS[nv].icone} ${NIVEIS[nv].nome})` : ""}. Faltam ${Math.max(0, RANKING_NIVEL - nv)} nível(is).</p>`;
  } else if (!logado()) {
    corpo = `
      ${googleAtivo() ? `<div class="acoes"><button class="btn btn-google" id="rk-google"><span class="g-logo">G</span> Entrar com Google</button></div>
      <p class="rk-ou">ou receba um link no email</p>` : ''}
      <p class="sub-card">Entre com seu email para aparecer no ranking. Não tem senha: chega um link no seu email e pronto.</p>
      <div class="rk-form">
        <input type="email" id="rk-email" class="campo" placeholder="seu@email.com" autocomplete="email" value="${esc(rk.pendente || '')}">
        <button class="btn btn-primario" id="rk-enviar">Receber link</button>
      </div>
      ${rk.pendente ? `<div class="aviso aviso-info">📬 Link enviado para <strong>${esc(rk.pendente)}</strong>. Abra o email <strong>neste aparelho</strong> e toque no link. Não chegou? Olhe o spam ou envie de novo.</div>
      <p class="sub-card">O link abriu em outro app (o navegador do Gmail, por exemplo) e você continuou fora do ranking? Segure o botão do email, copie o link e cole aqui:</p>
      <div class="rk-form">
        <input type="url" id="rk-link" class="campo" placeholder="Cole aqui o link do email" autocomplete="off">
        <button class="btn" id="rk-colar">Entrar com o link</button>
      </div>` : ''}
      <p class="rk-letra">🔒 O email serve só para entrar e nunca aparece no ranking: lá só vai o apelido que você escolher, seu nível, seu ramo, seu patrimônio e a decoração do seu escritório (para as visitas). Dá para apagar tudo quando quiser. Mais detalhes na política de privacidade.</p>`;
  } else if (!rk.apelido) {
    corpo = `
      <p class="sub-card">Conectado${rk.email ? ` como ${esc(rk.email)}` : ''}. Agora escolha como você vai aparecer no ranking:</p>
      <div class="rk-form">
        <input type="text" id="rk-apelido" class="campo" maxlength="20" placeholder="Seu apelido (3 a 20 letras)" value="${esc(estado.nome || '')}">
        <button class="btn btn-primario" id="rk-salvar">Entrar no ranking</button>
      </div>
      <p class="rk-letra">Use um apelido, não o seu nome completo. Apelidos ofensivos são removidos.</p>`;
  } else {
    const eu = rk.uid, lista = rkLista || [], temp = rkAba === 'temporada';
    const minhaPos = lista.findIndex(l => l.uid === eu);
    const pct = v => `${v >= 0 ? '+' : ''}${(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    corpo = `
      <div class="abas abas-ranking">
        <button class="aba ${temp ? 'ativa' : ''}" data-rk-aba="temporada">📅 Temporada</button>
        <button class="aba ${temp ? '' : 'ativa'}" data-rk-aba="lendas">👑 Lendas</button>
      </div>
      <p class="sub-card">${temp
        ? `Temporada de <strong>${nomeTemporada(temporadaAtual())}</strong>: vence quem mais fizer o patrimônio crescer, em %, durante o mês. Todo mundo começa do zero no dia 1. Termina em ${diasParaFimTemporada()} dia(s).`
        : `Os ${RK_LIMITE} maiores patrimônios de todos os tempos. Sua pontuação é atualizada a cada fechamento de mês.`}</p>
      ${rkCarregando ? '<p class="sub-card">Carregando…</p>' : ''}
      ${lista.length ? `<ol class="rk-lista">${lista.map((l, i) => `
        <li class="${l.uid === eu ? 'eu' : ''}">
          <span class="rk-pos">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
          <span class="rk-nome"><strong>${esc(l.apelido || '?')}</strong><small>${esc(l.icone || '')} Nível ${l.nivel || 0} · ${temp ? fmt(l.pontos || 0) : esc(l.titulo || '')}${l.dificuldade && l.dificuldade !== 'normal' ? ` · ${esc(l.dificuldade)}` : ''}</small></span>
          <span class="rk-pontos">${temp ? pct(l.crescimento) : fmt(l.pontos || 0)}</span>
          ${l.uid !== eu ? `<button class="btn-mini rk-visitar" data-visitar="${esc(l.uid)}" data-apelido="${esc(l.apelido || '')}" title="Visitar o escritório">👀</button>` : '<span class="rk-visitar"></span>'}
        </li>`).join('')}</ol>` : !rkCarregando && !rkErro ? `<p class="sub-card">${temp ? 'Ninguém pontuou nesta temporada ainda. Feche um mês no jogo para entrar!' : 'Ninguém no ranking ainda. Seja o primeiro!'}</p>` : ''}
      ${lista.length && minhaPos < 0 ? `<p class="sub-card">Você ainda não está entre os ${RK_LIMITE} primeiros. ${temp ? `Seu crescimento nesta temporada: <strong>${pct(crescimentoTemporada())}</strong>` : `Seu patrimônio: <strong>${fmt(patrimonio())}</strong>`}.</p>` : ''}
      <div class="acoes">
        <button class="btn" id="rk-atualizar">🔄 Atualizar</button>
        <button class="btn" id="rk-conta">⚙️ Minha conta</button>
      </div>
      <div id="rk-opcoes" class="oculto">
        <p class="rk-letra">Aparecendo como <strong>${esc(rk.apelido)}</strong>${rk.email ? ` · entrou com ${esc(rk.email)}` : ''}.</p>
        <div class="acoes coluna">
          <button class="btn" id="rk-trocar">✏️ Trocar apelido</button>
          <button class="btn" id="rk-sair">🚪 Sair (continua no ranking)</button>
          <button class="btn btn-perigo" id="rk-apagar">🗑️ Sair do ranking e apagar minha conta</button>
        </div>
      </div>`;
  }
  abrirOverlay(`
    <div class="card card-largo card-ranking">
      <button class="nav-fechar canto" id="rk-fechar" aria-label="Fechar">✕</button>
      <h2>🏆 Ranking</h2>
      ${rkErro ? `<div class="aviso">⚠️ ${esc(rkErro)}</div>` : ''}
      ${corpo}
    </div>`, 'fechavel');
  $('rk-fechar').onclick = () => { rkErro = ''; fechar(); };
  const acao = (id, fn) => { const b = $(id); if (b) b.onclick = async () => {
    b.disabled = true; rkErro = '';
    try { await fn(); } catch (e) { rkErro = erroFirebase(e); }
    abrirRanking(voltar);
  }; };
  acao('rk-enviar', async () => {
    const email = $('rk-email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('INVALID_EMAIL');
    await enviarLinkLogin(email);
    toast('Link enviado! Confira seu email.', '📬');
  });
  const bg = $('rk-google'); if (bg) bg.onclick = () => { bg.disabled = true; entrarComGoogle(); };
  acao('rk-colar', async () => {
    const codigo = codigoDoLink($('rk-link').value);
    if (!codigo) { rkErro = 'Esse não parece o link do email. Copie o link inteiro do botão "entrar" e cole de novo.'; return; }
    await entrarComLink(rk.pendente, codigo);
    toast('Conectado ao ranking!', '🏆');
  });
  acao('rk-salvar', async () => {
    const a = $('rk-apelido').value.trim().replace(/\s+/g, ' ');
    if (!APELIDO_OK.test(a)) { rkErro = 'O apelido precisa ter de 3 a 20 letras ou números.'; return; }
    rk.apelido = a; salvarRk();
    try { await enviarPontuacao(); } catch (e) { delete rk.apelido; salvarRk(); throw e; }
    await carregarRanking();
  });
  acao('rk-atualizar', async () => { await enviarPontuacao(); await carregarRanking(); });
  acao('rk-trocar', async () => { delete rk.apelido; salvarRk(); });
  acao('rk-sair', async () => { sairRanking(); rkLista = null; });
  document.querySelectorAll('[data-visitar]').forEach(b => b.onclick = () => { rkErro = ''; visitar(b.dataset.visitar, b.dataset.apelido); });
  document.querySelectorAll('[data-rk-aba]').forEach(b => b.onclick = () => {
    if (rkAba === b.dataset.rkAba) return;
    rkAba = b.dataset.rkAba; rkLista = null; rkErro = ''; abrirRanking(voltar);
  });
  const conta = $('rk-conta');
  if (conta) conta.onclick = () => $('rk-opcoes').classList.toggle('oculto');
  const apagar = $('rk-apagar');
  if (apagar) apagar.onclick = () => {
    $('rk-opcoes').innerHTML = `<p class="confirmar">Apagar sua conta, tirar você do ranking e apagar o jogo guardado na conta? O jogo deste aparelho continua aqui.</p>
      <div class="acoes"><button class="btn btn-perigo" id="rk-sim">Sim, apagar</button><button class="btn" id="rk-nao">Cancelar</button></div>`;
    $('rk-nao').onclick = () => abrirRanking(voltar);
    acao('rk-sim', async () => { await apagarMeusDados(true); rkLista = null; toast('Conta apagada e removida do ranking.', '🗑️'); });
  };
  if (logado() && rk.apelido && !rkLista && !rkCarregando && !rkErro) {
    rkCarregando = true;
    carregarRanking().catch(e => { rkErro = erroFirebase(e); }).finally(() => { rkCarregando = false; if ($('rk-fechar')) abrirRanking(voltar); });
  }
}
async function carregarRanking() { const aba = rkAba, l = await lerRanking(aba === 'temporada' ? temporadaAtual() : 0); if (aba === rkAba) rkLista = l; }   // ignora resposta de aba antiga

// ---------- volta do link do email ----------
async function verificarLinkLogin() {
  const q = new URLSearchParams(location.search);
  if (q.get('mode') !== 'signIn' || !q.get('oobCode') || !rankingAtivo()) return;
  const linkInteiro = location.href;
  history.replaceState(null, '', location.pathname);   // tira o código da barra de endereço
  const codigo = q.get('oobCode');
  // v1.35: o link abriu num navegador sem o jogo salvo (app do Gmail, Safari fora do app instalado...).
  // Se entrasse aqui, o código seria gasto num lugar onde a pessoa não joga: melhor mandar colar no jogo.
  const temJogo = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
  if (!temJogo && !rk.pendente) {
    abrirOverlay(`
      <div class="card card-ranking">
        <h2>🏆 Quase lá!</h2>
        <p class="sub-card">Este link abriu fora do lugar onde você joga, então o seu jogo não está aqui.</p>
        <p class="sub-card">Copie o link abaixo, volte ao jogo (ou ao app instalado), abra <strong>🏆 Ranking</strong> e cole no campo <strong>"Cole aqui o link do email"</strong>.</p>
        <div class="rk-form"><input type="text" id="rk-copia" class="campo" readonly value="${esc(linkInteiro)}"><button class="btn btn-primario" id="rk-copiar">📋 Copiar</button></div>
        <div class="acoes"><button class="btn" id="rk-aqui">Prefiro entrar por aqui mesmo</button></div>
      </div>`, 'fechavel');
    $('rk-copiar').onclick = async () => {
      const campoLink = $('rk-copia');
      try { await navigator.clipboard.writeText(linkInteiro); } catch (e) { campoLink.select(); document.execCommand && document.execCommand('copy'); }
      toast('Link copiado! Agora cole no jogo.', '📋');
    };
    $('rk-aqui').onclick = () => pedirEmailEConcluir();
    return;
  }
  return pedirEmailEConcluir();
  function pedirEmailEConcluir() {
  const concluir = async email => {
    try { await entrarComLink(email, codigo); toast('Conectado ao ranking!', '🏆'); }
    catch (e) { rkErro = erroFirebase(e); }
    abrirRanking();
  };
  if (rk.pendente) return concluir(rk.pendente);
  // abriu o link em outro aparelho/navegador: confirma o email para provar que é a mesma pessoa
  abrirOverlay(`
    <div class="card card-ranking">
      <h2>🏆 Confirmar email</h2>
      <p class="sub-card">Digite o email em que você recebeu o link:</p>
      <div class="rk-form"><input type="email" id="rk-conf" class="campo" autocomplete="email"><button class="btn btn-primario" id="rk-ok">Entrar</button></div>
    </div>`, 'fechavel');
  $('rk-ok').onclick = () => concluir($('rk-conf').value.trim());
  }
}
if (document.readyState === 'complete') verificarLinkLogin();
else window.addEventListener('load', verificarLinkLogin, { once: true });
if (document.readyState === 'complete') verificarVoltaGoogle();
else window.addEventListener('load', verificarVoltaGoogle, { once: true });

// ---------- v1.66: convite para entrar com o Google logo na abertura ----------
// Aparece uma vez (depois dos Termos), para quem ainda não entrou. "Jogar sem conta" fecha e não volta;
// dá para entrar depois pelo 🏆 Ranking.
function convidarLoginGoogle() {
  if (!googleAtivo() || logado() || rk.convite || location.hash.includes('id_token=') || document.querySelector('.overlay-login')) return;
  // v1.69: só depois da inauguração (quem já tem conta entra pelo botão da tela inicial)
  if (!estado || !estado.negocio || !estado.negocio.aberto) return;
  if (!estado.negocio.totalClientes) { setTimeout(convidarLoginGoogle, 1500); return; }   // espera a primeira venda
  // espera os Termos e qualquer janela que já esteja aberta
  const aberta = !$('overlay').classList.contains('oculto') && !$('overlay').querySelector('.card-home');   // a tela inicial não conta: o convite vem por cima dela
  const falando = !$('dialogo').classList.contains('oculto');
  if (document.querySelector('.overlay-estat') || aberta || falando) { setTimeout(convidarLoginGoogle, 800); return; }
  const el = document.createElement('div');
  el.className = 'overlay overlay-estat overlay-login';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="card card-estat">
      <div class="card-emoji">🏆</div>
      <h2>Entre com sua conta Google</h2>
      <ul class="estat-lista">
        <li>🌎 Seu império aparece no ranking com os outros jogadores.</li>
        <li>☁️ Seu jogo fica guardado na conta: entrando em outro aparelho, ele vai junto.</li>
        <li>🔒 No ranking só aparece o apelido que você escolher, nunca o seu email.</li>
      </ul>
      <button class="btn btn-google btn-grande" id="convite-google"><span class="g-logo">G</span> Entrar com Google</button>
      <button class="btn btn-link" id="convite-pular">Jogar sem conta</button>
      <p class="estat-letra">Dá para entrar depois em 🏆 Ranking.</p>
    </div>`;
  document.body.appendChild(el);
  const decidir = escolha => { rk.convite = escolha; salvarRk(); evento('convite_login', { escolha }); };
  $('convite-google').onclick = () => { $('convite-google').disabled = true; decidir('google'); entrarComGoogle(); };
  $('convite-pular').onclick = () => { decidir('pular'); el.remove(); };
}
if (document.readyState === 'complete') setTimeout(convidarLoginGoogle, 1800);
else window.addEventListener('load', () => setTimeout(convidarLoginGoogle, 1800), { once: true });

// ---------- v1.69: "Já tenho conta" na tela inicial ----------
// O convite só aparece depois da inauguração; quem já tem conta (outro aparelho) entra por aqui e traz o jogo salvo.
function botaoContaNaHome() {
  const novo = $('novo');
  if (!novo || !novo.closest('.card-home') || $('home-google') || !googleAtivo() || logado()) return;
  novo.insertAdjacentHTML('afterend', '<button class="btn btn-google" id="home-google"><span class="g-logo">G</span> Já tenho conta: entrar</button>');
  $('home-google').onclick = () => { $('home-google').disabled = true; rk.convite = 'google'; salvarRk(); entrarComGoogle(); };
}
botaoContaNaHome();
