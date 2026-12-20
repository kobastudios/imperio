// =============================================================
//  v2.04 · CAIXA: previsão do fechamento, fôlego e peso da folha
//  Salário e contas saem de uma vez no fim do mês, então o caixa
//  parece cheio até o dia 30. Aqui o jogo avisa antes de quebrar.
// =============================================================

// contas que saem no fechamento (a mesma conta do fecharMes)
const contasDoMes = () => Math.round((op().fixo * multGrupoContas() + aluguelPonto() * multGrupoAluguel()) * dif().contas);

// extra: { salario, capacidade } de quem você está pensando em contratar
function previsaoCaixa(extra = {}) {
  const n = estado.negocio, o = op(), m = n.mes, ult = n.historico[n.historico.length - 1];
  const dias = 30 - n.diasNoMes, cap = capacidade(), dem = demandaEsperada();
  const porCliente = ticketAtual() - o.ticket * o.custoVar * multInsumos();
  const atende = mais => Math.min(dem, cap.moveisTotal, cap.pessoas + mais);
  const modelo = mais => (kitCompleto() ? atende(mais) : 0) * 26 / 30;   // domingo fecha
  // com uma semana de movimento vale o ritmo real do mês; antes disso, a estimativa
  const real = n.diasNoMes >= 7;
  const soma = modelo(extra.capacidade || 0) - modelo(0);
  const vendeDia = (real ? m.receita / n.diasNoMes : modelo(0) * ticketAtual()) + soma * ticketAtual();
  const margemDia = (real ? (m.receita - m.insumos) / n.diasNoMes : modelo(0) * porCliente) + soma * porCliente;
  const folha = folhaMensal() + (extra.salario || 0);
  const fixas = contasDoMes() + custoBeneficios(), parcela = n.emprestimo ? n.emprestimo.parcela : 0;
  // filiais, impostos e grupo: repete o que deram no último mês
  const v = k => +ult[k] || 0;   // meses antigos podem não ter todos os campos
  const outros = ult ? v('lucro') - (v('receita') - v('insumos') - v('salarios') - v('marketing') - v('contas') - v('parcela') - v('beneficios')) : 0;
  const fechamento = estado.dinheiro + margemDia * dias - (m.salarios || 0) - folha / 30 * dias - fixas - parcela + outros;
  const mensal = margemDia * 30 - folha - fixas - parcela + outros;
  const limite = limiteFalencia();
  // em quantos fechamentos a empresa quebra neste ritmo (1 = já neste mês)
  const meses = fechamento < limite ? 1 : mensal < 0 ? 2 + Math.floor((fechamento - limite) / -mensal) : Infinity;
  const nivel = meses === 1 ? 'critico' : fechamento < 0 || meses <= 3 ? 'alerta' : 'ok';
  return { dias, folha, fixas, parcela, faturamento: vendeDia * 30, fechamento, mensal, meses, nivel };
}

// uma frase que diz o risco sem enrolar
function fraseCaixa(p) {
  if (p.meses === 1) return `Neste ritmo o mês fecha com ${fmt(p.fechamento)} no caixa e a empresa quebra (limite: ${fmt(limiteFalencia())}).`;
  if (p.meses <= 3) return `Neste ritmo a empresa quebra em ${p.meses} meses: ela gasta ${fmt(-p.mensal)} a mais do que ganha por mês.`;
  if (p.fechamento < 0) return `Neste ritmo o mês fecha com o caixa negativo: ${fmt(p.fechamento)}.`;
  return `Neste ritmo o mês fecha com ${fmt(p.fechamento)} no caixa.`;
}
const pesoFolha = p => p.faturamento > 0 ? Math.round(p.folha / p.faturamento * 100) : null;

// quadro mostrado em Equipe e em Relatórios
function htmlCaixa() {
  if (!estado.negocio.aberto && !folhaMensal()) return '';
  const p = previsaoCaixa(), peso = pesoFolha(p), cor = peso === null || peso > 60 ? 'vermelho' : peso > 40 ? 'laranja' : 'verde';
  return `<div class="caixa-card caixa-${p.nivel}">
      <div class="org-topo"><strong>💵 Fim do mês</strong><span>${p.dias === 0 ? 'hoje' : `em ${pl(p.dias, 'dia')}`}</span></div>
      <p>${fraseCaixa(p)}</p>
      ${p.folha ? `<small>Folha de ${fmt(p.folha)}/mês${peso === null ? ' e ainda sem vendas' : `: ${peso}% do faturamento previsto (o saudável é até 40%)`}</small>
      <div class="sat-trilho"><div class="sat-${cor}" style="width:${peso === null ? 100 : Math.min(100, peso)}%"></div></div>` : ''}
      <small>Salários e contas (${fmt(p.folha + p.fixas + p.parcela)}) saem do caixa de uma vez no fechamento.</small>
    </div>`;
}

