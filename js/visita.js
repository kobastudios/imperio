// =============================================================
//  VISITAS (v1.39) — entre jogadores do ranking.
//  Cada jogador do ranking publica a planta do escritório (móveis,
//  piso, paredes, terreno). Os outros podem entrar para ver em 3D,
//  dar uma força (1 vez por dia para cada colega) ou, se os dois
//  estiverem nas invasões, saquear dali mesmo.
//  O servidor confere: 1 força por dupla por dia (o id do documento
//  leva a data do servidor) e só para quem tem escritório publicado.
// =============================================================

const VISITA = {
  maxSala: 40000,       // tamanho máximo da planta publicada (caracteres)
  forcasDia: 5,         // quantas forças recebidas valem por dia
  premiosDia: 3,        // quantas forças dadas rendem reputação por dia
  repRecebe: 1,         // cada força recebida: +1 de reputação...
  limpa: 15,            // ...e um pouco menos de sujeira
  repDa: 1,             // quem ajuda também ganha reputação
  republicarH: 24,      // republica a planta pelo menos 1 vez por dia, mesmo sem mudar
};

function garantirEstadoVisitas() {
  const v = estado.visitas && typeof estado.visitas === 'object' ? estado.visitas : {};
  v.ajudei = v.ajudei && typeof v.ajudei === 'object' ? v.ajudei : {};
  v.premios = v.premios && typeof v.premios === 'object' ? v.premios : { d: 0, n: 0 };
  v.recebidas = v.recebidas && typeof v.recebidas === 'object' ? v.recebidas : { d: 0, n: 0 };
  v.vistas = Array.isArray(v.vistas) ? v.vistas.slice(-60) : [];
  const hoje = diaUTC();
  Object.keys(v.ajudei).forEach(k => { if (v.ajudei[k] !== hoje) delete v.ajudei[k]; });   // só o dia de hoje importa
  estado.visitas = v;
}
const vis = () => estado.visitas;
// mesma data que o servidor usa (UTC): 20261213
const diaUTC = () => { const d = new Date(); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); };

// ---------- planta do escritório ----------
function plantaEscritorio() {
  const s = estado.sala;
  return JSON.stringify({
    v: 1, p: s.ponto || 'sala', pi: s.piso || '', pa: s.parede || '', po: portaY(), c: Math.round(s.conservacao || 0),
    r: REPAROS.filter(r => s.reparos && s.reparos[r.id]).map(r => r.id),
    l: lotes().map(o => [o.x, o.y]),
    m: estado.moveis.map(m => m.estilo ? [m.tipo, m.x, m.y, m.rot || 0, m.estilo] : [m.tipo, m.x, m.y, m.rot || 0]),
    j: estado.perfil || null,
    t: temMelhoria('letreiro') ? String(estado.empresa.nome || estado.nome || '').slice(0, 40) : '',
  });
}
// a planta vem de outro aparelho: só passa o que o jogo conhece, com números dentro dos limites
function lerPlanta(txt) {
  let o;
  try { o = JSON.parse(txt); } catch (e) { return null; }
  if (!o || typeof o !== 'object') return null;
  const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
  const ponto = PONTOS.find(p => p.id === o.p) || PONTOS[0];
  const lts = (Array.isArray(o.l) ? o.l : []).slice(0, LOTE.max)
    .filter(a => Array.isArray(a) && int(a[0], 0, LOTE.limite - LOTE.tam) && int(a[1], 0, LOTE.limite - LOTE.tam)).map(a => ({ x: a[0], y: a[1] }));
  let [W, D] = ponto.tamanho;
  lts.forEach(l => { W = Math.max(W, l.x + LOTE.tam); D = Math.max(D, l.y + LOTE.tam); });
  const moveis = (Array.isArray(o.m) ? o.m : []).slice(0, 800)
    .filter(a => Array.isArray(a) && typeof a[0] === 'string' && defMovel(a[0]) && int(a[1], -2, W + 1) && int(a[2], -2, D + 1) && int(a[3], 0, 3))
    .map(a => ({ tipo: a[0], x: a[1], y: a[2], rot: a[3], ...(typeof a[4] === 'string' && /^[a-z]{1,20}$/i.test(a[4]) ? { estilo: a[4] } : {}) }));
  const cor = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
  let jogador = null;
  if (o.j && typeof o.j === 'object') {
    jogador = {};
    Object.keys(perfilPadrao()).forEach(k => {
      const v = o.j[k];
      if (cor(v) || (typeof v === 'string' && /^[a-z]{1,15}$/i.test(v))) jogador[k] = v;
    });
  }
  return {
    ponto, dims: [W, D], lotes: lts, moveis, jogador,
    piso: PISOS.find(p => p.id === o.pi) || null, parede: CORES_PAREDE.find(c => c.id === o.pa) || null,
    porta: int(o.po, 1, ponto.tamanho[1] - 2) ? o.po : PORTA_PADRAO,
    conservacao: int(o.c, 0, 100) ? o.c : 100,
    reparos: Object.fromEntries((Array.isArray(o.r) ? o.r : []).filter(id => REPAROS.some(r => r.id === id)).map(id => [id, true])),
    letreiro: typeof o.t === 'string' ? o.t.slice(0, 40) : '',
  };
}

