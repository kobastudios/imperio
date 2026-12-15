// =============================================================
//  BETA — mede a jornada do jogador NESTE aparelho: sessões, tempo
//  de jogo, quando sobe cada nível, velocidade usada, falências.
//  Nada é enviado sozinho: o testador decide mandar junto com o
//  feedback (💬). Fica guardado à parte do save, então sobrevive a
//  falência e a "começar do zero".
// =============================================================

const BETA_KEY = 'dzi_beta';
const beta = (() => {
  let b = null;
  try { b = JSON.parse(localStorage.getItem(BETA_KEY)); } catch (e) {}
  b = b && typeof b === 'object' ? b : {};
  const lista = v => Array.isArray(v) ? v : [];
  return {
    id: typeof b.id === 'string' ? b.id.slice(0, 8) : Math.random().toString(36).slice(2, 8),
    sessoes: Number(b.sessoes) || 0,
    datas: lista(b.datas).slice(-90),
    vel: lista(b.vel).length === 4 ? b.vel.map(Number) : [0, 0, 0, 0],
    partidas: lista(b.partidas).slice(-10),
    convidados: lista(b.convidados),
    enviados: Number(b.enviados) || 0,
    convite: b.convite || 0,
  };
})();
let betaT = 0;
function salvarBeta() { try { localStorage.setItem(BETA_KEY, JSON.stringify(beta)); } catch (e) {} }
const hojeBeta = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// cada abertura do jogo conta uma sessão; cada dia diferente entra na lista (retenção)
if (BETA.ativo) {
  beta.sessoes++;
  if (beta.datas[beta.datas.length - 1] !== hojeBeta()) beta.datas.push(hojeBeta());
  salvarBeta();
}

// a partida é identificada por um código guardado no próprio save
function partidaBeta() {
  if (!estado.betaId) estado.betaId = Math.random().toString(36).slice(2, 8);
  let p = beta.partidas.find(x => x.id === estado.betaId);
  if (!p) {
    beta.partidas.forEach(x => { if (!x.fim) x.fim = 'trocou'; });
    p = { id: estado.betaId, ini: hojeBeta(), s: 0, dia: 0, nivel: 0, niveis: {}, fim: null };
    beta.partidas.push(p);
    if (beta.partidas.length > 10) beta.partidas.shift();
  }
  return p;
}

// chamado a cada quadro: só conta tempo com o jogo aberto e na tela
function betaTick(dt) {
  if (estado && emJogo() && !document.hidden && dt <= 1) estado.segJogo = (estado.segJogo || 0) + dt;   // v1.44: minutos reais de jogo (para as estatísticas)
  if (!BETA.ativo || !estado || !emJogo() || document.hidden || dt > 1) return;
  const p = partidaBeta(), n = estado.negocio;
  const v = n.aberto && !ocupado() ? n.velocidade : 0;
  beta.vel[v] = (beta.vel[v] || 0) + dt;
  p.s += dt; p.dia = estado.dia; p.nivel = estado.metas.nivel; p.neg = estado.segmento; p.dif = estado.dificuldade;
  betaT += dt;
  if (betaT > 15) { betaT = 0; salvarBeta(); }
  if (beta.convite && !ocupado() && !colocando && !obraAberta) convidarFeedback(beta.convite);
}

function betaNivel(nv) {
  if (!BETA.ativo) return;
  const p = partidaBeta();
  p.niveis[nv] = [Math.round(p.s / 60), estado.dia];
  if (BETA.convidarNos.includes(nv) && !beta.convidados.includes(nv)) { beta.convidados.push(nv); beta.convite = nv; }
  salvarBeta();
}

function betaFim(motivo) {
  if (!BETA.ativo || !estado || !estado.betaId) return;
  const p = beta.partidas.find(x => x.id === estado.betaId);
  if (p && !p.fim) { p.fim = motivo; p.dia = estado.dia; p.nivel = estado.metas.nivel; salvarBeta(); }
}


