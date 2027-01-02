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
// v1.33: a porta de entrada pode mudar de lugar ao longo da parede da esquerda (estado.sala.porta = quadrado y).
// A folha da porta ocupa de y-0,5 a y+0,9 na parede; não pode cair em cima de janela.
const PORTA_PADRAO = 5;
const portaY = () => (estado && estado.sala && Number.isInteger(estado.sala.porta)) ? estado.sala.porta : PORTA_PADRAO;
const PORTA = () => [0, portaY()];                 // quadrado de passagem da porta (precisa ficar livre)
const JANELAS_ESQ = () => [...(salaBase()[1] >= 9 ? [[7.2, 8.6]] : []), ...(salaBase()[1] >= 12 ? [[10.2, 11.6]] : [])];
function portaCabe(y) {
  if (y < 1 || y + 0.9 > salaBase()[1] - 0.3) return false;
  return !JANELAS_ESQ().some(([a, b]) => y - 0.5 < b + 0.1 && y + 0.9 > a - 0.1);
}
const OCUPADO_FIXO = () => [PORTA()];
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
  if (!estado.sala.semEstanteVelha && !estado.moveis.some(m => m.tipo === 'estanteVelha')) estado.moveis.push({ ...ESTANTE_VELHA_INICIAL });
}

// ---------- ocupação do piso ----------
// semLugarVoce: o seu lugar ao lado da mesa do tio aceita uma cadeira (v1.33)
function tilesOcupados(semLugarVoce = false) {
  const s = new Set(OCUPADO_FIXO().map(p => p.join(',')));
  tilesForaTerreno().forEach(k => s.add(k));   // v1.37: o retângulo do terreno tem buracos onde não há espaço comprado
  if (!reparoFeito('tralhas')) OCUPADO_TRALHAS.forEach(p => s.add(p.join(',')));
  if (typeof tilesEntregas === 'function') tilesEntregas().forEach(k => s.add(k));   // v1.86: lugar marcado para a entrega
  estado.moveis.forEach(m => {
    const def = defMovel(m.tipo);
    if (!def || def.piso || def.divisoria) return;   // v1.35: divisória fica na borda, não ocupa o piso
    quadradosMovel(def, m.rot).forEach(([i, j]) => s.add(`${m.x + i},${m.y + j}`));
    if (m.tipo === 'mesaTio' && !semLugarVoce) s.add(lugarVoce(m.x, m.y, m.rot).join(','));
  });
  return s;
}

// v1.35: se um móvel ocupar o seu lugar ao lado da mesa do tio, você fica no quadrado livre mais perto dele
// (devolve null quando o lugar de sempre está livre ou tem a cadeira)
function lugarVoceAlternativo(mt) {
  if (visitaAtual) return null;   // v1.39: na visita, o dono fica no lugar dele
  const [lx, ly] = lugarVoce(mt.x, mt.y, mt.rot), ocup = tilesOcupados(true);
  if (!(lx < 0 || ly < 0 || lx >= TW() || ly >= TD() || ocup.has(`${lx},${ly}`)) || estado.moveis.some(m => m.tipo === 'cadeira' && m.x === lx && m.y === ly)) return null;
  const [w, d] = tamanhoMovel(defMovel('mesaTio'), mt.rot);
  let melhor = null, dist = Infinity;
  for (let i = -1; i <= w; i++) for (let j = -1; j <= d; j++) {
    const borda = (i === -1 || i === w) !== (j === -1 || j === d), x = mt.x + i, y = mt.y + j;
    if (!borda || x < 0 || y < 0 || x >= TW() || y >= TD() || ocup.has(`${x},${y}`)) continue;
    const dd = Math.abs(x - lx) + Math.abs(y - ly);
    if (dd < dist) { dist = dd; melhor = [x, y]; }
  }
  return melhor;
}

// ---------- v1.35: divisórias ficam na BORDA entre dois quadrados ----------
// Não ocupam o piso (dá para encostar móveis e passar ao lado); só impedem atravessar aquela linha.
// Assim duas paredes se encontram no canto, fazem curva e fecham uma sala inteira.
// Chave de cada trecho de 1 quadrado: "x,y,h" (linha horizontal y, de x a x+1) ou "x,y,v" (linha vertical x, de y a y+1).
function bordasDaPeca(def, x, y, rot) {
  const L = def.w, D = def.d, segs = [];
  for (let i = 0; i < L; i++) if (!(def.vao && i === 1)) segs.push([[i, 0], [i + 1, 0]]);   // borda de trás (a passagem fica aberta)
  if (def.ocupa) for (let j = 0; j < D; j++) segs.push([[0, j], [0, j + 1]]);              // peça em L: borda da esquerda também
  return segs.map(([a, b]) => {
    const [ax, ay] = localParaMundo(x, y, rot || 0, L, D, a[0], a[1]).map(Math.round);
    const [bx, by] = localParaMundo(x, y, rot || 0, L, D, b[0], b[1]).map(Math.round);
    return ay === by ? `${Math.min(ax, bx)},${ay},h` : `${ax},${Math.min(ay, by)},v`;
  });
}
let cacheBordas = { chave: null, set: new Set() };
function bordasParede() {
  const pecas = (estado.moveis || []).filter(m => (defMovel(m.tipo) || {}).divisoria);
  const chave = pecas.map(m => `${m.tipo}:${m.x},${m.y},${m.rot || 0}`).join('|');
  if (chave !== cacheBordas.chave) {
    const s = new Set();
    pecas.forEach(m => bordasDaPeca(defMovel(m.tipo), m.x, m.y, m.rot).forEach(k => s.add(k)));
    cacheBordas = { chave, set: s };
  }
  return cacheBordas.set;
}
// a linha entre dois quadrados vizinhos
const bordaEntre = (a, b) => a[0] !== b[0] ? `${Math.max(a[0], b[0])},${a[1]},v` : `${a[0]},${Math.max(a[1], b[1])},h`;
const temParedeEntre = (a, b) => bordasParede().has(bordaEntre(a, b));
// os dois quadrados de cada lado de uma borda
const ladosDaBorda = k => { const [x, y, t] = k.split(','), X = +x, Y = +y; return t === 'h' ? [[X, Y - 1], [X, Y]] : [[X - 1, Y], [X, Y]]; };
function podeColocarParede(tx, ty) {
  const def = defMovel(colocando.tipo), novas = bordasDaPeca(def, tx, ty, colocando.rot), ja = bordasParede();
  // de quem é cada quadrado (para a parede não cortar um móvel de 2 quadrados ao meio)
  const dono = new Map();
  estado.moveis.forEach((m, i) => {
    const d = defMovel(m.tipo);
    if (!d || d.piso || d.divisoria) return;
    quadradosMovel(d, m.rot).forEach(([a, b]) => dono.set(`${m.x + a},${m.y + b}`, i));
  });
  return novas.every(k => {
    if (ja.has(k)) return false;                                              // já tem parede nessa linha
    const [p, q] = ladosDaBorda(k);
    if ([p, q].some(([x, y]) => x < 0 || y < 0 || x >= TW() || y >= TD())) return false;   // em cima da parede da sala
    if ([p, q].some(([x, y]) => tilesForaTerreno().has(`${x},${y}`))) return false;   // v1.37: borda do terreno já tem parede
    const dp = dono.get(p.join(',')), dq = dono.get(q.join(','));
    return dp === undefined || dp !== dq;                                     // não corta um móvel ao meio
  });
}