// publica junto com a pontuação do ranking (fechamento do mês, abrir o ranking); só manda se mudou
async function publicarEscritorio() {
  if (!rankingAtivo() || !logado() || !rk.apelido || estado.etapa !== 'jogo' || !estado.segmento) return;
  const planta = plantaEscritorio();
  if (planta.length > VISITA.maxSala) return;
  const assinatura = `${rk.uid}|${rk.apelido}|${estado.metas.nivel}|${estado.segmento}|${planta}|${!!(estado.conta && estado.conta.aceitaPecas)}`;
  let h = 0; for (let i = 0; i < assinatura.length; i++) h = (h * 31 + assinatura.charCodeAt(i)) | 0;
  if (rk.escHash === h && Date.now() - (rk.escEm || 0) < VISITA.republicarH * 3600e3) return;
  await commitar([{
    update: { name: nomeDoc(`escritorios/${rk.uid}`), fields: {
      apelido: { stringValue: rk.apelido }, nivel: { integerValue: String(estado.metas.nivel) },
      seg: { stringValue: estado.segmento }, empresa: { stringValue: temPalavrao(estado.empresa.nome) ? '' : String(estado.empresa.nome || '').slice(0, 40) },
      sala: { stringValue: planta }, pegadinhas: { booleanValue: !!(estado.conta && estado.conta.aceitaPecas) } } },
    updateMask: { fieldPaths: ['apelido', 'nivel', 'seg', 'empresa', 'sala', 'pegadinhas'] },   // v1.75: não mexe nas curtidas
    updateTransforms: agoraServidor(['atualizado']),
  }]);
  rk.escHash = h; rk.escEm = Date.now(); salvarRk();
}
async function lerEscritorio(uid) {
  const r = await fetch(`${URL_DOCS()}/escritorios/${encodeURIComponent(uid)}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(r.status === 403 ? 'PERMISSION_DENIED' : r.status);
  return lerCampos(await r.json());
}

// ---------- modo visita ----------
// Enquanto visita, o seu jogo fica parado (emJogo() = false) e a sala 3D mostra o escritório do colega.
const barraVisita = (() => {
  const el = document.createElement('div');
  el.className = 'visita-barra oculto';
  $('cena').parentElement.appendChild(el);
  return el;
})();

async function visitar(uid, apelido) {
  if (!uid || uid === rk.uid) return;
  if (visitaAtual) sairVisita(true);
  if (!ui.overlay.classList.contains('oculto')) fecharOverlay();
  if (obraAberta && typeof fecharObra === 'function') fecharObra();
  toast(`Indo até o escritório de ${apelido || 'um colega'}…`, '🚶');
  let doc, alvoPvp = null;
  try {
    doc = await lerEscritorio(uid);
  } catch (e) { toast(erroVisita(e), '⚠️'); return; }
  const planta = doc && lerPlanta(doc.sala);
  if (!planta) { toast(`${apelido || 'Esse jogador'} ainda não abriu o escritório para visitas (precisa atualizar o jogo e abrir o ranking).`, '🚪'); return; }
  const seg = SEGMENTOS.find(s => s.id === doc.seg);
  visitaAtual = { uid, apelido: doc.apelido || apelido || '?', nivel: doc.nivel || 0, seg, empresa: doc.empresa || '', planta, alvoPvp, curtidas: doc.curtidas || 0, pegadinhas: !!doc.pegadinhas };   // v1.75: curtidas e pegadinhas no lugar do saque
  Iso.set({ andantes: [] });   // os seus clientes ficam na sua loja
  Iso.camera && Iso.camera('centro');
  render();
  desenharBarraVisita();
  evento('visita', { com_saque: !!alvoPvp });
  som && som('porta');
}
function sairVisita(silencioso) {
  if (!visitaAtual) return;
  visitaAtual = null;
  barraVisita.classList.add('oculto');
  Iso.set({ andantes });
  Iso.camera && Iso.camera('centro');
  render();
  if (!silencioso) toast('De volta ao seu escritório!', '🏠');
}
function renderVisita() {
  const v = visitaAtual, p = v.planta;
  ui.hud.classList.add('oculto'); ui.objetivos.classList.add('oculto'); ui.barra.classList.add('oculto'); ui.relogio.classList.add('oculto');
  if (typeof ctlCamera !== 'undefined' && ctlCamera) ctlCamera.classList.remove('oculto');
  Iso.set({
    tamanho: p.ponto.tamanho, terreno: { dims: p.dims, lotes: p.lotes.map(o => [o.x, o.y]) },
    mapa: 0, medalhas: v.nivel, interativo: false, conservacao: p.conservacao, sujeira: 0,
    nome: v.apelido, jogador: { ...perfilPadrao(), ...(p.jogador || {}) }, notificacao: false, marcador: null,
    reparos: p.reparos, corParede: p.parede, piso: p.piso, moveis: p.moveis, porta: p.porta, construcao: false,
    funcionarios: [], parados: [], letreiro: p.letreiro, cartaz: '', alertas: [], poca: false, tema: null, aoVivo: false,
  });
}
const jaAjudeiHoje = uid => vis().ajudei[uid] === diaUTC();
function motivoSaque() {
  const v = visitaAtual, a = v && v.alvoPvp;
  if (!pvpLiberado()) return `Saquear libera no nível ${PVP.nivel}`;
  if (!pvp().ativo || !podeUsarPvp()) return 'Entre nas invasões (🌎 Império › 🦹 Invasões) para saquear';
  if (!a) return `${v.apelido} não participa das invasões`;
  if (jaSaqueeiHoje(v.uid)) return `Você já tentou saquear ${v.apelido} hoje`;
  if (protegido(a)) return `${v.apelido} está sob proteção por ${horas(a.protegidoAte - Date.now())}`;
  const espera = proximaInvasao() - Date.now();
  if (espera > 0) return `Sua próxima invasão é em ${horas(espera)}`;
  return '';
}
function desenharBarraVisita() {
  const v = visitaAtual;
  if (!v) return;
  const ajudei = jaAjudeiHoje(v.uid), podeAjudar = podeUsarPvp();
  const curti = typeof garantirSocial === 'function' && !!garantirSocial().curtiu[v.uid];
  const semPeca = typeof motivoSemPeca === 'function' ? motivoSemPeca(v) : 'indisponível';
  barraVisita.innerHTML = `
    <div class="visita-info">
      <strong>🏢 Escritório de ${esc(nomeSeguro(v.apelido))}</strong>
      <small>${v.seg ? `${v.seg.icone} ${esc(v.seg.nome)} · ` : ''}Nível ${v.nivel}${v.empresa && !temPalavrao(v.empresa) ? ` · ${esc(v.empresa)}` : ''} · ❤️ ${v.curtidas || 0}</small>
    </div>
    <div class="visita-acoes">
      <button class="btn ${curti ? '' : 'btn-curtir'}" id="vis-curtir" ${curti || !podeAjudar ? 'disabled' : ''} title="${curti ? 'Você já curtiu este escritório' : !podeAjudar ? 'Entre no ranking com um apelido para curtir' : 'Gostou da decoração? Deixe um like'}">❤️ ${curti ? 'Curtido' : 'Curtir'}</button>
      <button class="btn" id="vis-ajudar" ${ajudei || !podeAjudar ? 'disabled' : ''} title="${ajudei ? 'Você já deu uma força hoje. Volte amanhã!' : !podeAjudar ? 'Entre no ranking com um apelido para ajudar' : 'Arruma a bagunça e dá uma moral: +reputação para os dois'}">🤝 ${ajudei ? 'Ajudou hoje' : 'Dar uma força'}</button>
      ${semPeca && !souAmigoVisita(v) ? '' : `<button class="btn" id="vis-peca" ${semPeca ? 'disabled' : ''} title="${esc(semPeca || 'Pregar uma peça leve no amigo')}">🤡 Pegadinha</button>`}
      <button class="btn" id="vis-denunciar" title="Denunciar ou bloquear este jogador" aria-label="Denunciar ou bloquear este jogador">🚩</button>
      <button class="btn btn-primario" id="vis-voltar">🏠 Voltar</button>
    </div>
    ${semPeca && souAmigoVisita(v) ? `<small class="visita-nota">🤡 ${esc(semPeca)}</small>` : ''}`;
  barraVisita.classList.remove('oculto');
  $('vis-voltar').onclick = () => sairVisita();
  $('vis-denunciar').onclick = () => abrirDenuncia(v.uid, v.apelido, cancelou => { if (!cancelou && estaBloqueado(v.uid)) sairVisita(); });
  $('vis-ajudar').onclick = darForca;
  $('vis-curtir').onclick = () => curtirEscritorio();
  if ($('vis-peca')) $('vis-peca').onclick = () => escolherPegadinha();
}
const souAmigoVisita = v => typeof souAmigo === 'function' && souAmigo(v.uid);
function erroVisita(e) {
  const c = String((e && e.message) || e);
  if (/ALREADY_EXISTS|FAILED_PRECONDITION|409/.test(c)) return 'Você já deu uma força para essa pessoa hoje. Volte amanhã!';
  if (/PERMISSION_DENIED|403/.test(c)) return 'O servidor recusou. Se for perto da virada do dia, tente de novo em 1 minuto (e confira se a data do aparelho está certa).';
  return erroFirebase(e);
}

// ---------- dar uma força ----------
async function darForca() {
  const v = visitaAtual;
  if (!v || jaAjudeiHoje(v.uid) || !podeUsarPvp()) return;
  const b = $('vis-ajudar'); if (b) b.disabled = true;
  const hoje = diaUTC();
  try {
    await commitar([{
      update: { name: nomeDoc(`ajudas/${rk.uid}_${v.uid}_${hoje}`), fields: {
        de: { stringValue: rk.uid }, apelidoDe: { stringValue: rk.apelido }, para: { stringValue: v.uid } } },
      updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false },
    }, {   // v1.39.1: marca do dia, que ninguém apaga (a força acima o colega apaga depois de ver)
      update: { name: nomeDoc(`marcas/forca_${rk.uid}_${v.uid}_${hoje}`), fields: {
        de: { stringValue: rk.uid }, para: { stringValue: v.uid }, tipo: { stringValue: 'forca' } } },
      updateTransforms: agoraServidor(['criado']), currentDocument: { exists: false },
    }]);
  } catch (e) {
    if (/ALREADY_EXISTS|FAILED_PRECONDITION|409/.test(String(e && e.message))) { vis().ajudei[v.uid] = hoje; salvar(); }
    toast(erroVisita(e), '⚠️'); desenharBarraVisita(); return;
  }
  vis().ajudei[v.uid] = hoje;
  const pr = vis().premios;
  if (pr.d !== hoje) { pr.d = hoje; pr.n = 0; }
  const premiou = pr.n < VISITA.premiosDia;
  if (premiou) { pr.n++; mudarRep(VISITA.repDa); }
  stat('ajudas');
  evento('forca');
  registrar(`🤝 Você deu uma força no escritório de ${v.apelido}.`);
  salvar();
  toast(premiou ? `Você arrumou a bagunça de ${v.apelido}: +${VISITA.repDa} de reputação para você!` : `Você deu uma força para ${v.apelido}! (a reputação de hoje já foi; amanhã tem mais)`, '🤝');
  confete(30, 900);
  desenharBarraVisita();
}

// quem recebeu: aplica ao abrir o jogo e de tempos em tempos
let processandoAjudas = false;
async function processarAjudas() {
  if (processandoAjudas || !podeUsarPvp() || !emJogo()) return;
  processandoAjudas = true;
  try {
    const linhas = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: {
      from: [{ collectionId: 'ajudas' }], limit: 30,
      where: { fieldFilter: { field: { fieldPath: 'para' }, op: 'EQUAL', value: { stringValue: rk.uid } } },
    } }, { headers: { Authorization: `Bearer ${await tokenValido()}` } });
    const lista = linhas.filter(l => l.document).map(l => lerCampos(l.document));
    if (!lista.length) return;
    const vistas = vis().vistas, novas = lista.filter(a => !vistas.includes(a.id) && !estaBloqueado(a.de));   // apagar pode falhar: cada força vale 1 vez só
    const hoje = diaUTC(), rc = vis().recebidas;
    if (rc.d !== hoje) { rc.d = hoje; rc.n = 0; }
    const nomes = [];
    novas.forEach(a => {
      vistas.push(a.id);
      nomes.push(nomeSeguro(a.apelidoDe, 'Alguém'));
      if (rc.n >= VISITA.forcasDia) return;
      rc.n++;
      mudarRep(VISITA.repRecebe);
      estado.sala.sujeira = Math.max(0, (estado.sala.sujeira || 0) - VISITA.limpa);
    });
    vis().vistas = vistas.slice(-60);
    if (nomes.length) {
      const quem = nomes.length > 3 ? `${nomes.slice(0, 3).join(', ')} e mais ${nomes.length - 3}` : nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');
      const verbo = nomes.length > 1 ? "passaram no seu escritório e deram" : "passou no seu escritório e deu";
      registrar(`🤝 ${quem} ${verbo} uma força.`);
      salvar(); render();
      toast(`${quem} ${verbo} uma força! Mais reputação e menos bagunça.`, '🤝');
    }
    const token = await tokenValido();
    await Promise.all(lista.map(a => fetch(`${URL_DOCS()}/ajudas/${a.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }).catch(() => {})));
  } catch (e) { /* sem internet ou regras antigas: tenta de novo depois */ }
  finally { processandoAjudas = false; }
}
setInterval(() => {
  if (document.visibilityState !== 'visible' || !estado || !estado.visitas || !emJogo()) return;
  processarAjudas();
}, 120000);
window.addEventListener('load', () => setTimeout(() => {
  if (estado && estado.visitas && emJogo()) { processarAjudas(); publicarEscritorio().catch(() => {}); }
}, 9000));
// fase de captura: roda antes do Esc que fecha janelas, para não sair da visita ao fechar um aviso
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && visitaAtual && ui.overlay.classList.contains('oculto')) sairVisita();
}, true);

if (typeof estado !== 'undefined' && estado) garantirEstadoVisitas();
