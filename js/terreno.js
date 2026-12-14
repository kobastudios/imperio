// =============================================================
//  TERRENO (v1.37) — depois do ponto comercial amplo, a sala cresce
//  em espaços de 4×4 comprados um a um, encostados no que já existe.
//  Ligando espaços e usando divisórias dá para fazer corredores e
//  salas novas. O terreno cresce para a direita e para a frente
//  (as paredes do fundo e da porta continuam onde estão).
// =============================================================

const LOTE = {
  tam: 4,           // cada espaço é 4×4
  custo: 60000,     // o primeiro; cada um a mais custa 15% a mais
  sobe: 0.15,
  aluguel: 400,     // por espaço, somado ao aluguel do ponto
  equipe: 1,        // cada espaço abre uma vaga de funcionário
  max: 16,          // espaços no máximo
  limite: 40,       // o terreno inteiro cabe em 40×40
  contato: 2,       // precisa encostar pelo menos 2 quadrados no que já existe (para dar passagem)
  devolve: 0.5,     // demolir devolve metade do que custou
};

const lotes = () => (estado.sala.lotes = estado.sala.lotes || []);
const terrenoLiberado = () => pontoAtual() === PONTOS[PONTOS.length - 1];
const salaBase = () => pontoAtual().tamanho;

// medidas do terreno inteiro (retângulo que contém a sala e os espaços), com cache barato
let cacheTerreno = { ref: null, n: -1, ponto: null, dims: [10, 8], fora: new Set() };
function atualizarCacheTerreno() {
  const l = lotes(), p = estado.sala.ponto || 'sala';
  if (cacheTerreno.ref === l && cacheTerreno.n === l.length && cacheTerreno.ponto === p) return cacheTerreno;
  const [w, d] = salaBase();
  let W = w, D = d;
  l.forEach(o => { W = Math.max(W, o.x + LOTE.tam); D = Math.max(D, o.y + LOTE.tam); });
  const fora = new Set();
  for (let x = 0; x < W; x++) for (let y = 0; y < D; y++) if (!dentroDe(x, y, w, d, l)) fora.add(`${x},${y}`);
  cacheTerreno = { ref: l, n: l.length, ponto: p, dims: [W, D], fora };
  return cacheTerreno;
}
function dentroDe(x, y, w, d, l) {
  if (x >= 0 && y >= 0 && x < w && y < d) return true;
  return l.some(o => x >= o.x && x < o.x + LOTE.tam && y >= o.y && y < o.y + LOTE.tam);
}
const dimsTerreno = () => atualizarCacheTerreno().dims;
const TW = () => atualizarCacheTerreno().dims[0];
const TD = () => atualizarCacheTerreno().dims[1];
const tilesForaTerreno = () => atualizarCacheTerreno().fora;   // quadrados do retângulo que não são seus
const noTerreno = (x, y) => x >= 0 && y >= 0 && x < TW() && y < TD() && !tilesForaTerreno().has(`${x},${y}`);

const custoLote = (n = lotes().length) => Math.round(custoDif(LOTE.custo) * Math.pow(1 + LOTE.sobe, n) / 100) * 100;
// v1.68: quadrados que o espaço com canto em (x, y) acrescenta (um espaço pode cobrir parte do que já é seu)
function novosDoLote(x, y) { let n = 0; for (let i = 0; i < LOTE.tam; i++) for (let j = 0; j < LOTE.tam; j++) if (!noTerreno(x + i, y + j)) n++; return n; }
const cheio = () => LOTE.tam * LOTE.tam;
const custoLoteEm = (x, y) => Math.max(100, Math.round(custoLote() * novosDoLote(x, y) / cheio() / 100) * 100);
const aluguelLotes = () => Math.round(lotes().reduce((s, o) => s + (o.n || cheio()), 0) / cheio() * LOTE.aluguel);   // proporcional aos quadrados novos
const vagasLotes = () => lotes().length * LOTE.equipe;

// por que não dá para comprar o espaço com canto em (x, y)? (null = pode)
function motivoLote(x, y) {
  if (!terrenoLiberado()) return 'Só depois de mudar para o último ponto comercial';
  if (lotes().length >= LOTE.max) return `Máximo de ${LOTE.max} espaços`;
  if (x < 0 || y < 0) return 'O terreno só cresce para a direita e para a frente';
  if (x + LOTE.tam > LOTE.limite || y + LOTE.tam > LOTE.limite) return `O terreno vai até ${LOTE.limite}×${LOTE.limite}`;
  let contato = 0, novos = 0;
  for (let i = 0; i < LOTE.tam; i++) for (let j = 0; j < LOTE.tam; j++) {
    if (noTerreno(x + i, y + j)) { contato += LOTE.contato; continue; }   // v1.68: pode cobrir parte do que já é seu (preenche sobras menores que 4)
    novos++;
    if (i === 0 && noTerreno(x - 1, y + j)) contato++;
    if (i === LOTE.tam - 1 && noTerreno(x + LOTE.tam, y + j)) contato++;
    if (j === 0 && noTerreno(x + i, y - 1)) contato++;
    if (j === LOTE.tam - 1 && noTerreno(x + i, y + LOTE.tam)) contato++;
  }
  if (!novos) return 'Já é seu';
  if (contato < LOTE.contato) return 'Precisa encostar na sala ou em outro espaço';
  return null;
}

