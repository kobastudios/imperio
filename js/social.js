// =============================================================
//  SOCIAL (v1.75): ranking em abas (Amigos, Meu ramo, Liga,
//  Curtidos, Recordes), liga semanal com ⚡ pontos da semana,
//  código de amigo + convite por WhatsApp, ❤️ curtidas nos
//  escritórios e 🤡 pegadinhas leves entre amigos (no lugar das
//  invasões). A liga é justa para quem começou agora: os pontos
//  medem quanto você jogou e cumpriu na semana, não o tamanho do império.
// =============================================================

const LIGAS = [
  { nome: 'Bronze', icone: '🥉', premio: 10 },
  { nome: 'Prata', icone: '🥈', premio: 20 },
  { nome: 'Ouro', icone: '🥇', premio: 35 },
  { nome: 'Diamante', icone: '💠', premio: 60 },
  { nome: 'Lenda', icone: '👑', premio: 100 },
];
const LIGA_CFG = {
  entrar: 20,                    // ⚡ por dia (real) em que você joga
  porDiaJogo: 2, tetoDiasJogo: 40,   // ⚡ por dia de jogo que passa (até 40 por dia real)
  porMeta: 10, tetoMetas: 40,    // ⚡ por meta da semana cumprida (até 40 por dia real)
  tetoDia: 100, tetoSemana: 700,
  sobe: 0.2, desce: 0.2,         // 20% de cima sobem, 20% de baixo descem
  multPodio: [3, 2, 1],          // 1º, 2º e 3º da liga ganham 💎 = prêmio da liga × isso
};
const PEGADINHAS = [
  { id: 'cartaz', icone: '📌', nome: 'Cartaz na porta', desc: 'Cola um "aqui do lado é melhor!" na porta do amigo. Ele perde um pouco de reputação, você ganha.',
    receber: () => { mudarRep(-1); addMod({ id: 'peca_cartaz', tipo: 'procura', valor: -0.05, dias: 2, rotulo: 'Cartaz do vizinho', icone: '📌' }); return 'colou um cartaz "aqui do lado é melhor!" na sua porta. −1 de reputação e −5% de clientes por 2 dias.'; },
    enviar: () => { mudarRep(1); return '+1 de reputação para você.'; } },
  { id: 'oferta', icone: '🏷️', nome: 'Oferta relâmpago', desc: 'Anuncia uma promoção bem na frente do escritório dele. Você atrai clientes, ele perde alguns.',
    receber: () => { addMod({ id: 'peca_oferta', tipo: 'procura', valor: -0.03, dias: 2, rotulo: 'Oferta do vizinho', icone: '🏷️' }); return 'fez uma oferta relâmpago bem na sua porta. −3% de clientes por 2 dias.'; },
    enviar: () => { addMod({ id: 'peca_minha_oferta', tipo: 'procura', valor: 0.05, dias: 2, rotulo: 'Oferta relâmpago', icone: '🏷️' }); return '+5% de clientes por 2 dias.'; } },
  { id: 'pizza', icone: '🍕', nome: '12 pizzas no nome dele', desc: 'Pede 12 pizzas e manda entregar no escritório do amigo, pagamento na entrega.',
    receber: () => { const v = E(60); pagar(v); estado.energia = Math.min(100, estado.energia + 5); return `mandou 12 pizzas no seu nome. Você pagou ${fmt(v)}, mas a equipe adorou (+5 de energia).`; },
    enviar: () => { mudarRep(1); return '+1 de reputação (todo mundo riu).'; } },
];
const PECAS_DIA = 3;

const semanaAtual = () => Math.floor((Date.now() - 345600000) / 604800000);   // semanas desde a segunda-feira 05/01/1970 (UTC)
const fimDaSemana = () => (semanaAtual() + 1) * 604800000 + 345600000;
const diaReal = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);   // horário de Brasília
const podeSocial = () => typeof rankingAtivo === 'function' && rankingAtivo() && logado() && !!rk.apelido;
const meuIcone = () => { const s = SEGMENTOS.find(x => x.id === ((typeof segMatriz === 'function' && segMatriz()) || estado.segmento)); return s ? s.icone : '🏁'; };

// ---------- estado (na conta: vale para todos os jogos) ----------
function garantirSocial() {
  const c = estado.conta;
  if (!c) return null;
  c.liga = c.liga || { semana: semanaAtual(), liga: 0, pts: 0, hoje: '', dias: 0, metas: 0, entrou: false };
  c.amigos = Array.isArray(c.amigos) ? c.amigos : [];
  c.curtiu = c.curtiu || {};
  c.pecas = c.pecas || { d: '', n: 0, quem: {} };
  if (c.aceitaPecas === undefined) c.aceitaPecas = false;
  return c;
}
const lg = () => garantirSocial().liga;

