// =============================================================
//  REFORMA — reparos da sala e modo construção (móveis)
// =============================================================

let obraAberta = false;
let abaObra = 'reparos';
let obraRecolhida = false;        // painel encolhido só no título, para ver a sala
let colocando = null;              // { tipo, rot, original }
const escolhaVariante = {};        // reparo id → id da cor/piso escolhido
let previaObra = null;              // { reparo, tipo, id }: cor/piso em prévia na sala, ainda não pago

// Quadrados ocupados pelo que já existe na sala
const OCUPADO_FIXO = [
  [0, 5],                                           // passagem da porta
];
// a mesa do tio é um móvel (tipo 'mesaTio'); ao lado dela fica o seu lugar
const MESA_TIO_INICIAL = { tipo: 'mesaTio', x: 3, y: 2, rot: 0 };
// v1.29: a estante velha também virou móvel (encostada na parede da esquerda, como antes)
const ESTANTE_VELHA_INICIAL = { tipo: 'estanteVelha', x: 0, y: 3, rot: 1 };
// Ponto (u, v) "do móvel de frente" (0–L × 0–D, frente em v = D) → coordenadas da sala, para os 4 giros
function localParaMundo(x, y, rot, L, D, u, v) {
  switch (((rot || 0) % 4 + 4) % 4) {
    case 1: return [x + v, y + L - u];
    case 2: return [x + L - u, y + D - v];
    case 3: return [x + D - v, y + u];
    default: return [x + u, y + v];
  }
}
// direção para onde a frente do móvel aponta (ângulo no padrão atan2(dx, dy) dos bonecos)
const angFrente = rot => (((rot || 0) % 4) * Math.PI) / 2;
const lugarVoce = (x, y, rot) => localParaMundo(x, y, rot, 3, 2, 3.5, 1.5).map(Math.floor);
const OCUPADO_TRALHAS = [
  [0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1],   // caixas
  [8, 0],                                           // planta morta
  [7, 4],                                           // lixeira
  [3, 4], [4, 4], [5, 4],                           // cadeira quebrada
];

const defMovel = id => MOVEIS.find(m => m.id === id);
const tamanhoMovel = (def, rot) => rot & 1 ? [def.d, def.w] : [def.w, def.d];
// quadrados (relativos ao canto x, y) que o móvel ocupa já girado.
// vao: o quadrado do meio fica livre; ocupa: lista de quadrados locais (peças em L)
function quadradosMovel(def, rot) {
  if (def.ocupa) return def.ocupa.map(([i, j]) => localParaMundo(0, 0, rot, def.w, def.d, i + 0.5, j + 0.5).map(Math.floor));
  const [w, d] = tamanhoMovel(def, rot), q = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (!(def.vao && (rot & 1 ? j : i) === 1)) q.push([i, j]);
  return q;
}
const reparoFeito = id => !!estado.sala.reparos[id];
const reformaCompleta = () => REPAROS.every(r => reparoFeito(r.id));

function garantirEstadoReforma() {
  estado.sala.reparos = estado.sala.reparos || {};
  estado.moveis = estado.moveis || [];
  // v1.19: a mesa do tio deixou de ser fixa e virou um móvel que dá para mover
  if (!estado.moveis.some(m => m.tipo === 'mesaTio')) estado.moveis.push({ ...MESA_TIO_INICIAL });
  if (!estado.moveis.some(m => m.tipo === 'estanteVelha')) estado.moveis.push({ ...ESTANTE_VELHA_INICIAL });
}

// ---------- ocupação do piso ----------
function tilesOcupados() {
  const s = new Set(OCUPADO_FIXO.map(p => p.join(',')));
  if (!reparoFeito('tralhas')) OCUPADO_TRALHAS.forEach(p => s.add(p.join(',')));
  estado.moveis.forEach(m => {
    const def = defMovel(m.tipo);
    if (!def || def.piso) return;
    quadradosMovel(def, m.rot).forEach(([i, j]) => s.add(`${m.x + i},${m.y + j}`));
    if (m.tipo === 'mesaTio') s.add(lugarVoce(m.x, m.y, m.rot).join(','));
  });
  return s;
}

