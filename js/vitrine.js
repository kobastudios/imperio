// =============================================================
//  VITRINE DOS ITENS (v1.99) — ferramenta interna, não aparece para o jogador
//  Abre com #vitrine no endereço (ou pelo painel do desenvolvedor).
//  Mostra todos os móveis lado a lado, no mesmo ângulo e luz do jogo,
//  para conferir se seguem o mesmo estilo, e o peso de cada modelo.
// =============================================================

const VITRINE = { cat: 'tudo', nivel: 'todos', busca: '', ordem: 'cat', fundo: 'claro', tam: 'm', retirados: false };

function vitrineNivel(m) {
  const v = typeof DECORACAO === 'object' && DECORACAO[m.id];
  return !v ? 'sem' : v >= 0.06 ? 'luxo' : v >= 0.03 ? 'bom' : 'comum';
}
function vitrinePesoTxt(p) {
  if (!p) return '…';
  const alerta = p.malhas > 12 || p.tri > 6000;
  return `<span class="vt-peso ${alerta ? 'vt-pesado' : ''}" title="Peças desenhadas e triângulos do modelo">${p.malhas} peças · ${(p.tri / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil tri</span>`;
}
function vitrineItens() {
  const nomesCat = Object.fromEntries(CATS_MOVEIS.map(c => [c.id, c.nome]));
  let lista = MOVEIS.filter(m => !m.fixa && (VITRINE.retirados || !m.retirado));
  if (VITRINE.cat !== 'tudo') lista = lista.filter(m => catMovel(m) === VITRINE.cat);
  if (VITRINE.nivel !== 'todos') lista = lista.filter(m => vitrineNivel(m) === VITRINE.nivel);
  const b = semAcento(VITRINE.busca.trim().toLowerCase());
  if (b) lista = lista.filter(m => semAcento(m.nome.toLowerCase()).includes(b) || m.id.toLowerCase().includes(b));
  const ordens = {
    cat: (a, c) => catMovel(a).localeCompare(catMovel(c)) || a.preco - c.preco,
    preco: (a, c) => a.preco - c.preco,
    nome: (a, c) => a.nome.localeCompare(c.nome, 'pt-BR'),
    ambiente: (a, c) => ((DECORACAO[c.id] || 0) - (DECORACAO[a.id] || 0)) || a.preco - c.preco,
    peso: (a, c) => ((Iso.pesoMiniatura && Iso.pesoMiniatura(c.id) || {}).tri || 0) - ((Iso.pesoMiniatura && Iso.pesoMiniatura(a.id) || {}).tri || 0),
  };
  return { lista: lista.sort(ordens[VITRINE.ordem]), nomesCat };
}
function vitrineHtml() {
  const { lista, nomesCat } = vitrineItens();
  const chip = (grupo, v, txt, atual) => `<button class="vt-chip ${atual === v ? 'ativo' : ''}" data-vt="${grupo}" data-v="${v}">${txt}</button>`;
  const temMini = typeof Iso.miniatura === 'function';
  return `
    <div class="vt-topo">
      <h2>Vitrine dos itens <small>${lista.length} de ${MOVEIS.filter(m => !m.fixa).length} · uso interno</small></h2>
      <button class="vt-fechar" data-vt="fechar" aria-label="Fechar">✕</button>
    </div>
    <div class="vt-filtros">
      <input type="search" class="vt-busca" placeholder="Procurar por nome ou id" value="${esc(VITRINE.busca)}">
      <div class="vt-linha">${CATS_MOVEIS.filter(c => c.id !== 'rec').map(c => chip('cat', c.id, c.nome, VITRINE.cat)).join('')}</div>
      <div class="vt-linha">${[['todos', 'Todos os níveis'], ['comum', 'Comum'], ['bom', 'Bom'], ['luxo', 'Luxo'], ['sem', 'Sem nível (trabalho)']].map(([v, t]) => chip('nivel', v, t, VITRINE.nivel)).join('')}</div>
      <div class="vt-linha">
        <span class="vt-rot">Ordem</span>${[['cat', 'Categoria'], ['preco', 'Preço'], ['nome', 'Nome'], ['ambiente', 'Ambiente'], ['peso', 'Mais pesados']].map(([v, t]) => chip('ordem', v, t, VITRINE.ordem)).join('')}
        <span class="vt-rot">Fundo</span>${[['claro', 'Claro'], ['piso', 'Piso'], ['escuro', 'Escuro']].map(([v, t]) => chip('fundo', v, t, VITRINE.fundo)).join('')}
        <span class="vt-rot">Tamanho</span>${[['p', 'P'], ['m', 'M'], ['g', 'G']].map(([v, t]) => chip('tam', v, t, VITRINE.tam)).join('')}
        ${chip('retirados', VITRINE.retirados ? '1' : '0', VITRINE.retirados ? 'Mostrando retirados' : 'Mostrar retirados', '1')}
      </div>
    </div>
    <div class="vt-grade vt-fundo-${VITRINE.fundo} vt-tam-${VITRINE.tam}">${lista.map(m => {
      const u = temMini && Iso.miniatura(m.id), nv = vitrineNivel(m), v = DECORACAO[m.id];
      const marcas = [m.diamante && 'exclusivo da loja', m.evento && 'evento', m.fundador && 'fundador', m.exclusivo && 'só ' + m.exclusivo, m.retirado && 'retirado', m.nivel && 'nível ' + m.nivel].filter(Boolean);
      return `<div class="vt-card" data-id="${m.id}">
        <div class="vt-img">${u ? `<img class="item-mini" src="${u}" alt="">` : `<span class="item-icone" ${temMini ? `data-mini="${m.id}"` : ''}>${m.icone}</span>`}</div>
        <strong>${m.nome}</strong>
        <code>${m.id}</code>
        <span class="vt-info">${m.w}×${m.d} · ${fmt(m.preco)} · ${nomesCat[catMovel(m)] || ''}</span>
        ${nv !== 'sem' ? `<span class="item-tier tier-${nv}">${nv === 'luxo' ? '✦ Luxo' : nv === 'bom' ? 'Bom' : 'Comum'} · +${Math.round(v * 100)}%</span>` : ''}
        <span class="vt-peso-lugar">${vitrinePesoTxt(Iso.pesoMiniatura && Iso.pesoMiniatura(m.id))}</span>
        ${marcas.length ? `<span class="vt-marcas">${marcas.join(' · ')}</span>` : ''}
      </div>`;
    }).join('')}</div>`;
}
function vitrineDesenhar() {
  const el = document.getElementById('vitrine'); if (!el) return;
  const foco = document.activeElement && document.activeElement.classList.contains('vt-busca'), pos = foco ? document.activeElement.selectionStart : 0;
  el.innerHTML = vitrineHtml();
  if (foco) { const i = el.querySelector('.vt-busca'); i.focus(); i.setSelectionRange(pos, pos); }
}
function abrirVitrine() {
  if (document.getElementById('vitrine')) return;
  const el = document.createElement('div'); el.id = 'vitrine'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Vitrine dos itens');
  document.body.appendChild(el);
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-vt]'); if (!b) return;
    const g = b.dataset.vt;
    if (g === 'fechar') { fecharVitrine(); return; }
    if (g === 'retirados') VITRINE.retirados = !VITRINE.retirados; else VITRINE[g] = b.dataset.v;
    vitrineDesenhar();
  });
  el.addEventListener('input', e => { if (e.target.classList.contains('vt-busca')) { VITRINE.busca = e.target.value; vitrineDesenhar(); } });
  vitrineDesenhar();
}
function fecharVitrine() {
  const el = document.getElementById('vitrine'); if (el) el.remove();
  if (location.hash === '#vitrine') history.replaceState(null, '', location.pathname + location.search);
}
// quando a miniatura de um item fica pronta, mostra o peso dele
document.addEventListener('miniatura-pronta', e => {
  const card = document.querySelector(`#vitrine .vt-card[data-id="${e.detail.tipo}"] .vt-peso-lugar`);
  if (card) card.innerHTML = vitrinePesoTxt(Iso.pesoMiniatura(e.detail.tipo));
});
const vitrinePeloEndereco = () => { if (location.hash === '#vitrine') abrirVitrine(); };
window.addEventListener('hashchange', vitrinePeloEndereco);
window.addEventListener('load', () => setTimeout(vitrinePeloEndereco, 1200));