// ---------- ⚡ pontos da semana ----------
function ganharLiga(n) {
  const l = lg(), espaco = Math.min(LIGA_CFG.tetoSemana - l.pts, LIGA_CFG.tetoDia - (l.hojePts || 0));
  const g = Math.max(0, Math.min(n, espaco));
  if (!g) return 0;
  l.pts += g; l.hojePts = (l.hojePts || 0) + g; l.mudou = true;
  return g;
}
function verificarLiga() {
  if (!estado || !estado.conta || !emJogo() || !estado.negocio.aberto) return;
  const l = lg();
  if (l.semana !== semanaAtual()) virarSemana();
  const hoje = diaReal();
  if (l.hoje !== hoje) { l.hoje = hoje; l.hojePts = 0; l.dias = 0; l.metas = 0; ganharLiga(LIGA_CFG.entrar); }
  // dias de jogo e metas da semana: só conta o que subir (jogo novo começa do zero)
  const dia = Math.floor(estado.dia || 1), metas = (estado.stats && estado.stats.metasSemanais) || 0;
  if (l.ultDia == null || dia < l.ultDia) l.ultDia = dia;
  if (dia > l.ultDia) {
    const novos = dia - l.ultDia; l.ultDia = dia;
    const pode = Math.max(0, Math.floor((LIGA_CFG.tetoDiasJogo - l.dias * LIGA_CFG.porDiaJogo) / LIGA_CFG.porDiaJogo));
    const conta = Math.min(novos, pode); l.dias += conta; ganharLiga(conta * LIGA_CFG.porDiaJogo);
  }
  if (l.ultMetas == null || metas < l.ultMetas) l.ultMetas = metas;
  if (metas > l.ultMetas) {
    const novas = metas - l.ultMetas; l.ultMetas = metas;
    const pode = Math.max(0, Math.floor((LIGA_CFG.tetoMetas - l.metas * LIGA_CFG.porMeta) / LIGA_CFG.porMeta));
    const conta = Math.min(novas, pode); l.metas += conta;
    if (ganharLiga(conta * LIGA_CFG.porMeta)) toast(`⚡ +${conta * LIGA_CFG.porMeta} pontos da semana na liga`, '🏆');
  }
  if (l.mudou) { l.mudou = false; salvarConta(); enviarLiga(false).catch(() => {}); }
  if (l.pendente && podeSocial() && !ocupado()) resolverSemana().catch(() => {});
}
function virarSemana() {
  const l = lg();
  if (l.pts > 0) l.pendente = { semana: l.semana, liga: l.liga, pts: l.pts };
  l.semana = semanaAtual(); l.pts = 0; l.hojePts = 0; l.hoje = ''; l.dias = 0; l.metas = 0; l.enviado = null;
  salvarConta();
}
let resolvendoSemana = false;
async function resolverSemana() {
  const l = lg(), p = l.pendente;
  if (!p || resolvendoSemana) return;
  resolvendoSemana = true;
  try {
    const lista = (await lerLiga(p.semana)).filter(x => x.liga === p.liga).sort((a, b) => b.pontos - a.pontos);
    const n = lista.length, pos = lista.findIndex(x => x.uid === rk.uid) + 1;
    let nova = p.liga, mudou = 0, diam = 0;
    if (pos) {
      if (p.liga < LIGAS.length - 1 && pos <= Math.max(3, Math.ceil(n * LIGA_CFG.sobe))) { nova++; mudou = 1; }
      else if (p.liga > 0 && n >= 5 && pos > n - Math.floor(n * LIGA_CFG.desce)) { nova--; mudou = -1; }
      if (pos <= 3) diam = LIGAS[p.liga].premio * LIGA_CFG.multPodio[pos - 1];
      if (mudou > 0) diam += LIGAS[nova].premio;
    }
    l.liga = nova; delete l.pendente;
    if (diam) estado.conta.diamantes += diam;
    salvarConta();
    enviarLiga(true).catch(() => {});
    if (pos) mostrarResultadoLiga(p, pos, n, nova, mudou, diam);
  } finally { resolvendoSemana = false; }
}
function mostrarResultadoLiga(p, pos, n, nova, mudou, diam) {
  const medalha = pos <= 3 ? ['🥇', '🥈', '🥉'][pos - 1] : '🏅', L = LIGAS[nova];
  abrirOverlay(`
    <div class="card card-evento card-liga ${pos <= 3 ? 'sz-podio-' + pos : ''}">
      <div class="card-emoji evento-emoji">${mudou > 0 ? '⬆️' : mudou < 0 ? '⬇️' : medalha}</div>
      <h2>Fim da semana na liga ${LIGAS[p.liga].icone} ${LIGAS[p.liga].nome}</h2>
      <p>Você fez <b>⚡ ${p.pts}</b> e terminou em <b>${medalha} ${pos}º de ${n}</b>.</p>
      <p>${mudou > 0 ? `Subiu para a liga <b>${L.icone} ${L.nome}</b>!` : mudou < 0 ? `Caiu para a liga <b>${L.icone} ${L.nome}</b>. Semana que vem dá para voltar.` : `Continua na liga <b>${L.icone} ${L.nome}</b>.`}</p>
      ${diam ? `<p class="bd-valor">+<strong class="ok">${diam} 💎</strong></p>` : ''}
      <div class="acoes"><button class="btn btn-primario" id="lg-ok">Bora pra próxima</button></div>
    </div>`);
  if (mudou > 0 || pos <= 3) { som('festa'); if (typeof confete === 'function') confete(pos === 1 ? 150 : 80, 2200); }
  registrar(`🏆 Liga: ${pos}º de ${n} na ${LIGAS[p.liga].nome}${mudou > 0 ? `, subiu para ${L.nome}` : mudou < 0 ? `, caiu para ${L.nome}` : ''}${diam ? ` (+${diam} 💎)` : ''}.`);
  $('lg-ok').onclick = () => { fecharOverlay(); render(); };
}

