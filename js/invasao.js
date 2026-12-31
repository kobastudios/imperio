// =============================================================
//  INVASÕES (PvP) — entre jogadores do ranking que toparem.
//  Você invade a empresa de outro jogador para levar parte do
//  caixa; se o dono estiver jogando na hora, sai na mão com você.
//  Defesas (câmeras, alarme, cofre, segurança...) dificultam.
//  Usa o mesmo login do ranking; as regras do Firestore limitam
//  quanto dá para levar e quantas vezes (1 invasão a cada 6 h).
// =============================================================

const PVP = {
  nivel: 10,
  intervaloH: 6,              // horas entre uma invasão e outra (o servidor confere)
  protecaoH: 24,              // quem foi roubado fica protegido por 24 h
  online: 150,                // segundos: "visto há pouco" = dono na loja
  pulso: 90,                  // segundos entre atualizações do seu perfil enquanto joga
  planos: {
    discreto: { nome: 'Discreto', icone: '🤫', parte: 0.5, zona: 1, desc: 'Leva metade do máximo, mais fácil de dar certo' },
    ousado: { nome: 'Ousado', icone: '😈', parte: 1, zona: 0.78, desc: 'Leva o máximo (20% do caixa, 10% se tiver cofre, até R$ 100 mil), mais difícil' },
  },
  multa: 0.05,                // pego no flagra: paga até 5% do seu caixa ao dono
  teto: 100000,               // v1.39.1: um saque leva no máximo R$ 100 mil (o servidor confere)
  repPego: 5,
};
const DEFESAS = [
  { id: 'cameras', icone: '📹', nome: 'Câmeras de segurança', preco: 3000, defesa: 15 },
  { id: 'cao', icone: '🐕', nome: 'Cão de guarda', preco: 1500, defesa: 10 },
  { id: 'porta', icone: '🚪', nome: 'Porta reforçada', preco: 10000, defesa: 15 },
  { id: 'alarme', icone: '🚨', nome: 'Alarme monitorado', preco: 6000, defesa: 20 },
  { id: 'cofre', icone: '🔐', nome: 'Cofre', preco: 25000, defesa: 0, desc: 'Ladrão leva no máximo 10% do caixa (em vez de 20%)' },
];

// v1.39: equipe de ataque, treinada em 3 níveis. Ninja = furtiva (invasões com o dono fora);
// militar = força (brigas com o dono na loja) e ainda soma defesa. Trocar de equipe recomeça do nível 0.
const EQUIPES_ATAQUE = {
  ninja: { icone: '🥷', nome: 'Equipe ninja', desc: 'Furtiva: invasões com o dono fora da loja ficam mais fáceis, e se der errado você foge pagando menos' },
  militar: { icone: '🪖', nome: 'Equipe militar', desc: 'Força bruta: ganha as brigas com o dono na loja mais fácil e ainda reforça a sua defesa (+8 por nível)' },
};
const TREINO_ATAQUE = [20000, 60000, 150000];   // preço de cada nível (antes da dificuldade)
const eqAtaque = () => pvp().equipe;
const custoTreino = nv => Math.round(custoDif(TREINO_ATAQUE[nv]) / 100) * 100;
// quanto a equipe ajuda numa invasão (zona: faixa verde maior; vel: marcador mais lento; fuga: multa menor)
function bonusAtaque(briga) {
  const e = eqAtaque();
  if (!e || !e.nivel) return { zona: 1, vel: 1, fuga: 1 };
  const especial = (e.tipo === 'ninja') !== briga;   // ninja brilha sem o dono; militar, na briga
  return { zona: 1 + e.nivel * (especial ? 0.15 : 0.05), vel: especial ? 1 - e.nivel * 0.05 : 1, fuga: e.tipo === 'ninja' ? 1 - e.nivel * 0.15 : 1 };
}

function garantirEstadoPvp() {
  const p = estado.pvp && typeof estado.pvp === 'object' ? estado.pvp : {};
  p.ativo = !!p.ativo;
  p.defesas = p.defesas && typeof p.defesas === 'object' ? p.defesas : {};
  p.historico = Array.isArray(p.historico) ? p.historico.slice(-12) : [];
  p.ultimoRoubo = +p.ultimoRoubo || 0;
  p.ultimaIndenizacao = +p.ultimaIndenizacao || 0;
  p.saqueados = p.saqueados && typeof p.saqueados === 'object' ? p.saqueados : {};   // v1.39.1: { uid: dia } — 1 saque por colega por dia
  if (typeof diaUTC === 'function') { const hojeS = diaUTC(); Object.keys(p.saqueados).forEach(k => { if (p.saqueados[k] !== hojeS) delete p.saqueados[k]; }); }
  p.equipe = p.equipe && EQUIPES_ATAQUE[p.equipe.tipo] ? { tipo: p.equipe.tipo, nivel: Math.max(0, Math.min(3, p.equipe.nivel | 0)) } : null;
  estado.pvp = p;
}
const pvp = () => estado.pvp;
const pvpLiberado = () => temVantagem(PVP.nivel);
const temDefesa = id => !!(estado.pvp && pvp().defesas[id]);
// segurança contratado(a) na equipe também protege (+30)
const minhaDefesa = () => Math.min(100, DEFESAS.reduce((s, d) => s + (temDefesa(d.id) ? d.defesa : 0), 0) + (estado.gestao && ges().seguranca ? 30 : 0)
  + (estado.pvp && pvp().equipe && pvp().equipe.tipo === 'militar' ? pvp().equipe.nivel * 8 : 0));