// ---------- v2.39: itens de parede ----------
// Ficam na parede do fundo (y = 0, de frente para +y) ou na da porta (x = 0, de frente para +x) da sala original.
// Não ocupam o chão (dá para pôr móvel embaixo); só não podem ficar em cima de janela, porta, quadro ou outro item de parede.
const rotParede = (tx, ty) => (tx === 0 && ty > 0 ? 1 : 0);
function trechoParede(def, x, y, rot) {
  const [w, d] = tamanhoMovel(def, rot);
  return rot === 1 ? ['esq', y, y + d] : ['dir', x, x + w];
}
function podeColocarNaParede(def, tx, ty) {
  const [sw, sd] = salaBase(), rot = rotParede(tx, ty), [w, d] = tamanhoMovel(def, rot);
  if (rot === 0 ? ty !== 0 || tx + w > sw : tx !== 0 || ty + d > sd) return false;
  const [lado, a0, a1] = trechoParede(def, tx, ty, rot);
  if (typeof Iso3D !== 'undefined' && Iso3D.paredeLivre && !Iso3D.paredeLivre(lado, a0 + 0.08, a1 - 0.08)) return false;
  return ![...estado.moveis, ...(estado.entregas || [])].some(m => {   // conta também o que ainda está a caminho
    const dm = defMovel(m.tipo); if (!dm || !dm.naParede) return false;
    const [l2, b0, b1] = trechoParede(dm, m.x, m.y, m.rot || 0);
    return l2 === lado && a0 < b1 && a1 > b0;
  });
}

function podeColocar(tx, ty, w, d) {
  if (tx < 0 || ty < 0 || tx + w > TW() || ty + d > TD()) return false;
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (tilesForaTerreno().has(`${tx + i},${ty + j}`)) return false;   // v1.37: fora do terreno
  if (colocando && defMovel(colocando.tipo).naParede) return podeColocarNaParede(defMovel(colocando.tipo), tx, ty);
  if (colocando && defMovel(colocando.tipo).piso) return true;
  if (colocando && defMovel(colocando.tipo).divisoria) return podeColocarParede(tx, ty);
  const ocupados = tilesOcupados(true);   // v1.35: o seu lugar ao lado da mesa não trava mais a reforma (você muda de quadrado)
  // peça em L ou com passagem: só os quadrados que ela usa de verdade precisam estar livres
  const quadrados = colocando ? quadradosMovel(defMovel(colocando.tipo), colocando.rot) : [];
  if (quadrados.length) { if (quadrados.some(([i, j]) => ocupados.has(`${tx + i},${ty + j}`))) return false; }
  else for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if (ocupados.has(`${tx + i},${ty + j}`)) return false;
  if (colocando && colocando.tipo === 'mesaTio') {   // o seu lugar pode ter móvel (você vai para o lado), mas precisa ficar dentro da sala
    const [vx, vy] = lugarVoce(tx, ty, colocando.rot);
    if (vx < 0 || vy < 0 || vx >= TW() || vy >= TD() || tilesForaTerreno().has(`${vx},${vy}`)) return false;
  }
  return true;
}

