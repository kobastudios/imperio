// =============================================================
//  BÔNUS DIÁRIO — um presente por voltar ao jogo a cada dia, com
//  sequência de 7 dias (perdeu um dia, a sequência recomeça)
// =============================================================

const BONUS = {
  mult: [1, 1.25, 1.5, 1.8, 2.2, 2.6, 3.5],   // multiplicador de cada dia da sequência
  minimo: 150,                                 // começo do jogo: pelo menos isso
  fatorLucro: 0.6,                             // base = 60% do lucro bruto de um dia
};

const ontemTexto = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.toLocaleDateString('sv'); };

function garantirEstadoBonus() {
  const b = estado.bonusDiario;
  if (!b || typeof b !== 'object' || typeof b.ultimo !== 'string' || !Number.isFinite(b.seq)) estado.bonusDiario = { ultimo: '', seq: 0 };
  estado.bonusDiario.seq = Math.max(0, Math.min(7, Math.floor(estado.bonusDiario.seq)));
}

// em que dia da sequência cai o bônus de hoje (1 a 7)
function diaDaSequencia() {
  const b = estado.bonusDiario;
  if (b.ultimo === ontemTexto() && b.seq < 7) return b.seq + 1;
  return 1;
}
const valorBonus = dia => Math.round(Math.max(BONUS.minimo, lucroDiarioEstimado() * BONUS.fatorLucro) * BONUS.mult[dia - 1] / 10) * 10;
// v1.69: só depois dos primeiros clientes (antes abria junto com a inauguração e segurava a primeira venda)
const bonusPendente = () => emJogo() && estado.negocio.aberto && (estado.negocio.totalClientes || 0) >= 3 && !document.querySelector('.overlay-estat') && estado.bonusDiario.ultimo !== hojeTexto();

function mostrarBonusDiario() {
  if (!bonusPendente() || ocupado() || ausenciaPendente || (typeof obraAberta !== 'undefined' && obraAberta)) return;
  const dia = diaDaSequencia(), valor = valorBonus(dia), ultimoDia = dia === 7;
  const caixas = BONUS.mult.map((_, i) => {
    const d = i + 1, cls = d < dia ? 'feito' : d === dia ? 'hoje' : '';
    return `<div class="bd-dia ${cls}"><small>Dia ${d}</small><span>${d < dia ? '✓' : d === 7 ? '🎁' : '💰'}</span><b>${d === dia ? fmt(valor) : d === 7 ? 'Prêmio' : ''}</b></div>`;
  }).join('');
  abrirOverlay(`
    <div class="card card-bonus">
      <div class="card-emoji">${ultimoDia ? '🎁' : '☀️'}</div>
      <h2>Bônus diário</h2>
      <p class="sub-card">${dia === 1 ? 'Volte todo dia: o presente cresce a cada dia seguido!' : `${dia} dias seguidos! Não quebre a sequência.`}</p>
      <div class="bd-trilha">${caixas}</div>
      <p class="bd-valor">Hoje: <strong class="ok">+${fmt(valor)}</strong>${ultimoDia ? ' <span>+ energia cheia e ⭐ +3</span>' : ''}</p>
      <div class="premio-caixa" id="bd-premio"></div>
      <div class="acoes"><button class="btn btn-primario" id="bd-ok">💰 Pegar</button></div>
    </div>`, '');
  const coletar = (mult = 1) => {
    if (estado.bonusDiario.ultimo === hojeTexto()) return;   // nada de pegar duas vezes
    const total = valor * mult;
    estado.bonusDiario = { ultimo: hojeTexto(), seq: dia };
    estado.dinheiro += total;
    if (ultimoDia) { estado.energia = 100; estado.reputacao = Math.min(100, estado.reputacao + 3); }
    registrar(`🎁 Bônus diário (dia ${dia} da sequência): ${fmt(total)}${mult > 1 ? ' (dobrado)' : ''}.`);
    som(ultimoDia ? 'festa' : 'moeda');
    if (ultimoDia && typeof confete === 'function') confete(90, 2600);
    salvar(); fecharOverlay(); render();
  };
  $('bd-ok').onclick = () => coletar(1);
  botaoPremio('bd-premio', 'bonus_diario', `Dobrar para ${fmt(valor * 2)}`, () => coletar(2));
}

setInterval(() => { try { mostrarBonusDiario(); } catch (e) {} }, 1500);