// ---------- Firestore ----------
const valorFs = f => f ? (f.stringValue ?? (f.integerValue !== undefined ? +f.integerValue : f.doubleValue ?? f.booleanValue)) : undefined;
const docParaObj = d => { const o = { uid: d.name.split('/').pop() }; Object.entries(d.fields || {}).forEach(([k, v]) => { o[k] = valorFs(v); }); return o; };
async function consultar(colecao, extra) {
  const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: { from: [{ collectionId: colecao }], ...extra } });
  return linhas.filter(l => l.document).map(l => docParaObj(l.document));
}
async function lerVarios(caminhos) {
  if (!caminhos.length) return [];
  const r = await chamar(`${URL_DOCS()}:batchGet`, { documents: caminhos.map(nomeDoc) });
  return r.filter(x => x.found).map(x => docParaObj(x.found));
}
const igual = (campo, valor) => ({ where: { fieldFilter: { field: { fieldPath: campo }, op: 'EQUAL', value: typeof valor === 'number' ? { integerValue: String(valor) } : { stringValue: valor } } } });
const lerLiga = semana => consultar('liga', { ...igual('semana', semana), limit: 1000 });
let ligaEnviadaEm = 0;
async function enviarLiga(forcar) {
  if (!podeSocial()) return false;
  const l = lg();
  if (l.semana !== semanaAtual() || (!forcar && (Date.now() - ligaEnviadaEm < 120e3 || l.enviado === l.pts))) return false;
  ligaEnviadaEm = Date.now();
  const fields = {
    apelido: { stringValue: rk.apelido }, icone: { stringValue: meuIcone() }, liga: { integerValue: String(l.liga) },
    semana: { integerValue: String(l.semana) }, pontos: { integerValue: String(l.pts) },
    nivel: { integerValue: String(estado.metas ? estado.metas.nivel : 0) }, atualizado: { timestampValue: new Date().toISOString() },
  };
  try {
    await chamar(`${URL_DOCS()}/liga/${rk.uid}`, { fields }, { metodo: 'PATCH', headers: { Authorization: `Bearer ${await tokenValido()}` } });
  } catch (e) {   // liga do aparelho diferente da do servidor (ex.: conta nova): recomeça no Bronze
    if (!/PERMISSION/i.test(String(e.message)) || l.liga === 0) throw e;
    l.liga = 0; fields.liga = { integerValue: '0' };
    await chamar(`${URL_DOCS()}/liga/${rk.uid}`, { fields }, { metodo: 'PATCH', headers: { Authorization: `Bearer ${await tokenValido()}` } });
  }
  l.enviado = l.pts; salvarConta();
  return true;
}

