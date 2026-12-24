// =============================================================
//  v2.55 · LEGADO: quem chegou ao nível 20 pode vender o império e
//  recomeçar com vantagens permanentes e, se quiser, uma regra que
//  deixa a partida mais difícil e vale mais pontos.
//  · o histórico de vendas e as vantagens ficam na conta (conta.legado)
//  · os pontos são sempre calculados pelo histórico: cada partida tem um
//    código (estado.corrida), então vender a mesma partida de novo
//    (backup, nuvem) não soma duas vezes
//  · a partida nova leva uma cópia das vantagens (estado.legado)
//  Carrega antes de game.js.
// =============================================================
const LEGADO = { nivelMin: 20, base: 3, niveisPorPonto: 5, custo: [1, 2, 3], maxHistorico: 60 };
const VANTAGENS_LEGADO = [
  { id: 'capital', icone: '💰', nome: 'Reserva guardada', valores: [5000, 10000, 20000], txt: v => `Começa com mais ${fmt(v)} no caixa` },
  { id: 'sala', icone: '🔨', nome: 'Sala pronta', valores: [1, 2, 3], txt: v => ['A sala já vem limpa e sem tralhas', 'A sala vem limpa, com paredes, janelas e luz em ordem', 'A sala já vem toda reformada'][v - 1] },
  { id: 'nome', icone: '⭐', nome: 'Nome conhecido', valores: [10, 20, 30], txt: v => `Começa com ${v} de reputação` },
  { id: 'contas', icone: '🏠', nome: 'Bom de negociar', valores: [6, 12, 18], txt: v => `Aluguel e contas ${v}% mais baratos` },
  { id: 'procura', icone: '👥', nome: 'Clientes fiéis', valores: [5, 10, 15], txt: v => `${v}% mais clientes, e a espera derruba ${v * 3}% menos a reputação` },
  { id: 'filiais', icone: '🏙️', nome: 'Rede de contatos', valores: [5, 10, 15], txt: v => `Filiais e império rendem ${v}% a mais` },
];
const REPAROS_LEGADO = [['faxina', 'tralhas'], ['faxina', 'tralhas', 'janelas', 'paredes', 'eletrica'], null];   // null = todos
const REGRAS_LEGADO = [
  { id: 'livre', icone: '🌤️', nome: 'Sem regra', desc: 'O jogo de sempre, com as suas vantagens.', bonus: 0, mult: {} },
  { id: 'emprestimo', icone: '🏦', nome: 'Sem empréstimo', desc: 'O banco não empresta dinheiro nesta partida.', bonus: 1, mult: {} },
  { id: 'aluguel', icone: '🏠', nome: 'Aluguel nas alturas', desc: 'Aluguel e contas custam 50% a mais.', bonus: 1, mult: { contas: 1.5 } },
  { id: 'imprevistos', icone: '🌧️', nome: 'Maré de imprevistos', desc: 'Os imprevistos aparecem com o dobro da frequência.', bonus: 1, mult: { eventos: 2 } },
  { id: 'exigente', icone: '🧐', nome: 'Público exigente', desc: 'A reputação sobe 40% mais devagar.', bonus: 2, mult: { rep: 0.6 } },
  { id: 'crise', icone: '📉', nome: 'Cidade em crise', desc: '20% menos clientes, e as filiais rendem 15% menos.', bonus: 2, mult: { procura: 0.8, filiais: 0.85 } },
];
const defRegra = id => REGRAS_LEGADO.find(r => r.id === id) || REGRAS_LEGADO[0];
const pontosDoNivel = nivel => nivel < LEGADO.nivelMin ? 0 : LEGADO.base + Math.floor((nivel - LEGADO.nivelMin) / LEGADO.niveisPorPonto);
const pontosDaVenda = (nivel, regra) => { const p = pontosDoNivel(nivel); return p ? p + defRegra(regra).bonus : 0; };

