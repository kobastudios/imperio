// =============================================================
//  REFORMA — reparos da sala e modo construção (móveis)
// =============================================================

let obraAberta = false;
let abaObra = 'reparos';
let obraRecolhida = false;        // painel encolhido só no título, para ver a sala
let colocando = null;              // { tipo, rot, original }
const escolhaVariante = {};        // reparo id → id da cor/piso escolhido

// Quadrados ocupados pelo que já existe na sala
const OCUPADO_FIXO = [
  [3, 2], [4, 2], [5, 2], [3, 3], [4, 3], [5, 3],   // mesa do tio
  [0, 3], [0, 4],                                   // estante velha
  [0, 5],                                           // passagem da porta
  [6, 3],                                           // você
];
const OCUPADO_TRALHAS = [
  [0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1],   // caixas
  [8, 0],                                           // planta morta
  [7, 4],                                           // lixeira
  [3, 4], [4, 4], [5, 4],                           // cadeira quebrada
];

const defMovel = id => MOVEIS.find(m => m.id === id);
const tamanhoMovel = (def, rot) => rot ? [def.d, def.w] : [def.w, def.d];
const reparoFeito = id => !!estado.sala.reparos[id];
const reformaCompleta = () => REPAROS.every(r => reparoFeito(r.id));

function garantirEstadoReforma() {
  estado.sala.reparos = estado.sala.reparos || {};
  estado.moveis = estado.moveis || [];
}

// ---------- ocupação do piso ----------
function tilesOcupados() {
  const s = new Set(OCUPADO_FIXO.map(p => p.join(',')));
  if (!reparoFeito('tralhas')) OCUPADO_TRALHAS.forEach(p => s.add(p.join(',')));
  estado.moveis.forEach(m => {
    const def = defMovel(m.tipo);
    if (!def || def.piso) return;
    const [w, d] = tamanhoMovel(def, m.rot);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) s.add(`${m.x + i},${m.y + j}`);
  });
  return s;
}

function podeColocar(tx, ty, w, d) {
  if (tx < 0 || ty < 0 || tx + w > Iso.W || ty + d > Iso.D) return false;
  if (colocando && defMovel(colocando.tipo).piso) return true;
  const ocupados = tilesOcupados();
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (ocupados.has(`${tx + i},${ty + j}`)) return false;
  return true;
}

// ---------- tempo ----------
function passarDias(n, energiaGasta = 0) {
  estado.dia += n;
  estado.energia = Math.max(0, Math.min(100, estado.energia + 15 * n) - energiaGasta);
}

function descansar() {
  if (!emJogo() || ocupado()) return;
  if (estado.negocio.aberto) {   // com a loja aberta, vira "folga amanhã"
    estado.negocio.folgaAmanha = !estado.negocio.folgaAmanha;
    salvar(); render();
    toast(estado.negocio.folgaAmanha ? 'Folga marcada: amanhã a loja fica fechada.' : 'Folga cancelada.', '😴');
    return;
  }
  estado.dia += 1;
  estado.energia = Math.min(100, estado.energia + 45);
  salvar(); render(); if (obraAberta) renderObra();
  toast('Você descansou um dia. Energia recarregada!', '😴');
}

// ---------- painel da obra ----------
function abrirObra() {
  if (!emJogo() || !estado.segmento || ocupado()) return;
  obraAberta = true;
  ui.obra.classList.remove('oculto');
  renderObra();
  render();
}

function fecharObra() {
  cancelarColocacao();
  obraAberta = false;
  ui.obra.classList.add('oculto');
  ui.menuMovel.classList.add('oculto');
  render();
}