// ---------- amigos ----------
const LETRAS_COD = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function meuCodigo() {
  const c = garantirSocial();
  if (c.codigo && c.codigoUid === rk.uid) return c.codigo;
  for (let t = 0; t < 4; t++) {
    let cod = ''; for (let i = 0; i < 6; i++) cod += LETRAS_COD[Math.floor(Math.random() * LETRAS_COD.length)];
    try {
      await commitar([{ update: { name: nomeDoc(`codigos/${cod}`), fields: { uid: { stringValue: rk.uid } } }, updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false } }]);
      c.codigo = cod; c.codigoUid = rk.uid; salvarConta();
      return cod;
    } catch (e) { if (!erroDePrecondicao(e)) throw e; }
  }
  throw new Error('Não deu para criar o código agora');
}
async function adicionarAmigo(codigo) {
  const cod = String(codigo || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cod.length !== 6) throw new Error('O código de amigo tem 6 letras e números.');
  const r = await fetch(`${URL_DOCS()}/codigos/${cod}`);
  if (r.status === 404) throw new Error('Não achei ninguém com esse código.');
  if (!r.ok) throw new Error(String(r.status));
  const uid = docParaObj(await r.json()).uid;   // o campo uid do documento substitui o nome (código)
  if (uid === rk.uid) throw new Error('Esse é o seu próprio código 😄');
  const c = garantirSocial();
  if (c.amigos.some(a => a.uid === uid)) return c.amigos.find(a => a.uid === uid);
  const [perfil] = await lerVarios([`ranking/${uid}`]);
  const amigo = { uid, apelido: perfil ? perfil.apelido : 'Amigo(a)' };
  c.amigos = [amigo, ...c.amigos].slice(0, 50);
  salvarConta();
  registrar(`👥 ${amigo.apelido} agora está nos seus amigos.`);
  return amigo;
}
function removerAmigo(uid) { const c = garantirSocial(); c.amigos = c.amigos.filter(a => a.uid !== uid); salvarConta(); }
// link de convite: ...?amigo=ABC123
(() => {
  try {
    const p = new URLSearchParams(location.search), cod = p.get('amigo');
    if (cod) { localStorage.setItem('dzi_amigo_pendente', cod); p.delete('amigo'); history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash); }
  } catch (e) {}
})();
let conviteEmAndamento = false;
async function processarConvitePendente() {
  const cod = localStorage.getItem('dzi_amigo_pendente');
  if (!cod || conviteEmAndamento || !podeSocial() || !estado.conta) return;
  conviteEmAndamento = true;
  try {
    const a = await adicionarAmigo(cod);
    localStorage.removeItem('dzi_amigo_pendente');
    toast(`👥 Você e ${a.apelido} agora têm amizade no jogo!`, '🤝');
  } catch (e) { if (!/fetch|network/i.test(String(e.message))) localStorage.removeItem('dzi_amigo_pendente'); }
  finally { conviteEmAndamento = false; }
}
async function convidarWhatsApp() {
  const cod = await meuCodigo();
  const link = `${location.origin}${location.pathname}?amigo=${cod}`;
  const txt = `Bora competir no Do Zero ao Império? Monta teu negócio e me adiciona como amigo: ${link} (meu código: ${cod})`;
  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
}

// ---------- ❤️ curtidas ----------
async function curtirEscritorio() {
  const v = visitaAtual, c = garantirSocial();
  if (!v || !podeSocial() || c.curtiu[v.uid]) return;
  const b = $('vis-curtir'); if (b) b.disabled = true;
  try {
    await commitar([{
      update: { name: nomeDoc(`curtidas/${rk.uid}_${v.uid}`), fields: { de: { stringValue: rk.uid }, para: { stringValue: v.uid } } },
      updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false },
    }, {
      update: { name: nomeDoc(`escritorios/${v.uid}`), fields: {} }, updateMask: { fieldPaths: [] },
      updateTransforms: [{ fieldPath: 'curtidas', increment: { integerValue: '1' } }], currentDocument: { exists: true },
    }]);
  } catch (e) {
    if (erroDePrecondicao(e)) { c.curtiu[v.uid] = Date.now(); salvarConta(); }
    else toast(erroVisita(e), '⚠️');
    desenharBarraVisita(); return;
  }
  c.curtiu[v.uid] = Date.now(); salvarConta();
  v.curtidas = (v.curtidas || 0) + 1;
  stat('curtidasDadas');
  toast(`Você curtiu o escritório de ${v.apelido}!`, '❤️');
  confete(25, 800);
  desenharBarraVisita();
}

