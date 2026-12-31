// =============================================================
//  ROTINA DA EQUIPE — almoço, cafezinho e papo entre colegas (v1.29)
//  É a parte visual do dia: a capacidade diária já conta essas pausas.
// =============================================================

const rotinas = [];   // uma por posto, na mesma ordem de visuaisEquipe()
const ROTINA = { vel: 1.7, almoco: 5, cafe: 3, papo: 4.5, chancePapo: 0.14 };
const COPA_TIPOS = ['cafeteira', 'frigobar', 'bebedouro', 'geladeira', 'snacks', 'mesaAlmoco', 'microondas', 'bistro', 'pia', 'fruteira', 'cozinhaEquipe', 'ilhaCozinha', 'mesaRefeitorio', 'cafeBarista', 'microRetro', 'geladeiraRetro', 'snacksBebidas', 'espresso'];
const DESCANSO_TIPOS = ['sofa', 'puff', 'poltrona', 'mesinha', 'pingpong', 'videogame', 'rede', 'sofaL', 'massagem', 'pebolim', 'dardos', 'sinuca', 'bancoJardim', 'chesterfield', 'setupGamer', 'arcade', 'cadeiraSuspensa', 'namoradeira'];
const FALAS_ALMOCO = ['Hora do almoço! 🍱', 'Bateu a fome 😋', 'Vou comer e já volto'];
const FALAS_ALMOCO_FORA = ['Vou almoçar ali fora 🍱', 'Já volto, vou comer!'];
const FALAS_CAFE = ['Cafezinho ☕', 'Pausa pro café ☕', 'Preciso de cafeína!'];
const FALAS_PAPO = ['Viu o jogo ontem? ⚽', 'Hahaha 😂', 'Que dia corrido!', 'Bora almoçar junto?', 'Esse último cliente... 😅',
  'Fim de semana chegando 🙌', 'Sério?! 😮', '👍', 'Me passa aquele pedido?', 'Hoje tá rendendo!', 'Kkkkk', 'Bom dia! ☀️'];
let diaRotina = -1;

// chamado no render: mantém uma rotina por posto (quem mudou de posto volta para o lugar novo)
function sincronizarRotinas(vis) {
  rotinas.length = Math.min(rotinas.length, vis.length);
  vis.forEach((v, i) => {
    const r = rotinas[i];
    if (!r || r.px !== v.x || r.py !== v.y) rotinas[i] = { px: v.x, py: v.y, estado: 'posto', x: v.x + 0.5, y: v.y + 0.5,
      pts: null, k: 0, fase: 0, espera: 0, papo: 0, tipo: null, destino: null, alvo: null, olha: null, assento: null, fala: null, falaVida: 0, ...planoDia(i) };
    const d = v.desloc || [0, 0], nr = rotinas[i];
    nr.sentadoPosto = !!v.sentado; nr.fx = v.olha != null ? Math.sin(v.olha) : 0; nr.fy = v.olha != null ? Math.cos(v.olha) : 0;   // v2.36: sentado à mesa fica um pouco fora do meio do quadrado
    if (nr.dx !== d[0] || nr.dy !== d[1]) { nr.dx = d[0]; nr.dy = d[1]; if (nr.estado === 'posto') { nr.x = nr.px + 0.5 + d[0]; nr.y = nr.py + 0.5 + d[1]; } }
  });
}
// cada um almoça numa hora (em turnos, para a loja não esvaziar) e às vezes toma um café
function planoDia(i) {
  const cafe = Math.random() < 0.6 ? (Math.random() < 0.5 ? 0.1 + Math.random() * 0.2 : 0.66 + Math.random() * 0.18) : 2;
  return { almocoEm: 0.4 + (i % 4) * 0.05 + Math.random() * 0.03, almocou: false, cafeEm: cafe, tomouCafe: false };
}
function falarRotina(r, texto, dur = 2) { r.fala = texto; r.falaVida = dur; }

// quadrados livres em volta dos móveis pedidos (copa ou canto de descanso)
function lugaresPausa(tipos) {
  const livres = tilesLivres(), reservados = new Set([...rotinas.filter(r => r.destino).map(r => r.destino.join(',')), ...quadradosDePausa(), ...andantes.filter(a => a.tile && a.estado !== 'saindo').map(a => a.tile.join(',')), PORTA().join(',')]), lugares = [];
  estado.moveis.forEach(m => {
    if (!tipos.includes(m.tipo)) return;
    const [w, d] = tamanhoMovel(defMovel(m.tipo), m.rot), centro = [m.x + w / 2, m.y + d / 2];
    for (let i = -1; i <= w; i++) for (let j = -1; j <= d; j++) {
      const borda = (i === -1 || i === w) !== (j === -1 || j === d), tx = m.x + i, ty = m.y + j, k = `${tx},${ty}`;
      if (!borda || tx < 0 || ty < 0 || tx >= TW() || ty >= TD() || livres.has(k) || reservados.has(k)) continue;
      const vizinho = [Math.min(Math.max(tx, m.x), m.x + w - 1), Math.min(Math.max(ty, m.y), m.y + d - 1)];
      if (typeof temParedeEntre === 'function' && temParedeEntre([tx, ty], vizinho)) continue;   // do outro lado da divisória
      lugares.push({ tile: [tx, ty], centro });
    }
  });
  return lugares;
}
const centrosRota = cam => cam.map(([x, y]) => [x + 0.5, y + 0.5]);