const rotuloDefesa = d => d >= 60 ? '🛡️ alta' : d >= 30 ? '🛡️ média' : d > 0 ? '🛡️ baixa' : '🔓 nenhuma';
const caixaPublico = () => Math.max(0, Math.round(estado.dinheiro / 100) * 100);

// ---------- Firestore (REST) ----------
const nomeDoc = caminho => `projects/${FIREBASE.projectId}/databases/(default)/documents/${caminho}`;
const tsCampo = ms => ({ timestampValue: new Date(ms).toISOString() });
const agoraServidor = campos => campos.map(f => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' }));
async function commitar(writes) {
  return chamar(`${URL_DOCS()}:commit`, { writes }, { headers: { Authorization: `Bearer ${await tokenValido()}` } });
}
function lerCampos(doc) {
  const o = { id: doc.name.split('/').pop() }, f = doc.fields || {};
  Object.keys(f).forEach(k => {
    const v = f[k];
    o[k] = v.stringValue ?? v.booleanValue ?? (v.integerValue !== undefined ? +v.integerValue
      : v.doubleValue !== undefined ? v.doubleValue : v.timestampValue ? Date.parse(v.timestampValue) : undefined);
  });
  return o;
}
function camposPerfil() {
  return {
    apelido: { stringValue: rk.apelido }, nivel: { integerValue: String(estado.metas.nivel) },
    caixa: { doubleValue: caixaPublico() }, defesa: { integerValue: String(minhaDefesa()) }, cofre: { booleanValue: temDefesa('cofre') },
  };
}
// cria (ou recria) o perfil: a primeira invasão só fica liberada 6 h depois de entrar
async function criarPerfil() {
  await commitar([{
    update: { name: nomeDoc(`pvp/${rk.uid}`), fields: { ...camposPerfil(), protegidoAte: tsCampo(Date.now() + 12 * 3600e3) } },
    updateTransforms: agoraServidor(['vistoEm', 'ultimaInvasao', 'atualizado']),
  }]);
}
async function pulsoPerfil(extra = {}) {
  const fields = { ...camposPerfil(), ...extra };
  await commitar([{
    update: { name: nomeDoc(`pvp/${rk.uid}`), fields },
    updateMask: { fieldPaths: Object.keys(fields) },
    updateTransforms: agoraServidor(['vistoEm', 'atualizado']),
    currentDocument: { exists: true },
  }]);
}
async function apagarPerfil() {
  if (!logado()) return;
  await fetch(`${URL_DOCS()}/pvp/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${await tokenValido()}` } });
}
async function lerPerfil(uid) {
  const r = await fetch(`${URL_DOCS()}/pvp/${uid}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status);
  return lerCampos(await r.json());
}
async function lerAlvos() {
  const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: {
    from: [{ collectionId: 'pvp' }], orderBy: [{ field: { fieldPath: 'caixa' }, direction: 'DESCENDING' }], limit: 40,
  } });
  return linhas.filter(l => l.document).map(l => lerCampos(l.document)).filter(a => a.id !== rk.uid);
}
async function lerMinhasInvasoes() {
  const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: {
    from: [{ collectionId: 'invasoes' }], limit: 30,
    where: { fieldFilter: { field: { fieldPath: 'para' }, op: 'EQUAL', value: { stringValue: rk.uid } } },
  } }, { headers: { Authorization: `Bearer ${await tokenValido()}` } });
  return linhas.filter(l => l.document).map(l => lerCampos(l.document)).sort((a, b) => a.criado - b.criado);
}

// ---------- estado da tela ----------
let pvpAlvos = null, pvpPerfil = null, pvpErro = '', pvpCarregando = false, pvpPlano = 'discreto';
const podeUsarPvp = () => rankingAtivo() && logado() && !!rk.apelido;
const proximaInvasao = () => pvpPerfil && pvpPerfil.ultimaInvasao ? pvpPerfil.ultimaInvasao + PVP.intervaloH * 3600e3 : 0;
const alvoOnline = a => a.vistoEm && Date.now() - a.vistoEm < PVP.online * 1000;
const protegido = a => a.protegidoAte && a.protegidoAte > Date.now();
const maximoDe = a => Math.min(PVP.teto, Math.floor((a.caixa || 0) * (a.cofre ? 0.1 : 0.2) * 0.99));
const jaSaqueeiHoje = uid => pvp().saqueados[uid] === diaUTC();
const erroDePrecondicao = e => /ALREADY_EXISTS|FAILED_PRECONDITION|409/.test(String(e && e.message));
const horas = ms => { const m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`; };
function erroPvp(e) {
  const c = String((e && e.message) || e);
  if (/ALREADY_EXISTS|FAILED_PRECONDITION|409/.test(c)) return 'Você já tentou saquear essa pessoa hoje. Cada colega só pode ser saqueado 1 vez por dia.';
  if (/PERMISSION_DENIED|403/.test(c)) return 'O servidor recusou. Ou o alvo mudou (atualize a lista), ou ainda não deu 6 horas da sua última invasão, ou as invasões ainda não foram ligadas no servidor.';
  return erroFirebase(e);
}

async function carregarPvp() {
  pvpCarregando = true;
  try {
    [pvpPerfil, pvpAlvos] = await Promise.all([lerPerfil(rk.uid), lerAlvos()]);
    pvpAlvos = semBloqueados(pvpAlvos, 'id');
    if (pvp().ativo && !pvpPerfil) { await criarPerfil(); pvpPerfil = await lerPerfil(rk.uid); }
    pvpErro = '';
  } catch (e) { pvpErro = erroPvp(e); }
  pvpCarregando = false;
}
async function alternarPvp(ligar) {
  pvpErro = '';
  try {
    if (ligar) { await criarPerfil(); pvp().ativo = true; evento('join_group', { group_id: 'invasoes' }); toast('Você entrou nas invasões! Cuide das defesas.', '🦹'); }
    else { await apagarPerfil(); pvp().ativo = false; pvpPerfil = null; toast('Você saiu das invasões. Ninguém mais te vê na lista.', '🏳️'); }
    salvar();
    await carregarPvp();
  } catch (e) { pvpErro = erroPvp(e); }
  abrirImperio();
}
function comprarDefesa(id) {
  const d = DEFESAS.find(x => x.id === id);
  if (!d || temDefesa(id) || estado.dinheiro < d.preco) return;
  estado.dinheiro -= d.preco;
  pvp().defesas[id] = true;
  registrar(`${d.icone} Defesa instalada: ${d.nome}.`);
  toast(`Defesa instalada: ${d.nome}!`, d.icone);
  salvar(); render(); abrirImperio();
  if (pvp().ativo && podeUsarPvp()) pulsoPerfil().catch(() => {});
}

function treinarEquipe(tipo) {
  const e = eqAtaque(), nv = e && e.tipo === tipo ? e.nivel : 0;
  if (!EQUIPES_ATAQUE[tipo] || nv >= 3) return;
  const custo = custoTreino(nv);
  if (estado.dinheiro < custo) return;
  estado.dinheiro -= custo;
  pvp().equipe = { tipo, nivel: nv + 1 };
  evento('equipe_ataque', { tipo, nivel: nv + 1 });
  const eq = EQUIPES_ATAQUE[tipo];
  registrar(`${eq.icone} ${eq.nome} treinada até o nível ${nv + 1}.`);
  toast(`${eq.nome} no nível ${nv + 1}!`, eq.icone);
  salvar(); render(); abrirImperio();
  if (pvp().ativo && podeUsarPvp()) pulsoPerfil().catch(() => {});
}
function htmlEquipeAtaque() {
  const e = eqAtaque();
  return `<div class="lista-ben">${Object.entries(EQUIPES_ATAQUE).map(([id, q]) => {
    const nv = e && e.tipo === id ? e.nivel : 0, outra = e && e.nivel && e.tipo !== id, custo = nv < 3 ? custoTreino(nv) : 0;
    return `<div class="ben-card ${nv ? 'ativo' : ''}"><span class="ben-icone">${q.icone}</span>
      <div class="ben-info"><strong>${q.nome}${nv ? ` · nível ${nv}/3` : ''}</strong><small>${q.desc}.${outra ? ' Treinar esta dispensa a equipe atual.' : ''}</small></div>
      ${nv >= 3 ? '<span class="org-ok">✓ Elite</span>' : `<button class="btn-mini" data-pvp-treinar="${id}" ${estado.dinheiro < custo ? 'disabled' : ''}>${nv ? 'Treinar' : 'Contratar'} ${fmt(custo)}</button>`}</div>`;
  }).join('')}</div>`;
}

// ---------- aba do painel Império ----------
function htmlInvasoes() {
  if (!pvpLiberado()) return `<div class="aviso">🔒 Libera no nível ${PVP.nivel} da carreira. Você está no nível ${estado.metas.nivel}.</div>
    <p class="sub-card">Invada a empresa de outros jogadores para levar parte do caixa, e proteja a sua com câmeras, alarme, cofre e segurança.</p>`;
  if (!rankingAtivo()) return '<div class="aviso aviso-info">As invasões usam o ranking online, que ainda não está ligado.</div>';
  if (!podeUsarPvp()) return `<p class="sub-card">As invasões são entre jogadores do 🏆 Ranking. Entre no ranking (só precisa do email, sem senha) e volte aqui.</p>
    <div class="acoes"><button class="btn btn-primario" id="pvp-ranking">🏆 Entrar no ranking</button></div>`;
  const p = pvp(), def = minhaDefesa();
  const defesas = DEFESAS.map(d => `<div class="ben-card ${temDefesa(d.id) ? 'ativo' : ''}"><span class="ben-icone">${d.icone}</span>
      <div class="ben-info"><strong>${d.nome}</strong><small>${d.desc || `+${d.defesa} de defesa`}</small></div>
      ${temDefesa(d.id) ? '<span class="org-ok">✓ Instalado</span>' : `<button class="btn-mini" data-pvp-defesa="${d.id}" ${estado.dinheiro < d.preco ? 'disabled' : ''}>${fmt(d.preco)}</button>`}</div>`).join('');
  const blocoDefesa = `
    <div class="org-card">
      <div class="org-topo"><strong>🛡️ Sua defesa</strong><span>${def}/100</span></div>
      <div class="sat-trilho"><div class="sat-${def >= 60 ? 'verde' : def >= 30 ? 'laranja' : 'vermelho'}" style="width:${def}%"></div></div>
      <small>Quanto mais defesa, mais difícil para quem tenta te invadir. ${estado.gestao && ges().seguranca ? '💂 Seu segurança conta +30.' : '💂 Ter segurança na equipe conta +30.'} Se você estiver jogando na hora, ainda sai na mão com o ladrão. Depois de ser roubado, você fica ${PVP.protecaoH} h protegido.</small>
    </div>
    <div class="lista-ben">${defesas}</div>`;
  if (!p.ativo) return `
    <p class="sub-card">Topa o risco? Entrando, você aparece na lista para outros jogadores (apelido, nível, caixa e nível de defesa) e pode invadir quem também entrou. Dá para sair quando quiser.</p>
    <div class="acoes"><button class="btn btn-primario" id="pvp-entrar">🦹 Entrar nas invasões</button></div>
    ${pvpErro ? `<div class="aviso">⚠️ ${esc(pvpErro)}</div>` : ''}
    <h4>Defesas</h4>${blocoDefesa}
    <h4>⚔️ Equipe de ataque</h4>${htmlEquipeAtaque()}`;

  const prox = proximaInvasao(), espera = prox - Date.now();
  const alvos = (pvpAlvos || []).map(a => {
    const max = Math.floor(maximoDe(a) * PVP.planos[pvpPlano].parte), bloqueio = jaSaqueeiHoje(a.id) ? '✔️ já tentou hoje' : protegido(a) ? `🛡️ sob proteção por ${horas(a.protegidoAte - Date.now())}` : '';
    return `<li class="pvp-alvo">
      <span class="pvp-on ${alvoOnline(a) ? 'sim' : ''}" title="${alvoOnline(a) ? 'Jogando agora: o dono vai sair na mão com você' : 'Fora do jogo'}"></span>
      <span class="rk-nome"><strong>${esc(a.apelido || '?')}</strong><small>Nível ${a.nivel || 0} · caixa ≈${fmt(a.caixa || 0)} · ${rotuloDefesa(a.defesa || 0)}${a.cofre ? ' · 🔐 cofre' : ''}${alvoOnline(a) ? ' · 🥊 na loja agora' : ''}</small></span>
      <button class="btn-mini" data-visitar="${esc(a.id)}" data-apelido="${esc(a.apelido || '')}" title="Visitar o escritório">👀</button>
      ${bloqueio ? `<small class="pvp-bloq">${bloqueio}</small>`
        : `<button class="btn-mini" data-pvp-invadir="${esc(a.id)}" ${espera > 0 ? 'disabled' : ''}>🦹 Levar até ${fmt(max)}</button>`}
    </li>`;
  }).join('');
  const hist = p.historico.slice().reverse().map(h => `<li>${h.icone} ${esc(h.texto)}${h.uid && !h.revidou ? ` <button class="btn-mini" data-pvp-revidar="${esc(h.uid)}" ${espera > 0 || jaSaqueeiHoje(h.uid) ? 'disabled' : ''} title="Invadir de volta quem te roubou">⚔️ Revidar</button>` : ''}</li>`).join('');
  return `
    ${pvpErro ? `<div class="aviso">⚠️ ${esc(pvpErro)}</div>` : ''}
    <div class="org-card">
      <div class="org-topo"><strong>🦹 Invadir</strong><span>${espera > 0 ? `próxima em ${horas(espera)}` : 'pronto para invadir'}</span></div>
      <div class="org-acoes">${Object.entries(PVP.planos).map(([id, pl]) => `<button class="btn-mini ${pvpPlano === id ? 'ativo' : ''}" data-pvp-plano="${id}" title="${pl.desc}">${pl.icone} ${pl.nome}</button>`).join('')}
        <small>${PVP.planos[pvpPlano].desc}. Uma invasão a cada ${PVP.intervaloH} h. Pego no flagra: paga até ${Math.round(PVP.multa * 100)}% do seu caixa ao dono e perde ${PVP.repPego} de reputação.</small></div>
    </div>
    ${pvpCarregando ? '<p class="sub-card">Carregando…</p>' : ''}
    ${alvos ? `<ul class="rk-lista pvp-lista">${alvos}</ul>` : !pvpCarregando ? '<p class="sub-card">Ninguém mais entrou nas invasões ainda. Chame os amigos!</p>' : ''}
    <div class="acoes"><button class="btn" id="pvp-atualizar">🔄 Atualizar lista</button></div>
    ${hist ? `<h4>Últimos acontecimentos</h4><ul class="pvp-hist">${hist}</ul>` : ''}
    <h4>⚔️ Equipe de ataque</h4>${htmlEquipeAtaque()}
    <h4>Defesas</h4>${blocoDefesa}
    <div class="acoes"><button class="btn btn-perigo" id="pvp-sair">🏳️ Sair das invasões</button></div>`;
}
function ligarInvasoes() {
  const q = (sel, fn) => ui.overlay.querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
  q('[data-pvp-defesa]', b => comprarDefesa(b.dataset.pvpDefesa));
  q('[data-pvp-treinar]', b => treinarEquipe(b.dataset.pvpTreinar));
  q('[data-visitar]', b => visitar(b.dataset.visitar, b.dataset.apelido));
  q('[data-pvp-revidar]', async b => {
    b.disabled = true;
    try {
      const a = await lerPerfil(b.dataset.pvpRevidar);
      if (!a) { toast('Essa pessoa saiu das invasões. Não dá para revidar.', '🏳️'); return; }
      if (protegido(a)) { toast(`${a.apelido} está sob proteção por ${horas(a.protegidoAte - Date.now())}.`, '🛡️'); return; }
      prepararInvasao(a, true);
    } catch (e) { pvpErro = erroPvp(e); abrirImperio('pvp'); }
  });
  q('[data-pvp-plano]', b => { pvpPlano = b.dataset.pvpPlano; abrirImperio(); });
  q('[data-pvp-invadir]', b => { const a = (pvpAlvos || []).find(x => x.id === b.dataset.pvpInvadir); if (a) prepararInvasao(a); });
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = () => { b.disabled = true; fn(); }; };
  on('pvp-ranking', () => abrirRanking(() => abrirImperio('pvp')));
  on('pvp-entrar', () => alternarPvp(true));
  on('pvp-sair', () => alternarPvp(false));
  on('pvp-atualizar', async () => { await carregarPvp(); abrirImperio(); });
  if (podeUsarPvp() && pvpLiberado() && !pvpAlvos && !pvpCarregando && !pvpErro) carregarPvp().then(() => { if (abaImperio === 'pvp' && $('fechar-imp')) abrirImperio(); });
}