// contratar alguém que põe o caixa em risco pede um segundo toque
function avisoContratacao(salario, capacidadeExtra = 0) {
  const p = previsaoCaixa({ salario, capacidade: capacidadeExtra });
  return p.nivel === 'ok' ? '' : `⚠️ Com ${fmt(salario)} a mais, a folha vai a ${fmt(p.folha)}/mês. ${fraseCaixa(p)}`;
}

// etiqueta no relógio (recalcula no máximo a cada 2 s: o relógio atualiza o tempo todo)
let chipCaixaCache = { em: 0, html: '' };
function chipCaixa() {
  if (Date.now() - chipCaixaCache.em < 2000) return chipCaixaCache.html;
  const p = previsaoCaixa();
  const texto = p.meses === 1 ? `Falência no fim do mês · ${p.dias}d` : p.meses <= 3 ? `Falência em ${p.meses} meses` : 'Mês fecha no vermelho';
  chipCaixaCache = { em: Date.now(), html: p.nivel === 'ok' ? '' : `<button class="efeito ruim chip-caixa" data-caixa title="${esc(fraseCaixa(p))}">💵 ${texto}</button>` };
  return chipCaixaCache.html;
}

// fim de cada dia: um aviso por mês, e outro se piorar para risco de falência
function avisarCaixaDia() {
  const n = estado.negocio;
  if (!n.aberto || n.diasNoMes < 3) return;
  const p = previsaoCaixa(), mes = n.historico.length, grau = { ok: 0, alerta: 1, critico: 2 }[p.nivel];
  const antes = n.avisoCaixa && n.avisoCaixa.mes === mes ? n.avisoCaixa.grau : 0;
  if (grau <= antes) return;
  n.avisoCaixa = { mes, grau };
  toast(grau === 2 ? 'Risco de falência no fim do mês! Veja em Relatórios.' : 'Atenção ao caixa: veja a previsão em Relatórios.', '⚠️');
  const peso = pesoFolha(p), folhaPesa = peso === null ? p.folha > 0 : peso > 40;
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `Olhei suas contas e fiquei preocupado. ${fraseCaixa(p)} ${folhaPesa ? `A folha está em ${fmt(p.folha)} por mês, pesada para o que você vende. Segura as contratações.` : 'Segura os gastos e tenta trazer mais cliente.'}` });
  estado.naoLidas++;
}

// ---------- falência: para onde foi o dinheiro ----------
function dicaFalencia(r) {
  const fat = r.receita, pesa = v => v > fat * 0.4;
  if (r.salarios && pesa(r.salarios)) return `A folha custou ${fmt(r.salarios)} num mês em que você faturou ${fmt(fat)}. Da próxima vez, contrate só quando tiver cliente indo embora sem atendimento, e tente manter os salários em até 40% do faturamento. Cargos de gestão, como Diretor(a), são para quando a empresa crescer.`;
  if (r.marketing && pesa(r.marketing)) return `O marketing custou ${fmt(r.marketing)} para um faturamento de ${fmt(fat)}. Comece pelas campanhas baratas e só aumente quando elas derem retorno.`;
  if (r.parcela && pesa(r.parcela)) return `A parcela do empréstimo (${fmt(r.parcela)}) ficou pesada para o que a empresa vendia. Pegue valores menores e use o dinheiro no que traz cliente.`;
  if (r.perdidos > r.clientes * 0.3) return `${pl(r.perdidos, 'cliente')} foram embora sem atendimento neste mês. Mais móveis de atendimento, com gente para operar, teriam virado venda.`;
  if (pesa(r.contas)) return `As contas fixas (${fmt(r.contas)}) pesaram porque entrou pouco cliente. Cuide da limpeza e da decoração e faça uma campanha barata logo no começo do mês.`;
  return 'Guarde no caixa o bastante para pagar um mês de contas antes de fazer compras grandes.';
}
function htmlFalencia(r) {
  if (!r) return '';
  return `<h4>Para onde foi o dinheiro no mês ${r.mes}</h4>
    <table class="tabela tabela-caixa"><tr><td>Caixa no dia 30, já com as vendas do mês</td><td>${fmt(r.caixaAntes)}</td></tr></table>
    ${linhasRelatorio(r)}
    <div class="aviso aviso-info">💡 ${dicaFalencia(r)}</div>`;
}
