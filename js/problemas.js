// =============================================================
//  v2.56 · PROBLEMAS NA REDE: desafio para quem já é grande.
//  Com o império andando sozinho não havia mais o que decidir. Agora,
//  de tempos em tempos, uma região entra em apuros: rende menos, piora
//  a cada fechamento e, se ninguém resolver, unidades fecham.
//  Só anda com o jogo aberto (dias do jogo): quem ficou fora não perde nada.
//  Preços em "meses de lucro da região", para pesar em qualquer tamanho.
//  Carrega antes de game.js.
// =============================================================
const PROBLEMAS_CFG = {
  unidadesMin: 6, primeiro: 10, intervalo: 46, menosPorUnidade: 0.48, intervaloMin: 18, maxAbertos: 3,
  queda: [0.3, 0.5, 0.7],         // quanto a região deixa de render no 1º, 2º e 3º mês
  fecha: 0.34,                    // parte das unidades que fecha depois do 3º mês
  bonus: 0.2, bonusMeses: 3,      // resolveu investindo: a região rende mais por um tempo
  descPorVitoria: 0.02, descMax: 0.2,
};
const nomeEm = nome => (/^(Capital|Grande|Metrópole)/.test(nome) ? 'na ' : /^(México|Chile|Cairo)/.test(nome) ? 'no ' : 'em ') + nome;

// certa: resolve sempre · risco: chance pct() · troca: de graça, mas cobra de outro jeito
const TIPOS_PROBLEMA = {
  concorrente: { icone: '🦈', titulo: 'Concorrente forte',
    texto: l => `Uma rede grande abriu lojas ao lado das suas unidades ${l} e está levando os clientes.`,
    certa: { rotulo: 'Fazer uma campanha forte', custo: 2.2, ok: 'A cidade só fala da sua marca. O concorrente recuou.' },
    risco: { rotulo: 'Baixar os preços', custo: 0.8, pct: () => 35 + estado.reputacao * 0.3, ok: 'Os clientes voltaram, e o concorrente não aguentou a disputa.', erro: 'O concorrente baixou ainda mais. A situação piorou.' },
    troca: { tipo: 'vender', pct: 0.75, rotulo: 'Vender uma unidade para ele', ok: 'Ele ficou com uma loja e deixou o resto em paz.' } },
  gerente: { icone: '🚪', titulo: 'Gerente pediu demissão',
    texto: l => `O gerente regional saiu, e as unidades ${l} estão sem comando.`,
    certa: { rotulo: 'Contratar um executivo experiente', custo: 2.1, ok: 'O novo gerente arrumou a casa na primeira semana.' },
    risco: { rotulo: 'Promover alguém da equipe', custo: 0.5, pct: () => 30 + 8 * equipe().reduce((m, f) => Math.max(m, f.hab || 0), 0), ok: 'A pessoa certa estava dentro de casa. A equipe adorou.', erro: 'Ainda não estava na hora: a pessoa se perdeu no cargo. A situação piorou.' },
    troca: { tipo: 'render', pct: 0.4, meses: 6, rotulo: 'Dividir o trabalho com outra região', ok: 'Dá para levar assim por uns meses, com menos resultado.' } },
  qualidade: { icone: '😡', titulo: 'Reclamações em série',
    texto: l => `As unidades ${l} descuidaram do padrão, e os clientes estão reclamando na internet.`,
    certa: { rotulo: 'Reformar as lojas', custo: 2.2, ok: 'Lojas novas, equipe treinada. As reclamações viraram elogios.' },
    risco: { rotulo: 'Treinar a equipe', custo: 0.7, pct: () => 40 + estado.sala.conservacao * 0.25, ok: 'O treinamento resolveu. O atendimento melhorou muito.', erro: 'O treinamento não bastou. A situação piorou.' },
    troca: { tipo: 'rep', pct: 10, rotulo: 'Pedir desculpas em público', ok: 'O pedido acalmou os clientes, mas todo mundo ficou sabendo.' } },
  fornecedor: { icone: '🚚', titulo: 'Fornecedor falhou',
    texto: l => `O fornecedor parou de entregar, e está faltando produto nas unidades ${l}.`,
    certa: { rotulo: 'Montar um estoque próprio', custo: 2.1, ok: 'Com estoque próprio, não falta mais nada.' },
    risco: { rotulo: 'Negociar com outro fornecedor', custo: 0.6, pct: () => 55, ok: 'O fornecedor novo entrega no prazo e cobra menos.', erro: 'O fornecedor novo também atrasou. A situação piorou.' },
    troca: { tipo: 'render', pct: 0.45, meses: 5, rotulo: 'Trabalhar com menos produtos', ok: 'Vai vender menos por uns meses, mas a loja não para.' } },
  crise: { icone: '📉', titulo: 'Crise na região',
    texto: l => `Uma fábrica grande fechou, e as famílias ${l} cortaram gastos.`,
    certa: { rotulo: 'Criar uma linha mais barata', custo: 2.4, ok: 'A linha nova caiu no gosto da região e segurou as vendas.' },
    risco: { rotulo: 'Esperar a economia melhorar', custo: 0, pct: () => 40, ok: 'Outra empresa se instalou por lá, e o movimento voltou.', erro: 'Ainda não melhorou. A situação piorou.' },
    troca: { tipo: 'vender', pct: 0.6, rotulo: 'Vender uma unidade com desconto', ok: 'Com uma loja a menos, a região voltou a dar conta.' } },
};

