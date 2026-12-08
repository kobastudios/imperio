// =============================================================
//  IMPOSTOS — cobrança mensal sobre o faturamento (inspirada no
//  MEI/Simples Nacional), com a opção arriscada de adiar
// =============================================================

const IMPOSTO = {
  mei: { teto: 6000, valor: 75 },          // faturou até o teto: taxa fixa, como o MEI
  faixas: [[20000, 0.06], [60000, 0.09], [150000, 0.12], [Infinity, 0.15]],
  juros: 0.04,                             // a dívida cresce 4% ao mês
  multa: 0.10,                             // multa de 10% sobre cada imposto adiado
  avisoMeses: 3,                           // a partir daqui a Receita pode aparecer
};

const imp = () => estado.impostos;
const numOk = v => typeof v === 'number' && Number.isFinite(v);

function garantirEstadoImpostos() {
  const i = estado.impostos;
  const valido = i && typeof i === 'object' && !Array.isArray(i) && numOk(i.divida) && numOk(i.atraso) && numOk(i.inicio);
  if (!valido) {
    // jogos antigos (e novos) ganham um mês de carência antes do primeiro imposto
    const meses = estado.negocio && Array.isArray(estado.negocio.historico) ? estado.negocio.historico.length : 0;
    estado.impostos = { divida: 0, atraso: 0, inicio: meses + 2, pagos: 0 };
  }
  estado.impostos.divida = Math.max(0, estado.impostos.divida);
}

// regime e valor do imposto para um faturamento mensal
function regimeImposto(fat) {
  if (fat <= 0) return { valor: 0, nome: 'sem faturamento' };
  const m = dif().imposto;
  if (fat <= IMPOSTO.mei.teto) return { valor: Math.round(IMPOSTO.mei.valor * m), nome: 'MEI, taxa fixa' };   // MEI é fixo: contador não muda
  const [, aliq] = IMPOSTO.faixas.find(([teto]) => fat <= teto);
  const efetiva = aliq * m * (1 - descontoContador()) * (1 - descontoNotasFrias());   // contador(a) faz o planejamento tributário
  return { valor: Math.round(fat * efetiva), nome: `Simples ${(Math.round(efetiva * 1000) / 10).toString().replace(".", ",")}%` };
}
const cobraImposto = mes => estado.empresa.cnpj && mes >= imp().inicio;

// ---------- fechamento do mês (chamado por fecharMes, antes da parte do sócio) ----------
function impostosMes(rel, faturamento) {
  const i = imp();
  if (i.divida > 0) {
    const juros = Math.round(i.divida * dif().juros);
    i.divida += juros; i.atraso++;
    rel.jurosImposto = juros;
  }
  rel.faturamentoTotal = faturamento;
  if (!cobraImposto(rel.mes)) { rel.carencia = estado.empresa.cnpj && rel.mes === i.inicio - 1; return; }
  const r = regimeImposto(faturamento);
  if (!r.valor) return;
  estado.dinheiro -= r.valor;
  rel.imposto = r.valor; rel.regime = r.nome;
  rel.lucro -= r.valor;
  i.pagos = (i.pagos || 0) + r.valor;
  // se pagar agora quebraria a empresa, o imposto fica para depois automaticamente
  if (estado.dinheiro < limiteFalencia()) adiarImposto(rel, true);
}

function adiarImposto(rel, automatico = false) {
  if (!rel.imposto || rel.adiado) return;
  const i = imp();
  estado.dinheiro += rel.imposto;
  i.pagos -= rel.imposto;
  if (i.divida <= 0) i.atraso = 0;
  i.divida += Math.round(rel.imposto * (1 + IMPOSTO.multa));
  rel.adiado = automatico ? 'auto' : true;
  stat('adiouImposto', true);
  registrar(`🧾 Imposto de ${fmt(rel.imposto)} adiado${automatico ? ' (faltou caixa)' : ''}.`);
}

function pagarDividaImposto() {
  const i = imp();
  if (i.divida <= 0 || estado.dinheiro < i.divida) return false;
  estado.dinheiro -= i.divida;
  registrar(`🧾 Impostos atrasados quitados: ${fmt(i.divida)}.`);
  toast('Impostos em dia!', '✅');
  i.divida = 0; i.atraso = 0;
  return true;
}