function renderObra() {
  if (!obraAberta) return;
  const pct = estado.sala.conservacao;
  ui.obra.innerHTML = `
    <div class="obra-topo">
      <h2>🔨 Reforma</h2>
      <div class="obra-botoes">
        <button class="nav-fechar" id="recolher-obra" aria-label="${obraRecolhida ? 'Abrir painel' : 'Recolher painel'}" title="${obraRecolhida ? 'Abrir painel' : 'Recolher para ver a sala'}">${obraRecolhida ? '▴' : '▾'}</button>
        <button class="nav-fechar" id="fechar-obra" aria-label="Fechar">✕</button>
      </div>
    </div>
    <div class="progresso-sala">
      <div class="progresso-rotulo"><span>Conservação da sala</span><strong>${pct}%</strong></div>
      <div class="progresso-trilho"><div class="progresso-barra" style="width:${pct}%"></div></div>
    </div>
    <div class="abas">
      <button class="aba ${abaObra === 'reparos' ? 'ativa' : ''}" data-aba="reparos">🧹 Reparos</button>
      <button class="aba ${abaObra === 'moveis' ? 'ativa' : ''}" data-aba="moveis">🛋️ Móveis</button>
    </div>
    <div class="obra-lista" id="obra-lista">${abaObra === 'reparos' ? htmlReparos() : htmlMoveis()}</div>`;

  ui.obra.classList.toggle('recolhida', obraRecolhida);
  $('fechar-obra').onclick = fecharObra;
  $('recolher-obra').onclick = () => { obraRecolhida = !obraRecolhida; renderObra(); };
  ui.obra.querySelectorAll('.aba').forEach(b => b.onclick = () => { abaObra = b.dataset.aba; cancelarColocacao(); renderObra(); });

  ui.obra.querySelectorAll('[data-reparo]').forEach(b => b.onclick = () => executarReparo(b.dataset.reparo, +b.dataset.opcao));
  ui.obra.querySelectorAll('[data-variante]').forEach(b => b.onclick = () => {
    escolhaVariante[b.dataset.para] = b.dataset.variante;
    renderObra();
  });
  ui.obra.querySelectorAll('[data-movel]').forEach(b => b.onclick = () => iniciarColocacao(b.dataset.movel));
  ligarLimpeza(renderObra);
}

function htmlReparos() {
  return htmlLimpeza() + REPAROS.map(r => {
    const feito = reparoFeito(r.id);
    const bloqueio = r.requer && !reparoFeito(r.requer) ? REPAROS.find(x => x.id === r.requer).nome : null;
    let corpo = '';
    if (feito) {
      corpo = '<div class="status-ok">✓ Concluído</div>';
    } else if (bloqueio) {
      corpo = `<div class="status-bloq">🔒 Primeiro: ${bloqueio}</div>`;
    } else {
      if (r.variantes) {
        const lista = r.variantes === 'parede' ? CORES_PAREDE : PISOS;
        const sel = escolhaVariante[r.id] || lista[0].id;
        escolhaVariante[r.id] = sel;
        corpo += `<div class="variantes">${lista.map(v => `
          <button class="amostra ${v.id === sel ? 'sel' : ''}" data-para="${r.id}" data-variante="${v.id}" title="${v.nome}"
            style="background:${r.variantes === 'parede' ? `linear-gradient(135deg, ${v.dir} 50%, ${v.esq} 50%)` : `repeating-conic-gradient(${v.a} 0 25%, ${v.b} 0 50%) 0 0 / 14px 14px`}"></button>`).join('')}
          <span class="variante-nome">${lista.find(v => v.id === sel).nome}</span></div>`;
      }
      corpo += r.opcoes.map((o, i) => {
        const semCaixa = o.custo > estado.dinheiro, semEnergia = o.energia > estado.energia;
        const motivo = semCaixa ? 'Caixa insuficiente' : semEnergia ? 'Pouca energia — descanse' : '';
        return `<button class="opcao" data-reparo="${r.id}" data-opcao="${i}" ${motivo ? 'disabled' : ''}>
          <span class="opcao-nome">${o.rotulo}</span>
          <span class="opcao-info">${o.custo ? fmt(o.custo) : 'Grátis'} · ${o.dias} dia${o.dias > 1 ? 's' : ''}${o.energia ? ` · ⚡-${o.energia}` : ''}</span>
          ${motivo ? `<span class="opcao-motivo">${motivo}</span>` : ''}
        </button>`;
      }).join('');
    }
    return `<div class="reparo ${feito ? 'feito' : ''} ${bloqueio ? 'bloq' : ''}">
      <div class="reparo-cabeca"><span class="reparo-icone">${r.icone}</span>
        <div><strong>${r.nome}</strong><small>${r.desc}</small></div>
        <span class="ganho">+${r.ganho}%</span></div>
      ${corpo}
    </div>`;
  }).join('');
}

