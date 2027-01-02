// =============================================================
//  BOLSA E VENDAS (v1.36)
//  · Vender unidades do império (devolve parte do que custaram).
//  · Vender a loja principal e recomeçar em outro ramo: a marca,
//    o império, o grupo e o caixa continuam seus.
//  · Abrir capital (IPO): vende 20% da empresa na bolsa e recebe
//    o dinheiro na hora. Depois dá para vender mais ações (até 49%,
//    para não perder o controle) ou recomprar. Os acionistas ficam
//    com a parte deles do lucro todo mês, e a ação sobe e desce.
// =============================================================

const BOLSA = {
  nivel: 30,              // libera abrir capital
  minimo: 20e6,           // valor de mercado mínimo para o IPO
  ipo: 0.2,               // fatia vendida no IPO
  oferta: 0.1,            // cada nova oferta de ações
  maximo: 0.49,           // acima disso você perderia o controle
  recompra: 0.05,         // fatia recomprada de cada vez
  premioRecompra: 0.1,    // recomprar custa 10% acima da cotação
  taxas: 0.05,            // bancos e corretoras ficam com 5% de cada oferta
  intervalo: 180,         // dias entre uma oferta e outra
  acoes: 1e6,             // número de ações da empresa (só para mostrar a cotação)
  multiploLucro: 24,      // o mercado paga 2 anos de lucro além do que a empresa tem
};
const VENDA = {
  unidade: 0.6,           // vender uma unidade do império devolve 60% do que custou
  multiploLoja: 24,       // a loja principal vale 24 meses do lucro dela
  repNova: 0.5,           // no ramo novo, metade da reputação vem junto (a marca é a mesma)
};

function garantirEstadoBolsa() {
  const b = estado.bolsa && typeof estado.bolsa === 'object' ? estado.bolsa : {};
  b.pct = Number.isFinite(b.pct) ? Math.max(0, Math.min(BOLSA.maximo, b.pct)) : 0;
  b.humor = Number.isFinite(b.humor) ? Math.max(0.5, Math.min(1.6, b.humor)) : 1;
  b.ultimaOferta = Number.isFinite(b.ultimaOferta) ? b.ultimaOferta : -9999;
  b.precoIpo = Number.isFinite(b.precoIpo) ? b.precoIpo : 0;
  b.historico = Array.isArray(b.historico) ? b.historico.filter(Number.isFinite).slice(-12) : [];
  b.lucroAnterior = Number.isFinite(b.lucroAnterior) ? b.lucroAnterior : 0;
  estado.bolsa = b;
}
const bol = () => estado.bolsa;
const fatiaAcionistas = () => estado && estado.bolsa ? estado.bolsa.pct : 0;
const capitalAberto = () => fatiaAcionistas() > 0;

// ---------- números ----------
// a empresa inteira (antes de tirar a parte dos acionistas)
const operacoesInteiras = () => valorOperacoes() / Math.max(0.01, 1 - fatiaAcionistas());
// lucro da empresa inteira (somando de volta a parte que foi para os acionistas)
function lucroEmpresaInteira() {
  const h = estado.negocio.historico.slice(-3);
  return h.length ? Math.max(0, h.reduce((s, r) => s + (r.lucro || 0) + (r.dividendos || 0), 0) / h.length) : 0;
}
const valorMercado = () => Math.round(operacoesInteiras() + lucroEmpresaInteira() * BOLSA.multiploLucro);
const cotacao = () => valorMercado() * bol().humor / BOLSA.acoes;
const valorOferta = f => Math.round(cotacao() * BOLSA.acoes * f * (1 - BOLSA.taxas));
const custoRecompra = f => Math.round(cotacao() * BOLSA.acoes * f * (1 + BOLSA.premioRecompra));
const diasParaOferta = () => Math.max(0, BOLSA.intervalo - (estado.dia - bol().ultimaOferta));
const fmtPct = f => (f * 100).toFixed(0) + '%';
const fmtCot = v => fmt(Math.round(v * 100) / 100).replace(/,00$/, '');