// v2.36: assentos livres para a pausa (almoço: primeiro a mesa de refeitório; depois sofás, poltronas, bancos e pufes)
function assentosPausa(tipo) {
  if (typeof assentosDoMovel !== 'function') return [];
  const livres = tilesLivresBase(), ocupados = assentosOcupados(), lista = [];
  estado.moveis.forEach((m, idx) => assentosDoMovel(m, idx, livres).forEach(l => {
    if (ocupados.has(l.id) || !l.acesso.length || (m.tipo === 'cadeira')) return;   // a cadeira solta fica para o cliente
    lista.push({ ...l, peso: l.mesa ? (tipo === 'almoco' ? 0 : 2) : (tipo === 'almoco' ? 3 : 1) });
  }));
  return lista;
}
// v2.37: quem trabalha sentado entra e sai da cadeira pelo lado (antes atravessava o encosto)
function ladoDaCadeira(r) {
  if (!r.sentadoPosto) return null;
  const bloq = tilesLivresBase(), sx = r.px + 0.5 + (r.dx || 0), sy = r.py + 0.5 + (r.dy || 0);
  for (const s of [1, -1]) {
    const x = sx + r.fy * 0.5 * s - r.fx * 0.12, y = sy - r.fx * 0.5 * s - r.fy * 0.12, tx = Math.floor(x), ty = Math.floor(y);
    if (tx >= 0 && ty >= 0 && tx < TW() && ty < TD() && (tx === r.px && ty === r.py || !bloq.has(tx + ',' + ty))) return [x, y];
  }
  return null;
}
// começo de uma saída: quem estava sentado levanta antes de andar
function partir(r, saiuDaMesa) {
  r.daMesa = !!saiuDaMesa;
  if (saiuDaMesa) { r.levantando = TEMPO_SENTAR; r.alturaSaida = 0.5; const l = ladoDaCadeira(r); if (l) r.pts.splice(1, 0, l); }
}
// v2.67: primeiro tenta um caminho que não passe por dentro de colegas no posto nem de clientes sendo atendidos
function caminhoEquipe(inicio, fim, bloq, r) {
  const cheio = comClientesParados(new Set(bloq));
  rotinas.forEach(o => { if (o !== r && (o.estado === 'posto' || o.estado === 'pausa')) cheio.add(Math.floor(o.x) + ',' + Math.floor(o.y)); });
  cheio.delete(inicio.join(',')); cheio.delete(fim.join(',')); cheio.delete(PORTA().join(','));
  return suavizarCaminho(caminhoBFS(inicio, fim, cheio), cheio) || suavizarCaminho(caminhoBFS(inicio, fim, bloq), bloq);
}
function sairParaPausa(r, tipo) {
  const daMesa = r.estado === 'posto' && r.sentadoPosto;
  const bloq = tilesLivresBase();   // entre colegas dá para passar
  bloq.delete(`${r.px},${r.py}`);
  // v2.36: no almoço quase sempre senta (à mesa, se houver); no café, metade das vezes fica em pé perto da cafeteira
  if (tipo === 'almoco' || Math.random() < 0.5) {
    const assentos = assentosPausa(tipo)
      .map(l => ({ ...l, dist: l.peso * 4 + Math.abs(l.x - r.px) + Math.abs(l.y - r.py) + Math.random() * 3 })).sort((a, b) => a.dist - b.dist);
    for (const l of assentos.slice(0, 6)) {
      for (const ac of l.acesso) {
        const cam = caminhoEquipe([r.px, r.py], ac, bloq, r);   // v2.37: reto quando dá
        if (!cam) continue;
        const lug = chegarNoAssento(l, ac);
        Object.assign(r, { estado: 'indo', tipo, pts: [[r.x, r.y], ...centrosRota(cam.slice(1)), lug.pe || [l.x, l.y]], k: 0, destino: ac, alvo: null, olha: null, papo: 0, assento: lug });
        partir(r, daMesa);
        falarRotina(r, sorteia(tipo === 'cafe' ? FALAS_CAFE : FALAS_ALMOCO), 1.8);
        return;
      }
    }
  }
  const lugares = lugaresPausa(tipo === 'cafe' ? COPA_TIPOS : [...COPA_TIPOS, ...DESCANSO_TIPOS])
    .map(l => ({ ...l, dist: Math.abs(l.tile[0] - r.px) + Math.abs(l.tile[1] - r.py) + Math.random() * 3 })).sort((a, b) => a.dist - b.dist);   // o canto mais perto, com um pouco de variação
  for (const l of lugares) {
    const cam = caminhoEquipe([r.px, r.py], l.tile, bloq, r);   // v2.37: reto quando dá
    if (!cam) continue;
    Object.assign(r, { estado: 'indo', tipo, pts: [[r.x, r.y], ...centrosRota(cam.slice(1))], k: 0, destino: l.tile, alvo: l.centro, olha: null, papo: 0, assento: null });
    partir(r, daMesa);
    falarRotina(r, sorteia(tipo === 'cafe' ? FALAS_CAFE : FALAS_ALMOCO), 1.8);
    return;
  }
  if (tipo !== 'almoco') return;
  // sem copa na sala: almoça fora e volta depois
  const cam = caminhoEquipe([r.px, r.py], PORTA(), bloq, r);   // v2.37: reto quando dá
  if (!cam) return;
  Object.assign(r, { estado: 'indo', tipo: 'fora', assento: null, pts: [[r.x, r.y], ...centrosRota(cam.slice(1)), ...pontosDeSaida()], k: 0, destino: null, alvo: null, olha: null, papo: 0 });
  partir(r, daMesa);
  falarRotina(r, sorteia(FALAS_ALMOCO_FORA), 1.8);
}