// ---------- a invasão: minigame de 3 rodadas ----------
// Um marcador corre na barra; toque em "Agora!" quando ele estiver na faixa verde.
// A faixa encolhe com a defesa do alvo; com o dono na loja, vira briga (mais rápida).
let jogoInv = null;
function prepararInvasao(alvo, revide) {
  if (jaSaqueeiHoje(alvo.id)) { toast(`Você já tentou saquear ${alvo.apelido} hoje. Volte amanhã!`, '⏳'); return; }
  const briga = alvoOnline(alvo), plano = PVP.planos[pvpPlano], bon = bonusAtaque(briga);
  const zona = Math.min(0.5, Math.max(0.09, (0.3 - (alvo.defesa || 0) * 0.0017) * plano.zona - (briga ? 0.04 : 0)) * bon.zona);
  const etapas = briga
    ? ['🥊 O dono te viu! Desvie do primeiro soco', '🥊 Acerte um gancho', '🏃 Pegue o dinheiro e corra']
    : ['📹 Passe pelas câmeras sem ser visto', '🚨 Desligue o alarme', '🔓 Abra o caixa'];
  jogoInv = { alvo, briga, plano: pvpPlano, zona, vel: ((briga ? 1.45 : 1.1) + (alvo.defesa || 0) * 0.006) * bon.vel, etapas, revide: !!revide, rodada: 0, acertos: 0, pos: 0, dir: 1, centro: 0.5, rodando: false, raf: 0 };
  desenharInvasao();
}
function desenharInvasao(msg) {
  const j = jogoInv, a = j.alvo;
  abrirOverlay(`
    <div class="card card-invasao">
      <h2>${j.briga ? '🥊 Saindo na mão!' : '🦹 Invasão'}</h2>
      <p class="sub-card">Alvo: <strong>${esc(a.apelido)}</strong> · ${rotuloDefesa(a.defesa || 0)}${j.briga ? ' · <b>o dono está na loja!</b>' : ''}</p>
      ${eqAtaque() && eqAtaque().nivel ? `<p class="rk-letra">${EQUIPES_ATAQUE[eqAtaque().tipo].icone} ${EQUIPES_ATAQUE[eqAtaque().tipo].nome} (nível ${eqAtaque().nivel}) está com você${j.revide ? '. ⚔️ É revide!' : ''}</p>` : j.revide ? '<p class="rk-letra">⚔️ É revide!</p>' : ''}
      <div class="inv-placar">${j.etapas.map((e, i) => `<span class="${i < j.rodada ? (j.res && j.res[i] ? 'ok' : 'erro') : i === j.rodada ? 'atual' : ''}">${i + 1}</span>`).join('')}</div>
      ${j.rodada < 3 ? `<p class="inv-etapa">${j.etapas[j.rodada]}</p>
        <div class="inv-barra" id="inv-barra"><div class="inv-zona" style="left:${(j.centro - j.zona / 2) * 100}%;width:${j.zona * 100}%"></div><div class="inv-marca" id="inv-marca"></div></div>
        <div class="acoes"><button class="btn btn-primario btn-grande" id="inv-agora">${j.rodando ? 'Agora!' : 'Começar'}</button></div>
        ${msg ? `<p class="inv-msg">${msg}</p>` : '<p class="sub-card">Toque em <b>Agora!</b> (ou espaço) quando o marcador estiver na faixa verde. Precisa acertar 2 de 3.</p>'}`
      : `<p class="inv-msg">${msg || ''}</p><div class="acoes"><button class="btn" disabled>Enviando…</button></div>`}
    </div>`);
  const b = $('inv-agora');
  if (b) b.onclick = toqueInvasao;
}
function toqueInvasao() {
  const j = jogoInv;
  if (!j) return;
  if (!j.rodando) {   // começa a rodada: sorteia onde fica a faixa
    if (!pvp().emAndamento) {   // fechar o jogo no meio conta como "pego no flagra"
      const a = j.alvo;
      pvp().emAndamento = { alvo: { id: a.id, apelido: a.apelido, caixa: a.caixa, cofre: !!a.cofre, defesa: a.defesa || 0 }, briga: j.briga, plano: j.plano };
      salvar();
    }
    j.centro = j.zona / 2 + 0.05 + Math.random() * (0.9 - j.zona);
    j.pos = 0; j.dir = 1; j.rodando = true;
    desenharInvasao();
    let t0 = performance.now();
    const passo = t => {
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
      j.pos += j.dir * j.vel * dt;
      if (j.pos >= 1) { j.pos = 1; j.dir = -1; } else if (j.pos <= 0) { j.pos = 0; j.dir = 1; }
      const m = $('inv-marca');
      if (!m) return;
      m.style.left = `${j.pos * 100}%`;
      j.raf = requestAnimationFrame(passo);
    };
    j.raf = requestAnimationFrame(passo);
    return;
  }
  cancelAnimationFrame(j.raf);
  j.rodando = false;
  const ok = Math.abs(j.pos - j.centro) <= j.zona / 2;
  (j.res = j.res || []).push(ok);
  if (ok) j.acertos++;
  j.rodada++;
  som(ok ? 'caixa' : 'bravo');
  const fim = j.acertos >= 2 || j.rodada - j.acertos >= 2;
  if (fim) { j.rodada = 3; desenharInvasao(j.acertos >= 2 ? '✅ Deu certo!' : '❌ Deu ruim...'); concluirInvasao(j.acertos >= 2); }
  else desenharInvasao(ok ? '✅ Boa!' : '❌ Quase!');
}
document.addEventListener('keydown', e => {
  if (jogoInv && e.code === 'Space' && $('inv-agora')) { e.preventDefault(); e.stopPropagation(); toqueInvasao(); }
}, true);