// ---------- 🤡 pegadinhas ----------
const souAmigo = uid => garantirSocial().amigos.some(a => a.uid === uid);
function motivoSemPeca(v) {
  const c = garantirSocial();
  if (!podeSocial()) return 'Entre no ranking para pregar peças';
  if (!souAmigo(v.uid)) return 'Só dá para pregar peça em quem está nos seus amigos';
  if (!c.aceitaPecas) return 'Ligue "Aceito pegadinhas" na aba Amigos do ranking';
  if (!v.pegadinhas) return `${v.apelido} não topou pegadinhas`;
  if (c.pecas.d === diaUTC() && c.pecas.quem[v.uid]) return 'Já pregou uma peça nesse amigo hoje';
  if (c.pecas.d === diaUTC() && c.pecas.n >= PECAS_DIA) return `Limite de ${PECAS_DIA} pegadinhas por dia`;
  return '';
}
function escolherPegadinha() {
  const v = visitaAtual;
  if (!v || motivoSemPeca(v)) return;
  abrirOverlay(`
    <div class="card card-evento">
      <div class="card-emoji evento-emoji">🤡</div>
      <h2>Pregar uma peça em ${esc(v.apelido)}</h2>
      <p class="sub-card">Coisa leve, entre amigos. Ele fica sabendo quem foi e pode revidar.</p>
      <div class="sz-missoes">${PEGADINHAS.map(p => `<button class="sz-missao peca-opcao" data-peca="${p.id}"><span>${p.icone}</span><div><strong>${p.nome}</strong><small>${p.desc}</small></div><em></em></button>`).join('')}</div>
      <div class="acoes"><button class="btn" id="peca-nao">Deixa pra lá</button></div>
    </div>`);
  $('peca-nao').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-peca]').forEach(b => b.onclick = () => { fecharOverlay(); pregarPeca(b.dataset.peca); });
}
async function pregarPeca(tipo) {
  const v = visitaAtual, p = PEGADINHAS.find(x => x.id === tipo), c = garantirSocial();
  if (!v || !p || motivoSemPeca(v)) return;
  const hoje = diaUTC();
  try {
    await commitar([{
      update: { name: nomeDoc(`pegadinhas/${rk.uid}_${v.uid}_${hoje}`), fields: {
        de: { stringValue: rk.uid }, apelidoDe: { stringValue: rk.apelido }, para: { stringValue: v.uid }, tipo: { stringValue: tipo } } },
      updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false },
    }, {
      update: { name: nomeDoc(`marcas/peca_${rk.uid}_${v.uid}_${hoje}`), fields: {
        de: { stringValue: rk.uid }, para: { stringValue: v.uid }, tipo: { stringValue: 'peca' } } },
      updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false },
    }]);
  } catch (e) {
    if (erroDePrecondicao(e)) { if (c.pecas.d !== hoje) c.pecas = { d: hoje, n: 0, quem: {} }; c.pecas.quem[v.uid] = 1; salvarConta(); }
    toast(erroDePrecondicao(e) ? 'Você já pregou uma peça nesse amigo hoje.' : erroVisita(e), '⚠️'); desenharBarraVisita(); return;
  }
  if (c.pecas.d !== hoje) c.pecas = { d: hoje, n: 0, quem: {} };
  c.pecas.n++; c.pecas.quem[v.uid] = 1; salvarConta();
  const efeito = p.enviar();
  stat('pegadinhas');
  registrar(`${p.icone} Você pregou uma peça em ${v.apelido}: ${p.nome}. ${efeito}`);
  salvar();
  toast(`${p.icone} ${p.nome} em ${v.apelido}! ${efeito}`, '🤡');
  desenharBarraVisita();
}
let processandoPecas = false;
async function processarPegadinhas() {
  if (processandoPecas || !podeSocial() || !emJogo() || ocupado()) return;
  processandoPecas = true;
  try {
    const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: { from: [{ collectionId: 'pegadinhas' }], ...igual('para', rk.uid), limit: 20 } },
      { headers: { Authorization: `Bearer ${await tokenValido()}` } });
    const docs = linhas.filter(l => l.document).map(l => ({ nome: l.document.name, ...docParaObj(l.document) }));
    if (!docs.length) return;
    const itens = docs.filter(d => !estaBloqueado(d.de)).map(d => { const p = PEGADINHAS.find(x => x.id === d.tipo); return p ? { d, p, txt: p.receber() } : null; }).filter(Boolean);
    for (const d of docs) await fetch(`https://firestore.googleapis.com/v1/${d.nome}`, { method: 'DELETE', headers: { Authorization: `Bearer ${await tokenValido()}` } }).catch(() => {});
    if (!itens.length) return;
    salvar();
    itens.forEach(i => registrar(`${i.p.icone} ${nomeSeguro(i.d.apelidoDe, 'Um amigo')} ${i.txt}`));
    abrirOverlay(`
      <div class="card card-evento">
        <div class="card-emoji evento-emoji">🤡</div>
        <h2>${itens.length === 1 ? 'Pregaram uma peça em você!' : `${itens.length} peças pregadas em você!`}</h2>
        ${itens.map(i => `<p>${i.p.icone} <b>${esc(nomeSeguro(i.d.apelidoDe, 'Um amigo'))}</b> ${i.txt}</p>`).join('')}
        <div class="acoes"><button class="btn" id="peca-ok">Haha, beleza</button>
          <button class="btn btn-primario" id="peca-revidar">😈 Revidar</button></div>
      </div>`);
    som('erro');
    const alvo = itens[0].d;
    $('peca-ok').onclick = () => { fecharOverlay(); render(); };
    $('peca-revidar').onclick = () => { fecharOverlay(); visitar(alvo.de, alvo.apelidoDe); };
  } catch (e) {} finally { processandoPecas = false; }
}

