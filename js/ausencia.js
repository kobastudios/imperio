// =============================================================
//  GANHOS ENQUANTO VOCÊ ESTAVA FORA — ao voltar ao jogo, o negócio
//  rende um pouco pelo tempo real em que ficou fechado o app
// =============================================================

const AUSENCIA = {
  minimoMin: 15,      // menos que isso não conta
  maxHoras: 8,        // teto do que acumula
  diasPorHora: 1,     // cada hora fora rende ~1 dia de lucro bruto
  energiaPorHora: 15,
};
let ausenciaPendente = 0;   // ms fora esperando a hora certa de mostrar

// lucro bruto médio por dia (vendas - insumos + filiais), pelo mês atual ou o último fechado
function lucroDiarioEstimado() {
  const n = estado.negocio, ult = n.historico[n.historico.length - 1];
  const dias = n.diasNoMes;
  let base = 0;
  if (dias >= 5 || (!ult && dias > 0)) base = (n.mes.receita - (n.mes.ausencia || 0) - n.mes.insumos) / dias;   // v1.36.1: sem contar o que já veio de ausências (não acumula)
  else if (ult) base = (ult.receita - (ult.ausencia || 0) - ult.insumos) / 30;
  const filiais = ult && ult.filiais > 0 ? ult.filiais / 30 : 0;
  const imperio = ult && ult.imperio > 0 ? ult.imperio / 30 : 0;
  return Math.max(0, base + filiais + imperio);
}

function duracaoTexto(ms) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60), m = min % 60;
  if (h >= 24) { const d = Math.floor(h / 24); return d === 1 ? '1 dia' : `${d} dias`; }
  return h ? `${h}h${m ? ' ' + m + 'min' : ''}` : `${m} min`;
}

// chamado ao entrar no jogo e ao voltar para o app
function verificarAusencia() {
  if (!emJogo()) return;
  const antes = estado.ultimaVisita;
  estado.ultimaVisita = Date.now();
  if (!antes || !estado.negocio.aberto) return;
  const fora = Date.now() - antes;
  if (fora >= AUSENCIA.minimoMin * 60000) ausenciaPendente = Math.max(ausenciaPendente, fora);
  mostrarAusencia();
}

function mostrarAusencia() {
  if (!ausenciaPendente || !emJogo() || ocupado()) return;
  const fora = ausenciaPendente; ausenciaPendente = 0;
  const horas = Math.min(AUSENCIA.maxHoras, fora / 3600000);
  const ganho = Math.round(lucroDiarioEstimado() * AUSENCIA.diasPorHora * horas);
  const energia = Math.min(100 - Math.round(estado.energia), Math.round(AUSENCIA.energiaPorHora * horas));
  if (ganho <= 0 && energia < 5) return;
  const quem = equipe().length ? (equipe().length === 1 ? `${equipe()[0].nome} cuidou` : 'Sua equipe cuidou') : 'Seus clientes fiéis mantiveram o movimento';
  abrirOverlay(`
    <div class="card card-ausencia">
      <div class="card-emoji">🌙</div>
      <h2>${flex('Bem-vindo(a)')} de volta!</h2>
      <p>Você ficou fora por <strong>${duracaoTexto(fora)}</strong>. ${ganho > 0 ? `${quem} da loja enquanto isso.` : 'Deu para descansar bastante.'}</p>
      <div class="ausencia-ganhos">
        ${ganho > 0 ? `<div><small>Vendas no período</small><strong class="ok">+${fmt(ganho)}</strong></div>` : ''}
        ${energia >= 5 ? `<div><small>Energia recuperada</small><strong class="roxo">+${energia}%</strong></div>` : ''}
      </div>
      ${fora / 3600000 > AUSENCIA.maxHoras ? `<p class="sub-card">O acúmulo vai até ${AUSENCIA.maxHoras} horas. Volte antes para não deixar dinheiro na mesa!</p>` : ''}
      ${ganho > 0 ? '<div class="premio-caixa" id="aus-premio"></div>' : ''}
      <div class="acoes"><button class="btn btn-primario" id="aus-ok">${ganho > 0 ? '💰 Coletar' : 'Continuar'}</button></div>
    </div>`, '');
  const coletar = (mult = 1) => {
    const total = ganho * mult;
    estado.dinheiro += total;
    estado.energia = Math.min(100, estado.energia + Math.max(0, energia));
    if (ganho > 0) {
      estado.negocio.mes.receita += total;
      estado.negocio.mes.ausencia = (estado.negocio.mes.ausencia || 0) + total;   // v1.36.1: não entra na base do próximo cálculo
      registrar(`Enquanto você esteve fora (${duracaoTexto(fora)}), a loja rendeu ${fmt(total)}${mult > 1 ? ' (dobrado)' : ''}.`);
      som('moeda');
    }
    salvar(); fecharOverlay(); render();
  };
  $('aus-ok').onclick = () => coletar(1);
  if (ganho > 0) botaoPremio('aus-premio', 'ganhos_offline', `Dobrar para ${fmt(ganho * 2)}`, () => coletar(2));
}

// grava a hora em que o app foi para o fundo e confere a volta
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (emJogo()) salvar(); }
  else verificarAusencia();
});
window.addEventListener('pagehide', () => { if (emJogo()) salvar(); });
setInterval(mostrarAusencia, 1000);   // se havia outra janela aberta, mostra assim que fechar
