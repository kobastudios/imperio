// =============================================================
//  v2.50 · ENCOMENDA DE AMANHÃ: a pessoa escolhe um cliente hoje e
//  entrega no dia seguinte (dia de verdade). É o motivo para voltar:
//  sempre fica alguma coisa esperando. Se demorar a voltar, ela
//  continua lá, sem punição. Carrega antes de game.js.
// =============================================================
const ENCOMENDA = { minClientes: 10, minimo: 400, fatorLucro: 1, parcial: 0.4, reputacao: 2, ouro: 4 };
const PEDIDOS_RAMO = {
  marketing: 'a divulgação de um evento', ecommerce: 'um pacote com 30 produtos', software: 'um relatório sob medida',
  cafeteria: 'um café da manhã para 20 pessoas', marmitas: 'um lote de 40 marmitas', petshop: 'banho e tosa para 6 cachorros',
  estetica: 'o visual de uma festa de família', academia: 'um treino para a equipe de uma empresa', assistencia: 'o conserto de 8 celulares',
  educacao: 'uma aula ao vivo para uma turma', consultoria: 'o balanço de uma loja', estudio: 'a gravação de um episódio especial',
  solar: 'o projeto de uma casa', coworking: 'salas para o encontro de uma equipe', lavanderia: 'as toalhas de uma pousada',
};
const CLIENTES_ENCOMENDA = {
  dinheiro: { icone: '💰', nome: 'Empresa do centro', fala: 'Paga melhor que os outros.' },
  fama: { icone: '⭐', nome: 'Página do bairro', fala: 'Paga menos, mas fala bem de você.' },
  ouro: { icone: '💎', nome: 'Velho amigo do Tio Ernesto', fala: 'Paga menos e completa em barras de ouro.' },
};

const encomendaValida = () => { const e = estado.encomenda; return e && typeof e === 'object' && CLIENTES_ENCOMENDA[e.tipo] && typeof e.dia === 'string' && Number.isFinite(e.valor) ? e : null; };
const encomendaPronta = () => { const e = encomendaValida(); return !!e && !e.entregue && e.dia < hojeTexto(); };
const podePedirEncomenda = () => { const e = encomendaValida(); return !e || (e.entregue && e.dia < hojeTexto()); };
const pedidoRamo = id => PEDIDOS_RAMO[id] || 'um pedido especial';
const valorEncomenda = tipo => Math.round(Math.max(ENCOMENDA.minimo, lucroDiarioEstimado() * ENCOMENDA.fatorLucro) * (tipo === 'dinheiro' ? 1 : ENCOMENDA.parcial) / 10) * 10;
const premioEncomenda = (tipo, valor) => fmt(valor) + (tipo === 'fama' ? ` e +${ENCOMENDA.reputacao} de reputação` : tipo === 'ouro' ? ` e ${ENCOMENDA.ouro} barras de ouro` : '');

// linha no painel de objetivos
function htmlEncomenda() {
  if (!emJogo() || !estado.negocio.aberto) return '';
  const e = encomendaValida();
  if (!e || e.entregue) return '';
  const pronta = encomendaPronta();
  return `<li class="obj amanha"><span class="obj-icone">📦</span><div><strong>${pronta ? 'Encomenda pronta para entregar' : 'Encomenda fica pronta amanhã'}</strong><small>${CLIENTES_ENCOMENDA[e.tipo].nome}: ${premioEncomenda(e.tipo, e.valor)}</small></div></li>`;
}

const podeAbrirEncomenda = () => emJogo() && estado.negocio.aberto && !ocupado() && !colocando && !(typeof obraAberta !== 'undefined' && obraAberta)
  && !(typeof ausenciaPendente !== 'undefined' && ausenciaPendente) && !(typeof bonusPendente === 'function' && bonusPendente());

