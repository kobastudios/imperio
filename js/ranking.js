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
function erroFirebase(e) {
  const c = String((e && e.message) || e);
  if (/INVALID_EMAIL/.test(c)) return 'Esse email não parece válido.';
  if (/INVALID_OOB_CODE|EXPIRED_OOB_CODE/.test(c)) return 'Esse link já foi usado ou expirou. Peça um novo.';
  if (/TOO_MANY_ATTEMPTS|QUOTA/.test(c)) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
  if (/PERMISSION_DENIED/.test(c)) return 'O servidor recusou os dados. Confira o apelido e tente de novo.';
  if (/Failed to fetch|NetworkError|network/i.test(c)) return 'Sem conexão com a internet.';
  return 'Não deu certo agora. Tente de novo daqui a pouco.';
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
  delete rk.pendente; salvarRk();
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
function sairRanking() { ['uid', 'refresh', 'token', 'expira', 'email', 'apelido'].forEach(k => delete rk[k]); salvarRk(); }

// ---------- pontuação ----------
function minhaPontuacao() {
  const nv = estado.metas ? estado.metas.nivel : 0, seg = SEGMENTOS.find(s => s.id === estado.segmento);
  return { apelido: rk.apelido, pontos: Math.max(0, patrimonio()), nivel: nv, titulo: nv ? nivelAtual().nome : 'Começando',
    icone: seg ? seg.icone : '🏁', dificuldade: estado.dificuldade || 'normal', dia: estado.dia };
}
const campo = v => typeof v === 'number' ? (Number.isInteger(v) && Math.abs(v) < 9e15 ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: String(v) };
async function enviarPontuacao() {
  if (!rankingAtivo() || !logado() || !rk.apelido || estado.etapa !== 'jogo') return false;   // vale também na tela inicial (link aberto de fora)
  const p = minhaPontuacao(), fields = {};
  Object.entries(p).forEach(([k, v]) => { fields[k] = campo(v); });
  fields.pontos = { doubleValue: p.pontos };   // sempre número com vírgula: patrimônio pode passar de bilhões
  fields.atualizado = { timestampValue: new Date().toISOString() };
  await chamar(`${URL_DOCS()}/ranking/${rk.uid}`, { fields }, { metodo: 'PATCH', headers: { Authorization: `Bearer ${await tokenValido()}` } });
  rk.ultimoEnvio = Date.now(); salvarRk();
  return true;
}
// chamado no fechamento de cada mês: atualiza sem incomodar (se falhar, tenta no próximo)
function rankingMes() { enviarPontuacao().catch(() => {}); }

async function lerRanking() {
  const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: {
    from: [{ collectionId: 'ranking' }], orderBy: [{ field: { fieldPath: 'pontos' }, direction: 'DESCENDING' }], limit: RK_LIMITE,
  } });
  const valor = f => f ? (f.stringValue ?? (f.integerValue !== undefined ? +f.integerValue : f.doubleValue)) : undefined;
  return linhas.filter(l => l.document).map(l => {
    const f = l.document.fields || {}, o = { uid: l.document.name.split('/').pop() };
    Object.keys(f).forEach(k => { o[k] = valor(f[k]); });
    return o;
  });
}
async function apagarMeusDados(conta) {
  const token = await tokenValido();
  await fetch(`${URL_DOCS()}/ranking/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  await fetch(`${URL_DOCS()}/pvp/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {});   // sai das invasões também
  if (estado && estado.pvp) { estado.pvp.ativo = false; salvar(); }
  if (conta) await chamar(URL_AUTH('delete'), { idToken: token });
  sairRanking();
}