function podeColocar(tx, ty, w, d) {
  if (tx < 0 || ty < 0 || tx + w > Iso.W || ty + d > Iso.D) return false;
  if (colocando && defMovel(colocando.tipo).piso) return true;
  const ocupados = tilesOcupados();
  // peça em L ou com passagem: só os quadrados que ela usa de verdade precisam estar livres
  const quadrados = colocando ? quadradosMovel(defMovel(colocando.tipo), colocando.rot) : [];
  if (quadrados.length) { if (quadrados.some(([i, j]) => ocupados.has(`${tx + i},${ty + j}`))) return false; }
  else for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (ocupados.has(`${tx + i},${ty + j}`)) return false;
  if (colocando && colocando.tipo === 'mesaTio') {   // precisa sobrar o seu lugar ao lado da mesa
    const [vx, vy] = lugarVoce(tx, ty, colocando.rot);
    if (vx >= Iso.W || vy >= Iso.D || ocupados.has(`${vx},${vy}`)) return false;
  }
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
  previaObra = null;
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
    const r = REPAROS.find(x => x.id === b.dataset.para);
    escolhaVariante[r.id] = b.dataset.variante;
    const atual = r.variantes === 'parede' ? estado.sala.parede : estado.sala.piso;
    previaObra = reparoFeito(r.id) && atual === b.dataset.variante ? null : { reparo: r.id, tipo: r.variantes, id: b.dataset.variante };
    renderObra(); render();
  });
  ui.obra.querySelectorAll('[data-trocar]').forEach(b => b.onclick = () => trocarVariante(b.dataset.trocar));
  ui.obra.querySelectorAll('[data-movel]').forEach(b => b.onclick = () => iniciarColocacao(b.dataset.movel));
  ligarLimpeza(renderObra);
}

