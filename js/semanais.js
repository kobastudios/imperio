// =============================================================
//  METAS DA SEMANA — 3 desafios curtos por semana de jogo, com
//  recompensa na hora e bônus por fechar a semana perfeita
// =============================================================
//  Cada meta: alvo() calcula o objetivo pelo tamanho atual do negócio;
//  dia(m, d) atualiza m.prog ao fim de cada dia (d = resumo do dia).
//  manter: true → precisa valer a semana inteira; falha no primeiro dia que não vale.

const SEMANA_DIAS = 7;
// clientes por dia que o negócio consegue de fato atender hoje
const ritmoDiario = () => {
  try { return Math.max(1, Math.min(capacidade().efetiva, demandaEsperada())); } catch (e) { return 1; }
};

const METAS_SEMANA = [
  { id: 'clientes', icone: '🤝', fmt: 'num', premio: 'dinheiro',
    nome: a => `Atender ${a} clientes`, cond: () => true,
    alvo: f => Math.max(5, Math.round(ritmoDiario() * 6 * 0.8 * f)),
    dia: (m, d) => { if (!d.fechado) m.prog += d.atendidos; } },
  { id: 'faturar', icone: '💰', fmt: 'dinheiro', premio: 'dinheiro',
    nome: a => `Faturar ${fmt(a)} na semana`, cond: () => true,
    alvo: f => Math.max(200, Math.round(ritmoDiario() * 6 * 0.75 * ticketAtual() * f / 50) * 50),
    dia: (m, d) => { if (!d.fechado) m.prog += d.receita; } },
  { id: 'sem_perder', icone: '😊', fmt: 'num', premio: 'rep',
    nome: a => `${a} dias sem nenhum cliente ir embora`, cond: () => true,
    alvo: f => Math.max(2, Math.round(4 * f)),
    dia: (m, d) => { if (!d.fechado && d.atendidos > 0 && d.perdidos === 0) m.prog++; } },
  { id: 'reputacao', icone: '⭐', fmt: 'rep', premio: 'dinheiro',
    nome: a => `Ganhar +${a} de reputação`, cond: () => estado.reputacao < 92,
    alvo: () => estado.reputacao < 40 ? 3 : estado.reputacao < 70 ? 2 : 1,
    dia: m => { m.prog = Math.max(0, estado.reputacao - m.base); } },
  { id: 'recorde_dia', icone: '🚀', fmt: 'dinheiro', premio: 'energia',
    nome: a => `Ter um dia com ${fmt(a)} em vendas`, cond: () => true,
    alvo: () => Math.max(150, Math.round(ritmoDiario() * 1.1 * ticketAtual() / 10) * 10),
    dia: (m, d) => { if (!d.fechado) m.prog = Math.max(m.prog, d.receita); } },
  { id: 'caixa', icone: '🏦', fmt: 'dinheiro', premio: 'rep',
    nome: a => `Aumentar o caixa em ${fmt(a)}`, cond: () => lucroDiarioEstimado() > 20,
    alvo: f => Math.max(300, Math.round(lucroDiarioEstimado() * 4 * f / 50) * 50),
    dia: m => { m.prog = Math.max(0, estado.dinheiro - m.base); } },
  { id: 'campanha', icone: '📣', fmt: 'num', premio: 'dinheiro',
    nome: () => 'Lançar uma campanha de marketing', cond: () => estado.empresa.cnpj && estado.dinheiro > 1500,
    alvo: () => 1,
    dia: m => { m.prog = Math.max(0, (st().campanhas || 0) - m.base); } },
  { id: 'sala', icone: '🧹', manter: true, premio: 'rep',
    nome: () => 'Manter a sala acima de 80% a semana toda', cond: () => estado.sala.conservacao >= 85,
    alvo: () => 80, dia: m => estado.sala.conservacao >= m.alvo },
  { id: 'equipe_feliz', icone: '💜', manter: true, premio: 'energia',
    nome: () => 'Equipe toda com satisfação acima de 60%', cond: () => equipe().length >= 1,
    alvo: () => 60, dia: m => equipe().every(f => f.satisfacao >= m.alvo) },
  { id: 'energia', icone: '⚡', manter: true, premio: 'dinheiro',
    nome: () => 'Não deixar a energia cair abaixo de 30%', cond: () => true,
    alvo: () => 30, dia: m => estado.energia >= m.alvo },
];
// valor de partida de cada meta (para as que medem diferença)
const BASE_META = { reputacao: () => estado.reputacao, caixa: () => estado.dinheiro, campanha: () => st().campanhas || 0 };

const sem = () => estado.semanais;
function garantirEstadoSemanais() {
  estado.semanais = estado.semanais || { semana: 0, metas: [], perfeitas: 0 };
}
const numSemana = () => Math.floor((estado.dia - 1) / SEMANA_DIAS) + 1;
const diasRestantesSemana = () => SEMANA_DIAS - ((estado.dia - 1) % SEMANA_DIAS);
const defMetaSemana = id => METAS_SEMANA.find(m => m.id === id);

function valorPremio(tipo) {
  if (tipo === 'rep') return 1;
  if (tipo === 'energia') return 25;
  return Math.max(100, Math.round(lucroDiarioEstimado() * 0.5 / 10) * 10);
}
const textoPremio = (tipo, v) => tipo === 'rep' ? `+${v} ⭐` : tipo === 'energia' ? `+${v}% ⚡` : `+${fmt(v)}`;