// o espaço que contém o quadrado tocado e cabe (o canto mais perto que dá certo)
function loteParaQuadrado(tx, ty) {
  let melhor = null;
  for (let dx = 0; dx < LOTE.tam; dx++) for (let dy = 0; dy < LOTE.tam; dy++) {
    const x = tx - dx, y = ty - dy;
    if (!motivoLote(x, y)) {
      // primeiro o que fecha mais buracos dentro do terreno; depois o que acrescenta mais; depois o tocado no meio
      let dentro = 0; for (let i = 0; i < LOTE.tam; i++) for (let j = 0; j < LOTE.tam; j++) if (x + i < TW() && y + j < TD() && !noTerreno(x + i, y + j)) dentro++;
      const dist = -dentro * 1000 + (cheio() - novosDoLote(x, y)) * 10 + Math.abs(dx - 1.5) + Math.abs(dy - 1.5);
      if (!melhor || dist < melhor.dist) melhor = { x, y, dist };
    }
  }
  return melhor ? { x: melhor.x, y: melhor.y } : null;
}

const loteDoQuadrado = (tx, ty) => lotes().findIndex(o => tx >= o.x && tx < o.x + LOTE.tam && ty >= o.y && ty < o.y + LOTE.tam);

function comprarLote(x, y) {
  const motivo = motivoLote(x, y), custo = custoLoteEm(x, y), n = novosDoLote(x, y);
  if (motivo) { toast(motivo, '🚫'); return false; }
  if (estado.dinheiro < custo) { toast('Caixa insuficiente', '💸'); return false; }
  estado.dinheiro -= custo;
  lotes().push({ x, y, c: custo, n });
  registrar(`🧱 Terreno ampliado: ${n === cheio() ? 'novo espaço 4×4' : `mais ${n} quadrados`} (${fmt(custo)}). Aluguel +${fmt(Math.round(LOTE.aluguel * n / cheio()))}/mês.`);
  toast('Espaço novo no terreno!', '🧱'); som('nivel');
  return true;
}

// demolir: só espaço vazio, e sem deixar outro espaço solto (tudo continua ligado à sala)
function motivoDemolir(i) {
  const o = lotes()[i];
  if (!o) return 'Espaço não encontrado';
  const dentro = (x, y) => x >= o.x && x < o.x + LOTE.tam && y >= o.y && y < o.y + LOTE.tam;
  const temMovel = estado.moveis.some(m => {
    const def = defMovel(m.tipo);
    return def && quadradosMovel(def, m.rot).some(([a, b]) => dentro(m.x + a, m.y + b));
  });
  if (temMovel) return 'Tire os móveis desse espaço antes';
  const resto = lotes().filter((_, k) => k !== i), [w, d] = salaBase();
  const visto = new Set(['0,0']), fila = [[0, 0]];
  while (fila.length) {
    const [x, y] = fila.shift();
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const v = [x + dx, y + dy], k = v.join(',');
      if (!visto.has(k) && dentroDe(v[0], v[1], w, d, resto)) { visto.add(k); fila.push(v); }
    });
  }
  if (resto.some(r => !visto.has(`${r.x},${r.y}`))) return 'Outro espaço ficaria solto. Demolir antes os espaços mais afastados da sala';
  return null;
}
function demolirLote(i) {
  const motivo = motivoDemolir(i);
  if (motivo) { toast(motivo, '🚫'); return false; }
  const o = lotes()[i], volta = Math.round((o.c || custoLote(i)) * LOTE.devolve);
  lotes().splice(i, 1);
  estado.dinheiro += volta;
  registrar(`🧱 Espaço demolido. Voltaram ${fmt(volta)}.`);
  toast(`Espaço demolido (+${fmt(volta)})`, '🧱');
  return true;
}