// previsão para o mês corrente (Relatórios e Banco)
function impostoEstimado() {
  if (!cobraImposto(estado.negocio.historico.length + 1)) return null;
  const n = estado.negocio, ritmo = n.diasNoMes ? n.mes.receita / n.diasNoMes * 30 : 0;
  return regimeImposto(ritmo);
}

// ---------- pedaços de tela ----------
function linhasImposto(r) {
  const linha = (rot, v, cls) => `<tr class="${cls}"><td>${rot}</td><td>${v}</td></tr>`;
  let h = '';
  if (r.imposto) h += r.adiado
    ? linha(`Impostos (${r.regime}) · adiados, viraram dívida`, '− ' + fmt(r.imposto), 'neutro')
    : linha(`Impostos (${r.regime})`, '− ' + fmt(r.imposto), 'neg');
  if (r.parcImposto) h += linha('Parcelamento de impostos', '− ' + fmt(r.parcImposto), 'neg');
  return h;
}

function htmlImpostoRelatorio(r) {
  const i = imp(), partes = [];
  if (r.carencia) partes.push(`<div class="aviso aviso-info">🧾 A partir do próximo fechamento a empresa começa a pagar impostos sobre o faturamento: taxa fixa de ${fmt(regimeImposto(1).valor)} até ${fmt(IMPOSTO.mei.teto)}/mês e um percentual que cresce com a empresa acima disso.</div>`);
  if (r.adiado === 'auto') partes.push(`<div class="aviso">🧾 Não havia caixa para o imposto de ${fmt(r.imposto)}: ele foi <b>adiado automaticamente</b>, com multa de ${Math.round(IMPOSTO.multa * 100)}%.</div>`);
  if (r.imposto && !r.adiado) partes.push(`
    <div class="aviso aviso-info imposto-box">
      <div>🧾 Imposto do mês: <b>${fmt(r.imposto)}</b> (${r.regime}). Mês apertado?</div>
      <button class="btn-mini" id="adiar-imp">⏳ Adiar o pagamento</button>
      <small>O valor volta para o caixa, mas vira dívida com multa de ${Math.round(IMPOSTO.multa * 100)}% e juros de ${Math.round(dif().juros * 100)}% ao mês. Com ${IMPOSTO.avisoMeses} meses de atraso, a Receita aparece.</small>
    </div>`);
  if (i.divida > 0) partes.push(`
    <div class="aviso imposto-box">
      <div>🦁 Impostos atrasados: <b>${fmt(i.divida)}</b>${i.atraso ? ` · há ${i.atraso} ${i.atraso > 1 ? 'meses' : 'mês'}` : ''}${r.jurosImposto ? ` (+${fmt(r.jurosImposto)} de juros neste mês)` : ''}</div>
      <button class="btn-mini" id="pagar-divida" ${estado.dinheiro < i.divida ? 'disabled' : ''}>✅ Quitar agora</button>
    </div>`);
  return partes.join('');
}

function ligarImpostoRelatorio(r, reabrir) {
  const a = $('adiar-imp'), p = $('pagar-divida');
  if (a) a.onclick = () => { adiarImposto(r); salvar(); render(); reabrir(); };
  if (p) p.onclick = () => { if (pagarDividaImposto()) { salvar(); render(); reabrir(); } };
}

function htmlImpostoBanco() {
  const i = imp(), est = impostoEstimado();
  if (!estado.empresa.cnpj) return '';
  return `
    <h4>🧾 Impostos</h4>
    <div class="detalhe-numeros">
      <div><small>Estimativa deste mês</small><strong>${est ? fmt(est.valor) : 'Carência'}</strong></div>
      <div><small>Regime</small><strong>${est ? est.nome : '—'}</strong></div>
      <div><small>Atrasados</small><strong class="${i.divida > 0 ? 'neg' : ''}">${i.divida > 0 ? fmt(i.divida) : 'Nenhum'}</strong></div>
    </div>
    ${i.divida > 0 ? `<div class="acoes"><button class="btn btn-primario" id="banco-pagar-imp" ${estado.dinheiro < i.divida ? 'disabled' : ''}>Quitar impostos · ${fmt(i.divida)}</button></div>` : ''}`;
}