async function concluirInvasao(sucesso) {
  const j = jogoInv, a = j.alvo, plano = PVP.planos[j.plano];
  const valor = sucesso ? Math.floor(maximoDe(a) * plano.parte)
    : Math.floor(Math.min(Math.floor(caixaPublico() * PVP.multa), Math.round((a.caixa || 0) * 0.02) + 5000) * bonusAtaque(j.briga).fuga);
  const invId = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  try {
    await commitar([
      { update: { name: nomeDoc(`pvp/${rk.uid}`), fields: { caixa: { doubleValue: caixaPublico() } } },
        updateMask: { fieldPaths: ['caixa'] }, updateTransforms: agoraServidor(['ultimaInvasao', 'vistoEm', 'atualizado']), currentDocument: { exists: true } },
      { update: { name: nomeDoc(`invasoes/${invId}`), fields: {
          de: { stringValue: rk.uid }, apelidoDe: { stringValue: rk.apelido }, para: { stringValue: a.id },
          resultado: { stringValue: sucesso ? 'roubou' : 'pego' }, valor: { doubleValue: valor }, briga: { booleanValue: j.briga } } },
        updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false } },
      // v1.39.1: marca do dia — o servidor só aceita 1 tentativa de saque por colega por dia
      { update: { name: nomeDoc(`marcas/saque_${rk.uid}_${a.id}_${diaUTC()}`), fields: {
          de: { stringValue: rk.uid }, para: { stringValue: a.id }, tipo: { stringValue: 'saque' } } },
        updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false } },
    ]);
  } catch (e) {
    jogoInv = null;
    if (erroDePrecondicao(e)) pvp().saqueados[a.id] = diaUTC();   // já tinha tentado hoje
    if (/PERMISSION_DENIED|403/.test(String(e && e.message)) || erroDePrecondicao(e)) delete pvp().emAndamento;   // recusado: não aconteceu
    salvar();
    pvpErro = erroPvp(e);
    if (j.retomada) return;
    abrirImperio('pvp');
    return;
  }
  pvp().saqueados[a.id] = diaUTC();
  evento('invasao', { resultado: sucesso ? 'roubou' : 'pego', briga: j.briga, revide: !!j.revide, equipe: eqAtaque() ? eqAtaque().tipo : 'nenhuma' });
  delete pvp().emAndamento;
  pvp().historico.forEach(h => { if (h.uid === a.id) h.revidou = true; });   // v1.39: já foi à forra
  if (sucesso) {
    estado.dinheiro += valor;
    stat('invasoes');
    anotarPvp(j.briga ? '🥊' : '🦹', `Você ${j.briga ? 'saiu na mão com' : 'invadiu'} ${a.apelido} e levou ${fmt(valor)}`);
    registrar(`🦹 Invasão na empresa de ${a.apelido}: +${fmt(valor)}.`);
    confete(70, 1500);
  } else {
    estado.dinheiro -= valor;
    mudarRep(-PVP.repPego);
    anotarPvp('🚔', `Pego no flagra na empresa de ${a.apelido}: pagou ${fmt(valor)} e −${PVP.repPego} de reputação`);
    registrar(`🚔 Pego invadindo a empresa de ${a.apelido}: −${fmt(valor)}.`);
  }
  salvar(); render();
  jogoInv = null;
  if (j.retomada) { toast(`Você largou a invasão na empresa de ${a.apelido} no meio: foi pego e pagou ${fmt(valor)}`, '🚔'); return; }
  await carregarPvp();
  abrirOverlay(`
    <div class="card card-invasao">
      <h2>${sucesso ? (j.briga ? '🥊 Venceu a briga!' : '💰 Invasão bem-sucedida!') : '🚔 Pego no flagra!'}</h2>
      <p class="sub-card">${sucesso ? `Você levou <strong>${fmt(valor)}</strong> do caixa de ${esc(a.apelido)}.` : `${j.briga ? `${esc(a.apelido)} te botou para correr` : 'O alarme disparou'} e você pagou <strong>${fmt(valor)}</strong> de indenização (−${PVP.repPego} de reputação).`}</p>
      <p class="rk-letra">${esc(a.apelido)} vai ficar sabendo na próxima vez que abrir o jogo. Próxima invasão em ${PVP.intervaloH} h.</p>
      <div class="acoes"><button class="btn btn-primario" id="inv-ok">Voltar</button></div>
    </div>`);
  $('inv-ok').onclick = () => abrirImperio('pvp');
}
function anotarPvp(icone, texto, uid) {
  pvp().historico.push({ icone, texto, dia: estado.dia, ...(uid ? { uid } : {}) });
  pvp().historico = pvp().historico.slice(-12);
}