function voltarAoPosto(r) {
  const deFora = r.estado === 'fora', sentado = !deFora && r.assento && r.destino;
  const inicio = deFora ? PORTA() : sentado ? r.destino : [Math.floor(r.x), Math.floor(r.y)];   // sentado: levanta pelo lado de onde chegou
  const bloq = tilesLivresBase();   // entre colegas dá para passar
  bloq.delete(inicio.join(',')); bloq.delete(`${r.px},${r.py}`);
  const cam = caminhoEquipe(inicio, [r.px, r.py], bloq, r);   // v2.37: reto quando dá
  if (sentado) { r.levantando = TEMPO_SENTAR; r.alturaSaida = r.assento.altura; }
  r.saiDe = sentado && r.assento.pe ? r.assento : null;
  r.daMesa = false;   // v2.37: levanta do sofá antes de andar
  r.destino = null; r.alvo = null; r.olha = null; r.assento = null;
  if (!cam) return voltarJa(r);
  const chegada = deFora ? pontosDeFora() : [[r.x, r.y]];
  r.deFora = deFora;
  if (deFora && chegada.length > 1) chegada[0][1] += 0.65 * passandoNaPorta().filter(a => a.dono !== r && a.estado === 'entrando' && a.x < -0.9).length;   // v2.67: entra na fila da calçada
  [r.x, r.y] = chegada[0];
  r.pts = [...chegada, ...centrosRota(deFora || sentado ? cam : cam.slice(1))];
  const lado = ladoDaCadeira(r);
  if (lado) { if (r.pts.length > 2) r.pts.pop(); r.pts.push(lado); }   // chega pelo lado da cadeira (sem passar pelo meio do quadrado, onde ela está)
  if (r.dx || r.dy || lado) r.pts.push([r.px + 0.5 + (r.dx || 0), r.py + 0.5 + (r.dy || 0)]);   // até a frente do teclado
  r.k = 0; r.estado = 'voltando';
}
function voltarJa(r) { Object.assign(r, { estado: 'posto', x: r.px + 0.5 + (r.dx || 0), y: r.py + 0.5 + (r.dy || 0), pts: null, destino: null, alvo: null, olha: null, papo: 0, assento: null, levantando: 0, sentando: 0 }); }

function andarRotina(r, dt) {
  if (r.levantando > 0) { r.levantando -= dt; return; }
  r.parou = (r.estado === 'indo' ? r.tipo === 'fora' : r.deFora) && esperaNaPorta(comoPassante(r), r);   // v2.67: um de cada vez na porta
  if (r.parou) return;
  let ritmo = 1;
  if (r.k < r.pts.length - 1) {
    const vx = r.pts[r.k + 1][0] - r.x, vy = r.pts[r.k + 1][1] - r.y, vd = Math.hypot(vx, vy);
    if (vd > 1e-4) { r.rumo = [vx / vd, vy / vd]; ritmo = Math.max(0.2, freioDaFila(r, vx / vd, vy / vd)); }   // vai mais devagar atrás de quem está na frente (sem nunca parar de vez)
  }
  let passo = ROTINA.vel * dt * ritmo;
  while (passo > 0 && r.k < r.pts.length - 1) {
    const [tx, ty] = r.pts[r.k + 1], dx = tx - r.x, dy = ty - r.y, dist = Math.hypot(dx, dy);
    if (dist <= passo) { r.x = tx; r.y = ty; r.k++; passo -= dist; }
    else { r.x += dx / dist * passo; r.y += dy / dist * passo; passo = 0; }
  }
  r.fase += dt * ROTINA.vel * 4 * ritmo;
  if (r.k < r.pts.length - 1) return;
  if (r.estado === 'voltando') { voltarJa(r); if (r.sentadoPosto) r.sentando = TEMPO_SENTAR; return; }
  if (r.tipo === 'fora') { r.estado = 'fora'; r.espera = ROTINA.almoco; return; }
  r.estado = 'pausa'; r.espera = r.tipo === 'cafe' ? ROTINA.cafe : ROTINA.almoco;
  if (r.assento) r.sentando = TEMPO_SENTAR;
  if (r.assento) r.olha = r.assento.ang;
  else if (r.alvo) r.olha = Math.atan2(r.alvo[0] - r.x, r.alvo[1] - r.y);
}