// ---------- dados ----------
function normalizarVantagens(v) {
  const o = {};
  VANTAGENS_LEGADO.forEach(x => { const n = v && Number.isFinite(v[x.id]) ? Math.floor(v[x.id]) : 0; if (n > 0) o[x.id] = Math.min(x.valores.length, n); });
  return o;
}
function normalizarLegado(l) {
  l = l && typeof l === 'object' ? l : {};
  const num = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
  return {
    aviso: !!l.aviso,
    vant: normalizarVantagens(l.vant),
    historico: (Array.isArray(l.historico) ? l.historico : []).filter(h => h && typeof h === 'object' && typeof h.id === 'string' && h.nivel >= LEGADO.nivelMin).slice(-LEGADO.maxHistorico).map(h => ({
      id: h.id.slice(0, 80), quando: num(h.quando, 1e14), empresa: String(h.empresa || '').slice(0, 40), seg: String(h.seg || '').slice(0, 20),
      nivel: num(h.nivel, 1000), dia: num(h.dia, 1e6), dia20: num(h.dia20, 1e6), patr: num(h.patr, 1e13), regra: defRegra(h.regra).id })),
  };
}
// junta as duas cópias da conta (aparelho e nuvem): vendas somam, cada partida conta uma vez só
function juntarLegado(a, b) {
  a = normalizarLegado(a); b = normalizarLegado(b);
  const vendas = new Map();
  [...a.historico, ...b.historico].forEach(h => { const x = vendas.get(h.id); if (!x || pontosDaVenda(h.nivel, h.regra) > pontosDaVenda(x.nivel, x.regra)) vendas.set(h.id, h); });
  const vant = {};
  VANTAGENS_LEGADO.forEach(x => { const n = Math.max(a.vant[x.id] || 0, b.vant[x.id] || 0); if (n) vant[x.id] = n; });
  return { aviso: a.aviso || b.aviso, vant, historico: [...vendas.values()].sort((p, q) => p.quando - q.quando) };
}
const legadoConta = () => { const c = conta(); if (!c.legado) c.legado = normalizarLegado(null); return c.legado; };
const custoVantagens = vant => VANTAGENS_LEGADO.reduce((s, x) => s + LEGADO.custo.slice(0, vant[x.id] || 0).reduce((a, b) => a + b, 0), 0);
const pontosGanhosLegado = l => l.historico.reduce((s, h) => s + pontosDaVenda(h.nivel, h.regra), 0);
const saldoLegado = () => { const l = legadoConta(); return Math.max(0, pontosGanhosLegado(l) - custoVantagens(l.vant)); };
const regraAtual = () => defRegra(estado.legado && estado.legado.regra);
const podeVenderImperio = () => emJogo() && !!estado.negocio.aberto && estado.metas.nivel >= LEGADO.nivelMin;
// quanto esta partida soma agora (se ela já foi vendida antes, só a diferença)
function pontosDestaPartida() {
  const ja = legadoConta().historico.find(h => h.id === estado.corrida);
  return Math.max(0, pontosDaVenda(estado.metas.nivel, regraAtual().id) - (ja ? pontosDaVenda(ja.nivel, ja.regra) : 0));
}

