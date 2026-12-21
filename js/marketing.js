// =============================================================
//  MARKETING — campanhas, melhorias fixas, retorno e painel
// =============================================================

const mkt = () => estado.marketing;
const defCampanha = id => CAMPANHAS.find(c => c.id === id);
const defMelhoria = id => MELHORIAS_MKT.find(m => m.id === id);
const temMelhoria = id => mkt().melhorias.includes(id);

function garantirEstadoMarketing() {
  estado.marketing = estado.marketing || { ativas: [], melhorias: [], historico: [], ultimaVez: {}, jaLancou: false };
  if (estado.negocio && estado.negocio.mes && estado.negocio.mes.marketing === undefined) estado.negocio.mes.marketing = 0;
}

// ---------- números ----------
const afinidade = canal => MKT_CONFIG.afinidade[estado.segmento && op().presencial ? 'presencial' : 'distancia'][canal];
const efeitoAtiva = a => defCampanha(a.id).procura * afinidade(defCampanha(a.id).canal) * a.fator;
const boostCampanhas = () => estado.segmento ? Math.min(MKT_CONFIG.tetoCampanhas, mkt().ativas.reduce((s, a) => s + efeitoAtiva(a), 0)) : 0;
const boostMelhorias = () => estado.segmento ? mkt().melhorias.reduce((s, id) => s + defMelhoria(id).procura * afinidade(defMelhoria(id).canal), 0) : 0;
const multMarketing = () => 1 + boostCampanhas() + boostMelhorias();
const descontoAtual = () => mkt().ativas.reduce((m, a) => Math.max(m, defCampanha(a.id).desconto || 0), 0);
const ticketAtual = () => Math.round(op().ticket * (1 - descontoAtual()) * 100) / 100;
const multPerdaRep = () => temMelhoria('fidelidade') ? 0.5 : 1;
const estaCansada = id => mkt().ultimaVez[id] !== undefined && estado.dia - mkt().ultimaVez[id] < MKT_CONFIG.cansaco;

function rotuloEficacia(canal) {
  const a = afinidade(canal);
  return a >= 1.2 ? ['alta', 'ok'] : a >= 0.95 ? ['boa', 'ok'] : a >= 0.7 ? ['média', 'medio'] : ['baixa', 'ruim'];
}

// ---------- ações ----------
function lancarCampanha(id, silencioso = false) {
  const def = defCampanha(id), n = estado.negocio;
  if (!def || !n.aberto || mkt().ativas.some(a => a.id === id) || estado.dinheiro < def.custo) return;
  const fator = estaCansada(id) ? MKT_CONFIG.fatorCansaco : 1;
  estado.dinheiro -= def.custo;
  n.mes.marketing = (n.mes.marketing || 0) + def.custo;
  // o burburinho conta muito para quem é desconhecido e quase nada para quem já é famoso
  if (def.repInicio) estado.reputacao = Math.min(100, estado.reputacao + def.repInicio * (1 - estado.reputacao / 110));
  mkt().ativas.push({ id, restantes: def.dias, fator, inicio: estado.dia, extraClientes: 0, extraReceita: 0, perdaDesconto: 0 });
  mkt().jaLancou = true;
  stat('campanhas');
  registrar(`Campanha lançada: ${def.nome}${def.custo ? ` (${fmt(def.custo)})` : ''}.`);
  toast(`${def.nome} no ar por ${def.dias} dias!`, def.icone);
  if (silencioso) return;
  salvar(); render(); abrirMarketing();
}

function comprarMelhoria(id) {
  const def = defMelhoria(id);
  if (!def || temMelhoria(id) || estado.dinheiro < def.custo || !estado.empresa.cnpj) return;
  estado.dinheiro -= def.custo;
  if (estado.negocio.aberto) estado.negocio.mes.marketing = (estado.negocio.mes.marketing || 0) + def.custo;
  mkt().melhorias.push(id);
  registrar(`Melhoria comprada: ${def.nome} (${fmt(def.custo)}).`);
  toast(`${def.nome} adquirido!`, def.icone);
  salvar(); render(); abrirMarketing();
}