// ---------- aba "Terreno" da reforma ----------
let loteSel = null;   // { x, y } prévia de compra, ou { demolir: i }
function htmlTerreno() {
  if (!terrenoLiberado()) {
    const ult = PONTOS[PONTOS.length - 1];
    return `<div class="aviso aviso-info">🔒 O terreno cresce depois que a matriz se muda para o <strong>${ult.icone} ${ult.nome}</strong> (em Expansão). Aí dá para comprar espaços de ${LOTE.tam}×${LOTE.tam} e montar corredores e salas novas.</div>`;
  }
  const [W, D] = dimsTerreno(), mw = Math.min(LOTE.limite, W + LOTE.tam), md = Math.min(LOTE.limite, D + LOTE.tam);
  const ocup = new Set();
  estado.moveis.forEach(m => { const def = defMovel(m.tipo); if (def && !def.piso && !def.divisoria) quadradosMovel(def, m.rot).forEach(([a, b]) => ocup.add(`${m.x + a},${m.y + b}`)); });
  const [bw, bd] = salaBase(), prev = loteSel && !('demolir' in loteSel) ? loteSel : null, dem = loteSel && 'demolir' in loteSel ? lotes()[loteSel.demolir] : null;
  const naPrevia = (o, x, y) => o && x >= o.x && x < o.x + LOTE.tam && y >= o.y && y < o.y + LOTE.tam;
  let celulas = '';
  for (let y = 0; y < md; y++) for (let x = 0; x < mw; x++) {
    const meu = noTerreno(x, y), base = x < bw && y < bd;
    const cls = ['tr-c', meu ? (base ? 'tr-base' : 'tr-lote') : 'tr-livre', ocup.has(`${x},${y}`) ? 'tr-movel' : '',
      naPrevia(prev, x, y) && !meu ? 'tr-previa' : '', naPrevia(dem, x, y) ? 'tr-demolir' : '', x === 0 && y === portaY() ? 'tr-porta' : ''].filter(Boolean).join(' ');
    celulas += `<button class="${cls}" data-tr="${x},${y}" aria-label="Quadrado ${x}, ${y}"></button>`;
  }
  const custo = prev ? custoLoteEm(prev.x, prev.y) : custoLote(), n = lotes().length, nq = prev ? novosDoLote(prev.x, prev.y) : cheio();
  let acao;
  if (prev) acao = `<div class="acoes"><button class="btn btn-primario" id="tr-comprar" ${estado.dinheiro < custo ? 'disabled' : ''}>🧱 ${nq === cheio() ? 'Comprar este espaço' : `Completar ${nq} quadrados`} · ${fmt(custo)}</button><button class="btn" id="tr-cancelar">Cancelar</button></div>`;
  else if (dem) {
    const mot = motivoDemolir(loteSel.demolir);
    acao = mot ? `<p class="sub-card">⚠️ ${mot}.</p><div class="acoes"><button class="btn" id="tr-cancelar">Ok</button></div>`
      : `<div class="acoes"><button class="btn btn-perigo" id="tr-demolir">Demolir este espaço · +${fmt(Math.round((dem.c || custo) * LOTE.devolve))}</button><button class="btn" id="tr-cancelar">Cancelar</button></div>`;
  } else acao = `<p class="sub-card">${n >= LOTE.max ? `Você já tem o máximo de ${LOTE.max} espaços.` : `Toque num quadrado vazio encostado na sala para ver onde o espaço entra. Próximo espaço: <strong>${fmt(custo)}</strong>.`}</p>`;
  return `
    <p class="sub-card">Cada espaço tem ${LOTE.tam}×${LOTE.tam}, abre +${LOTE.equipe} vaga na equipe e soma ${fmt(LOTE.aluguel)}/mês ao aluguel. Use as divisórias (em Móveis) para fazer corredores e salas.</p>
    <div class="tr-info"><span>📐 Terreno ${W}×${D}</span><span>🧱 ${n}/${LOTE.max} espaços</span><span>🏠 Aluguel extra ${fmt(aluguelLotes())}/mês</span></div>
    <div class="tr-mapa" style="--tr-w:${mw};--tr-d:${md}">${celulas}</div>
    <div class="tr-legenda"><span><i class="tr-base"></i>Sala</span><span><i class="tr-lote"></i>Espaços</span><span><i class="tr-movel"></i>Móveis</span><span><i class="tr-porta"></i>Porta</span></div>
    ${acao}`;
}
function ligarTerreno() {
  ui.obra.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => {
    const [x, y] = b.dataset.tr.split(',').map(Number), i = loteDoQuadrado(x, y);
    if (i >= 0) loteSel = { demolir: i };
    else if (noTerreno(x, y)) loteSel = null;
    else {
      const l = loteParaQuadrado(x, y);
      if (!l) { toast(motivoLote(x, y) || 'O espaço não cabe aí', '🚫'); loteSel = null; }
      else loteSel = l;
    }
    renderObra();
  });
  const c = $('tr-comprar'); if (c) c.onclick = () => { if (comprarLote(loteSel.x, loteSel.y)) { loteSel = null; salvar(); render(); renderObra(); } };
  const d = $('tr-demolir'); if (d) d.onclick = () => { if (demolirLote(loteSel.demolir)) { loteSel = null; salvar(); render(); renderObra(); } };
  const x = $('tr-cancelar'); if (x) x.onclick = () => { loteSel = null; renderObra(); };
}