// depois da entrega, a mesma janela já oferece a próxima: o ciclo não quebra
function abrirEscolhaEncomenda() {
  const seg = estado.segmento, valores = Object.fromEntries(Object.keys(CLIENTES_ENCOMENDA).map(t => [t, valorEncomenda(t)]));
  abrirOverlay(`
    <div class="card card-bonus card-encomenda">
      <div class="card-emoji">📦</div>
      <h2>Encomenda para amanhã</h2>
      <p class="sub-card">Três clientes querem ${pedidoRamo(seg)}. Só dá para atender um. Quem vai ser?</p>
      <div class="enc-lista">${Object.entries(CLIENTES_ENCOMENDA).map(([t, c]) => `
        <button class="enc-opcao" data-enc="${t}"><span class="enc-icone">${c.icone}</span>
          <span class="enc-txt"><strong>${c.nome}</strong><small>${c.fala}</small><b>${premioEncomenda(t, valores[t])}</b></span></button>`).join('')}</div>
    </div>`, '');
  ui.overlay.querySelectorAll('[data-enc]').forEach(b => b.onclick = () => {
    const tipo = b.dataset.enc;
    if (!podePedirEncomenda()) return;
    estado.encomenda = { dia: hojeTexto(), tipo, valor: valores[tipo], seg, entregue: false };
    registrar(`📦 Encomenda aceita: ${pedidoRamo(seg)}. Fica pronta amanhã.`);
    if (typeof evento === 'function') evento('encomenda_aceita', { tipo });
    som('conquista'); salvar(); fecharOverlay(); render();
    const premio = premioEncomenda(tipo, valores[tipo]);
    if (!Pwa.convidar(`A encomenda fica pronta amanhã, e você recebe ${premio}.`)) toast(`Combinado! Volte amanhã para entregar e receber ${premio}.`, '📦');   // v2.67
  });
}

function abrirEntregaEncomenda() {
  const e = encomendaValida(), c = CLIENTES_ENCOMENDA[e.tipo];
  abrirOverlay(`
    <div class="card card-bonus card-encomenda">
      <div class="card-emoji">📦</div>
      <h2>Sua encomenda ficou pronta!</h2>
      <p class="sub-card">${c.nome} veio buscar ${pedidoRamo(e.seg)}.</p>
      <div class="bd-hoje"><small>Você recebe</small><strong>${fmt(e.valor)}</strong>
        ${e.tipo === 'fama' ? `<small class="bd-ouro">+${ENCOMENDA.reputacao} de reputação</small>` : e.tipo === 'ouro' ? `<small class="bd-ouro">+ ${ENCOMENDA.ouro} barras de ouro</small>` : ''}</div>
      <div class="acoes coluna"><button class="btn btn-primario" id="enc-entregar">Entregar e receber</button></div>
    </div>`, '');
  $('enc-entregar').onclick = () => {
    if (!encomendaPronta()) return;
    e.entregue = true;
    estado.dinheiro += e.valor;
    if (e.tipo === 'fama') estado.reputacao = Math.min(100, estado.reputacao + ENCOMENDA.reputacao);
    if (e.tipo === 'ouro' && typeof ganharDiamantes === 'function') ganharDiamantes(ENCOMENDA.ouro, 'encomenda entregue');
    registrar(`📦 Encomenda entregue: ${premioEncomenda(e.tipo, e.valor)}.`);
    if (typeof evento === 'function') evento('encomenda_entregue', { tipo: e.tipo });
    som('festa'); if (typeof confete === 'function') confete(70, 2000);
    salvar(); render(); abrirEscolhaEncomenda();
  };
}

function verificarEncomenda() {
  if (!podeAbrirEncomenda()) return;
  if (encomendaPronta()) return abrirEntregaEncomenda();
  if (podePedirEncomenda() && (estado.negocio.totalClientes || 0) >= ENCOMENDA.minClientes) abrirEscolhaEncomenda();
}
setInterval(() => { try { verificarEncomenda(); } catch (e) {} }, 2000);