function sortearMetasSemana() {
  const s = sem(), f = diasRestantesSemana() / SEMANA_DIAS;
  const ok = METAS_SEMANA.filter(m => { try { return m.cond(); } catch (e) { return false; } });
  const escolhidas = [];
  const pool = [...ok].sort(() => Math.random() - 0.5);
  for (const m of pool) {
    if (escolhidas.length >= 3) break;
    if (m.manter && escolhidas.some(x => x.manter)) continue;   // no máximo um "manter" por semana
    escolhidas.push(m);
  }
  s.semana = numSemana();
  s.metas = escolhidas.map(m => {
    const alvo = m.alvo(f);
    return { id: m.id, alvo, prog: 0, base: BASE_META[m.id] ? BASE_META[m.id]() : 0, feita: false, falhou: false, premio: valorPremio(m.premio) };
  });
}

function darPremio(m) {
  const def = defMetaSemana(m.id);
  if (def.premio === 'rep') mudarRep(m.premio);
  else if (def.premio === 'energia') estado.energia = Math.min(100, estado.energia + m.premio);
  else ganhar(m.premio);
}

function concluirMeta(m) {
  const def = defMetaSemana(m.id);
  m.feita = true;
  stat('metasSemanais');   // v1.75: conta para a liga
  darPremio(m);
  registrar(`📅 Meta da semana cumprida: ${def.nome(m.alvo)} (${textoPremio(def.premio, m.premio)}).`);
  toast(`Meta da semana: ${def.nome(m.alvo)}! ${textoPremio(def.premio, m.premio)}`, '🎯');
}

function fecharSemana() {
  const s = sem();
  s.metas.forEach(m => { if (!m.feita && !m.falhou && defMetaSemana(m.id).manter) concluirMeta(m); });
  const feitas = s.metas.filter(m => m.feita).length;
  if (s.metas.length && feitas === s.metas.length) {
    s.perfeitas = (s.perfeitas || 0) + 1;
    stat('semanasPerfeitas');
    const bonus = Math.max(200, Math.round(lucroDiarioEstimado() * 1.2 / 50) * 50);
    ganhar(bonus);
    registrar(`🏅 Semana perfeita! Bônus de ${fmt(bonus)}.`);
    toast(`Semana perfeita! Bônus de ${fmt(bonus)}`, '🏅');
    confete(90);
  } else if (s.metas.length) {
    toast(`Semana ${s.semana} encerrada: ${feitas} de ${s.metas.length} metas`, '📅');
  }
  s.metas = [];
}

// chamado no fim de cada dia (encerrarDia), já com estado.dia avançado
function semanaisDia(d) {
  if (!estado.negocio.aberto || !estado.segmento) return;
  const s = sem();
  s.metas.forEach(m => {
    if (m.feita || m.falhou) return;
    const def = defMetaSemana(m.id);
    if (!def) return;
    if (def.manter) { if (!def.dia(m, d)) m.falhou = true; return; }
    def.dia(m, d);
    if (m.prog >= m.alvo) concluirMeta(m);
  });
  if (s.semana && numSemana() !== s.semana) fecharSemana();
  if (!s.metas.length && diasRestantesSemana() >= 3) {
    sortearMetasSemana();
    toast('Novas metas da semana! Veja em 🎯 Objetivos.', '📅');
  }
}

// bloco mostrado no painel de objetivos
function htmlSemanais() {
  if (!estado.semanais || !sem().metas.length || !estado.negocio.aberto) return '';
  const s = sem(), r = diasRestantesSemana();
  const fmtV = (def, v) => def.fmt === 'dinheiro' ? fmt(v) : def.fmt === 'rep' ? (Math.floor(v * 10) / 10).toLocaleString('pt-BR') : Math.floor(v).toLocaleString('pt-BR');
  const itens = s.metas.map(m => {
    const def = defMetaSemana(m.id); if (!def) return '';
    let estadoTxt, pct;
    if (m.feita) { estadoTxt = '✅ Cumprida'; pct = 100; }
    else if (m.falhou) { estadoTxt = '❌ Não deu desta vez'; pct = 0; }
    else if (def.manter) { estadoTxt = `Mantendo · ${r === 1 ? 'falta 1 dia' : `faltam ${r} dias`}`; pct = Math.round((SEMANA_DIAS - r) / SEMANA_DIAS * 100); }
    else { estadoTxt = `${fmtV(def, m.prog)} / ${fmtV(def, m.alvo)}`; pct = Math.min(100, Math.round(m.prog / m.alvo * 100)); }
    // v1.84: ícone sempre no mesmo lugar, barra com o número dentro e prêmio num selo à direita
    const nomeIc = typeof EMOJI_ICONE !== 'undefined' && (EMOJI_ICONE[def.icone] || EMOJI_ICONE[String(def.icone).replace(/\uFE0F/g, '')]);
    const icone = typeof svgIcone === 'function' ? svgIcone(nomeIc || 'alvo') : def.icone;
    return `<li class="obj semanal ${m.feita ? 'feito' : ''} ${m.falhou ? 'falhou' : ''}">
      <span class="sem-ic">${icone}</span>
      <div class="sem-corpo"><div class="sem-topo"><strong>${esc(def.nome(m.alvo))}</strong><span class="sem-premio">${textoPremio(def.premio, m.premio)}</span></div>
        <div class="sem-barra"><i style="width:${pct}%"></i><span>${estadoTxt}</span></div></div>
    </li>`;
  }).join('');
  return `<li class="obj-titulo obj-semana">${svgIcone('calendario')}<span>Semana ${s.semana}</span><em>${r === 1 ? 'último dia' : `faltam ${r} dias`}</em></li>${itens}`;   // v1.88
}