function htmlMoveis() {
  const seg = estado.segmento;
  const ordenados = [...MOVEIS].sort((a, b) => (b.segs.includes(seg) - a.segs.includes(seg)) || a.preco - b.preco);
  const dicaObra = toqueNaTela
    ? 'Compre e toque no chão para posicionar. Toque num móvel já colocado para mover ou vender.'
    : 'Compre e posicione no chão. <b>R</b> gira, <b>Esc</b> ou botão direito cancela. Clique num móvel já colocado para mover ou vender.';
  return `<p class="obra-dica">${dicaObra}</p>
    <div class="catalogo">${ordenados.map(m => {
      const bloqueado = m.fundador && !Fundador.ativo();
      const travaNivel = !movelLiberado(m);
      const semCaixa = !bloqueado && !travaNivel && precoMovel(m) > estado.dinheiro;
      const rec = m.segs.includes(seg);
      return `<button class="item-movel ${m.fundador ? 'item-fundador' : ''} ${m.nivel ? 'item-nivel' : ''} ${colocando && colocando.tipo === m.id && !colocando.original ? 'sel' : ''}" data-movel="${m.id}" ${semCaixa ? 'disabled' : ''}>
        ${m.fundador ? `<span class="rec rec-fundador">${bloqueado ? '🔒 ' : ''}👑 Fundador</span>` : m.nivel ? `<span class="rec rec-nivel">${travaNivel ? '🔒 ' : ''}Nível ${m.nivel}</span>` : rec ? '<span class="rec">Recomendado</span>' : ''}
        <span class="item-icone">${m.icone}</span>
        <span class="item-nome">${m.nome}</span>
        <span class="item-info">${m.w}×${m.d} · <b>${fmt(precoMovel(m))}</b></span>
      </button>`;
    }).join('')}</div>`;
}

// ---------- reparos ----------
function executarReparo(id, iOpcao) {
  const r = REPAROS.find(x => x.id === id), o = r.opcoes[iOpcao];
  if (reparoFeito(id) || o.custo > estado.dinheiro || o.energia > estado.energia) return;
  estado.dinheiro -= o.custo;
  som('obra');
  passarDias(o.dias, o.energia);
  estado.sala.reparos[id] = true;
  if (r.variantes === 'parede') estado.sala.parede = escolhaVariante[id];
  if (r.variantes === 'piso') estado.sala.piso = escolhaVariante[id];
  estado.sala.conservacao = Math.min(100, estado.sala.conservacao + r.ganho);
  registrar(`Reforma: ${r.nome} (${o.rotulo.toLowerCase()}).`);
  salvar(); render(); renderObra();
  toast(`${r.nome} concluído! +${r.ganho}% · ${o.dias} dia${o.dias > 1 ? 's' : ''}`, r.icone);
  if (reformaCompleta()) concluirReforma();
}

function concluirReforma() {
  estado.reputacao += 5;
  estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Passei aí na frente... nem reconheci a sala! 😍 Agora sim tem cara de empresa!' });
  estado.naoLidas++;
  registrar('A sala foi totalmente reformada. Reputação +5.');
  salvar(); render(); renderObra();
  setTimeout(() => falar([
    { quem: 'Narrador', retrato: '🏆', texto: 'Reforma concluída! A sala abandonada virou um espaço de verdade. Reputação +5.' },
    { quem: estado.nome, retrato: '😎', texto: 'Agora é mobiliar do jeito certo pro meu negócio.' },
  ]), 400);
}