// ---------- tempo ----------
function passarDias(n, energiaGasta = 0) {
  estado.dia += n;
  estado.energia = Math.max(0, Math.min(100, estado.energia + 15 * n) - energiaGasta);
  // v2.67: antes de abrir, o calendário anda aos saltos: o dia e o caixa piscam no topo para ninguém perder a virada
  setTimeout(() => ['hud-dia', 'hud-caixa'].forEach(id => { const el = $(id), b = el && el.closest('.bolha'); if (b) b.classList.add('bolha-mudou'); }), 30);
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
  // redesenhar (comprar, escolher amostra, confirmar um reparo) não volta a lista para o topo
  const listaAntes = $("obra-lista"), rolagem = listaAntes && listaAntes.dataset.aba === abaObra ? listaAntes.scrollTop : 0;
  ui.obra.innerHTML = `
    <div class="obra-topo">
      <h2>🔨 Reforma</h2>
      <div class="obra-botoes">
        <button class="nav-fechar" id="recolher-obra" aria-label="${obraRecolhida ? 'Abrir painel' : 'Recolher painel'}" title="${obraRecolhida ? 'Abrir painel' : 'Recolher para ver a sala'}">${obraRecolhida ? '▴' : '▾'}</button>
        <button class="nav-fechar" id="fechar-obra" aria-label="Fechar">✕</button>
      </div>
    </div>
    ${htmlGuia()}
    <div class="abas">
      <button class="aba ${abaObra === 'reparos' ? 'ativa' : ''}" data-aba="reparos">🧹 Reparos</button>
      <button class="aba ${abaObra === 'moveis' ? 'ativa' : ''}" data-aba="moveis">🛋️ Móveis</button>
      <button class="aba ${abaObra === 'terreno' ? 'ativa' : ''}" data-aba="terreno">🧱 Terreno</button>
    </div>
    ${abaObra === 'reparos' ? `<div class="progresso-sala">
      <div class="progresso-rotulo"><span>Conservação da sala</span><strong>${pct}%</strong></div>
      <div class="progresso-trilho"><div class="progresso-barra" style="width:${pct}%"></div></div>
    </div>` : ''}
    <div class="obra-lista" id="obra-lista" data-aba="${abaObra}">${abaObra === 'reparos' ? htmlReparos() : abaObra === 'terreno' ? htmlTerreno() : htmlMoveis()}</div>`;

  ui.obra.classList.toggle('recolhida', obraRecolhida);
  if (rolagem) $("obra-lista").scrollTop = rolagem;
  ligarGuia();   // v2.05
  $('fechar-obra').onclick = fecharObra;
  $('recolher-obra').onclick = () => { obraRecolhida = !obraRecolhida; renderObra(); };
  ui.obra.querySelectorAll('.aba').forEach(b => b.onclick = () => { abaObra = b.dataset.aba; cancelarColocacao(); loteSel = null; renderObra(); });

  ui.obra.querySelectorAll('[data-reparo]').forEach(b => b.onclick = () => executarReparo(b.dataset.reparo, +b.dataset.opcao));
  ui.obra.querySelectorAll('[data-agilizar-obra]').forEach(b => b.onclick = () => { agilizar('obra', b.dataset.agilizarObra); renderObra(); });   // v1.86
  ui.obra.querySelectorAll('[data-variante]').forEach(b => b.onclick = () => {
    const r = REPAROS.find(x => x.id === b.dataset.para);
    escolhaVariante[r.id] = b.dataset.variante;
    const atual = r.variantes === 'parede' ? estado.sala.parede : estado.sala.piso;
    previaObra = reparoFeito(r.id) && atual === b.dataset.variante ? null : { reparo: r.id, tipo: r.variantes, id: b.dataset.variante };
    renderObra(); render();
  });
  ui.obra.querySelectorAll('[data-trocar]').forEach(b => b.onclick = () => trocarVariante(b.dataset.trocar));
  if (abaObra === 'terreno') ligarTerreno();
  ui.obra.querySelectorAll('[data-movel]').forEach(b => b.onclick = () => iniciarColocacao(b.dataset.movel));
  ui.obra.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { catObra = b.dataset.cat; renderObra(); $('obra-lista').scrollTop = 0; });
  const lupa = $('obra-lupa');
  if (lupa) lupa.onclick = () => { buscaAberta = !(buscaAberta || buscaObra); if (!buscaAberta) buscaObra = ''; renderObra(); $('obra-lista').scrollTop = 0; if (buscaAberta) $('obra-busca').focus(); };
  const busca = $('obra-busca');
  if (busca) { busca.oninput = () => { buscaObra = busca.value; filtrarBusca($('obra-lista')); }; filtrarBusca($('obra-lista')); }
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
    } else if (reparoEmObra(r.id)) {   // v1.86: obra em andamento
      const ob = estado.obras.find(x => x.id === r.id), falta = ob.fim - Date.now();
      corpo = `<div class="status-obra">🔨 Em obra · fica pronta em <b data-fim="${ob.fim}">${fmtEspera(falta)}</b>
        <button class="btn-mini" data-tipo="obra" data-agilizar-obra="${r.id}">Agilizar · ${custoAgilizar(falta)} 💎</button></div>`;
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
        <div>${paraAbrir() && !feito && REPAROS_ABRIR.includes(r.id) ? '<em class="selo-abrir">Para abrir</em>' : ''}<strong>${r.nome}</strong><small>${r.desc}</small></div>
        <span class="ganho">+${r.ganho}%</span></div>
      ${corpo}
    </div>`;
  }).join('');
}

// v1.35: catálogo separado por categorias (e uma busca), para achar os itens no meio de tantos
const CATS_MOVEIS = [
  { id: 'tudo', icone: '📦', nome: 'Tudo' },
  { id: 'rec', icone: '⭐', nome: 'Recomendados' },
  { id: 'epoca', icone: '🗓️', nome: 'Da época' },
  { id: 'trabalho', icone: '💼', nome: 'Trabalho' },
  { id: 'atendimento', icone: '🏪', nome: 'Atendimento' },
  { id: 'copa', icone: '☕', nome: 'Copa e cozinha' },
  { id: 'lazer', icone: '🎮', nome: 'Descanso e lazer' },
  { id: 'decoracao', icone: '🪴', nome: 'Decoração' },
  { id: 'conjuntos', icone: '🧩', nome: 'Conjuntos' },
  { id: 'paredes', icone: '🧱', nome: 'Paredes e divisórias' },
  { id: 'especiais', icone: '🏆', nome: 'Especiais' },
];
const MOVEIS_TRABALHO = new Set(['mesa', 'cadeira', 'estacao', 'reuniao', 'estante', 'quadroBranco', 'arquivo', 'cabineFoco', 'mesaEmPe', 'rack', 'telao', 'impressora', 'kitLive', 'podcast', 'recepcao']);
let catObra = 'tudo', buscaObra = '';
function catMovel(m) {
  if (m.epoca) return 'epoca';   // v2.72
  if (m.divisoria || m.naParede) return 'paredes';   // v2.39: itens de parede junto das paredes
  if (m.fundador || m.nivel || m.evento) return 'especiais';
  if (MOVEIS_TRABALHO.has(m.id)) return 'trabalho';
  const o = estado.segmento && op();
  if ((o && o.servico[m.id]) || (!categoriaBem(m.id) && Object.values(OPERACAO).some(x => x.servico[m.id]))) return 'atendimento';
  const c = categoriaBem(m.id);
  if (c && c.id === 'copa') return 'copa';
  if (c && (c.id === 'descanso' || c.id === 'lazer')) return 'lazer';
  return 'decoracao';
}
// v2.43: itens de um por sala (o kit de live) deixam de ser 'Recomendado' depois que você já tem um
const UM_POR_SALA = ['kitLive'];
const recomendado = (m, seg) => m.segs.includes(seg) && !(UM_POR_SALA.includes(m.id) && temMovel(m.id));
const noFiltro = (m, cat, seg) => cat === 'tudo' || (cat === 'rec' ? recomendado(m, seg) : cat === 'conjuntos' ? !!conjuntoDoMovel(m.id) : catMovel(m) === cat);
// v2.44: conjuntos de decoração
const pecasConjunto = c => c.itens.filter(id => temMovel(id)).length;
const conjuntosCompletos = () => CONJUNTOS.filter(c => pecasConjunto(c) === c.itens.length);
function bonusConjuntos() { return Math.min(MAX_CONJUNTOS, conjuntosCompletos().length) * BONUS_CONJUNTO; }
function verificarConjuntos() {
  if (!estado.conjuntos) estado.conjuntos = {};
  conjuntosCompletos().forEach(c => {
    if (estado.conjuntos[c.id]) return;
    estado.conjuntos[c.id] = true;
    const conta = Object.keys(estado.conjuntos).length <= MAX_CONJUNTOS;
    toast(`Conjunto ${c.nome} completo!${conta ? ` +${Math.round(BONUS_CONJUNTO * 100)}% ambiente` : ''}`, c.icone);
    som('conquista');
    if (typeof Iso3D !== 'undefined' && Iso3D.festejar) try { Iso3D.festejar(1); } catch (e) {}
    if (typeof evento === 'function') evento('conjunto_completo', { conjunto: c.id });
  });
}
const semAcento = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function filtrarBusca(lista) {
  const termo = semAcento(buscaObra.trim());
  lista.querySelectorAll('.item-movel').forEach(b => {
    b.hidden = !!termo && !b.dataset.nome.includes(termo);
  });
}
// v1.97: nível visível dos itens de decoração, pelo quanto melhoram o ambiente (Comum até +2%, Bom +3 a 5%, Luxo +6% ou mais)
function nivelDecor(id) {
  const v = typeof DECORACAO === 'object' && DECORACAO[id];
  if (!v) return null;
  return { id: v >= 0.06 ? 'luxo' : v >= 0.03 ? 'bom' : 'comum', nome: v >= 0.06 ? 'Luxo' : v >= 0.03 ? 'Bom' : 'Comum', pct: Math.round(v * 100) };
}
let buscaAberta = false;   // v2.25: no celular a busca abre pela lupa, para os móveis aparecerem logo
function htmlMoveis() {
  const seg = estado.segmento;
  let servico = {}; try { if (seg && typeof op === 'function') servico = op().servico || {}; } catch (e) {}   // item de trabalho do ramo não conta no ambiente
  if (catObra === 'rec' && !seg) catObra = 'tudo';
  const todos = MOVEIS.filter(m => !(m.retirado && !movelLiberado(m)) && !m.fixa && (!m.epoca || (estado.negocio && estado.negocio.aberto && epocaLiberada(m))) && (!m.exclusivo || m.exclusivo === seg) && (!m.evento || movelLiberado(m) || (typeof eventoAtivo === 'function' && eventoAtivo() && eventoAtivo().tema === m.evento)));   // v1.74: de evento só se ganhou ou se o evento está no ar   // v1.51: exclusivo só no catálogo do ramo
  const cats = CATS_MOVEIS.filter(c => c.id !== 'rec' || seg).map(c => ({ ...c, n: todos.filter(m => noFiltro(m, c.id, seg)).length })).filter(c => c.n);
  if (!cats.some(c => c.id === catObra)) catObra = 'tudo';   // v2.72: a coleção pode ter saído de cartaz
  const chips = `<div class="obra-cats" role="tablist"><button class="obra-cat obra-lupa ${buscaAberta || buscaObra ? 'ativa' : ''}" id="obra-lupa" aria-label="Procurar móvel" title="Procurar móvel">🔎</button>${cats.map(c => `<button class="obra-cat ${c.id === catObra ? 'ativa' : ''}" data-cat="${c.id}" title="${c.nome}">${c.icone} ${c.nome} <small>${c.n}</small></button>`).join('')}</div>
    <input type="search" class="campo obra-busca ${buscaAberta || buscaObra ? 'aberta' : ''}" id="obra-busca" placeholder="🔎 Procurar móvel" value="${esc(buscaObra)}" autocomplete="off">`;
  const kitFalta = paraAbrir() ? kitQueFalta() : [];   // v2.05: o que falta para abrir vem primeiro (a estação da Agência era a 8ª da lista)
  const ordenados = todos.filter(m => noFiltro(m, catObra, seg)).sort((a, b) => (kitFalta.includes(b.id) - kitFalta.includes(a.id)) || (recomendado(b, seg) - recomendado(a, seg)) || a.preco - b.preco);
  const dicaObra = toqueNaTela
    ? 'Escolha um móvel e toque no chão. Para mover ou vender, toque nele na sala.'
    : 'Compre e posicione no chão. <b>R</b> gira, <b>Esc</b> ou botão direito cancela. Clique num móvel já colocado para mover ou vender.';
  const cartao = m => {
      const bloqueado = m.fundador && !Fundador.ativo();
      const travaNivel = !movelLiberado(m);
      const semCaixa = !bloqueado && !travaNivel && precoMovel(m) > estado.dinheiro;
      const semGente = !bloqueado && !travaNivel && semGenteParaMovel(m.id);
      const rec = recomendado(m, seg), nv = !servico[m.id] && nivelDecor(m.id);
      return `<button data-nome="${esc(semAcento(m.nome))}" class="item-movel ${nv ? 'tier-' + nv.id : ''} ${m.fundador ? 'item-fundador' : ''} ${m.nivel ? 'item-nivel' : ''} ${colocando && colocando.tipo === m.id && !colocando.original ? 'sel' : ''}" data-movel="${m.id}" ${semCaixa || semGente ? 'disabled' : ''} ${semGente ? 'title="Contrate mais alguém para operar este móvel"' : ''}>
        ${kitFalta.includes(m.id) ? '<span class="rec rec-abrir">Para abrir</span>' : m.diamante ? `<span class="rec rec-diamante">${travaNivel ? "🔒 " : ""}💎 Exclusivo</span>` : m.epoca ? `<span class="rec rec-epoca">${colecaoDe(m).icone} ${colecaoNoAr(colecaoDe(m)) ? 'Até ' + diaCurto(colecaoDe(m).ate) : colecaoDe(m).nome}</span>` : m.evento ? `<span class="rec rec-evento">${travaNivel ? "🔒 " : ""}${rotuloTemaEvento(m.evento)}</span>` : m.fundador ? `<span class="rec rec-fundador">${bloqueado ? '🔒 ' : ''}👑 Fundador</span>` : m.nivel ? `<span class="rec rec-nivel">${travaNivel ? '🔒 ' : ''}Nível ${m.nivel}</span>` : m.exclusivo ? '<span class="rec rec-exclusivo">⭐ Exclusivo</span>' : rec ? '<span class="rec">Recomendado</span>' : ''}
        ${(() => { const tem = typeof Iso.miniatura === "function", u = tem && Iso.miniatura(m.id); return u ? `<img class="item-mini" src="${u}" alt="">` : `<span class="item-icone" ${tem ? `data-mini="${m.id}"` : ""}>${m.icone}</span>`; })()}
        <span class="item-nome">${m.nome}</span>
        ${(() => { const cj = catObra !== 'conjuntos' && conjuntoDoMovel(m.id); return cj ? `<span class="item-conj" title="Faz parte do conjunto ${cj.nome}">${cj.icone} ${cj.nome} · ${pecasConjunto(cj)}/${cj.itens.length}</span>` : ''; })()}
        ${temMovel(m.id) && catObra === 'conjuntos' ? '<span class="item-tem">✔ Você tem</span>' : ''}
        ${nv ? `<span class="item-tier tier-${nv.id}" title="Melhora o ambiente da loja: mais clientes e nota melhor">${nv.id === 'luxo' ? '✦ ' : ''}${nv.nome} · +${nv.pct}% ambiente</span>` : ''}
        <span class="item-info">${m.w}×${m.d} · <b>${fmt(precoMovel(m))}</b>${categoriaBem(m.id) ? ` <span class="item-bem" title="Bem-estar da equipe: ${categoriaBem(m.id).nome}">💚</span>` : ''}${seg && precisaOperador(m.id) ? ` <span class="item-bem" title="Só atende com alguém operando: você, um funcionário ou um freelancer">👤${semGente ? ' contrate antes' : ''}</span>` : ''}</span>
      </button>`;
  };
  return `<p class="obra-dica">${dicaObra}</p>${chips}
    ${catObra === 'conjuntos' ? htmlConjuntos(cartao) : catObra === 'epoca' ? htmlEpoca(ordenados, cartao) : `<div class="catalogo">${ordenados.map(cartao).join('')}</div>`}`;
}

// v2.44: aba Conjuntos — cada estilo com o progresso e as cinco peças
function htmlConjuntos(cartao) {
  const vale = conjuntosCompletos().length;
  return `<p class="conj-topo">Monte as cinco peças de um estilo: cada conjunto completo dá <b>+${Math.round(BONUS_CONJUNTO * 100)}% de ambiente</b> (até ${MAX_CONJUNTOS} conjuntos contam${vale ? `, você tem ${Math.min(vale, MAX_CONJUNTOS)}` : ''}).</p>` + CONJUNTOS.map(c => {
    const n = pecasConjunto(c), ok = n === c.itens.length;
    return `<section class="conjunto ${ok ? 'completo' : ''}">
      <h4 class="conj-titulo"><span>${c.icone} ${c.nome}</span><small>${c.desc}</small><span class="conj-prog">${ok ? '✔ Completo' : `${n} de ${c.itens.length}`}</span></h4>
      <div class="conj-barra"><i style="width:${n / c.itens.length * 100}%"></i></div>
      <div class="catalogo">${c.itens.map(id => MOVEIS.find(m => m.id === id)).filter(Boolean).map(cartao).join('')}</div>
    </section>`;
  }).join('');
}

// v2.72: aba Da época — uma coleção por vez, com a data em que ela sai da loja
function htmlEpoca(lista, cartao) {
  return `<p class="conj-topo">Cada coleção fica na loja só nas datas dela. O que você comprar é seu e continua no catálogo depois.</p>` + COLECOES_EPOCA.map(c => {
    const itens = lista.filter(m => m.epoca === c.id), tem = itens.filter(m => temMovel(m.id)).length;
    return !itens.length ? '' : `<section class="conjunto">
      <h4 class="conj-titulo"><span>${c.icone} ${c.nome}</span><small>${c.desc}${colecaoNoAr(c) ? ` · até ${diaCurto(c.ate)}` : ' · já saiu da loja, continua para você'}</small><span class="conj-prog">${tem} de ${itens.length}</span></h4>
      <div class="catalogo">${itens.map(cartao).join('')}</div>
    </section>`;
  }).join('');
}

// amostras de cor/piso de um reparo
function amostras(r, lista, sel) {
  return `<div class="variantes">${lista.filter(v => !(v.retirado && varianteBloqueada(r.variantes, v.id) && v.id !== sel)).map(v => `
    <button class="amostra ${v.id === sel ? 'sel' : ''} ${v.diamante ? 'amostra-dm' : ''} ${typeof varianteBloqueada === 'function' && varianteBloqueada(r.variantes, v.id) ? 'amostra-trava' : ''}" data-para="${r.id}" data-variante="${v.id}" title="${v.nome}"
      style="background:${r.variantes === 'parede' ? `${v.base ? `linear-gradient(0deg, ${v.base} 45%, transparent 45%), ` : ""}linear-gradient(135deg, ${v.dir} 50%, ${v.esq} 50%)` : `repeating-conic-gradient(${v.a} 0 25%, ${v.b} 0 50%) 0 0 / 14px 14px`}"></button>`).join('')}
    <span class="variante-nome">${lista.find(v => v.id === sel).nome}${varianteBloqueada(r.variantes, sel) ? ' · <b class="dm-aviso">💎 exclusivo: desbloqueie na Loja</b>' : ''}</span></div>`;
}
// trocar a cor ou o piso depois de pronto: custa o serviço profissional, sem ganhar conservação de novo
const custoTroca = r => r.opcoes[r.opcoes.length - 1].custo;
function trocarVariante(id) {
  const r = REPAROS.find(x => x.id === id), custo = custoTroca(r);
  if (!reparoFeito(id) || custo > estado.dinheiro) return;
  if (varianteBloqueada(r.variantes, escolhaVariante[id])) { abrirLojaDiamantes('visual'); return; }   // v1.86
  estado.dinheiro -= custo;
  som('obra');
  passarDias(1, 0);
  if (r.variantes === 'parede') estado.sala.parede = escolhaVariante[id];
  if (r.variantes === 'piso') estado.sala.piso = escolhaVariante[id];
  previaObra = null;
  registrar(`Reforma: troca de ${r.nome.toLowerCase()}.`);
  salvar(); render(); renderObra();
  toast(`${r.nome}: troca concluída!`, r.icone);
}

// ---------- reparos ----------
function executarReparo(id, iOpcao) {
  const r = REPAROS.find(x => x.id === id), o = r.opcoes[iOpcao];
  if (reparoFeito(id) || reparoEmObra(id) || o.custo > estado.dinheiro || o.energia > estado.energia) return;
  if (r.variantes && varianteBloqueada(r.variantes, escolhaVariante[id])) { abrirLojaDiamantes('visual'); return; }
  estado.dinheiro -= o.custo;
  som('obra');
  passarDias(o.dias, o.energia);
  // v1.86: a obra leva um tempinho para ficar pronta (dá para agilizar com diamantes)
  const s = novaObra(id, iOpcao, o.dias, escolhaVariante[id]);
  previaObra = null;
  toast(`${r.nome}: ${o.custo ? `−${fmt(o.custo)} e ` : ''}${pl(o.dias, 'dia')} no calendário. Hoje é dia ${estado.dia}. Fica pronta em ${fmtEspera(s * 1000)}.`, r.icone);   // v2.67: o gasto e os dias que passaram aparecem na hora
  salvar(); render(); renderObra();
}
function concluirReparo(id, iOpcao, variante) {
  const r = REPAROS.find(x => x.id === id), o = r && r.opcoes[iOpcao];
  if (!o || reparoFeito(id)) return;
  if (variante) escolhaVariante[id] = variante;
  estado.sala.reparos[id] = true;
  previaObra = null;
  if (r.variantes === 'parede') estado.sala.parede = escolhaVariante[id];
  if (r.variantes === 'piso') estado.sala.piso = escolhaVariante[id];
  estado.sala.conservacao = Math.min(100, estado.sala.conservacao + r.ganho);
  registrar(`Reforma: ${r.nome} (${o.rotulo.toLowerCase()}).`);
  salvar(); render(); renderObra();
  toast(`Pronto: ${r.nome}! +${r.ganho}% na sala`, r.icone);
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
  if (!original && def.diamante && !movelLiberado(def)) { abrirLojaDiamantes('decoracao'); return; }   // v1.86: exclusivo de diamante
  if (!original && def.evento && !movelLiberado(def)) { if (typeof abrirEvento === 'function') abrirEvento(); else toast('Prêmio de evento', '🔒'); return; }
  if (!original && !epocaLiberada(def)) { toast('Esta coleção já saiu da loja', '🗓️'); renderObra(); return; }   // v2.72
  if (!original && !movelLiberado(def)) { toast(`Prêmio do nível ${def.nivel}: ${NIVEIS[def.nivel].nome}`, '🔒'); return; }
  if (!original && semGenteParaMovel(tipo)) { avisoSemGente(def); return; }
  if (!original && precoMovel(def) > estado.dinheiro) { toast('Caixa insuficiente', '💸'); return; }
  colocando = { tipo, rot: original ? original.rot : 0, original, dono: estado };
  ui.menuMovel.classList.add('oculto');
  Iso.set({ fantasma: { tipo, rot: colocando.rot, estilo: original && original.estilo } });
  ui.dicaObra.innerHTML = `${def.icone} <b>${def.nome}</b>${original ? '' : ' · ' + fmt(precoMovel(def))}
    <span id="dica-col">${def.naParede ? (toqueNaTela ? 'Arraste até a parede do fundo ou a da porta' : 'Clique junto à parede do fundo ou à da porta') : toqueNaTela ? 'Arraste ou toque no chão para escolher o lugar' : 'Clique no chão para posicionar'}</span>
    ${toqueNaTela ? `<button class="btn-mini btn-confirmar-col oculto" id="confirmar-col">✓ ${original ? 'Colocar aqui' : 'Comprar aqui'}</button>` : ''}
    <button class="btn-mini" id="girar">↻ Girar${toqueNaTela ? '' : ' (R)'}</button>
    <button class="btn-mini" id="cancelar-col">Cancelar${toqueNaTela ? '' : ' (Esc)'}</button>`;
  ui.dicaObra.classList.remove('oculto');
  ui.obra.classList.add('colocando');   // no celular o painel some para a sala inteira aparecer
  $('girar').onclick = girarColocacao;
  $('cancelar-col').onclick = cancelarColocacao;
  if ($('confirmar-col')) $('confirmar-col').onclick = () => { if (typeof Iso.confirmarPrevia === 'function') Iso.confirmarPrevia(); };
  if (abaObra === 'moveis') renderObra();
  // v2.08: no toque, o móvel já aparece num lugar que serve: é só confirmar ou arrastar
  if (toqueNaTela && typeof Iso.mostrarPrevia === 'function') {
    const lugar = original ? [original.x, original.y] : lugarSugerido();
    if (lugar) Iso.mostrarPrevia(lugar);
  }
}

// v2.08: arrastando, o móvel não sai do chão da sala
function limitarPrevia([x, y]) {
  if (!colocando) return [x, y];
  const [w, d] = tamanhoMovel(defMovel(colocando.tipo), colocando.rot);
  return [Math.max(0, Math.min(TW() - w, x)), Math.max(0, Math.min(TD() - d, y))];
}

// v2.08: lugar livre mais perto do meio da sala onde o móvel cabe sem cercar ninguém
function lugarSugerido() {
  const def = defMovel(colocando.tipo), girado = colocando.rot, cx = TW() / 2, cy = TD() / 2;
  for (const rot of [girado, (girado + 1) % 4]) {
    colocando.rot = rot;
    const [w, d] = tamanhoMovel(def, rot), opcoes = [];
    for (let y = 0; y <= TD() - d; y++) for (let x = 0; x <= TW() - w; x++) if (podeColocar(x, y, w, d)) opcoes.push([x, y, Math.hypot(x + w / 2 - cx, y + d / 2 - cy)]);
    // encostado em outro móvel fica difícil de enxergar: prefere um pouco de espaço em volta
    const ocupados = tilesOcupados(true);
    for (const o of opcoes) for (let i = -1; i <= w; i++) for (let j = -1; j <= d; j++) if (ocupados.has(`${o[0] + i},${o[1] + j}`)) { o[2] += 2; i = w; break; }
    opcoes.sort((a, b) => a[2] - b[2]);
    const atende = m => op() && op().servico[m.tipo];
    // conta também o que já está a caminho (ainda não está na sala, mas vai ocupar o lugar)
    const aCaminho = (estado.entregas || []).map(({ id, fim, total, ...m }) => m), base = estado.moveis.length;
    const cercados = () => estado.moveis.filter(m => atende(m) && movelBloqueado(m)).length;
    estado.moveis.push(...aCaminho);
    const antes = estado.segmento ? cercados() : 0;
    estado.moveis.length = base;
    for (const [x, y] of opcoes.slice(0, 24)) {
      estado.moveis.push(...aCaminho, { tipo: def.id, x, y, rot });
      const cerca = estado.segmento && !def.piso && cercados() > antes;
      estado.moveis.length = base;
      if (cerca) continue;
      Iso.set({ fantasma: { tipo: def.id, rot } });
      return [x, y];
    }
  }
  colocando.rot = girado;
  return null;
}

// v1.30: móvel de trabalho só com gente para operar
function avisoSemGente(def) {
  som('erro');
  toast(`Falta gente para operar mais um móvel desses: você tem ${pl(limiteMoveisTrabalho(), 'pessoa')} para ${pl(moveisTrabalho(), 'móvel', 'móveis')} de trabalho. Contrate em 👥 Equipe primeiro.`, '👤');
}

function girarColocacao() {
  if (!colocando) return;
  colocando.rot = ((colocando.rot || 0) + 1) % 4;
  Iso.set({ fantasma: { tipo: colocando.tipo, rot: colocando.rot, estilo: colocando.original && colocando.original.estilo } });
  const p = typeof Iso.previa === 'function' && Iso.previa();
  if (p) Iso.mostrarPrevia(limitarPrevia(p));   // v2.67: continua à vista e dentro da sala depois de girar
}
// v2.00: no celular, o 1º toque só mostra onde o móvel fica; o ✓ (ou outro toque no mesmo lugar) confirma
function previaColocacao(tile) {
  const b = $('confirmar-col'); if (!b || !colocando) return;
  const def = defMovel(colocando.tipo), [w, d] = tamanhoMovel(def, colocando.rot), ok = podeColocar(tile[0], tile[1], w, d);
  b.classList.remove('oculto'); b.disabled = !ok;
  b.textContent = ok ? `✓ ${colocando.original ? 'Colocar aqui' : 'Comprar aqui'}` : '🚫 Não cabe aí';
  const dc = $('dica-col'); if (dc) dc.textContent = ok ? 'Arraste para mudar de lugar' : 'Arraste para um lugar livre';
  if (!ok) som('erro');
}

function cancelarColocacao() {
  if (!colocando) return;
  if (colocando.original && colocando.dono === estado) estado.moveis.push(colocando.original);   // devolve o móvel que estava sendo movido
  colocando = null;
  Iso.set({ fantasma: null });
  ui.dicaObra.classList.add('oculto');
  ui.obra.classList.remove('colocando');
  salvar(); render();
  if (obraAberta && abaObra === 'moveis') renderObra();
}

function colocarMovel(tx, ty) {
  if (!colocando) return;
  if (colocando.dono !== estado) return cancelarColocacao();   // v2.67: outro jogo foi carregado no meio do caminho
  const def = defMovel(colocando.tipo);
  if (def.naParede) colocando.rot = rotParede(tx, ty);   // v2.39: vira de frente para a sala sozinho
  const [w, d] = tamanhoMovel(def, colocando.rot);
  if (!podeColocar(tx, ty, w, d)) { som('erro'); toast(def.naParede ? 'Itens de parede vão na parede do fundo ou na da porta, num trecho livre.' : 'Não cabe aí!', '🚫'); return; }
  if (!colocando.original) {
    if (precoMovel(def) > estado.dinheiro) { toast('Caixa insuficiente', '💸'); return; }
    if (semGenteParaMovel(def.id)) { avisoSemGente(def); return; }
    estado.dinheiro -= precoMovel(def);
    if (def.epoca && estado.conta) darItemConta(def.id);   // v2.72: quem comprou continua com ele no catálogo
  }
  // cadeira no seu lugar ao lado da mesa do tio: já vira de frente para a mesa (e você senta nela)
  const mt = estado.moveis.find(m => m.tipo === 'mesaTio');
  if (def.id === 'cadeira' && mt && lugarVoce(mt.x, mt.y, mt.rot).join() === [tx, ty].join()) colocando.rot = ((mt.rot || 0) + 1) % 4;
  const novo = { tipo: def.id, x: tx, y: ty, rot: colocando.rot, ...(colocando.original && colocando.original.estilo ? { estilo: colocando.original.estilo } : {}), ...(colocando.original && colocando.original.cor ? { cor: colocando.original.cor } : {}) };
  if (colocando.original || typeof novaEntrega !== 'function') estado.moveis.push(novo);
  else { const s = novaEntrega(novo); toast(`${def.nome}: −${fmt(precoMovel(def))}. Chega em ${fmtEspera(s * 1000)}.`, '📦'); }   // v1.86: chega numa caixa
  // v1.36.1: qualquer peça (parede ou móvel) que isole o atendimento: avisa, porque móvel cercado não rende
  if (estado.segmento) {
    const isolados = estado.moveis.filter(m => op().servico[m.tipo] && movelBloqueado(m));
    if (isolados.length) toast(isolados.length === 1 ? `Atenção: ${defMovel(isolados[0].tipo).nome} ficou sem passagem até a porta. Desse jeito, ninguém trabalha nem é atendido ali!`
      : `Atenção: ${isolados.length} móveis de atendimento ficaram cercados. Sem passagem a partir da porta, eles não atendem!`, '🚧');
  }
  colocando = null;
  Iso.set({ fantasma: null });
  ui.dicaObra.classList.add('oculto');
  ui.obra.classList.remove('colocando');
  salvar(); render(); renderObra();
}

// nome/ícone de um móvel já colocado (a mesa do tio pode ter virado mesa executiva)
const nomeMovel = m => { const d = defMovel(m.tipo); return m.estilo && d.troca ? d.troca.nome : d.nome; };
const iconeMovel = m => { const d = defMovel(m.tipo); return m.estilo && d.troca ? d.troca.icone : d.icone; };
const podeVender = def => !def.fixa || !!def.revenda;

function abrirMenuMovel(i, x, y) {
  const m = estado.moveis[i], def = defMovel(m.tipo), valor = def.fixa ? def.revenda || 0 : Math.round(def.preco / 2);
  const troca = def.troca && !m.estilo ? def.troca : null;
  ui.menuMovel.innerHTML = `
    <div class="menu-movel-titulo">${iconeMovel(m)} ${nomeMovel(m)}</div>
    <button class="btn-mini" id="mm-mover">↔️ Mover</button>
    ${troca ? `<button class="btn-mini" id="mm-trocar" ${troca.preco > estado.dinheiro ? 'disabled' : ''}>✨ Trocar por ${troca.nome.toLowerCase()} · ${fmt(troca.preco)}</button>` : ''}
    ${podeVender(def) ? `<button class="btn-mini" id="mm-vender">💰 Vender por ${fmt(valor)}</button>` : ''}
    ${CORES_MOVEL[m.tipo] ? `<div class="mm-cores" role="group" aria-label="Cor">${CORES_MOVEL[m.tipo].map((c, k) => `<button class="mm-cor ${(m.cor || 0) === k ? 'sel' : ''}" data-cor="${k}" style="--amostra:${c.amostra}" title="${c.nome}" aria-label="Cor ${c.nome}"></button>`).join('')}</div>` : ''}`;
  ui.menuMovel.style.left = Math.min(x, window.innerWidth - 240) + 'px';
  ui.menuMovel.style.top = Math.min(y, window.innerHeight - 160) + 'px';
  ui.menuMovel.classList.remove('oculto');
  ui.menuMovel.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => {   // v2.44: trocar a cor é de graça
    const k = +b.dataset.cor; if (k) m.cor = k; else delete m.cor;
    ui.menuMovel.querySelectorAll('[data-cor]').forEach(x => x.classList.toggle('sel', x === b));
    som('clique'); salvar(); render();
  });
  $('mm-mover').onclick = () => {
    const [orig] = estado.moveis.splice(i, 1);
    render();
    iniciarColocacao(orig.tipo, orig);
  };
  if (troca) $('mm-trocar').onclick = () => {
    if (troca.preco > estado.dinheiro) return;
    estado.dinheiro -= troca.preco;
    m.estilo = 'executiva';
    som('obra');
    ui.menuMovel.classList.add('oculto');
    salvar(); render(); renderObra();
    toast(`Mesa nova! O notebook e o celular já estão em cima dela.`, troca.icone);
  };
  if (podeVender(def)) $('mm-vender').onclick = () => {
    estado.moveis.splice(i, 1);
    if (m.tipo === 'estanteVelha') estado.sala.semEstanteVelha = true;   // não volta sozinha ao carregar o jogo
    estado.dinheiro += valor;
    ui.menuMovel.classList.add('oculto');
    salvar(); render(); renderObra();
    toast(`Venda feita: ${nomeMovel(m)} por ${fmt(valor)}`, '💰');
  };
}

// ---------- porta de entrada: desliza pela parede da esquerda ----------
// Procura, na direção pedida, o próximo lugar onde ela cabe (sem janela e com o quadrado livre de móveis).
function proximaPorta(dir) {
  const ocup = tilesOcupados();
  for (let y = portaY() + dir; y >= 1 && y <= salaBase()[1] - 2; y += dir) if (portaCabe(y) && !ocup.has(`0,${y}`)) return y;
  return null;
}
function abrirMenuPorta(x, y) {
  const ant = proximaPorta(-1), prox = proximaPorta(1);
  ui.menuMovel.innerHTML = `
    <div class="menu-movel-titulo">🚪 Porta de entrada</div>
    <small class="menu-movel-dica">Os clientes entram por aqui. Deixe o quadrado da frente livre.</small>
    <div class="menu-movel-linha">
      <button class="btn-mini" id="mp-ant" ${ant === null ? 'disabled' : ''} title="Mais para o fundo">Para o fundo</button>
      <button class="btn-mini" id="mp-prox" ${prox === null ? 'disabled' : ''} title="Mais para a frente">Para a frente</button>
    </div>`;
  ui.menuMovel.style.left = Math.min(x, window.innerWidth - 240) + 'px';
  ui.menuMovel.style.top = Math.min(y, window.innerHeight - 150) + 'px';
  ui.menuMovel.classList.remove('oculto');
  const mover = novo => {
    if (novo === null) return;
    estado.sala.porta = novo;
    som('porta');
    salvar(); render();
    const bloq = tilesLivresBase();
    const semCaminho = estado.segmento && tilesAtendimentoBase().some(a => !caminhoBFS(PORTA(), a.tile, bloq));
    if (semCaminho) toast('Atenção: algum móvel de atendimento ficou sem caminho até a porta nova. Deixe uma passagem!', '🚧');
    abrirMenuPorta(x, y);
  };
  $('mp-ant').onclick = e => { e.stopPropagation(); mover(ant); };
  $('mp-prox').onclick = e => { e.stopPropagation(); mover(prox); };
}

document.addEventListener('click', e => {
  if (!ui.menuMovel.classList.contains('oculto') && !ui.menuMovel.contains(e.target) && e.target.id !== 'cena') {
    ui.menuMovel.classList.add('oculto');
  }
});