// lucro só da loja principal (sem império, grupo e filiais), média dos últimos 6 meses
// v1.36.1: só conta meses DESTE ramo (depois da última venda); loja com menos de 3 meses no ramo não tem lucro comprovado
const MESES_MIN_VENDA = 3;
const mesesNoRamo = () => estado.negocio.historico.length - (estado.negocio.vendaLoja || 0);
function lucroLoja() {
  if (mesesNoRamo() < MESES_MIN_VENDA) return 0;
  const h = estado.negocio.historico.slice(Math.max(estado.negocio.vendaLoja || 0, estado.negocio.historico.length - 6));
  if (!h.length) return 0;
  const soma = h.reduce((s, r) => s + (r.receita || 0) - (r.insumos || 0) - (r.salarios || 0) - (r.marketing || 0) - (r.contas || 0) - (r.beneficios || 0), 0);
  return Math.max(0, soma / h.length);
}
// móveis que só servem ao ramo atual (vão junto com a loja)
// (sofá, poltrona e outros que também servem para a equipe ficam: valem para qualquer ramo)
const moveisDoRamo = () => estado.moveis.filter(m => op() && (op().servico[m.tipo] || op().kit.includes(m.tipo)) && !(defMovel(m.tipo) || {}).fixa && !categoriaBem(m.tipo));
const valorMoveisRamo = () => moveisDoRamo().reduce((s, m) => s + ((defMovel(m.tipo) || {}).preco || 0) * 0.5, 0);
const valorLoja = () => Math.round(lucroLoja() * VENDA.multiploLoja + valorMoveisRamo());

// ---------- fechamento do mês: parte dos acionistas e a cotação ----------
function fecharMesBolsa(rel) {
  if (!estado.bolsa) return;
  const b = bol();
  if (b.pct > 0 && rel.lucro > 0) {
    const v = Math.round(rel.lucro * b.pct);
    estado.dinheiro -= v; rel.lucro -= v; rel.dividendos = v;
  }
  // o humor do mercado segue o lucro: subiu, a ação sobe; caiu, desce (com um pouco de sorte ou azar)
  const antes = b.lucroAnterior, agora = rel.lucro + (rel.dividendos || 0);   // compara a empresa inteira, antes da parte dos acionistas
  const variacao = antes > 0 ? Math.max(-0.5, Math.min(0.5, (agora - antes) / antes)) : (agora > 0 ? 0.05 : -0.1);
  b.humor = Math.max(0.5, Math.min(1.6, b.humor * (1 + variacao * 0.35 + gauss() * 0.04) + (1 - b.humor) * 0.05));
  b.lucroAnterior = agora;
  if (b.pct > 0) {
    b.historico.push(cotacao()); b.historico = b.historico.slice(-12);
    if (b.precoIpo && cotacao() < b.precoIpo * 0.6 && Math.random() < 0.5) {
      estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Vi no jornal que a ação da empresa despencou... Os acionistas devem estar furiosos. Lucro, sobrinho, lucro! 📉' });
      estado.naoLidas++;
    }
  }
}

// ---------- ações: IPO, nova oferta, recompra ----------
let confirmandoBolsa = null;
function confirmar(chave) {
  if (confirmandoBolsa === chave) { confirmandoBolsa = null; return true; }
  confirmandoBolsa = chave; abrirImperio(); return false;
}
function podeIpo() {
  if (!temVantagem(BOLSA.nivel)) return `Libera no nível ${BOLSA.nivel} da carreira.`;
  if (!estado.empresa.cnpj) return 'Precisa ter CNPJ.';
  if (valorMercado() < BOLSA.minimo) return `A empresa precisa valer ${fmt(BOLSA.minimo)} no mercado (hoje: ${fmt(valorMercado())}).`;
  return '';
}
function abrirCapital() {
  if (capitalAberto() || podeIpo() || !confirmar('ipo')) return;
  const b = bol(), v = valorOferta(BOLSA.ipo);
  const ult = estado.negocio.historico.at(-1); b.lucroAnterior = ult ? ult.lucro : 0;
  b.precoIpo = cotacao(); b.pct = BOLSA.ipo; b.ultimaOferta = estado.dia; b.historico = [b.precoIpo];
  estado.dinheiro += v;
  stat('ipo', true);
  registrar(`🔔 IPO! ${fmtPct(BOLSA.ipo)} da empresa vendidos na bolsa por ${fmt(v)}.`);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `Tocaram o sino da bolsa pra você?! 🔔 Meu sobrinho é empresa de capital aberto! Agora tem acionista cobrando, hein. Capricha no lucro.` });
  estado.naoLidas++;
  toast(`Capital aberto! +${fmt(v)}`, '🔔'); som('nivel'); confete(90, 2000);
  salvar(); render(); abrirImperio();
}
function novaOferta() {
  const b = bol();
  if (!capitalAberto() || diasParaOferta() || b.pct + BOLSA.oferta > BOLSA.maximo + 1e-9 || !confirmar('oferta')) return;
  const v = valorOferta(BOLSA.oferta);
  b.pct = Math.round((b.pct + BOLSA.oferta) * 100) / 100; b.ultimaOferta = estado.dia;
  b.humor = Math.max(0.5, b.humor * 0.95);   // mais ações no mercado: a cotação cede um pouco
  estado.dinheiro += v;
  registrar(`📈 Nova oferta de ações: mais ${fmtPct(BOLSA.oferta)} vendidos por ${fmt(v)}. Acionistas: ${fmtPct(b.pct)}.`);
  toast(`+${fmt(v)} com a nova oferta`, '📈');
  salvar(); render(); abrirImperio();
}
function recomprarAcoes() {
  const b = bol(), f = Math.min(BOLSA.recompra, b.pct), custo = custoRecompra(f);
  if (!capitalAberto() || estado.dinheiro < custo || !confirmar('recompra')) return;
  estado.dinheiro -= custo;
  b.pct = Math.round((b.pct - f) * 100) / 100;
  b.humor = Math.min(1.6, b.humor * 1.04);   // recompra anima o mercado
  registrar(`🔁 Recompra de ${fmtPct(f)} das ações por ${fmt(custo)}. Acionistas: ${fmtPct(b.pct)}.`);
  toast(b.pct ? `Recompra feita: acionistas com ${fmtPct(b.pct)}` : 'Empresa 100% sua de novo!', '🔁');
  salvar(); render(); abrirImperio();
}