// ---------- modo construção ----------
function iniciarColocacao(tipo, original = null) {
  const def = defMovel(tipo);
  if (!original && def.fundador && !Fundador.ativo()) { abrirFundador(); return; }
  if (!original && !movelLiberado(def)) { toast(`Prêmio do nível ${def.nivel}: ${NIVEIS[def.nivel].nome}`, '🔒'); return; }
  if (!original && precoMovel(def) > estado.dinheiro) { toast('Caixa insuficiente', '💸'); return; }
  colocando = { tipo, rot: original ? original.rot : 0, original };
  ui.menuMovel.classList.add('oculto');
  Iso.set({ fantasma: { tipo, rot: colocando.rot } });
  ui.dicaObra.innerHTML = `${def.icone} <b>${def.nome}</b>${original ? '' : ' · ' + fmt(precoMovel(def))}
    <span>${toqueNaTela ? 'Toque' : 'Clique'} no chão para posicionar</span>
    <button class="btn-mini" id="girar">↻ Girar${toqueNaTela ? '' : ' (R)'}</button>
    <button class="btn-mini" id="cancelar-col">Cancelar${toqueNaTela ? '' : ' (Esc)'}</button>`;
  ui.dicaObra.classList.remove('oculto');
  ui.obra.classList.add('colocando');   // no celular o painel some para a sala inteira aparecer
  $('girar').onclick = girarColocacao;
  $('cancelar-col').onclick = cancelarColocacao;
  if (abaObra === 'moveis') renderObra();
}

function girarColocacao() {
  if (!colocando) return;
  colocando.rot ^= 1;
  Iso.set({ fantasma: { tipo: colocando.tipo, rot: colocando.rot } });
}

function cancelarColocacao() {
  if (!colocando) return;
  if (colocando.original) estado.moveis.push(colocando.original);   // devolve o móvel que estava sendo movido
  colocando = null;
  Iso.set({ fantasma: null });
  ui.dicaObra.classList.add('oculto');
  ui.obra.classList.remove('colocando');
  salvar(); render();
  if (obraAberta && abaObra === 'moveis') renderObra();
}

function colocarMovel(tx, ty) {
  if (!colocando) return;
  const def = defMovel(colocando.tipo);
  const [w, d] = tamanhoMovel(def, colocando.rot);
  if (!podeColocar(tx, ty, w, d)) { som('erro'); toast('Não cabe aí!', '🚫'); return; }
  if (!colocando.original) {
    if (precoMovel(def) > estado.dinheiro) { toast('Caixa insuficiente', '💸'); return; }
    estado.dinheiro -= precoMovel(def);
    toast(`${def.nome} comprado!`, def.icone);
  }
  estado.moveis.push({ tipo: def.id, x: tx, y: ty, rot: colocando.rot });
  colocando = null;
  Iso.set({ fantasma: null });
  ui.dicaObra.classList.add('oculto');
  ui.obra.classList.remove('colocando');
  salvar(); render(); renderObra();
}

function abrirMenuMovel(i, x, y) {
  const m = estado.moveis[i], def = defMovel(m.tipo), valor = Math.round(def.preco / 2);
  ui.menuMovel.innerHTML = `
    <div class="menu-movel-titulo">${def.icone} ${def.nome}</div>
    <button class="btn-mini" id="mm-mover">↔️ Mover</button>
    <button class="btn-mini" id="mm-vender">💰 Vender por ${fmt(valor)}</button>`;
  ui.menuMovel.style.left = Math.min(x, window.innerWidth - 220) + 'px';
  ui.menuMovel.style.top = Math.min(y, window.innerHeight - 140) + 'px';
  ui.menuMovel.classList.remove('oculto');
  $('mm-mover').onclick = () => {
    const [orig] = estado.moveis.splice(i, 1);
    render();
    iniciarColocacao(orig.tipo, orig);
  };
  $('mm-vender').onclick = () => {
    estado.moveis.splice(i, 1);
    estado.dinheiro += valor;
    ui.menuMovel.classList.add('oculto');
    salvar(); render(); renderObra();
    toast(`${def.nome} vendido por ${fmt(valor)}`, '💰');
  };
}

document.addEventListener('click', e => {
  if (!ui.menuMovel.classList.contains('oculto') && !ui.menuMovel.contains(e.target) && e.target.id !== 'cena') {
    ui.menuMovel.classList.add('oculto');
  }
});