// ---------- tela ----------
// O ranking abre junto com as invasões (nível 10): antes disso o jogador ainda está aprendendo.
// Quem já tinha entrado no ranking antes desta regra continua dentro.
const RANKING_NIVEL = 10;
const rankingLiberado = () => temVantagem(RANKING_NIVEL) || (logado() && !!rk.apelido);
let rkLista = null, rkErro = '', rkCarregando = false;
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
      <p class="sub-card">Entre com seu email para aparecer no ranking. Não tem senha: chega um link no seu email e pronto.</p>
      <div class="rk-form">
        <input type="email" id="rk-email" class="campo" placeholder="seu@email.com" autocomplete="email" value="${esc(rk.pendente || '')}">
        <button class="btn btn-primario" id="rk-enviar">Receber link</button>
      </div>
      ${rk.pendente ? `<div class="aviso aviso-info">📬 Link enviado para <strong>${esc(rk.pendente)}</strong>. Abra o email <strong>neste aparelho</strong> e toque no link. Não chegou? Olhe o spam ou envie de novo.</div>` : ''}
      <p class="rk-letra">🔒 O email serve só para entrar e nunca aparece no ranking: lá só vai o apelido que você escolher, seu nível, seu ramo e seu patrimônio. Dá para apagar tudo quando quiser. Mais detalhes na política de privacidade.</p>`;
  } else if (!rk.apelido) {
    corpo = `
      <p class="sub-card">Conectado${rk.email ? ` como ${esc(rk.email)}` : ''}. Agora escolha como você vai aparecer no ranking:</p>
      <div class="rk-form">
        <input type="text" id="rk-apelido" class="campo" maxlength="20" placeholder="Seu apelido (3 a 20 letras)" value="${esc(estado.nome || '')}">
        <button class="btn btn-primario" id="rk-salvar">Entrar no ranking</button>
      </div>
      <p class="rk-letra">Use um apelido, não o seu nome completo. Apelidos ofensivos são removidos.</p>`;
  } else {
    const eu = rk.uid, lista = rkLista || [];
    const minhaPos = lista.findIndex(l => l.uid === eu);
    corpo = `
      <p class="sub-card">Os ${RK_LIMITE} maiores patrimônios entre todos os jogadores. Sua pontuação é atualizada a cada fechamento de mês.</p>
      ${rkCarregando ? '<p class="sub-card">Carregando…</p>' : ''}
      ${lista.length ? `<ol class="rk-lista">${lista.map((l, i) => `
        <li class="${l.uid === eu ? 'eu' : ''}">
          <span class="rk-pos">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
          <span class="rk-nome"><strong>${esc(l.apelido || '?')}</strong><small>${esc(l.icone || '')} Nível ${l.nivel || 0} · ${esc(l.titulo || '')}${l.dificuldade && l.dificuldade !== 'normal' ? ` · ${esc(l.dificuldade)}` : ''}</small></span>
          <span class="rk-pontos">${fmt(l.pontos || 0)}</span>
        </li>`).join('')}</ol>` : !rkCarregando && !rkErro ? '<p class="sub-card">Ninguém no ranking ainda. Seja o primeiro!</p>' : ''}
      ${lista.length && minhaPos < 0 ? `<p class="sub-card">Você ainda não está entre os ${RK_LIMITE} primeiros. Seu patrimônio: <strong>${fmt(patrimonio())}</strong>.</p>` : ''}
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
  const conta = $('rk-conta');
  if (conta) conta.onclick = () => $('rk-opcoes').classList.toggle('oculto');
  const apagar = $('rk-apagar');
  if (apagar) apagar.onclick = () => {
    $('rk-opcoes').innerHTML = `<p class="confirmar">Apagar sua conta e tirar você do ranking? Isso não mexe no seu jogo salvo.</p>
      <div class="acoes"><button class="btn btn-perigo" id="rk-sim">Sim, apagar</button><button class="btn" id="rk-nao">Cancelar</button></div>`;
    $('rk-nao').onclick = () => abrirRanking(voltar);
    acao('rk-sim', async () => { await apagarMeusDados(true); rkLista = null; toast('Conta apagada e removida do ranking.', '🗑️'); });
  };
  if (logado() && rk.apelido && !rkLista && !rkCarregando && !rkErro) {
    rkCarregando = true;
    carregarRanking().catch(e => { rkErro = erroFirebase(e); }).finally(() => { rkCarregando = false; if ($('rk-fechar')) abrirRanking(voltar); });
  }
}
async function carregarRanking() { rkLista = await lerRanking(); }

// ---------- volta do link do email ----------
async function verificarLinkLogin() {
  const q = new URLSearchParams(location.search);
  if (q.get('mode') !== 'signIn' || !q.get('oobCode') || !rankingAtivo()) return;
  history.replaceState(null, '', location.pathname);   // tira o código da barra de endereço
  const codigo = q.get('oobCode');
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
if (document.readyState === 'complete') verificarLinkLogin();
else window.addEventListener('load', verificarLinkLogin, { once: true });