// ---------- ações: vender unidades e a loja ----------
function venderUnidade(cid, r) {
  const c = defCamada(cid), lista = c ? unidadesDe(c, r) : [];
  if (!lista.length || !confirmar(`vun:${cid}:${r}`)) return;
  const u = lista[lista.length - 1], v = valorVendaUnidade(u);
  impe().unidades[chaveRegiao(c, r)] = lista.slice(0, -1);
  estado.dinheiro += v;
  registrar(`${c.icone} Unidade vendida em ${c.regioes[r][0]} por ${fmt(v)}.`);
  toast(`Unidade vendida: +${fmt(v)}`, '🏷️');
  salvar(); render(); abrirImperio();
}

// com capital aberto, a parte dos acionistas no valor da unidade fica na empresa (não vai para o seu caixa)
const valorVendaUnidade = u => Math.round(u.c * VENDA.unidade * (1 - fatiaAcionistas()));
let ramoEscolhido = null;
function abrirTrocaRamo() {
  const lista = SEGMENTOS.filter(s => s.id !== estado.segmento && OPERACAO[s.id]);
  const s = lista.find(x => x.id === ramoEscolhido);
  abrirOverlay(`
    <div class="card card-largo">
      <button class="nav-fechar canto" id="fechar-ramo" aria-label="Fechar">✕</button>
      <h2>🏷️ Vender a loja e mudar de ramo</h2>
      <p class="sub-card">Um comprador paga <b>${fmt(valorLoja())}</b> pela ${esc(estado.empresa.nome || 'loja')} de ${esc(segAtual().nome)} ${mesesNoRamo() < MESES_MIN_VENDA ? `(só os equipamentos do ramo). O lucro da loja entra na conta depois de ${MESES_MIN_VENDA} meses fechados neste ramo: ${Math.max(0, mesesNoRamo()) === 1 ? 'foi 1' : `foram ${Math.max(0, mesesNoRamo())}`} até agora.` : `(24 meses do lucro dela, ${fmt(Math.round(lucroLoja()))}/mês, mais os equipamentos do ramo).`}</p>
      <div class="aviso aviso-info">Fica com você: o caixa, a sala e os móveis que servem para qualquer ramo, a equipe, o império, o grupo e as franquias. Vai embora: os equipamentos do ramo atual (${moveisDoRamo().length}) e metade da reputação, porque o ramo é novo.</div>
      <h4>Escolha o ramo novo</h4>
      <div class="catalogo">${lista.map(x => `<button class="item-movel ${x.id === ramoEscolhido ? 'sel' : ''}" data-ramo="${x.id}">
        <span class="item-icone">${x.icone}</span><span class="item-nome">${x.nome}</span><span class="item-info">${x.categoria}</span></button>`).join('')}</div>
      <div class="acoes">
        <button class="btn btn-primario" id="ramo-ok" ${s ? '' : 'disabled'}>${s ? `Vender por ${fmt(vendaPara(s.id).valor)} e virar ${esc(s.nome)}` : 'Escolha um ramo acima'}</button>
        <button class="btn" id="ramo-nao">Desistir</button>
      </div>
    </div>`, 'fechavel');
  $('fechar-ramo').onclick = $('ramo-nao').onclick = () => { ramoEscolhido = null; abrirImperio('bolsa'); };
  ui.overlay.querySelectorAll('[data-ramo]').forEach(b => b.onclick = () => { ramoEscolhido = b.dataset.ramo; abrirTrocaRamo(); });
  $('ramo-ok').onclick = () => { if (s) trocarRamo(s); };
}
// o que o ramo novo também usa fica na sala; o comprador só paga pelo que sai
function vendaPara(segId) {
  const novo = OPERACAO[segId], sair = moveisDoRamo().filter(m => !(novo.servico[m.tipo] || novo.kit.includes(m.tipo)));
  return { sair, valor: Math.round(lucroLoja() * VENDA.multiploLoja + sair.reduce((t, m) => t + ((defMovel(m.tipo) || {}).preco || 0) * 0.5, 0)) };
}
function trocarRamo(s) {
  if (mesesNoRamo() < MESES_MIN_VENDA) { toast(`A loja precisa de ${MESES_MIN_VENDA} meses fechados neste ramo para ser vendida`, "⏳"); return; }
  const venda = vendaPara(s.id), sair = new Set(venda.sair), antigo = segAtual(), v = venda.valor;
  evento('trocar_ramo', { de: antigo ? antigo.id : '', para: s.id });
  estado.moveis = estado.moveis.filter(m => !sair.has(m));
  estado.dinheiro += v;
  estado.segmento = s.id;
  estado.dificuldade = difDoRamo(s.id);   // v1.38: o ramo novo traz a dificuldade dele
  estado.negocio.vendaLoja = estado.negocio.historico.length;   // v1.36.1: o ramo novo começa do zero (não dá para vender de novo com o lucro do antigo)
  estado.reputacao = Math.round(estado.reputacao * VENDA.repNova);
  limparAndantes();
  diaAtual = { fechado: true, motivo: '🏷️ Mudança de ramo' }; agenda = [];   // o resto do dia fica fechado (não recomeça o dia com clientes de novo)
  ramoEscolhido = null;
  stat('trocouRamo', true);
  registrar(`🏷️ A loja de ${antigo.nome} foi vendida por ${fmt(v)}. Novo ramo: ${s.nome}.`);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `Vendeu a loja de ${antigo.nome} e agora vai de ${s.nome}?! Coragem é o que não falta nessa família. Monta tudo de novo com capricho, viu? 💪` });
  estado.naoLidas++;
  fecharOverlay(); salvar(); render();
  toast(`Novo ramo: ${s.nome}`, s.icone);
  falar([{ quem: 'Narrador', retrato: s.icone, texto: `Loja vendida por ${fmt(v)}. Agora monte a estrutura de ${s.nome}: veja o que falta em 🚀 Abertura.` }]);
}

