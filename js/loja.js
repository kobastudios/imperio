// ============================================================
//  v1.86 · 💎 Loja de ouro
//  Diamantes vêm de troféus, eventos e ligas. Aqui eles viram:
//   · Conveniência (energia, sequência, agilizar entregas e obras)
//   · Decoração exclusiva (móveis só de diamante)
//   · Visual (paredes, pisos e acessórios do personagem)
//  Tudo o que é exclusivo fica na conta para sempre (vale em jogos novos).
//  Nada aqui dá vantagem no ranking.
// ============================================================

const OFERTA_DESCONTO = 0.3;

// tudo o que dá para desbloquear com barras de ouro (💎 no código)
function itensLoja() {
  const it = [];
  const vale = (x, chave) => !x.retirado || temNaConta(chave);   // v1.87: itens que saíram da loja só aparecem para quem já tem
  MOVEIS.filter(m => m.diamante && vale(m, m.id)).forEach(m => it.push({ id: m.id, chave: m.id, tipo: 'decoracao', icone: m.icone, nome: m.nome,
    desc: `${m.w}×${m.d} · depois é só comprar na Reforma (${fmt(precoMovel(m))})`, preco: m.diamante, movel: m.id }));
  CORES_PAREDE.filter(v => v.diamante && vale(v, 'var_' + v.id)).forEach(v => it.push({ id: 'var_' + v.id, chave: 'var_' + v.id, tipo: 'visual', icone: '🎨', nome: `Parede: ${v.nome}`,
    desc: 'Aparece nas cores da parede, na Reforma', preco: v.diamante, amostra: `linear-gradient(135deg, ${v.dir} 50%, ${v.base || v.esq} 50%)` }));
  PISOS.filter(v => v.diamante && vale(v, 'var_' + v.id)).forEach(v => it.push({ id: 'var_' + v.id, chave: 'var_' + v.id, tipo: 'visual', icone: '🧱', nome: `Piso: ${v.nome}`,
    desc: 'Aparece nos pisos, na Reforma', preco: v.diamante, amostra: `repeating-conic-gradient(${v.a} 0 25%, ${v.b} 0 50%) 0 0 / 14px 14px` }));
  OPC_EXTRA.filter(o => o.diamante && vale(o, 'roupa_' + o.id)).forEach(o => it.push({ id: 'roupa_' + o.id, chave: 'roupa_' + o.id, tipo: 'visual', icone: o.rotulo.split(' ')[0], nome: o.rotulo.split(' ').slice(1).join(' '),
    desc: 'Acessório do personagem (☰ → Editar personagem)', preco: o.diamante, acess: o.id }));
  // v1.87: carro de luxo estacionado na frente da empresa
  it.push({ id: 'carroLuxo', chave: 'carroLuxo', tipo: 'visual', icone: '🚗', nome: 'Carro de luxo na porta', desc: 'Fica estacionado na rua, em frente à sua empresa', preco: 200 });
  return it;
}
const temNaConta = chave => typeof temItemConta === 'function' && temItemConta(chave);

// variante de parede/piso exclusiva ainda não desbloqueada
function varianteBloqueada(tipo, id) {
  const v = (tipo === 'parede' ? CORES_PAREDE : PISOS).find(x => x.id === id);
  return !!(v && v.diamante && !temNaConta('var_' + v.id));
}