function htmlReparos() {
  return htmlLimpeza() + REPAROS.map(r => {
    const feito = reparoFeito(r.id);
    const bloqueio = r.requer && !reparoFeito(r.requer) ? REPAROS.find(x => x.id === r.requer).nome : null;
    let corpo = '';
    if (feito && r.variantes) {
      // já feito: dá para trocar a cor/o piso, vendo antes na sala
      const lista = r.variantes === 'parede' ? CORES_PAREDE : PISOS, atual = r.variantes === 'parede' ? estado.sala.parede : estado.sala.piso;
      const sel = escolhaVariante[r.id] || atual || lista[0].id; escolhaVariante[r.id] = sel;
      const custo = custoTroca(r), mudou = sel !== atual;
      corpo = '<div class="status-ok">✓ Concluído · toque numa amostra para ver outra na sala</div>' + amostras(r, lista, sel)
        + (mudou ? `<button class="opcao" data-trocar="${r.id}" ${custo > estado.dinheiro ? 'disabled' : ''}><span class="opcao-nome">Trocar para ${lista.find(v => v.id === sel).nome}</span><span class="opcao-info">${fmt(custo)} · 1 dia</span></button>` : '');
    } else if (feito) {
      corpo = '<div class="status-ok">✓ Concluído</div>';
    } else if (bloqueio) {
      corpo = `<div class="status-bloq">🔒 Primeiro: ${bloqueio}</div>`;
    } else {
      if (r.variantes) {
        const lista = r.variantes === 'parede' ? CORES_PAREDE : PISOS;
        const sel = escolhaVariante[r.id] || lista[0].id;
        escolhaVariante[r.id] = sel;
        corpo += amostras(r, lista, sel) + '<p class="obra-dica">👀 A amostra escolhida já aparece na sala. Só é cobrado quando você confirmar abaixo.</p>';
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
  const ordenados = MOVEIS.filter(m => !m.fixa).sort((a, b) => (b.segs.includes(seg) - a.segs.includes(seg)) || a.preco - b.preco);
  const dicaObra = toqueNaTela
    ? 'Compre e toque no chão para posicionar. Toque num móvel já colocado para mover ou vender.'
    : 'Compre e posicione no chão. <b>R</b> gira, <b>Esc</b> ou botão direito cancela. Clique num móvel já colocado para mover ou vender.';
  return `<p class="obra-dica">${dicaObra}</p>
    <div class="catalogo">${ordenados.map(m => {
      const bloqueado = m.fundador && !Fundador.ativo();
      const travaNivel = !movelLiberado(m);
      const semCaixa = !bloqueado && !travaNivel && precoMovel(m) > estado.dinheiro;
      const semGente = !bloqueado && !travaNivel && semGenteParaMovel(m.id);
      const rec = m.segs.includes(seg);
      return `<button class="item-movel ${m.fundador ? 'item-fundador' : ''} ${m.nivel ? 'item-nivel' : ''} ${colocando && colocando.tipo === m.id && !colocando.original ? 'sel' : ''}" data-movel="${m.id}" ${semCaixa || semGente ? 'disabled' : ''} ${semGente ? 'title="Contrate mais alguém para operar este móvel"' : ''}>
        ${m.fundador ? `<span class="rec rec-fundador">${bloqueado ? '🔒 ' : ''}👑 Fundador</span>` : m.nivel ? `<span class="rec rec-nivel">${travaNivel ? '🔒 ' : ''}Nível ${m.nivel}</span>` : rec ? '<span class="rec">Recomendado</span>' : ''}
        <span class="item-icone">${m.icone}</span>
        <span class="item-nome">${m.nome}</span>
        <span class="item-info">${m.w}×${m.d} · <b>${fmt(precoMovel(m))}</b>${categoriaBem(m.id) ? ` <span class="item-bem" title="Bem-estar da equipe: ${categoriaBem(m.id).nome}">💚</span>` : ''}${seg && precisaOperador(m.id) ? ` <span class="item-bem" title="Só atende com alguém operando: você, um funcionário ou um freelancer">👤${semGente ? ' contrate antes' : ''}</span>` : ''}</span>
      </button>`;
    }).join('')}</div>`;
}

// amostras de cor/piso de um reparo
function amostras(r, lista, sel) {
  return `<div class="variantes">${lista.map(v => `
    <button class="amostra ${v.id === sel ? 'sel' : ''}" data-para="${r.id}" data-variante="${v.id}" title="${v.nome}"
      style="background:${r.variantes === 'parede' ? `linear-gradient(135deg, ${v.dir} 50%, ${v.esq} 50%)` : `repeating-conic-gradient(${v.a} 0 25%, ${v.b} 0 50%) 0 0 / 14px 14px`}"></button>`).join('')}
    <span class="variante-nome">${lista.find(v => v.id === sel).nome}</span></div>`;
}
// trocar a cor ou o piso depois de pronto: custa o serviço profissional, sem ganhar conservação de novo
const custoTroca = r => r.opcoes[r.opcoes.length - 1].custo;
function trocarVariante(id) {
  const r = REPAROS.find(x => x.id === id), custo = custoTroca(r);
  if (!reparoFeito(id) || custo > estado.dinheiro) return;
  estado.dinheiro -= custo;
  som('obra');
  passarDias(1, 0);
  if (r.variantes === 'parede') estado.sala.parede = escolhaVariante[id];
  if (r.variantes === 'piso') estado.sala.piso = escolhaVariante[id];
  previaObra = null;
  registrar(`Reforma: ${r.nome.toLowerCase()} trocado(a).`);
  salvar(); render(); renderObra();
  toast(`${r.nome}: troca concluída!`, r.icone);
}

// ---------- reparos ----------
function executarReparo(id, iOpcao) {
  const r = REPAROS.find(x => x.id === id), o = r.opcoes[iOpcao];
  if (reparoFeito(id) || o.custo > estado.dinheiro || o.energia > estado.energia) return;
  estado.dinheiro -= o.custo;
  som('obra');
  passarDias(o.dias, o.energia);
  estado.sala.reparos[id] = true;
  previaObra = null;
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
  if (!original && semGenteParaMovel(tipo)) { avisoSemGente(def); return; }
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

// v1.30: móvel de trabalho só com gente para operar
function avisoSemGente(def) {
  som('erro');
  toast(`Sem ninguém para operar outro(a) ${def.nome.toLowerCase()}: você tem ${limiteMoveisTrabalho()} pessoa(s) para ${moveisTrabalho()} móvel(is) de trabalho. Contrate em 👥 Equipe primeiro.`, '👤');
}

function girarColocacao() {
  if (!colocando) return;
  colocando.rot = ((colocando.rot || 0) + 1) % 4;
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
    if (semGenteParaMovel(def.id)) { avisoSemGente(def); return; }
    estado.dinheiro -= precoMovel(def);
    toast(`${def.nome} comprado!`, def.icone);
  }
  estado.moveis.push({ tipo: def.id, x: tx, y: ty, rot: colocando.rot });
  if (def.divisoria) {   // parede no lugar errado pode isolar o atendimento: avisa (sem impedir)
    const bloq = tilesLivresBase(), alcancados = new Set();
    tilesAtendimentoBase().forEach(a => { const k = a.centro.join(','); if (!alcancados.has(k) && caminhoBFS([0, 5], a.tile, bloq)) alcancados.add(k); });
    const isolados = estado.moveis.filter(m => op().servico[m.tipo]).length - alcancados.size;
    if (isolados > 0) toast(isolados === 1 ? 'Atenção: um móvel de atendimento ficou sem caminho a partir da porta. Deixe uma passagem!'
      : `Atenção: ${isolados} móveis de atendimento ficaram sem caminho a partir da porta. Deixe uma passagem!`, '🚧');
  }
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
    ${def.fixa ? '' : `<button class="btn-mini" id="mm-vender">💰 Vender por ${fmt(valor)}</button>`}`;
  ui.menuMovel.style.left = Math.min(x, window.innerWidth - 220) + 'px';
  ui.menuMovel.style.top = Math.min(y, window.innerHeight - 140) + 'px';
  ui.menuMovel.classList.remove('oculto');
  $('mm-mover').onclick = () => {
    const [orig] = estado.moveis.splice(i, 1);
    render();
    iniciarColocacao(orig.tipo, orig);
  };
  if (!def.fixa) $('mm-vender').onclick = () => {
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