// de vez em quando dois colegas perto um do outro param para conversar
function puxarPapo(dt) {
  if (Math.random() > dt * ROTINA.chancePapo) return;
  const livres = rotinas.filter(r => (r.estado === 'posto' || r.estado === 'pausa') && r.papo <= 0);
  const pares = [];
  livres.forEach((a, i) => livres.slice(i + 1).forEach(b => { if (Math.hypot(a.x - b.x, a.y - b.y) <= 2.3) pares.push([a, b]); }));
  if (!pares.length) return;
  const [a, b] = sorteia(pares);
  a.papo = b.papo = ROTINA.papo;
  if (!a.assento) a.olha = Math.atan2(b.x - a.x, b.y - a.y);
  if (!b.assento) b.olha = Math.atan2(a.x - b.x, a.y - b.y);   // v2.36: sentado conversa sem girar no assento
  falarRotina(a, sorteia(FALAS_PAPO), 1.6);
  b.falaVida = -0.9;   // o outro responde logo depois
}

function atualizarRotinas(dt) {
  if (!rotinas.length || !estado || !estado.negocio) return;
  const n = estado.negocio, aberto = !!diaAtual && !diaAtual.fechado && emJogo() && n.aberto && !obraAberta;
  const emDia = emJogo() && n.aberto && !obraAberta, virando = emDia && !diaAtual, descanso = emDia && !!diaAtual && diaAtual.fechado;
  if (estado.dia !== diaRotina) { diaRotina = estado.dia; rotinas.forEach((r, i) => Object.assign(r, planoDia(i))); }
  rotinas.forEach(r => {
    r.trabalhando = aberto && n.velocidade > 0 && r.estado === 'posto' && r.papo <= 0;   // v1.48: barrinha de progresso
    if (virando) return;   // v2.67: na virada do dia ninguém volta "voando" para o posto: continua de onde estava
    if (descanso && r.estado !== 'posto' && r.papo <= 0) {   // domingo ou folga: quem estava na rua ou na copa volta andando
      r.fala = null; r.falaVida = 0;
      if (dt <= 0) return;
      if (r.sentando > 0) r.sentando -= dt;
      if (r.estado === 'voltando' || r.levantando > 0) andarRotina(r, dt); else voltarAoPosto(r);
      return;
    }
    if (!aberto) { if (r.estado !== 'posto' || r.papo > 0) voltarJa(r); r.fala = null; return; }   // loja fechada: todo mundo no lugar
    if (dt <= 0) return;
    if (r.sentando > 0) r.sentando -= dt;
    if (r.falaVida > 0) { r.falaVida -= dt; if (r.falaVida <= 0) { r.fala = null; r.falaVida = 0; } }
    else if (r.falaVida < 0) { r.falaVida += dt; if (r.falaVida >= 0) falarRotina(r, sorteia(FALAS_PAPO), 1.6); }
    if (r.papo > 0) {
      r.papo -= dt;
      if (!r.fala && r.falaVida === 0 && Math.random() < dt * 0.5) falarRotina(r, sorteia(FALAS_PAPO), 1.6);
      if (r.papo <= 0 && r.estado === 'posto') r.olha = null;
      if (r.papo > 0) return;
    }
    const p = n.progressoDia;
    if (r.estado === 'posto') {
      if (!r.almocou && p >= r.almocoEm) { r.almocou = true; sairParaPausa(r, 'almoco'); }
      else if (!r.tomouCafe && p >= r.cafeEm) { r.tomouCafe = true; sairParaPausa(r, 'cafe'); }
    } else if (r.estado === 'indo' || r.estado === 'voltando') andarRotina(r, dt);
    else if ((r.espera -= dt) <= 0) voltarAoPosto(r);
  });
  if (aberto && dt > 0) puxarPapo(dt);
}

Iso.set({ rotinas });
