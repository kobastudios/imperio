// ============================================================
//  v1.86 · Entregas e obras com tempo
//  Móvel comprado não aparece na hora: o lugar fica marcado no chão, o móvel
//  vem a caminho (transparente) e chega numa caixa. Você vai até a caixa e abre.
//  Reparos da reforma também levam um tempinho para ficar prontos.
//  O tempo é de relógio de verdade (continua contando com o jogo fechado).
//  Dá para agilizar com diamantes (conveniência, não muda o ranking).
// ============================================================

const ENTREGA_CFG = {
  minS: 6, maxS: 75,          // segundos de entrega
  abreSozinhaS: 25,           // se ninguém conseguir chegar na caixa, ela é aberta sozinha
  obraPorDiaS: 7,             // cada "dia" de reparo = alguns segundos de obra
  segPorDiamante: 15,         // agilizar: 1 💎 a cada 15 s que faltam
};

const entregas = () => (estado.entregas = estado.entregas || []);
const obras = () => (estado.obras = estado.obras || []);
const agora = () => Date.now();

function tempoEntrega(def) {
  const base = 6 + Math.sqrt(Math.max(0, def.preco || 0)) * 0.9;     // US$ 100 → ~15 s · US$ 1.000 → ~34 s
  const mult = estado.negocio && estado.negocio.aberto ? 1 : 0.2;    // antes de abrir, tudo chega mais rápido (v2.50: eram ~20 s parado esperando)
  return Math.round(Math.min(ENTREGA_CFG.maxS, Math.max(ENTREGA_CFG.minS, base * mult)));
}
const custoAgilizar = msFalta => Math.max(1, Math.ceil(msFalta / 1000 / ENTREGA_CFG.segPorDiamante));
const fmtEspera = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`; };

// ---------- móveis ----------
function novaEntrega(movel) {
  const def = defMovel(movel.tipo), s = tempoEntrega(def);
  const id = agora().toString(36) + Math.random().toString(36).slice(2, 5);
  entregas().push({ id, ...movel, fim: agora() + s * 1000, total: s * 1000 });
  return s;
}
const entregaChegou = e => agora() >= e.fim;
// quadrados reservados pelas entregas (ninguém coloca outra coisa em cima)
function tilesEntregas() {
  const s = new Set();
  (estado.entregas || []).forEach(e => {
    const def = defMovel(e.tipo); if (!def || def.piso || def.divisoria) return;
    quadradosMovel(def, e.rot).forEach(([i, j]) => s.add(`${e.x + i},${e.y + j}`));
  });
  return s;
}
// móveis de trabalho que já estão a caminho contam para o limite de gente para operar
const moveisTrabalhoACaminho = () => (estado.entregas || []).filter(e => precisaOperador(e.tipo)).length;

function abrirEntrega(id) {
  const lista = entregas(), i = lista.findIndex(e => e.id === id);
  if (i < 0 || !entregaChegou(lista[i])) return;
  const [e] = lista.splice(i, 1), def = defMovel(e.tipo);
  const { id: _i, fim: _f, total: _t, ...movel } = e;
  estado.moveis.push(movel);
  if (typeof som === 'function') som('conquista');
  toast(`Tudo montado: ${def.nome}!`, def.icone);
  salvar(); render();
  if (typeof obraAberta !== 'undefined' && obraAberta && typeof renderObra === 'function') renderObra();
  atualizarAbertura();   // v2.04
}

// ---------- reparos ----------
function novaObra(reparo, iOpcao, dias, variante) {
  const s = Math.max(4, Math.round(dias * ENTREGA_CFG.obraPorDiaS * (estado.negocio && estado.negocio.aberto ? 1 : 0.4)));
  obras().push({ id: reparo, opcao: iOpcao, variante: variante || null, fim: agora() + s * 1000, total: s * 1000 });
  return s;
}
const reparoEmObra = id => (estado.obras || []).some(o => o.id === id);

// ---------- agilizar com diamantes ----------
function agilizar(tipo, id) {
  const lista = tipo === 'obra' ? obras() : entregas(), it = lista.find(x => x.id === id);
  if (!it) return;
  const falta = it.fim - agora();
  if (falta <= 0) return;
  const custo = custoAgilizar(falta);
  if (!gastarDiamantes(custo)) { toast(`Faltam barras de ouro (precisa de ${custo} 💎)`, '💎'); if (typeof abrirLojaDiamantes === 'function') abrirLojaDiamantes(); return; }
  it.fim = agora();
  registrar(`💎 Agilizou ${tipo === 'obra' ? 'uma obra' : 'uma entrega'} (−${custo} barras de ouro).`);
  tickEntregas(true);
  salvar(); render();
}

// ---------- relógio das entregas ----------
let ultimoSinalEntregas = '';
function tickEntregas(forcar = false) {
  if (!estado || estado.etapa !== 'jogo') { desenharEntregas(); return; }
  let mudou = false;
  // obras prontas
  (estado.obras || []).slice().forEach(o => {
    if (agora() >= o.fim) { estado.obras = estado.obras.filter(x => x !== o); concluirReparo(o.id, o.opcao, o.variante); mudou = true; }
  });
  // caixas que ficaram tempo demais sem ninguém abrir
  (estado.entregas || []).slice().forEach(e => {
    if (agora() >= e.fim + (estado.negocio.aberto ? ENTREGA_CFG.abreSozinhaS : 2) * 1000) abrirEntrega(e.id);
  });
  // quem acabou de chegar vira caixa (a cena precisa redesenhar)
  const sinal = (estado.entregas || []).map(e => e.id + (entregaChegou(e) ? '!' : '')).join('|');
  if (sinal !== ultimoSinalEntregas) {
    const novas = (estado.entregas || []).filter(e => entregaChegou(e) && !ultimoSinalEntregas.includes(e.id + '!'));
    ultimoSinalEntregas = sinal;
    if (novas.length) { const d = defMovel(novas[0].tipo); toast(`Chegou: ${d.nome}! Já vou abrir a caixa.`, '📦'); if (typeof som === 'function') som('notificacao'); }
    mudou = true;
  }
  if (mudou || forcar) render();
  if (mudou) atualizarAbertura();   // v2.04: reparo pronto com o painel aberto
  desenharEntregas();
  convidarRegistro();   // v2.68
}

let entregasAbertas = false;
// lista pequena embaixo do relógio: o que está a caminho e quanto falta
function desenharEntregas() {
  let el = document.getElementById('entregas');
  const lista = estado && estado.etapa === 'jogo' ? [
    ...(estado.obras || []).map(o => { const r = REPAROS.find(x => x.id === o.id); return { tipo: 'obra', id: o.id, icone: r ? r.icone : '🔨', nome: r ? r.nome : 'Obra', fim: o.fim, total: o.total }; }),
    ...(estado.entregas || []).map(e => { const d = defMovel(e.tipo); return { tipo: 'movel', id: e.id, icone: d.icone, nome: d.nome, fim: e.fim, total: e.total }; }),
  ] : [];
  if (!lista.length) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'entregas'; el.className = 'entregas';
    document.getElementById('cena').parentElement.appendChild(el);
    el.addEventListener('click', ev => { if (ev.target.closest('[data-mais]')) { entregasAbertas = !entregasAbertas; desenharEntregas(); return; } const b = ev.target.closest('[data-agilizar]'); if (b) agilizar(b.dataset.tipo, b.dataset.agilizar); });
  }
  // v2.08: muita coisa ao mesmo tempo cobria a sala: mostra o que fica pronto antes, o resto abre com um toque
  lista.sort((a, b) => a.fim - b.fim);
  const limite = window.innerWidth < 700 ? 2 : 5, sobra = lista.length - limite;
  if (sobra <= 0) entregasAbertas = false;
  const html = (sobra > 0 && !entregasAbertas ? lista.slice(0, limite) : lista).map(it => {
    const falta = it.fim - agora(), pronto = falta <= 0, pct = pronto ? 100 : Math.round((1 - falta / it.total) * 100);
    return `<div class="entrega ${pronto ? 'pronta' : ''}">
      <span class="sem-ic">${it.icone}</span>
      <div class="sem-corpo"><strong>${esc(it.nome)}</strong>
        <div class="sem-barra"><i style="width:${pct}%"></i><span>${pronto ? (it.tipo === 'obra' ? 'Pronto!' : 'Na caixa · abrindo') : (it.tipo === 'obra' ? 'Em obra · ' : 'A caminho · ') + fmtEspera(falta)}</span></div></div>
      ${pronto ? '' : `<button class="entrega-agil" data-tipo="${it.tipo}" data-agilizar="${it.id}" title="Agilizar com barras de ouro">${custoAgilizar(falta)} 💎</button>`}
    </div>`;
  }).join('') + (sobra > 0 ? `<button class="entrega-mais" data-mais>${entregasAbertas ? 'Mostrar menos' : `+${sobra} em andamento`}</button>` : '');
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = `<div class="entregas-titulo">📦 Entregas e obras</div>${html}`; }
}

setInterval(() => { if (typeof render !== 'function') return; try { tickEntregas(); } catch (e) { console.warn(e); } }, 1000);
setInterval(() => document.querySelectorAll('[data-fim]').forEach(el => { el.textContent = fmtEspera(+el.dataset.fim - Date.now()); }), 1000);   // contagem das obras na Reforma