// Chamado no fim de cada dia: estima o retorno, aplica reputação e encerra campanhas
function marketingDia(d) {
  const ativas = mkt().ativas;
  if (!ativas.length) return;
  if (!d.fechado) {
    const mult = multMarketing(), base = d.atendidos / mult, o = op();
    ativas.forEach(a => {
      const def = defCampanha(a.id);
      const extra = base * efeitoAtiva(a) * (boostCampanhas() / Math.max(0.0001, ativas.reduce((s, x) => s + efeitoAtiva(x), 0)));
      a.extraClientes += extra;
      a.extraReceita += extra * ticketAtual();
      if (def.desconto) a.perdaDesconto += d.atendidos * o.ticket * def.desconto;
      if (def.repDia) estado.reputacao = Math.min(100, estado.reputacao + def.repDia * (1 - estado.reputacao / 110));
    });
  }
  ativas.forEach(a => a.restantes--);
  ativas.filter(a => a.restantes <= 0).forEach(a => {
    const def = defCampanha(a.id);
    const retorno = Math.round(a.extraReceita * (1 - op().custoVar) - def.custo - a.perdaDesconto);
    mkt().historico.unshift({ id: a.id, nome: def.nome, icone: def.icone, custo: def.custo, clientes: Math.round(a.extraClientes), retorno, fim: estado.dia });
    mkt().historico = mkt().historico.slice(0, 8);
    mkt().ultimaVez[a.id] = estado.dia;
    registrar(`Campanha encerrada: ${def.nome} trouxe ≈${pl(Math.round(a.extraClientes), 'cliente')} a mais.`);
    toast(`${def.nome} terminou: ≈${pl(Math.round(a.extraClientes), 'cliente')} a mais`, '📣');
  });
  mkt().ativas = ativas.filter(a => a.restantes > 0);
}