// ---------- painel (aba do Império) ----------
function htmlBolsa() {
  const b = bol(), bloq = podeIpo(), hist = b.historico;
  let ipo;
  if (!capitalAberto()) {
    ipo = `<div class="imp-camada ${bloq && !temVantagem(BOLSA.nivel) ? 'bloqueada' : ''}">
      <div class="imp-topo"><span>🔔</span><div><strong>Abrir capital (IPO)</strong>
        <small>Venda ${fmtPct(BOLSA.ipo)} da empresa na bolsa e receba o dinheiro na hora. Em troca, os acionistas ficam com ${fmtPct(BOLSA.ipo)} do lucro de todo mês e com ${fmtPct(BOLSA.ipo)} do valor das operações no seu patrimônio.</small></div></div>
      <div class="detalhe-numeros">
        <div><small>Valor de mercado</small><strong>${fmt(valorMercado())}</strong></div>
        <div><small>Você receberia</small><strong>${fmt(valorOferta(BOLSA.ipo))}</strong></div>
        <div><small>Taxas dos bancos</small><strong>${fmtPct(BOLSA.taxas)}</strong></div>
      </div>
      ${bloq ? `<div class="aviso">🔒 ${bloq}</div>` : `<div class="acoes"><button class="btn btn-primario ${confirmandoBolsa === 'ipo' ? 'confirmar' : ''}" id="bolsa-ipo">${confirmandoBolsa === 'ipo' ? `Confirmar? Vender ${fmtPct(BOLSA.ipo)} por ${fmt(valorOferta(BOLSA.ipo))}` : '🔔 Abrir capital'}</button></div>`}
    </div>`;
  } else {
    const max = Math.max(...hist), min = Math.min(...hist), var12 = hist.length > 1 ? hist[hist.length - 1] / hist[0] - 1 : 0;
    const barras = hist.map(v => `<span style="height:${max > min ? 20 + 80 * (v - min) / (max - min) : 60}%"></span>`).join('');
    const espera = diasParaOferta(), cheio = b.pct + BOLSA.oferta > BOLSA.maximo + 1e-9;
    ipo = `<div class="imp-camada">
      <div class="imp-topo"><span>📈</span><div><strong>Empresa de capital aberto</strong>
        <small>Acionistas: ${fmtPct(b.pct)} · você: ${fmtPct(1 - b.pct)}. Os acionistas ficam com ${fmtPct(b.pct)} do lucro de cada mês.</small></div></div>
      <div class="detalhe-numeros">
        <div><small>Cotação</small><strong>${fmtCot(cotacao())}</strong></div>
        <div><small>Desde o IPO</small><strong class="${cotacao() >= b.precoIpo ? 'ok' : 'alerta'}">${b.precoIpo ? (cotacao() >= b.precoIpo ? '+' : '') + ((cotacao() / b.precoIpo - 1) * 100).toFixed(1).replace('.', ',') + '%' : '—'}</strong></div>
        <div><small>Valor de mercado</small><strong>${fmt(Math.round(cotacao() * BOLSA.acoes))}</strong></div>
      </div>
      ${hist.length > 1 ? `<div class="bolsa-grafico" title="Cotação nos últimos ${hist.length} meses (${var12 >= 0 ? '+' : ''}${(var12 * 100).toFixed(1).replace('.', ',')}%)">${barras}</div>` : ''}
      <div class="imp-acoes">
        <button class="btn-mini ${confirmandoBolsa === 'oferta' ? 'confirmar' : ''}" id="bolsa-oferta" ${espera || cheio ? 'disabled' : ''} title="Vende mais ${fmtPct(BOLSA.oferta)} da empresa">${cheio ? `Limite de ${fmtPct(BOLSA.maximo)} (controle é seu)` : espera ? `Nova oferta em ${pl(espera, 'dia')}` : confirmandoBolsa === 'oferta' ? `Confirmar? +${fmt(valorOferta(BOLSA.oferta))}` : `📈 Vender mais ${fmtPct(BOLSA.oferta)} · +${fmt(valorOferta(BOLSA.oferta))}`}</button>
        <button class="btn-mini ${confirmandoBolsa === 'recompra' ? 'confirmar' : ''}" id="bolsa-recompra" ${estado.dinheiro < custoRecompra(Math.min(BOLSA.recompra, b.pct)) ? 'disabled' : ''}>${confirmandoBolsa === 'recompra' ? `Confirmar? −${fmt(custoRecompra(Math.min(BOLSA.recompra, b.pct)))}` : `🔁 Recomprar ${fmtPct(Math.min(BOLSA.recompra, b.pct))} · ${fmt(custoRecompra(Math.min(BOLSA.recompra, b.pct)))}`}</button>
      </div>
      <p class="sub-card">A cotação acompanha o lucro: mês melhor que o anterior anima o mercado, mês pior derruba. Até ${fmtPct(BOLSA.maximo)} nas mãos dos acionistas; acima disso você perderia o controle.</p>
    </div>`;
  }
  const loja = `<div class="imp-camada">
    <div class="imp-topo"><span>🏷️</span><div><strong>Vender a loja principal</strong>
      <small>Cansou do ramo? Venda a loja de ${esc(segAtual() ? segAtual().nome : '')} e recomece em outro. O império, o grupo, a equipe e o caixa continuam seus.</small></div></div>
    <div class="detalhe-numeros">
      <div><small>Lucro da loja</small><strong>${fmt(Math.round(lucroLoja()))}/mês</strong></div>
      <div><small>Oferta do comprador</small><strong>${fmt(valorLoja())}</strong></div>
    </div>
    <div class="acoes"><button class="btn" id="bolsa-loja" ${mesesNoRamo() < MESES_MIN_VENDA ? `disabled title="A loja precisa de ${MESES_MIN_VENDA} meses fechados neste ramo"` : ''}>🏷️ Ver propostas e escolher o ramo novo</button></div>
  </div>
  <p class="sub-card">Para vender unidades do império, use o botão ➖ em cada região (devolve ${fmtPct(VENDA.unidade)} do que custou). Empresas do grupo e filiais se vendem nas abas delas.</p>`;
  return ipo + loja;
}
function ligarBolsa() {
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on('bolsa-ipo', abrirCapital); on('bolsa-oferta', novaOferta); on('bolsa-recompra', recomprarAcoes);
  on('bolsa-loja', () => { confirmandoBolsa = null; ramoEscolhido = null; abrirTrocaRamo(); });
}