const prob = () => estado.problemas;
function garantirEstadoProblemas() {
  const p = estado.problemas && typeof estado.problemas === 'object' ? estado.problemas : {};
  const n = (v, d = 0) => Number.isFinite(v) ? v : d;
  const regiaoOk = x => x && defCamada(x.c) && defCamada(x.c).regioes[x.r];
  estado.problemas = {
    lista: (Array.isArray(p.lista) ? p.lista : []).filter(x => regiaoOk(x) && Object.prototype.hasOwnProperty.call(TIPOS_PROBLEMA, x.tipo)).slice(0, PROBLEMAS_CFG.maxAbertos)
      .map(x => ({ tipo: x.tipo, c: x.c, r: x.r, etapa: Math.max(0, Math.min(PROBLEMAS_CFG.queda.length - 1, Math.floor(n(x.etapa)))), dia: n(x.dia, 1), tentou: !!x.tentou })),
    efeitos: (Array.isArray(p.efeitos) ? p.efeitos : []).filter(x => regiaoOk(x) && Number.isFinite(x.v) && x.meses > 0).slice(0, 40).map(x => ({ c: x.c, r: x.r, v: Math.max(-0.5, Math.min(0.5, x.v)), meses: Math.min(12, x.meses) })),
    prox: n(p.prox), vencidos: Math.max(0, Math.floor(n(p.vencidos))), perdidas: Math.max(0, Math.floor(n(p.perdidas))), ultimo: typeof p.ultimo === 'string' ? p.ultimo : '',
  };
}

// ---------- números ----------
const unidadesProblema = p => unidadesDe(defCamada(p.c), p.r).length;
const problemasAbertos = () => estado.problemas ? prob().lista.filter(p => unidadesProblema(p) > 0) : [];
const problemasLiberados = () => !!estado.imperio && !!estado.negocio.aberto && unidadesRegionais() >= PROBLEMAS_CFG.unidadesMin;
const localProblema = p => nomeEm(defCamada(p.c).regioes[p.r][0]);
const quedaProblema = p => PROBLEMAS_CFG.queda[p.etapa];
const fechamProblema = p => Math.max(1, Math.round(unidadesProblema(p) * PROBLEMAS_CFG.fecha));
const lucroRegiao = p => { const c = defCamada(p.c); return unidadesDe(c, p.r).reduce((s, u) => s + lucroUnidade(c, p.r, u.m), 0); };
const custoProblema = (p, meses) => Math.round(Math.max(lucroRegiao(p), lucroMaduroRegiao(defCamada(p.c), p.r)) * meses * (1 - Math.min(PROBLEMAS_CFG.descMax, prob().vencidos * PROBLEMAS_CFG.descPorVitoria)) / 100) * 100;
const chanceProblema = t => Math.round(Math.max(20, Math.min(85, t.risco.pct())));
const diasFechamento = () => Math.max(1, 30 - (estado.negocio.diasNoMes || 0));
// usado no fechamento do império: quanto a região rende em relação ao normal
function multRegiao(cid, r) {
  if (!estado.problemas) return 1;
  const p = problemasAbertos().find(x => x.c === cid && x.r === r);
  return (p ? 1 - quedaProblema(p) : 1) * prob().efeitos.filter(e => e.c === cid && e.r === r).reduce((m, e) => m * (1 + e.v), 1);
}