// ---------- quem foi invadido: aplica ao abrir o jogo e a cada pulso ----------
let processandoPvp = false;
async function processarInvasoesSofridas() {
  if (processandoPvp || !pvp().ativo || !podeUsarPvp() || !emJogo()) return;
  processandoPvp = true;
  try {
    const lista = await lerMinhasInvasoes();
    if (!lista.length) return;
    const linhas = [];
    let protegerAte = 0;
    for (const inv of lista) {
      const quem = nomeSeguro(inv.apelidoDe, 'Alguém');
      if (inv.resultado === 'roubou') {
        if (Date.now() - pvp().ultimoRoubo < PVP.protecaoH * 3600e3) { linhas.push(['🛡️', `${quem} tentou de novo, mas o seguro cobriu (você estava protegido)`]); continue; }
        const perda = Math.round(Math.min(inv.valor || 0, Math.max(0, estado.dinheiro) * (temDefesa('cofre') ? 0.1 : 0.2)));
        estado.dinheiro -= perda;
        pvp().ultimoRoubo = Date.now();
        protegerAte = Date.now() + PVP.protecaoH * 3600e3;
        linhas.push([inv.briga ? '🥊' : '🦹', inv.briga ? `${quem} entrou na loja, você saiu na mão e perdeu: levou ${fmt(perda)}` : `${quem} invadiu sua empresa e levou ${fmt(perda)}`, inv.de]);
      } else if (inv.resultado === 'pego') {
        if (Date.now() - pvp().ultimaIndenizacao < 24 * 3600e3) { linhas.push(['🚔', `${quem} foi pego tentando te invadir`]); continue; }
        const ganho = Math.round(inv.valor || 0);
        estado.dinheiro += ganho;
        pvp().ultimaIndenizacao = Date.now();
        linhas.push([inv.briga ? '🥊' : '🚔', inv.briga ? `${quem} tentou te roubar, mas você saiu na mão e botou para correr! Indenização: +${fmt(ganho)}` : `${quem} foi pego pelas suas defesas! Indenização: +${fmt(ganho)}`]);
      }
    }
    linhas.forEach(([ic, t, uid]) => { anotarPvp(ic, t, uid); registrar(`${ic} ${t}.`); });
    salvar(); render();
    // apaga as invasões já vistas e, se foi roubado, liga a proteção de 24 h
    const token = await tokenValido();
    await Promise.all(lista.map(inv => fetch(`${URL_DOCS()}/invasoes/${inv.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {})));
    if (protegerAte) await pulsoPerfil({ protegidoAte: tsCampo(protegerAte) }).catch(() => {});
    mostrarInvasoesSofridas(linhas);
  } catch (e) { /* sem internet ou regras ainda não publicadas: tenta no próximo pulso */ }
  finally { processandoPvp = false; }
}
function mostrarInvasoesSofridas(linhas) {
  if (!linhas.length) return;
  if (ocupado()) { linhas.forEach(([ic, t]) => toast(t, ic)); return; }
  abrirOverlay(`
    <div class="card card-invasao">
      <h2>🦹 Movimento suspeito na empresa</h2>
      <ul class="pvp-hist">${linhas.map(([ic, t]) => `<li>${ic} ${esc(t)}</li>`).join('')}</ul>
      <p class="rk-letra">Reforce as defesas em 🌎 Império › 🦹 Invasões. ${pvp().ultimoRoubo && Date.now() - pvp().ultimoRoubo < PVP.protecaoH * 3600e3 ? flex(`Você está protegido(a) pelas próximas ${PVP.protecaoH} h.`) : ''}</p>
      <div class="acoes"><button class="btn btn-primario" id="inv-visto">Entendi</button></div>
    </div>`, 'fechavel');
  $('inv-visto').onclick = fecharOverlay;
}

// pulso: enquanto você joga com a aba aberta, avisa que está "na loja" (para as brigas) e confere invasões
setInterval(() => {
  if (document.visibilityState !== 'visible' || !estado || !estado.pvp || !pvp().ativo || !podeUsarPvp() || !emJogo()) return;
  pulsoPerfil().catch(() => {});
  processarInvasoesSofridas();
}, PVP.pulso * 1000);
// invasão largada no meio (fechou o jogo): conta como pego no flagra
function retomarInvasaoLargada() {
  const e = pvp().emAndamento;
  if (!e || jogoInv || !podeUsarPvp()) return;
  jogoInv = { alvo: e.alvo, briga: !!e.briga, plano: PVP.planos[e.plano] ? e.plano : 'discreto', retomada: true };
  concluirInvasao(false);
}
setInterval(() => {
  if (!estado || !estado.pvp || !emJogo() || !podeUsarPvp()) return;
  retomarInvasaoLargada();
}, 20000);
window.addEventListener('load', () => setTimeout(() => {
  if (estado && estado.pvp && pvp().ativo && podeUsarPvp() && emJogo()) { pulsoPerfil().catch(() => {}); processarInvasoesSofridas(); }
}, 8000));

// o game.js já montou o estado antes deste arquivo carregar
if (typeof estado !== "undefined" && estado) garantirEstadoPvp();