// ---------- abas do ranking ----------
const ABAS_RK = [['amigos', '👥 Amigos'], ['ramo', '🏪 Meu ramo'], ['liga', '🏆 Liga'], ['curtidos', '❤️ Curtidos'], ['recordes', '📜 Recordes']];
if (!ABAS_RK.some(a => a[0] === rkAba)) rkAba = 'liga';
async function carregarAbaSocial(aba) {
  const c = garantirSocial();
  if (aba === 'recordes') return lerRanking(0);
  if (aba === 'ramo') {
    const ic = meuIcone();
    return (await consultar('ranking', { ...igual('icone', ic), limit: 500 })).sort((a, b) => (b.pontos || 0) - (a.pontos || 0)).slice(0, RK_LIMITE);
  }
  if (aba === 'liga') {
    const l = lg();
    const lista = (await lerLiga(semanaAtual())).filter(x => x.liga === l.liga && x.uid !== rk.uid);
    lista.push({ uid: rk.uid, apelido: rk.apelido, icone: meuIcone(), nivel: estado.metas.nivel, pontos: l.pts, liga: l.liga });   // eu: sempre com os números do aparelho
    return lista.sort((a, b) => b.pontos - a.pontos).slice(0, 100);
  }
  if (aba === 'curtidos') {
    const campos = ['apelido', 'curtidas', 'seg', 'nivel', 'empresa'].map(f => ({ fieldPath: f }));
    const lista = await consultar('escritorios', { select: { fields: campos }, orderBy: [{ field: { fieldPath: 'curtidas' }, direction: 'DESCENDING' }], limit: RK_LIMITE });
    try { const [eu] = await consultarMeuEscritorio(); c.minhasCurtidas = eu ? eu.curtidas || 0 : 0; } catch (e) {}
    return lista;
  }
  // amigos: eu + quem eu adicionei, com ⚡ da semana e patrimônio
  await meuCodigo().catch(() => {});
  const uids = [rk.uid, ...c.amigos.map(a => a.uid)];
  const [rks, ligas] = await Promise.all([lerVarios(uids.map(u => `ranking/${u}`)), lerVarios(uids.map(u => `liga/${u}`))]);
  const sem = semanaAtual();
  return uids.map(u => {
    if (u === rk.uid) return { uid: u, apelido: rk.apelido, icone: meuIcone(), nivel: estado.metas.nivel, patrimonio: Math.max(0, patrimonio()), pontos: lg().pts, liga: lg().liga };
    const r = rks.find(x => x.uid === u) || {}, l = ligas.find(x => x.uid === u) || {}, a = c.amigos.find(x => x.uid === u);
    return { uid: u, apelido: r.apelido || (a && a.apelido) || '?', icone: r.icone || '', nivel: r.nivel || 0, patrimonio: r.pontos || 0,
      pontos: l.semana === sem ? l.pontos || 0 : 0, liga: l.liga || 0 };
  }).sort((a, b) => b.pontos - a.pontos || b.patrimonio - a.patrimonio);
}
const consultarMeuEscritorio = () => lerVarios([`escritorios/${rk.uid}`]);