// ---------- surgir ----------
// a região que mais rende tem mais chance de ser atingida: é ali que dói
function problemasDia() {
  if (!estado.problemas || !problemasLiberados()) return false;
  const e = prob();
  if (!e.prox) { e.prox = estado.dia + PROBLEMAS_CFG.primeiro; return false; }
  if (estado.dia < e.prox) return false;
  const passo = Math.max(PROBLEMAS_CFG.intervaloMin, PROBLEMAS_CFG.intervalo - unidadesRegionais() * PROBLEMAS_CFG.menosPorUnidade);
  e.prox = estado.dia + Math.round(passo * (0.8 + Math.random() * 0.4) / Math.max(0.5, dif().eventos));
  const abertos = problemasAbertos();
  if (abertos.length >= PROBLEMAS_CFG.maxAbertos) return false;
  const ops = [];
  CAMADAS.forEach(c => c.regioes.forEach((_, r) => { if (unidadesDe(c, r).length && !abertos.some(p => p.c === c.id && p.r === r)) ops.push({ c: c.id, r, w: lucroRegiao({ c: c.id, r }) }); }));
  if (!ops.length) return false;
  let x = Math.random() * ops.reduce((s, o) => s + o.w, 0), reg = ops[0];
  for (const o of ops) { x -= o.w; if (x <= 0) { reg = o; break; } }
  const tipos = Object.keys(TIPOS_PROBLEMA).filter(t => t !== e.ultimo), tipo = tipos[Math.floor(Math.random() * tipos.length)];
  const p = { tipo, c: reg.c, r: reg.r, etapa: 0, dia: estado.dia, tentou: false };
  e.ultimo = tipo; e.lista = [...abertos, p];
  evento('problema_rede', { tipo, nivel: estado.metas.nivel });
  mostrarProblema(p, true);
  return true;
}

// ---------- resolver ----------
function fimProblema(p, venceu) {
  prob().lista = prob().lista.filter(x => x !== p);
  if (venceu) prob().vencidos++;
}
function efeitoRegiao(p, v, meses) { prob().efeitos.push({ c: p.c, r: p.r, v, meses }); }
function respostasProblema(p) {
  const t = TIPOS_PROBLEMA[p.tipo], pc = v => Math.round(v * 100), cc = custoProblema(p, t.certa.custo), cr = custoProblema(p, t.risco.custo), chance = chanceProblema(t), l = [];
  l.push({ rotulo: t.certa.rotulo, custo: cc, dica: `${fmt(cc)} · resolve · região +${pc(PROBLEMAS_CFG.bonus)}% por ${pl(PROBLEMAS_CFG.bonusMeses, 'mês', 'meses')}`,
    fazer: () => { pagar(cc); fimProblema(p, true); efeitoRegiao(p, PROBLEMAS_CFG.bonus, PROBLEMAS_CFG.bonusMeses); return t.certa.ok; } });
  if (!p.tentou) l.push({ rotulo: t.risco.rotulo, custo: cr, dica: `${cr ? fmt(cr) : 'Sem custo'} · ${chance}% de chance de resolver`,
    fazer: () => {
      if (cr) pagar(cr);
      if (Math.random() * 100 < chance) { fimProblema(p, true); return t.risco.ok; }
      p.tentou = true; p.etapa = Math.min(PROBLEMAS_CFG.queda.length - 1, p.etapa + 1);
      return `${t.risco.erro} A região agora rende ${pc(quedaProblema(p))}% menos.`;
    } });
  const k = t.troca, us = unidadesDe(defCamada(p.c), p.r), u = us[us.length - 1];
  if (k.tipo === 'vender') {
    const v = Math.round(u.c * k.pct * (1 - fatiaAcionistas()) / 100) * 100;
    l.push({ rotulo: k.rotulo, dica: `recebe ${fmt(v)} · fica com ${pl(us.length - 1, 'unidade')} ali`,
      fazer: () => { impe().unidades[chaveRegiao(defCamada(p.c), p.r)] = us.slice(0, -1); ganhar(v); fimProblema(p, false); return k.ok; } });
  } else if (k.tipo === 'render') {
    l.push({ rotulo: k.rotulo, dica: `Sem custo · região −${pc(k.pct)}% por ${pl(k.meses, 'mês', 'meses')}`,
      fazer: () => { fimProblema(p, false); efeitoRegiao(p, -k.pct, k.meses); return k.ok; } });
  } else l.push({ rotulo: k.rotulo, dica: `Sem custo · −${k.pct} de reputação`, fazer: () => { mudarRep(-k.pct); fimProblema(p, false); return k.ok; } });
  return l;
}
const avisoProblema = p => p.etapa >= PROBLEMAS_CFG.queda.length - 1
  ? `Se nada mudar, ${fechamProblema(p) === 1 ? 'uma unidade fecha' : `${fechamProblema(p)} unidades fecham`} em ${pl(diasFechamento(), 'dia')}.`
  : `Piora no fechamento do mês, em ${pl(diasFechamento(), 'dia')}.`;