// ---------- painel ----------
let abaMkt = 'campanhas';
function abrirMarketing() {
  if (!emJogo() || !estado.segmento) return;
  const n = estado.negocio, cap = capacidade(), proc = demandaEsperada(), num = v => v.toFixed(1).replace('.', ',').replace(',0', '');
  const pct = v => `+${Math.round(v * 100)}%`;
  const ativa = id => mkt().ativas.find(a => a.id === id);
  const chip = canal => { const [t, c] = rotuloEficacia(canal); return `<span class="chip-ef ef-${c}">eficácia ${t}</span>`; };

  const campanhas = CAMPANHAS.map(c => {
    const a = ativa(c.id), cansada = !a && estaCansada(c.id);
    const efeito = c.procura * afinidade(c.canal) * (cansada ? MKT_CONFIG.fatorCansaco : 1);
    const botao = a
      ? `<div class="mkt-progresso"><small>No ar · faltam ${pl(a.restantes, 'dia')}</small><div class="sat-trilho"><div class="sat-verde" style="width:${(1 - a.restantes / c.dias) * 100}%"></div></div></div>`
      : `<button class="btn btn-primario btn-contratar" data-lancar="${c.id}" ${!n.aberto || estado.dinheiro < c.custo ? 'disabled' : ''}>${c.custo ? `Lançar · ${fmt(c.custo)}` : 'Lançar · grátis'}</button>`;
    return `
      <div class="mkt-card ${a ? 'no-ar' : ''}">
        <div class="mkt-icone">${c.icone}</div>
        <div class="func-info">
          <strong>${c.nome}</strong>
          <small>${c.desc}</small>
          <div class="mkt-tags">
            ${chip(c.canal)}
            <span class="chip-traco">📈 procura ${pct(efeito)} · ${c.dias} dias</span>
            ${c.repInicio ? `<span class="chip-traco">⭐ +${c.repInicio}</span>` : ''}
            ${cansada ? '<span class="chip-ef ef-ruim" title="Repetida há pouco tempo: rende menos">😴 público cansado</span>' : ''}
          </div>
        </div>
        ${botao}
      </div>`;
  }).join('');

  const melhorias = MELHORIAS_MKT.map(m => {
    const tem = temMelhoria(m.id);
    return `
      <div class="mkt-card ${tem ? 'no-ar' : ''}">
        <div class="mkt-icone">${m.icone}</div>
        <div class="func-info">
          <strong>${m.nome}</strong>
          <small>${m.desc}</small>
          <div class="mkt-tags">${chip(m.canal)}<span class="chip-traco">📈 procura ${pct(m.procura * afinidade(m.canal))} para sempre</span></div>
        </div>
        ${tem ? '<span class="kit-item ok">Adquirido ✓</span>'
          : `<button class="btn btn-contratar" data-melhoria="${m.id}" ${estado.dinheiro < m.custo || !estado.empresa.cnpj ? 'disabled' : ''}>Comprar · ${fmt(m.custo)}</button>`}
      </div>`;
  }).join('');

  const hist = mkt().historico.slice(0, 5);
  const excesso = proc > cap.efetiva * 1.05 && cap.efetiva > 0;

  abrirOverlay(`
    <div class="card card-largo card-equipe card-mkt">
      <button class="nav-fechar canto" id="fechar-mkt" aria-label="Fechar">✕</button>
      <h2>📣 Marketing</h2>
      <div class="abas abas-rel">
        <button class="aba ${abaMkt === 'campanhas' ? 'ativa' : ''}" data-aba-mkt="campanhas">📣 Campanhas</button>
        <button class="aba ${abaMkt === 'lives' ? 'ativa' : ''}" data-aba-mkt="lives">📡 Lives${liveHoje() && liveHoje().fase === 1 ? ' · ao vivo' : ''}</button>
      </div>
      ${abaMkt === 'lives' ? htmlLives() : `
      <p class="sub-card">${op().presencial ? '🏪 Negócio presencial: ações de rua funcionam melhor' : '💻 Negócio à distância: ações digitais funcionam melhor'}</p>
      <div class="detalhe-numeros">
        <div><small>Procura estimada</small><strong>${num(proc)}/dia</strong></div>
        <div><small>Capacidade real</small><strong>${num(cap.efetiva)}/dia</strong></div>
        <div><small>Campanhas</small><strong>${pct(boostCampanhas())}</strong></div>
        <div><small>Melhorias fixas</small><strong>${pct(boostMelhorias())}</strong></div>
        <div><small>Preço cobrado</small><strong>${fmt(ticketAtual())}${descontoAtual() ? ' 🏷️' : ''}</strong></div>
      </div>
      ${!n.aberto ? '<div class="aviso aviso-info">🚀 Campanhas só podem ser lançadas depois da inauguração. As melhorias fixas já podem ser compradas.</div>' : ''}
      ${excesso ? `<div class="aviso">⚠️ A procura já passa da sua capacidade. Mais marketing agora vai gerar fila e clientes indo embora (e reputação caindo). Aumente a estrutura ou a 👥 Equipe primeiro.</div>` : ''}
      <h4>Campanhas</h4>
      <div class="lista-func">${campanhas}</div>
      <h4>Melhorias permanentes</h4>
      <div class="lista-func">${melhorias}</div>
      ${hist.length ? `<h4>Resultados das últimas campanhas</h4>
        <table class="tabela tabela-hist">
          <tr><th>Campanha</th><th>Clientes extras</th><th>Retorno estimado</th></tr>
          ${hist.map(h => `<tr><td>${h.icone} ${h.nome}</td><td>≈${Number(h.clientes).toLocaleString('pt-BR')}</td><td class="${h.retorno >= 0 ? 'pos' : 'neg'}">${h.retorno >= 0 ? '+' : '−'}${fmt(Math.abs(h.retorno))}</td></tr>`).join('')}
        </table>
        <p class="sub-card rodape-eq">Retorno = lucro dos clientes extras − custo da campanha − descontos dados.</p>` : ''}`}
    </div>`, 'fechavel');

  $('fechar-mkt').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-aba-mkt]').forEach(b => b.onclick = () => { abaMkt = b.dataset.abaMkt; abrirMarketing(); });
  ligarLives(ui.overlay);
  ui.overlay.querySelectorAll('[data-lancar]').forEach(b => b.onclick = () => lancarCampanha(b.dataset.lancar));
  ui.overlay.querySelectorAll('[data-melhoria]').forEach(b => b.onclick = () => comprarMelhoria(b.dataset.melhoria));
}
