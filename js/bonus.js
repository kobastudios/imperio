// =============================================================
//  BÔNUS DIÁRIO — um presente por voltar ao jogo a cada dia, com
//  sequência de 7 dias (perdeu um dia, a sequência recomeça)
// =============================================================

const BONUS = {
  mult: [1, 1.25, 1.5, 1.8, 2.2, 2.6, 3.5],   // multiplicador de cada dia da sequência
  minimo: 150,                                 // começo do jogo: pelo menos isso
  fatorLucro: 0.6,                             // base = 60% do lucro bruto de um dia
  ouro: [0, 10, 0, 15, 0, 0, 30],              // v2.45: barras de ouro nos dias 2, 4 e 7 (motivo para voltar no dia seguinte)
};
const ouroBonus = dia => BONUS.ouro[dia - 1] || 0;
const txtOuro = n => n ? ` + ${n} barras de ouro` : '';
// v2.45: lembrete "volte amanhã" (no painel de objetivos, depois de pegar o bônus de hoje)
function htmlVolteAmanha() {
  if (!emJogo() || !estado.bonusDiario || estado.bonusDiario.ultimo !== hojeTexto() || estado.bonusDiario.seq >= 7) return '';
  const d = estado.bonusDiario.seq + 1;
  return `<li class="obj amanha"><span class="obj-icone">🎁</span><div><strong>Volte amanhã</strong><small>Bônus do dia ${d} de 7: ≈ ${fmt(valorBonus(d))}${txtOuro(ouroBonus(d))}</small></div></li>`;
}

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
  // v2.13: trilha de bolinhas numeradas (feito = ✓, hoje em laranja, 7º dia = presente) e o valor de hoje em destaque
  const caixas = BONUS.mult.map((_, i) => {
    const d = i + 1, cls = d < dia ? 'feito' : d === dia ? 'hoje' : '';
    return `<li class="bd-dia ${cls} ${ouroBonus(d) && d >= dia ? 'com-ouro' : ''}" aria-label="Dia ${d}${d < dia ? ', pego' : d === dia ? ', hoje' : ''}${ouroBonus(d) ? `, com ${ouroBonus(d)} barras de ouro` : ''}">${d < dia ? '✓' : d === 7 ? '🎁' : d}</li>`;
  }).join('');
  const amanha = dia < 7 ? valorBonus(dia + 1) : 0;
  abrirOverlay(`
    <div class="card card-bonus">
      <div class="card-emoji">${ultimoDia ? '🎁' : '☀️'}</div>
      <h2>Bônus diário</h2>
      <p class="sub-card">${dia === 1 ? 'O presente cresce a cada dia seguido.' : ultimoDia ? '7 dias seguidos: hoje é o presente grande.' : `Dia ${dia} de 7 seguidos. Não quebre a sequência.`}</p>
      <ol class="bd-trilha">${caixas}</ol>
      <div class="bd-hoje">
        <small>Hoje você ganha</small>
        <strong>${fmt(valor)}</strong>${ouroBonus(dia) ? `<small class="bd-ouro">+ ${ouroBonus(dia)} barras de ouro</small>` : ''}
        <span>${ultimoDia ? 'e ainda: energia cheia e reputação +3' : `Amanhã, se voltar: ≈ ${fmt(amanha)}${txtOuro(ouroBonus(dia + 1))}`}</span>
      </div>
      <div class="premio-caixa" id="bd-premio"></div>
      <div class="acoes coluna"><button class="btn btn-primario" id="bd-ok">Pegar ${fmt(valor)}</button></div>
    </div>`, '');
  const coletar = (mult = 1) => {
    if (estado.bonusDiario.ultimo === hojeTexto()) return;   // nada de pegar duas vezes
    const total = valor * mult;
    estado.bonusDiario = { ultimo: hojeTexto(), seq: dia };
    estado.dinheiro += total;
    if (ultimoDia) { estado.energia = 100; estado.reputacao = Math.min(100, estado.reputacao + 3); }
    if (ouroBonus(dia) && typeof ganharDiamantes === 'function') ganharDiamantes(ouroBonus(dia), `bônus diário (dia ${dia})`);
    registrar(`🎁 Bônus diário (dia ${dia} da sequência): ${fmt(total)}${mult > 1 ? ' (dobrado)' : ''}.`);
    // v2.17: o dia da sequência vai no nome do evento (o painel conta sem precisar registrar campo no Analytics)
    if (typeof evento === 'function') evento(`bonus_dia_${dia}`, mult > 1 ? { premio: 'dobro' } : {});
    som(ultimoDia ? 'festa' : 'moeda');
    if (ultimoDia && typeof confete === 'function') confete(90, 2600);
    salvar(); fecharOverlay(); render();
    if (!ultimoDia) setTimeout(() => toast(`Volte amanhã: bônus do dia ${dia + 1} ≈ ${fmt(valorBonus(dia + 1))}${txtOuro(ouroBonus(dia + 1))}`, '📅'), 1200);
  };
  $('bd-ok').onclick = () => coletar(1);
  botaoPremio('bd-premio', 'bonus_diario', `Dobrar para ${fmt(valor * 2)}`, () => coletar(2));
}

setInterval(() => { try { mostrarBonusDiario(); } catch (e) {} }, 1500);