function mostrarProblema(p, novo) {
  const t = TIPOS_PROBLEMA[p.tipo], q = Math.round(quedaProblema(p) * 100);
  mostrarEvento({
    id: 'problema_' + p.tipo, icone: t.icone, selo: 'Problema na rede', titulo: `${t.titulo} ${localProblema(p)}`, reaberto: !novo,
    texto: () => `${t.texto(localProblema(p))} A região rende ${q}% menos. ${avisoProblema(p)}`,
    escolhas: () => [...respostasProblema(p), { rotulo: 'Decidir depois', dica: 'fica em Império › Problemas', adiar: true, fazer: () => 'O problema continua lá. Quando decidir, abra Império › Problemas.' }],
  });
}

// ---------- fechamento do mês (chamado depois do império) ----------
function fecharMesProblemas() {
  if (!estado.problemas) return;
  const e = prob();
  e.efeitos.forEach(x => x.meses--); e.efeitos = e.efeitos.filter(x => x.meses > 0);
  e.lista = problemasAbertos();
  e.lista.slice().forEach(p => {
    p.tentou = false;
    const onde = localProblema(p);
    if (estado.dia - p.dia < 10) return;   // apareceu há poucos dias: o primeiro fechamento não conta
    if (p.etapa < PROBLEMAS_CFG.queda.length - 1) { p.etapa++; registrar(`🚨 ${TIPOS_PROBLEMA[p.tipo].titulo} ${onde}: piorou, a região rende ${Math.round(quedaProblema(p) * 100)}% menos.`); return; }
    const n = fechamProblema(p), k = chaveRegiao(defCamada(p.c), p.r);
    impe().unidades[k] = impe().unidades[k].slice(0, -n);
    e.perdidas += n; fimProblema(p, false);
    registrar(`🚨 ${n === 1 ? 'Uma unidade fechou' : `${n} unidades fecharam`} ${onde}. O problema ficou sem solução por tempo demais.`);
    toast(`${n === 1 ? 'Uma unidade fechou' : `${n} unidades fecharam`} ${onde}`, '🚨');
  });
}

// ---------- telas ----------
function htmlProblemas() {
  const e = prob(), l = problemasAbertos(), desc = Math.round(Math.min(PROBLEMAS_CFG.descMax, e.vencidos * PROBLEMAS_CFG.descPorVitoria) * 100);
  return `<p class="sub-card">Rede grande tem problema grande. Eles só pioram com o jogo aberto: enquanto você está fora, nada muda.</p>
    ${l.length ? l.map((p, i) => { const t = TIPOS_PROBLEMA[p.tipo];
      return `<div class="imp-camada"><div class="imp-topo"><span>${t.icone}</span><div><strong>${t.titulo} ${localProblema(p)}</strong>
        <small>A região rende ${Math.round(quedaProblema(p) * 100)}% menos. ${avisoProblema(p)}</small></div></div>
        <div class="acoes"><button class="btn btn-primario" data-problema="${i}">Resolver</button></div></div>`; }).join('')
      : `<div class="aviso aviso-ok">${problemasLiberados() ? 'Tudo em ordem na rede.' : `Os problemas começam quando a rede tem ${PROBLEMAS_CFG.unidadesMin} unidades em outras cidades.`}</div>`}
    <div class="detalhe-numeros"><div><small>Resolvidos</small><strong>${e.vencidos}</strong></div><div><small>Unidades perdidas</small><strong>${e.perdidas}</strong></div><div><small>Desconto por experiência</small><strong>${desc}%</strong></div></div>
    <p class="sub-card">Cada problema resolvido deixa os próximos ${PROBLEMAS_CFG.descPorVitoria * 100}% mais baratos, até ${PROBLEMAS_CFG.descMax * 100}%.</p>`;
}
function ligarProblemas() {
  const l = problemasAbertos();
  ui.overlay.querySelectorAll('[data-problema]').forEach(b => b.onclick = () => { const p = l[+b.dataset.problema]; if (p && problemasAbertos().includes(p)) mostrarProblema(p); });
}
// linha no painel de objetivos
function htmlObjProblemas() {
  const l = emJogo() ? problemasAbertos() : [];
  if (!l.length) return '';
  const p = l.slice().sort((a, b) => b.etapa - a.etapa)[0];
  return `<li class="obj ativo"><span class="obj-icone">🚨</span><div><strong>${l.length > 1 ? `${l.length} problemas na rede` : `${TIPOS_PROBLEMA[p.tipo].titulo} ${localProblema(p)}`}</strong><small>${avisoProblema(p)} Abra Império › Problemas.</small></div></li>`;
}