function garantirEstadoLegado() {
  // partidas antigas não tinham código: usa algo que não muda, para um backup delas ter o mesmo código
  if (typeof estado.corrida !== 'string' || !estado.corrida) {
    estado.corrida = estado.etapa === 'jogo' && estado.segmento ? 'a_' + (estado.betaId || `${estado.nome}_${(estado.empresa || {}).nome || ''}`).slice(0, 60)
      : 'n_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }
  const l = estado.legado;
  if (l && typeof l === 'object') estado.legado = { n: Number.isFinite(l.n) ? Math.max(1, Math.floor(l.n)) : 1, regra: defRegra(l.regra).id, vant: normalizarVantagens(l.vant) };
  else delete estado.legado;
}

// ---------- efeito na partida ----------
// a dificuldade do ramo passa por aqui: regra e vantagens multiplicam os números dela
let cacheLegado = { base: null, leg: null, dif: null };
function difComLegado(base) {
  const l = estado.legado;
  if (!l) return base;
  if (cacheLegado.base === base && cacheLegado.leg === l) return cacheLegado.dif;
  const d = { ...base }, v = id => { const n = l.vant[id] || 0; return n ? VANTAGENS_LEGADO.find(x => x.id === id).valores[n - 1] : 0; };
  Object.entries(defRegra(l.regra).mult).forEach(([k, m]) => { d[k] *= m; });
  d.contas *= 1 - v('contas') / 100;
  d.procura *= 1 + v('procura') / 100;
  d.perda = 1 - v('procura') * 3 / 100;   // sem isto, mais clientes = mais gente desistindo na fila, e a vantagem virava problema
  d.filiais *= 1 + v('filiais') / 100;
  cacheLegado = { base, leg: l, dif: d };
  return d;
}
const semEmprestimo = () => !!estado.legado && estado.legado.regra === 'emprestimo';

// chamado em todo jogo novo: o que foi comprado vale para sempre
function aplicarVantagens(regra) {
  const l = legadoConta(), vant = { ...l.vant };
  if (!l.historico.length) return;
  estado.legado = { n: l.historico.length + 1, regra: defRegra(regra).id, vant };
  const v = id => { const n = vant[id] || 0; return n ? VANTAGENS_LEGADO.find(x => x.id === id).valores[n - 1] : 0; };
  estado.dinheiro += v('capital');
  estado.reputacao += v('nome');
  if (v('sala')) {
    const ids = REPAROS_LEGADO[v('sala') - 1] || REPAROS.map(r => r.id);
    ids.forEach(id => { estado.sala.reparos[id] = true; });
    estado.sala.conservacao = Math.min(100, 5 + REPAROS.filter(r => ids.includes(r.id)).reduce((s, r) => s + r.ganho, 0));
    if (ids.includes('pintura')) estado.sala.parede = CORES_PAREDE[0].id;
    if (ids.includes('piso')) estado.sala.piso = PISOS[0].id;
  }
}

// ---------- vender e recomeçar ----------
function venderImperio(regra, vant) {
  if (!podeVenderImperio()) return;
  const l = legadoConta(), ganho = pontosDestaPartida(), antes = estado, nivel = estado.metas.nivel;
  vant = normalizarVantagens(vant);
  VANTAGENS_LEGADO.forEach(x => { if ((vant[x.id] || 0) < (l.vant[x.id] || 0)) vant[x.id] = l.vant[x.id]; });
  if (custoVantagens(vant) - custoVantagens(l.vant) > saldoLegado() + ganho) return;
  const venda = { id: estado.corrida, quando: Date.now(), empresa: estado.empresa.nome || '', seg: segDaMatriz() || '', nivel, dia: estado.dia,
    dia20: estado.metas.dia20 || 0, patr: Math.max(0, Math.round(patrimonio())), regra: regraAtual().id };
  conta().legado = juntarLegado({ aviso: true, vant, historico: [venda] }, l);
  salvarConta();
  evento('legado_inicio', { nivel, regra, vez: conta().legado.historico.length, dia: antes.dia });
  betaFim('legado');
  const c = conta();
  if (obraAberta) fecharObra();
  estado = estadoInicial();
  estado.conta = c;
  garantirTudo();
  estado.etapa = 'jogo';
  estado.nome = antes.nome; estado.perfil = { ...antes.perfil };
  estado.bonusDiario = { ...antes.bonusDiario };   // a sequência de dias continua
  estado.tutorial = { vistos: PASSOS_TUTORIAL.map(p => p.id), off: true };
  aplicarVantagens(regra);
  if (typeof rk !== 'undefined' && rk.rankingEscolhido) { delete rk.rankingEscolhido; salvarRk(); }   // o lugar no ranking fica com o império vendido até o novo passar dele
  limparAndantes();
  filtros.todos = true;
  const r = regraAtual();
  registrar(`🏛️ ${venda.empresa || 'O império'} foi vendido no nível ${nivel}. Começa o ${estado.legado.n}º império${r.id === 'livre' ? '' : `, com a regra "${r.nome}"`}.`);
  salvar(); fecharOverlay(); Iso.set({ escuro: 0 }); render();
  som('festa'); if (typeof confete === 'function') confete(120, 2400);
  if (typeof enviarNuvem === 'function') enviarNuvem(true);
  falar([
    { quem: 'Tio Ernesto', retrato: '👴', texto: `Vendeu tudo e voltou para a minha salinha?! Você não sossega mesmo. A chave continua embaixo do vaso.` },
    { quem: 'Narrador', retrato: r.icone, texto: r.id === 'livre' ? 'Mesma sala, mais experiência. Qual vai ser o negócio desta vez?' : `Regra desta partida: ${r.nome}. ${r.desc} Qual vai ser o negócio desta vez?` },
  ], () => { if (!estado.segmento) abrirNotebook(); });
}

// ---------- telas ----------
const pontosTxt = n => pl(n, 'ponto');
const bolinhas = (tem, novo, max) => `<span class="leg-niveis" role="img" aria-label="Nível ${novo} de ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < tem ? 'tem' : i < novo ? 'novo' : ''}"></i>`).join('')}</span>`;
const vendasFeitas = () => legadoConta().historico;

// aba Legado, no painel de Metas
function htmlLegado() {
  const l = legadoConta(), nv = estado.metas.nivel, liberado = nv >= LEGADO.nivelMin, r = regraAtual();
  const pts = pontosDestaPartida(), prox = LEGADO.nivelMin + (Math.floor((nv - LEGADO.nivelMin) / LEGADO.niveisPorPonto) + 1) * LEGADO.niveisPorPonto;
  const tem = VANTAGENS_LEGADO.filter(x => l.vant[x.id]);
  return `
    <p class="sub-card">Venda o império, volte para a salinha do Tio Ernesto e recomece com vantagens que ficam para sempre.</p>
    <div class="imp-camada">
      <div class="imp-topo"><span>🏛️</span><div><strong>${liberado ? 'Seu império já pode ser vendido' : `Disponível no nível ${LEGADO.nivelMin}`}</strong>
        <small>${liberado ? `Se vender agora, você ganha ${pontosTxt(pts)}. No nível ${prox}, ganha mais 1.` : `Você está no nível ${nv}. ${LEGADO.nivelMin - nv === 1 ? 'Falta 1 nível' : `Faltam ${LEGADO.nivelMin - nv} níveis`}.`}</small>
        ${r.id !== 'livre' ? `<small>Regra desta partida: ${r.nome} (+${pontosTxt(r.bonus)} na venda).</small>` : ''}</div></div>
      ${liberado ? '<div class="acoes"><button class="btn btn-primario" id="leg-abrir">Ver como fica</button></div>' : ''}
    </div>
    ${saldoLegado() ? `<div class="aviso aviso-ok">Você tem ${pontosTxt(saldoLegado())} para usar na próxima venda.</div>` : ''}
    <h4>Vantagens</h4>
    ${(tem.length ? tem : VANTAGENS_LEGADO).map(x => { const n = l.vant[x.id] || 0;
      return `<div class="ben-card ${n ? 'ativo' : ''}"><span class="ben-icone">${x.icone}</span><div class="ben-info"><strong>${x.nome}</strong><small>${x.txt(x.valores[Math.max(0, n - 1)])}</small></div>${bolinhas(n, n, x.valores.length)}</div>`; }).join('')}
    ${l.historico.length ? `<h4>Impérios vendidos</h4>${l.historico.slice().reverse().map(h => { const s = SEGMENTOS.find(x => x.id === h.seg);
      return `<div class="ben-card"><span class="ben-icone">${s ? s.icone : '🏛️'}</span><div class="ben-info"><strong>${esc(h.empresa || (s ? s.nome : 'Império'))}</strong>
        <small>Nível ${h.nivel} · dia ${h.dia.toLocaleString('pt-BR')} · ${fmt(h.patr)}${h.dia20 ? `<br>Nível 20 no dia ${h.dia20}` : ''}${h.regra !== 'livre' ? `<br>Regra: ${defRegra(h.regra).nome}` : ''}</small></div></div>`; }).join('')}` : ''}`;
}
function ligarLegado() { const b = $('leg-abrir'); if (b) b.onclick = () => abrirLegado(); }

// três passos: regra, vantagens e confirmação. Nada muda antes do último botão.
let escolhaLegado = null;
function abrirLegado(passo = 0) {
  if (!podeVenderImperio()) return;
  const l = legadoConta(), ganho = pontosDestaPartida();
  if (!escolhaLegado || !passo && escolhaLegado.corrida !== estado.corrida) escolhaLegado = { corrida: estado.corrida, regra: 'livre', vant: { ...l.vant } };
  const e = escolhaLegado, resta = saldoLegado() + ganho - (custoVantagens(e.vant) - custoVantagens(l.vant));
  const vencidas = new Set(vendasFeitas().map(h => h.regra)), regra = defRegra(e.regra);
  let corpo, avancar;
  if (passo === 0) {
    avancar = 'Escolher vantagens';
    corpo = `<h2>Regra da próxima partida</h2>
      <p class="sub-card">Uma regra deixa o jogo mais difícil e vale mais pontos quando você vender o próximo império.</p>
      <div class="dif-opcoes">${REGRAS_LEGADO.map(r => `<button type="button" class="dif-opcao ${r.id === e.regra ? 'ativo' : ''}" data-regra="${r.id}" aria-pressed="${r.id === e.regra}">
        <span class="dif-icone">${r.icone}</span><span class="dif-texto"><strong>${r.nome}</strong><small>${r.desc}</small>
        ${r.bonus ? `<small class="leg-bonus">+${pontosTxt(r.bonus)}${vencidas.has(r.id) ? ' · já vencida' : ''}</small>` : ''}</span></button>`).join('')}</div>`;
  } else if (passo === 1) {
    avancar = 'Revisar';
    corpo = `<h2>Vantagens permanentes</h2>
      <p class="sub-card">A venda rende ${pontosTxt(ganho)}. O que sobrar fica guardado.</p>
      <div class="leg-saldo"><small>Pontos para usar</small><strong>${resta}</strong></div>
      ${VANTAGENS_LEGADO.map(x => { const tem = l.vant[x.id] || 0, n = e.vant[x.id] || 0, max = x.valores.length, custo = LEGADO.custo[n];
        return `<div class="ben-card leg-vant ${n ? 'ativo' : ''}"><span class="ben-icone">${x.icone}</span>
          <div class="ben-info"><strong>${x.nome}</strong><small>${x.txt(x.valores[Math.min(max - 1, n > tem || n === max ? n - 1 : n)])}</small>${bolinhas(tem, n, max)}</div>
          <div class="leg-botoes">${n > tem ? `<button class="btn-mini" data-menos="${x.id}" aria-label="Desfazer ${x.nome}">Desfazer</button>` : ''}
          ${n < max ? `<button class="btn-mini" data-mais="${x.id}" ${resta < custo ? 'disabled' : ''}>${pontosTxt(custo)}</button>` : '<small>Completa</small>'}</div></div>`; }).join('')}`;
  } else {
    avancar = 'Vender e recomeçar';
    const comprou = VANTAGENS_LEGADO.filter(x => e.vant[x.id]);
    corpo = `<h2>Vender ${esc(estado.empresa.nome || 'o império')}?</h2>
      <p class="sub-card">Não dá para desfazer.</p>
      <div class="leg-listas">
        <div class="aviso"><strong>Vai embora</strong><ul><li>Caixa, sala, móveis e equipe</li><li>Filiais, império e grupo</li><li>Nível ${estado.metas.nivel} e reputação</li></ul></div>
        <div class="aviso aviso-ok"><strong>Fica com você</strong><ul><li>Troféus e barras de ouro</li><li>Itens exclusivos, liga e amigos</li><li>Seu personagem e o bônus diário</li></ul></div>
      </div>
      <h4>Próxima partida</h4>
      <p class="leg-resumo">${regra.icone} ${regra.id === 'livre' ? 'Sem regra extra' : `${regra.nome}: ${regra.desc}`}</p>
      ${comprou.map(x => `<p class="leg-resumo">${x.icone} ${x.txt(x.valores[e.vant[x.id] - 1])}</p>`).join('')}
      ${resta ? `<p class="leg-resumo">Sobram ${pontosTxt(resta)} para a próxima venda.</p>` : ''}`;
  }
  const antes = ui.overlay.querySelector('.card-legado'), rolagem = antes && +antes.dataset.passo === passo ? antes.scrollTop : 0;
  abrirOverlay(`
    <div class="card card-largo card-legado" data-passo="${passo}">
      <button class="nav-fechar canto" id="leg-fechar" aria-label="Fechar">✕</button>
      <small class="leg-passo">Passo ${passo + 1} de 3</small>
      ${corpo}
      <div class="acoes"><button class="btn" id="leg-voltar">${passo ? 'Voltar' : 'Agora não'}</button>
        <button class="btn ${passo === 2 ? 'btn-perigo' : 'btn-primario'}" id="leg-ir">${avancar}</button></div>
    </div>`, 'fechavel');
  ui.overlay.querySelector('.card-legado').scrollTop = rolagem;
  $('leg-fechar').onclick = fecharOverlay;
  $('leg-voltar').onclick = () => passo ? abrirLegado(passo - 1) : abrirMetas('legado');
  $('leg-ir').onclick = () => { if (passo < 2) return abrirLegado(passo + 1); escolhaLegado = null; venderImperio(e.regra, e.vant); };
  ui.overlay.querySelectorAll('[data-regra]').forEach(b => b.onclick = () => { e.regra = b.dataset.regra; som('clique'); abrirLegado(0); });
  ui.overlay.querySelectorAll('[data-mais]').forEach(b => b.onclick = () => { e.vant[b.dataset.mais] = (e.vant[b.dataset.mais] || 0) + 1; som('moeda'); abrirLegado(1); });
  ui.overlay.querySelectorAll('[data-menos]').forEach(b => b.onclick = () => { e.vant[b.dataset.menos]--; som('clique'); abrirLegado(1); });
}

// ---------- avisos ----------
// uma vez por conta: quem chega ao nível 20 (ou já tinha passado dele) fica sabendo que o Legado existe
function verificarLegado() {
  if (!podeVenderImperio() || legadoConta().aviso) return;
  legadoConta().aviso = true; salvarConta();
  estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Você virou império! Se um dia enjoar de ser rico, dá para vender tudo e recomeçar na minha salinha com vantagens que ficam para sempre. Está em 🏆 Metas › Legado. Sem pressa.' });
  estado.naoLidas++;
  registrar('🏛️ Legado liberado: veja em Metas.');
}
// chamado ao subir de nível: guarda o dia do nível 20 e compara com o império anterior
function legadoSubiuNivel(nivel) {
  if (nivel !== LEGADO.nivelMin) return;
  estado.metas.dia20 = estado.dia;
  const melhor = Math.min(...vendasFeitas().filter(h => h.dia20).map(h => h.dia20));
  if (Number.isFinite(melhor) && estado.dia < melhor) registrar(`🏛️ Nível 20 no dia ${estado.dia}: ${pl(melhor - estado.dia, 'dia')} mais rápido que o seu melhor império.`);
}