// ofertas da semana: 3 exclusivos que você ainda não tem, com desconto (trocam toda segunda)
function semanaLoja() { const d = new Date(Date.now() - 3 * 3600e3); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
function ofertasSemana() {
  const sem = semanaLoja(), faltam = itensLoja().filter(i => !temNaConta(i.chave));
  let h = 0; for (const c of sem) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const ord = faltam.map((i, k) => ({ i, r: ((h ^ (k * 2654435761)) >>> 0) % 1000 })).sort((a, b) => a.r - b.r).map(x => x.i);
  return ord.slice(0, 3).map(i => ({ ...i, oferta: true, precoCheio: i.preco, preco: Math.round(i.preco * (1 - OFERTA_DESCONTO)) }));
}

function comprarItemLoja(chave) {
  const of = ofertasSemana().find(i => i.chave === chave), it = of || itensLoja().find(i => i.chave === chave);
  if (!it || temNaConta(it.chave)) return;
  if (!gastarDiamantes(it.preco)) { som('erro'); toast(`Faltam ${it.preco - conta().diamantes} 💎. Ganhe com troféus, eventos e ligas.`, '💎'); return; }
  darItemConta(it.chave);
  salvarConta(); salvar();
  if (typeof render === "function") render();   // v1.87: o carro/visual aparece na hora
  som('conquista');
  registrar(`💎 Desbloqueou ${it.nome} (−${it.preco} barras de ouro).`);
  toast(`${it.nome} é seu para sempre!`, it.icone);
  abrirLojaDiamantes(abaLoja);
}

// ---------- tela da loja ----------
let abaLoja = 'ofertas';
function abrirLojaDiamantes(aba) {
  if (aba) abaLoja = aba;
  const c = conta();
  const cartao = it => {
    const tem = temNaConta(it.chave), falta = !tem && it.preco > c.diamantes;
    return `<div class="obj semanal loja-item ${tem ? 'feito' : ''}">
      <span class="sem-ic" ${it.amostra ? `style="background:${it.amostra}"` : ''}>${it.amostra ? '' : it.icone}</span>
      <div class="sem-corpo"><div class="sem-topo"><strong>${esc(it.nome)}</strong>${it.oferta ? `<span class="loja-desc">−${Math.round(OFERTA_DESCONTO * 100)}%</span>` : ''}</div>
        <small class="sem-desc">${esc(it.desc)}</small></div>
      ${tem ? '<span class="loja-tem">Já é seu</span>'
        : `<button class="loja-preco" data-loja="${it.chave}" ${falta ? 'data-falta="1"' : ''}>${it.oferta ? `<s>${it.precoCheio}</s> ` : ''}${it.preco} 💎</button>`}
    </div>`;
  };
  let corpo = '';
  if (abaLoja === 'ofertas') {
    const of = ofertasSemana();
    corpo = `<h4>⏰ Ofertas da semana <small class="loja-sub">trocam toda segunda</small></h4>`
      + (of.length ? of.map(cartao).join('') : '<p class="loja-vazio">Você já tem todos os exclusivos. Que império!</p>');
  } else if (abaLoja === 'conveniencia') {
    const usos = usosDiamantes();
    const pend = [...(estado.entregas || []), ...(estado.obras || [])].filter(x => x.fim > Date.now());
    const custoTudo = pend.reduce((s, x) => s + custoAgilizar(x.fim - Date.now()), 0);
    corpo = `<h4>⚡ Conveniência</h4>` + usos.map(u => `<div class="obj semanal loja-item">
        <span class="sem-ic">${u.icone}</span>
        <div class="sem-corpo"><div class="sem-topo"><strong>${esc(u.nome)}</strong></div><small class="sem-desc">${esc(u.desc)}</small></div>
        <button class="loja-preco" data-uso="${u.id}" ${u.pode() && c.diamantes >= u.custo ? '' : 'disabled'}>${u.custo} 💎</button></div>`).join('')
      + `<div class="obj semanal loja-item"><span class="sem-ic">📦</span>
        <div class="sem-corpo"><div class="sem-topo"><strong>Agilizar tudo</strong></div><small class="sem-desc">${pend.length ? `${pend.length === 1 ? '1 entrega ou obra chega' : `${pend.length} entregas ou obras chegam`} na hora` : 'Nenhuma entrega ou obra em andamento agora'}</small></div>
        <button class="loja-preco" data-agilizar-tudo="1" ${pend.length && c.diamantes >= custoTudo ? '' : 'disabled'}>${custoTudo || '—'} 💎</button></div>`;
  } else {
    const lista = itensLoja().filter(i => i.tipo === abaLoja);
    corpo = `<h4>${abaLoja === 'decoracao' ? '🛋️ Decoração exclusiva' : '🎨 Visual exclusivo'}</h4>` + lista.map(cartao).join('');
  }
  const abas = [['ofertas', '⏰ Ofertas'], ['decoracao', '🛋️ Decoração'], ['visual', '🎨 Visual'], ['conveniencia', '⚡ Conveniência']];
  abrirOverlay(`
    <div class="card card-loja">
      <button class="nav-fechar canto" id="loja-fechar" aria-label="Fechar">✕</button>
      <h2>💎 Loja de ouro</h2>
      <div class="loja-saldo"><span class="sem-ic">💎</span><div><small>Suas barras de ouro</small><strong>${c.diamantes}</strong></div>
        <p>Ganhe com 🏆 troféus, 🎄 eventos e ⚔️ ligas. Exclusivos ficam na sua conta para sempre e não mudam o ranking.</p></div>
      <div class="loja-abas">${abas.map(([id, r]) => `<button class="loja-aba ${abaLoja === id ? 'ativa' : ''}" data-aba-loja="${id}">${r}</button>`).join('')}</div>
      <div class="loja-lista">${corpo}</div>
    </div>`);
  $('loja-fechar').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-aba-loja]').forEach(b => b.onclick = () => { som('clique'); abrirLojaDiamantes(b.dataset.abaLoja); });
  ui.overlay.querySelectorAll('[data-loja]').forEach(b => b.onclick = () => comprarItemLoja(b.dataset.loja));
  ui.overlay.querySelectorAll('[data-uso]').forEach(b => b.onclick = () => { usarDiamantes(b.dataset.uso); abrirLojaDiamantes(); });
  const bt = ui.overlay.querySelector('[data-agilizar-tudo]');
  if (bt) bt.onclick = () => {
    [...(estado.entregas || []).map(x => ['movel', x.id]), ...(estado.obras || []).map(x => ['obra', x.id])].forEach(([t, id]) => agilizar(t, id));
    abrirLojaDiamantes();
  };
}

// ---------- 💎 no topo (ao lado da Sala) ----------
function pilulaDiamantes() {
  const menu = ui.hud && ui.hud.querySelector('.hud-menu');
  if (!menu || !estado || !estado.conta) return;
  let b = ui.hud.querySelector('.bolha-diamante');
  if (!b) {
    b = document.createElement('div');
    b.className = 'bolha bolha-ciano bolha-toque bolha-diamante';
    b.title = 'Barras de ouro: toque para abrir a loja';
    b.innerHTML = '<span class="bolha-icone">💎</span><div><strong id="hud-diamantes"></strong></div><span class="dm-mais">+</span>';
    b.onclick = () => abrirLojaDiamantes('ofertas');
    menu.before(b);
  }
  const el = $('hud-diamantes'), v = String(conta().diamantes);
  if (el.textContent !== v) el.textContent = v;
}
setInterval(() => { try { pilulaDiamantes(); } catch (e) { } }, 500);