function linhaRk(l, i, eu, valor, sub) {
  return `<li class="${l.uid === eu ? 'eu' : ''} ${i < 3 ? 'rk-top rk-top-' + (i + 1) : ''}">
    <span class="rk-pos">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
    <span class="rk-nome"><strong>${esc(l.uid === eu ? (l.apelido || '?') : (l.apelido ? nomeSeguro(l.apelido) : '?'))}</strong><small>${sub}</small></span>
    <span class="rk-pontos">${valor}</span>
    ${l.uid !== eu ? `<button class="btn-mini rk-visitar" data-visitar="${esc(l.uid)}" data-apelido="${esc(l.apelido || '')}" title="Visitar o escritório">👀</button>` : '<span class="rk-visitar"></span>'}
  </li>`;
}
function htmlSocial() {
  const eu = rk.uid, lista = rkLista || [], aba = rkAba, c = garantirSocial(), l = lg();
  const L = LIGAS[l.liga], fim = fimDaSemana() - Date.now(), dias = Math.floor(fim / 864e5), horas = Math.floor(fim / 36e5) % 24;
  let topo = '', linhas = '', vazio = 'Ninguém aqui ainda.';
  if (aba === 'liga') {
    const sobe = Math.max(3, Math.ceil(lista.length * LIGA_CFG.sobe));
    topo = `<div class="lg-topo"><div><small>Sua liga</small><strong>${L.icone} ${L.nome}</strong></div><div><small>Seus pontos</small><strong>⚡ ${l.pts}</strong></div><div><small>Termina em</small><strong>${dias}d ${horas}h</strong></div></div>
      <div class="lg-escada">${LIGAS.map((x, i) => `<span class="${i === l.liga ? 'atual' : i < l.liga ? 'feita' : ''}">${x.icone}</span>`).join('<i>›</i>')}</div>
      <p class="sub-card">Todo mundo começa a semana do zero. ⚡ vem de jogar todo dia (+${LIGA_CFG.entrar}), dos dias de jogo que passam (+${LIGA_CFG.porDiaJogo} cada) e das metas da semana (+${LIGA_CFG.porMeta}), até ${LIGA_CFG.tetoDia} por dia: quem começou ontem tem a mesma chance de quem joga há meses. Os ${sobe} primeiros sobem de liga; 🥇🥈🥉 ganham ${LIGAS[l.liga].premio * 3}, ${LIGAS[l.liga].premio * 2} e ${LIGAS[l.liga].premio} 💎.</p>`;
    linhas = lista.map((x, i) => linhaRk(x, i, eu, `⚡ ${x.pontos}`, `${esc(x.icone || '')} Nível ${x.nivel || 0}${i < sobe && l.liga < LIGAS.length - 1 ? ' · ⬆️ sobe' : ''}`)).join('');
    vazio = 'Ninguém pontuou nesta liga ainda. Jogue hoje e seja o primeiro!';
  } else if (aba === 'amigos') {
    topo = `<div class="amg-codigo"><div><small>Seu código de amigo</small><strong>${c.codigo && c.codigoUid === eu ? c.codigo : '…'}</strong></div>
        <button class="btn btn-whats" id="amg-whats">📲 Convidar no WhatsApp</button></div>
      <div class="rk-form"><input type="text" id="amg-cod" class="campo" maxlength="8" placeholder="Código do amigo (6 letras)" autocomplete="off"><button class="btn btn-primario" id="amg-add">Adicionar</button></div>
      <label class="amg-pecas"><input type="checkbox" id="amg-pecas" ${c.aceitaPecas ? 'checked' : ''}> 🤡 Aceito pegadinhas leves dos amigos (e posso pregar também)</label>`;
    linhas = lista.map((x, i) => linhaRk(x, i, eu, `⚡ ${x.pontos}`, `${esc(x.icone || '')} ${LIGAS[x.liga] ? LIGAS[x.liga].icone : ''} Nível ${x.nivel} · ${fmt(x.patrimonio)}`)).join('');
    vazio = 'Adicione amigos pelo código ou mande o convite no WhatsApp.';
  } else if (aba === 'ramo') {
    topo = `<p class="sub-card">Os maiores patrimônios de quem joga no seu ramo (${meuIcone()}).</p>`;
    linhas = lista.map((x, i) => linhaRk(x, i, eu, fmt(x.pontos || 0), `Nível ${x.nivel || 0} · ${esc(x.titulo || '')}`)).join('');
  } else if (aba === 'curtidos') {
    topo = `<p class="sub-card">Os escritórios mais curtidos. Visite, curta os que você gostar e capriche na decoração do seu!${c.minhasCurtidas != null ? ` Seu escritório: <b>❤️ ${c.minhasCurtidas}</b>.` : ''}</p>`;
    linhas = lista.map((x, i) => { const s = SEGMENTOS.find(y => y.id === x.seg); return linhaRk(x, i, eu, `❤️ ${x.curtidas || 0}`, `${s ? s.icone : ''} Nível ${x.nivel || 0}${x.empresa ? ' · ' + esc(x.empresa) : ''}`); }).join('');
    vazio = 'Nenhum escritório curtido ainda. Visite alguém e deixe o primeiro ❤️!';
  } else {
    topo = `<p class="sub-card">Os ${RK_LIMITE} maiores patrimônios de todos os tempos.</p>`;
    linhas = lista.map((x, i) => linhaRk(x, i, eu, fmt(x.pontos || 0), `${esc(x.icone || '')} Nível ${x.nivel || 0} · ${esc(x.titulo || '')}`)).join('');
  }
  return `
    <div class="abas abas-ranking abas-rolar">${ABAS_RK.map(([id, r]) => `<button class="aba ${aba === id ? 'ativa' : ''}" data-rk-aba="${id}">${r}</button>`).join('')}</div>
    ${topo}
    ${rkCarregando ? '<p class="sub-card">Carregando…</p>' : ''}
    ${lista.length ? `<ol class="rk-lista">${linhas}</ol>` : !rkCarregando && !rkErro ? `<p class="sub-card">${vazio}</p>` : ''}`;
}
function ligarSocial(reabrir) {
  const ativa = ui.overlay.querySelector('.abas-rolar .aba.ativa'); if (ativa) ativa.scrollIntoView({ inline: 'center', block: 'nearest' });
  const acao = (id, fn) => { const b = $(id); if (b) b.onclick = async () => { b.disabled = true; rkErro = ''; try { await fn(); } catch (e) { rkErro = e && e.message && !/^[A-Z_]+$/.test(e.message) ? e.message : erroFirebase(e); } reabrir(); }; };
  acao('amg-add', async () => { const a = await adicionarAmigo($('amg-cod').value); toast(`👥 Amizade adicionada: ${a.apelido}!`, '🤝'); rkLista = null; });
  acao('amg-whats', async () => { await convidarWhatsApp(); });
  const pc = $('amg-pecas');
  if (pc) pc.onchange = async () => {
    garantirSocial().aceitaPecas = pc.checked; salvarConta();
    rk.escHash = 0; salvarRk();
    publicarEscritorio().catch(() => {});
    toast(pc.checked ? 'Pegadinhas ligadas: seus amigos podem pregar peças em você, e você neles.' : 'Pegadinhas desligadas.', '🤡');
  };
  ui.overlay.querySelectorAll('[data-rk-del]').forEach(b => b.onclick = () => { removerAmigo(b.dataset.rkDel); rkLista = null; reabrir(); });
}