// v1.62: nota de 1 a 5 vai para as estatísticas (só o número, nunca o texto). Conta uma vez por versão;
// se o jogador trocar a nota logo em seguida, só a última vale.
let tNota = 0;
function registrarNota(n) {
  n = Math.max(1, Math.min(5, Math.round(n) || 0));
  clearTimeout(tNota);
  tNota = setTimeout(() => {
    let antes = null; try { antes = JSON.parse(localStorage.getItem('dzi_nota') || 'null'); } catch (e) {}
    if (antes && antes.v === VERSAO_APP && antes.n === n) return;
    try { localStorage.setItem('dzi_nota', JSON.stringify({ n, v: VERSAO_APP })); } catch (e) {}
    evento(`avaliacao_${n}`, { nota: n });
  }, 2500);
}
const estrelasNota = (sel = 0) => [1, 2, 3, 4, 5].map(n => `<button type="button" class="fb-estrela${n <= sel ? ' ativo' : ''}" data-estrela="${n}" aria-label="${n} de 5">★</button>`).join('');
function ligarEstrelas(caixa, aoEscolher) {
  caixa.querySelectorAll('[data-estrela]').forEach(b => b.onclick = () => {
    const n = +b.dataset.estrela;
    caixa.querySelectorAll('[data-estrela]').forEach(x => x.classList.toggle('ativo', +x.dataset.estrela <= n));
    registrarNota(n); aoEscolher(n);
  });
}

function convidarFeedback(nv) {
  beta.convite = 0; salvarBeta();
  abrirOverlay(`
    <div class="card card-beta">
      <div class="card-emoji">🧪</div>
      <h2>Que nota você dá?</h2>
      <p>Chegou ao nível ${nv}! Toque nas estrelas: é isso que decide o que melhora no jogo.</p>
      <div class="fb-estrelas" id="beta-estrelas">${estrelasNota()}</div>
      <p class="sub-card" id="beta-obrigado" hidden></p>
      <div class="acoes"><button class="btn btn-primario" id="beta-sim" hidden>💬 Contar o porquê</button><button class="btn" id="beta-nao">Agora não</button></div>
    </div>`);
  let nota = 0;
  ligarEstrelas($('beta-estrelas'), n => {
    nota = n;
    $('beta-obrigado').hidden = false;
    $('beta-obrigado').textContent = n >= 4 ? 'Valeu! 💛 Quer contar do que mais gostou?' : 'Valeu pela sinceridade! O que deixaria o jogo melhor?';
    $('beta-sim').hidden = false; $('beta-nao').textContent = 'Fechar';
  });
  $('beta-sim').onclick = () => abrirFeedback(fecharOverlay, nota);
  $('beta-nao').onclick = fecharOverlay;
}

// ---------- resumo que vai junto com o feedback ----------
const hm = s => { const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
const nomeSeg = id => (SEGMENTOS.find(s => s.id === id) || {}).nome || 'sem segmento';
const nomeDif = id => (DIFICULDADES[id] || {}).nome || '?';
const dataCurta = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '?';

function resumoBeta() {
  if (!BETA.ativo) return '';
  const total = beta.vel.reduce((s, v) => s + v, 0) || 1;
  const pct = v => Math.round(v / total * 100) + '%';
  const atual = estado && estado.betaId && beta.partidas.find(x => x.id === estado.betaId && !x.fim);
  const linhaPartida = p => `${nomeSeg(p.neg)} · ${nomeDif(p.dif)} · dia ${p.dia} · nível ${p.nivel} · ${hm(p.s)} de jogo`;
  const fins = { falencia: 'faliu', trocou: 'recomeçou', apagou: 'apagou o save' };
  const linhas = [
    `🧪 Beta #${beta.id} · ${beta.sessoes} sessões em ${pl(beta.datas.length, 'dia')} diferentes (${dataCurta(beta.datas[0])} a ${dataCurta(beta.datas[beta.datas.length - 1])}) · ${hm(total)} jogando`,
    `Velocidade: ⏸ ${pct(beta.vel[0])} · ▶ ${pct(beta.vel[1])} · ▶▶ ${pct(beta.vel[2])} · ▶▶▶ ${pct(beta.vel[3])} · ⏩ ${pct(beta.vel[4] || 0)}`,
  ];
  if (atual) {
    linhas.push(`Partida atual: ${linhaPartida(atual)}`);
    const nv = Object.entries(atual.niveis).map(([n, [m]]) => `${n}→${m}min`).join(' ');
    if (nv) linhas.push(`Níveis (minutos de jogo): ${nv}`);
  }
  const antigas = beta.partidas.filter(p => p.fim).slice(-4);
  if (antigas.length) linhas.push(`Partidas anteriores: ${antigas.map(p => `${linhaPartida(p)} (${fins[p.fim] || p.fim})`).join(' | ')}`);
  linhas.push(`Feedbacks já enviados: ${beta.enviados}`);
  return linhas.join('\n');
}
