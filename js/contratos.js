// =============================================================
//  v2.67 · RITMO ENTRE OS NÍVEIS 5 E 9: o trecho em que o jogador
//  ficava muito tempo sem novidade.
//  · Contratos: uma empresa manda gente por 10 dias; dá para escolher
//    o tranquilo ou o puxado. Não cumprir paga uma parte, sem castigo.
//  · Passos: metas menores no caminho do próximo nível, com prêmio.
//  Os dois param no nível 10, quando chegam o grupo, o ranking e as filiais.
//  Carrega antes de game.js.
// =============================================================
const CONTRATO = {
  nivelMin: 5, nivelMax: 9, primeiro: 2, intervalo: 9, prazo: 10, procura: 0.1, parcial: 0.5,
  tipos: {
    tranquilo: { rotulo: 'Contrato tranquilo', meta: 0.9, dias: 2.5, minimo: 400, rep: 0 },
    puxado: { rotulo: 'Contrato puxado', meta: 1.2, dias: 4.5, minimo: 750, rep: 2 },
  },
};
const EMPRESAS_CONTRATO = [
  ['🏫', 'Escola Girassol'], ['🏥', 'Clínica Boa Vida'], ['🏨', 'Hotel Beira-Rio'], ['🏢', 'Condomínio das Palmeiras'],
  ['📚', 'Livraria Página Um'], ['🚌', 'Viação Horizonte'], ['🏗️', 'Construtora Tijolo Bom'], ['⚽', 'Clube do Bairro'],
];

const ctr = () => estado.contratos;
function garantirEstadoContratos() {
  const c = estado.contratos && typeof estado.contratos === 'object' ? estado.contratos : {}, n = (v, d = 0) => Number.isFinite(v) ? v : d;
  const a = c.atual, ok = a && typeof a === 'object' && CONTRATO.tipos[a.tipo] && a.alvo > 0 && Number.isFinite(a.valor) && Number.isFinite(a.fim) && Number.isFinite(a.e) && EMPRESAS_CONTRATO[a.e];
  estado.contratos = { prox: n(c.prox), feitos: Math.max(0, Math.floor(n(c.feitos))), ultima: n(c.ultima, -1), passos: Array.isArray(c.passos) ? c.passos.filter(x => typeof x === 'string') : [],
    atual: ok ? { tipo: a.tipo, e: a.e, alvo: a.alvo, valor: a.valor, prog: Math.max(0, n(a.prog)), fim: a.fim } : null };
}
const contratosLiberados = () => !!estado.metas && !!estado.negocio.aberto && estado.metas.nivel >= CONTRATO.nivelMin && estado.metas.nivel <= CONTRATO.nivelMax;
// clientes por dia que o negócio atendeu de verdade (a capacidade no papel pedia mais do que dava para cumprir)
function mediaAtendidos() {
  const n = estado.negocio, ult = n.historico[n.historico.length - 1];
  if (n.diasNoMes >= 5) return n.mes.clientes / n.diasNoMes;
  return ult && ult.clientes ? ult.clientes / 30 : ritmoDiario() * 0.7;
}
const alvoContrato = t => Math.max(1, Math.round(mediaAtendidos() * CONTRATO.prazo * t.meta));
const valorContrato = t => Math.round(Math.max(t.minimo, lucroDiarioEstimado() * t.dias) / 10) * 10;

// chamado no sorteio do dia (eventosDia): devolve true quando abriu a proposta
function contratosDia() {
  if (!estado.contratos || !contratosLiberados() || ctr().atual) return false;
  const c = ctr();
  if (!c.prox) { c.prox = estado.dia + CONTRATO.primeiro; return false; }
  if (estado.dia < c.prox) return false;
  proporContrato();
  return true;
}

function proporContrato() {
  const c = ctr(); let e;
  do e = Math.floor(Math.random() * EMPRESAS_CONTRATO.length); while (e === c.ultima);
  c.ultima = e; c.prox = estado.dia + CONTRATO.intervalo;   // recusou: volta outra daqui a alguns dias
  const [icone, nome] = EMPRESAS_CONTRATO[e];
  const aceitar = (tipo, alvo, valor) => {
    c.atual = { tipo, e, alvo, valor, prog: 0, fim: estado.dia + CONTRATO.prazo };
    addMod({ id: 'contrato', tipo: 'procura', valor: CONTRATO.procura, dias: CONTRATO.prazo, rotulo: `Contrato: ${nome}`, icone });
    if (typeof evento === 'function') evento('contrato_aceito', { tipo });
    return `Fechado! ${pl(alvo, 'cliente')} em ${CONTRATO.prazo} dias. Acompanhe em Objetivos.`;
  };
  mostrarEvento({ id: 'contrato', icone, titulo: nome, selo: 'Contrato', reaberto: true,
    texto: () => `A empresa quer indicar você para o pessoal dela durante ${CONTRATO.prazo} dias. Aparece mais gente, e você recebe um valor extra se atender o combinado.`,
    escolhas: () => [
      ...Object.entries(CONTRATO.tipos).map(([id, t]) => {
        const alvo = alvoContrato(t), valor = valorContrato(t);
        return { rotulo: t.rotulo, dica: `atender ${pl(alvo, 'cliente')} · recebe ${fmt(valor)}${t.rep ? ` · +${t.rep} de reputação` : ''}`, fazer: () => aceitar(id, alvo, valor) };
      }),
      { rotulo: 'Agora não', dica: 'Sem custo', fazer: () => 'Sem problema. Daqui a alguns dias aparece outra proposta.' },
    ] });
}