// ---------- invasões saem do jogo (v1.75) ----------
// tira o perfil antigo da lista de alvos (uma vez por conta), para ninguém de versão velha invadir
let aposentando = false;
async function aposentarInvasoes() {
  const c = garantirSocial();
  if (aposentando) return;
  if (estado.pvp) estado.pvp.ativo = false;   // para o pulso das invasões antes de apagar o perfil
  if (!c || c.pvpAposentado === rk.uid || !podeSocial()) return;
  aposentando = true;
  try { await fetch(`${URL_DOCS()}/pvp/${rk.uid}`, { method: 'DELETE', headers: { Authorization: `Bearer ${await tokenValido()}` } }); c.pvpAposentado = rk.uid; salvarConta(); } catch (e) {} finally { aposentando = false; }
  if (estado.pvp) estado.pvp.ativo = false;
}
// a cada render (junto com troféus e evento) e de tempos em tempos
let tSocial = 0;
function verificarSocial() {
  if (!estado || !estado.conta) return;
  garantirSocial();
  if (estado.pvp && estado.pvp.ativo) estado.pvp.ativo = false;   // v1.75: invasões desligadas
  try { verificarLiga(); } catch (e) { console.warn('liga', e); }
  if (Date.now() - tSocial < 60e3 || !emJogo()) return;
  tSocial = Date.now();
  processarConvitePendente();
  aposentarInvasoes();
  processarPegadinhas();
}