// fim de cada dia (encerrarDia): conta os atendidos e confere os passos
function contratosFimDia(d) {
  if (!estado.contratos) return;
  const c = ctr(), a = c.atual;
  if (a) {
    if (!d.fechado) a.prog += d.atendidos;
    const [icone, nome] = EMPRESAS_CONTRATO[a.e], t = CONTRATO.tipos[a.tipo], cumpriu = a.prog >= a.alvo;
    if (cumpriu || estado.dia >= a.fim) {
      const valor = cumpriu ? a.valor : Math.round(a.valor * CONTRATO.parcial * a.prog / a.alvo / 10) * 10;
      c.atual = null; c.prox = estado.dia + CONTRATO.intervalo;
      ganhar(valor);
      if (cumpriu) { c.feitos++; if (t.rep) mudarRep(t.rep); som('conquista'); }
      registrar(cumpriu ? `${icone} Contrato cumprido com ${nome}: ${fmt(valor)}.` : `${icone} O contrato com ${nome} acabou em ${a.prog} de ${a.alvo} clientes: ${fmt(valor)}.`);
      toast(cumpriu ? `Contrato cumprido! +${fmt(valor)}${t.rep ? ` e +${t.rep} de reputação` : ''}` : `${nome}: ${a.prog} de ${a.alvo} clientes. Você recebeu ${fmt(valor)}`, icone);
      if (typeof evento === 'function') evento(cumpriu ? 'contrato_cumprido' : 'contrato_parcial', { tipo: a.tipo });
    }
  }
  conferirPassos();
}

// ---------- passos até o próximo nível ----------
const passo = (id, premio, texto, atual, alvo, dinheiro) => ({ id, premio, texto, atual, alvo, dinheiro });
const PASSOS = {   // chave = nível atual do jogador
  5: [passo('5a', 500, 'Lançar uma campanha', () => st().campanhas || 0, 1), passo('5b', 600, 'Cumprir um contrato', () => ctr().feitos, 1), passo('5c', 600, 'Faturar US$ 5.000 num mês', () => faturamentoRecorde(), 5000, true)],
  6: [passo('6a', 700, 'Ter 2 pessoas na equipe', () => equipe().length, 2), passo('6b', 800, 'Cumprir 2 contratos', () => ctr().feitos, 2), passo('6c', 800, 'Patrimônio de US$ 12.000', () => patrimonio(), 12000, true)],
  7: [passo('7a', 800, 'Chegar a 30 de reputação', () => estado.reputacao, 30), passo('7b', 900, 'Faturar US$ 9.500 num mês', () => faturamentoRecorde(), 9500, true), passo('7c', 900, 'Cumprir 4 contratos', () => ctr().feitos, 4)],
  8: [passo('8a', 900, 'Chegar a 45 de reputação', () => estado.reputacao, 45), passo('8b', 1000, 'Cumprir 6 contratos', () => ctr().feitos, 6), passo('8c', 1000, 'Faturar US$ 13.000 num mês', () => faturamentoRecorde(), 13000, true)],
};
const passosDoNivel = () => (estado.metas && PASSOS[estado.metas.nivel]) || [];
function conferirPassos() {
  if (!estado.contratos || !estado.negocio.aberto) return;
  passosDoNivel().forEach(p => {
    if (ctr().passos.includes(p.id) || p.atual() < p.alvo) return;
    ctr().passos.push(p.id);
    ganhar(p.premio);
    registrar(`🪜 Passo cumprido: ${p.texto} (+${fmt(p.premio)}).`);
    toast(`${p.texto}: +${fmt(p.premio)}`, '🪜');
    if (typeof evento === 'function') evento('passo_cumprido', { tipo: p.id });
  });
}

// ---------- painel de objetivos ----------
const barraObj = (icone, nome, premio, txt, pct) => `<li class="obj semanal"><span class="sem-ic">${svgIcone(icone)}</span>
  <div class="sem-corpo"><div class="sem-topo"><strong>${esc(nome)}</strong><span class="sem-premio">${premio}</span></div>
    <div class="sem-barra"><i style="width:${Math.max(0, Math.min(100, Math.round(pct)))}%"></i><span>${txt}</span></div></div></li>`;
function htmlContratos() {
  if (!emJogo() || !estado.contratos || !estado.negocio.aberto) return '';
  const a = ctr().atual, ps = passosDoNivel(), i = ps.findIndex(p => !ctr().passos.includes(p.id));
  let h = '', passos = '';
  if (i >= 0) {
    const p = ps[i], v = x => p.dinheiro ? fmt(Math.max(0, x)) : Math.floor(x).toLocaleString('pt-BR');
    passos = `<li class="obj-titulo obj-semana">${svgIcone('alvo')}<span>Passos até o nível ${estado.metas.nivel + 1}</span><em>${i + 1} de ${ps.length}</em></li>`
      + barraObj('alvo', p.texto, `+${fmt(p.premio)}`, `${v(p.atual())} / ${v(p.alvo)}`, p.atual() / p.alvo * 100);
  }
  if (a) {
    const r = Math.max(1, a.fim - estado.dia);
    h += `<li class="obj-titulo obj-semana">${svgIcone('acordo')}<span>Contrato</span><em>${r === 1 ? 'último dia' : `faltam ${r} dias`}</em></li>`
      + barraObj('acordo', EMPRESAS_CONTRATO[a.e][1], `+${fmt(a.valor)}`, `${a.prog} / ${pl(a.alvo, 'cliente')}`, a.prog / a.alvo * 100);
  }
  return h + passos;   // o contrato tem prazo: vem primeiro
}
