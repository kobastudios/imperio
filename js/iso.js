// =============================================================
//  MOTOR ISOMÉTRICO — desenha a sala comercial em canvas
//  Coordenadas do mundo: x (para a direita/baixo), y (para a
//  esquerda/baixo), z (altura). Tudo em "unidades de piso".
// =============================================================

const Iso2D = (() => {
  let W = 10, D = 8; const H = 3.4, ESP = 0.3;          // largura, profundidade, altura da parede, espessura
  let cv, ctx, dpr = 1, cw = 0, ch = 0, TW = 60, TH = 30, ZH = 35, ox = 0, oxBase = 0, oy = 0, desloc = 0;
  let t = 0, hoverId = null, bbox = null, glow = false;
  let alvos = [];
  const st = {
    conservacao: 5, escuro: 0.5, escuroAlvo: 0.5, marcador: null, nome: '', notificacao: false, interativo: false,
    reparos: {}, corParede: null, piso: null, moveis: [],
    construcao: false, fantasma: null, tileHover: null,
    andantes: [], bolhas: [], funcionarios: [], letreiro: '', cartaz: '', alertas: [], poca: false, mapa: 0, medalhas: 0,
  };
  let ultimoQuadro = 0;
  let cb = {};

  // ---------- utilidades ----------
  const rnd = i => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const P = (x, y, z = 0) => [ox + (x - y) * TW / 2, oy + (x + y) * TH / 2 - z * ZH];
  const L = (y, z) => P(0, y, z);   // parede esquerda (plano x = 0)
  const R = (x, z) => P(x, 0, z);   // parede direita  (plano y = 0)
  const rep = id => !!st.reparos[id];
  const defMovel = id => MOVEIS.find(m => m.id === id);

  function marca(pts) {
    if (!bbox) return;
    for (const [x, y] of pts) {
      if (x < bbox.x0) bbox.x0 = x; if (x > bbox.x1) bbox.x1 = x;
      if (y < bbox.y0) bbox.y0 = y; if (y > bbox.y1) bbox.y1 = y;
    }
  }
  function caminho(pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); }
  function poly(pts, fill, stroke, lw = 1) {
    caminho(pts); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
    marca(pts);
  }
  function linha(pts, cor, lw = 1) {
    caminho(pts); ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    marca(pts);
  }
  function tom(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
    else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  }
  // Caixa isométrica: o bloco básico de todos os objetos
  function box(x, y, z, w, d, h, cor) {
    const k = glow ? 0.2 : 0;
    const s = glow ? '#ffcc33' : 'rgba(45,32,20,.45)', lw = glow ? 2.2 : 1;
    poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], tom(cor, k - 0.32), s, lw);
    poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], tom(cor, k - 0.16), s, lw);
    poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], tom(cor, k), s, lw);
  }
  function elipseChao(x, y, r, fill, z = 0) {
    const [sx, sy] = P(x, y, z);
    ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.5);
    ctx.beginPath(); ctx.arc(0, 0, r * TW * 0.7, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
    ctx.restore();
  }
  function elipseParede(fn, cu, cz, ru, rz, fill) {
    const pts = [];
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; pts.push(fn(cu + Math.cos(a) * ru, cz + Math.sin(a) * rz)); }
    poly(pts, fill);
  }
  function circulo(cx, cy, r, fill, stroke, lw = 1) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    marca([[cx - r, cy - r], [cx + r, cy + r]]);
  }

  // ---------- estrutura da sala ----------
  function desenharBase() {
    box(-ESP, -ESP, -0.45, W + ESP, D + ESP, 0.45, '#8a6e50');
  }

  function janela(x0, x1, z0, z1, limpa) {
    poly([R(x0, z0), R(x1, z0), R(x1, z1), R(x0, z1)], '#6d5236');
    poly([R(x0 + 0.1, z0 + 0.1), R(x1 - 0.1, z0 + 0.1), R(x1 - 0.1, z1 - 0.1), R(x0 + 0.1, z1 - 0.1)], '#cdeaf3');
    if (!limpa) poly([R(x0 + 0.1, z0 + 0.1), R(x1 - 0.1, z0 + 0.1), R(x1 - 0.1, z1 - 0.1), R(x0 + 0.1, z1 - 0.1)], 'rgba(120,105,70,.45)');
    else linha([R(x0 + 0.3, z1 - 0.25), R(x0 + 0.6, z1 - 0.55)], 'rgba(255,255,255,.9)', 2);
    const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
    linha([R(xm, z0 + 0.1), R(xm, z1 - 0.1)], '#6d5236', 3);
    linha([R(x0 + 0.1, zm), R(x1 - 0.1, zm)], '#6d5236', 3);
  }

  function desenharParedes() {
    const cp = st.corParede || { dir: '#b9c7b9', esq: '#97ad9f' };
    // superfícies internas
    poly([R(0, 0), R(W, 0), R(W, H), R(0, H)], cp.dir);
    poly([L(0, 0), L(D, 0), L(D, H), L(0, H)], cp.esq);
    if (!rep('pintura')) {   // papel de parede velho listrado
      for (let x = 0.5; x < W; x += 0.5) linha([R(x, 0.2), R(x, H)], 'rgba(0,0,0,.05)');
      for (let y = 0.5; y < D; y += 0.5) linha([L(y, 0.2), L(y, H)], 'rgba(0,0,0,.05)');
    }
    // rodapés
    poly([R(0, 0), R(W, 0), R(W, 0.2), R(0, 0.2)], rep('pintura') ? '#f7f4ee' : '#6e5a44');
    poly([L(0, 0), L(D, 0), L(D, 0.2), L(0, 0.2)], rep('pintura') ? '#e6e1d7' : '#5e4c39');
    // topo e laterais (o "corte" das paredes)
    poly([P(-ESP, -ESP, H), P(W, -ESP, H), P(W, 0, H), P(0, 0, H)], '#efe6d3', 'rgba(0,0,0,.25)');
    poly([P(-ESP, -ESP, H), P(0, 0, H), P(0, D, H), P(-ESP, D, H)], '#e4dac4', 'rgba(0,0,0,.25)');
    poly([P(W, -ESP, -0.45), P(W, 0, -0.45), P(W, 0, H), P(W, -ESP, H)], '#7d8b80', 'rgba(0,0,0,.25)');
    poly([P(-ESP, D, -0.45), P(0, D, -0.45), P(0, D, H), P(-ESP, D, H)], '#6a7a6f', 'rgba(0,0,0,.25)');

    if (!rep('paredes')) {
      // mofo, manchas, reboco descascado e rachaduras
      elipseParede(L, 0.8, 0.5, 0.8, 0.45, 'rgba(70,85,50,.38)');
      elipseParede(R, 8.1, 2.9, 0.6, 0.35, 'rgba(80,70,40,.33)');
      elipseParede(R, 4.0, 0.45, 0.5, 0.3, 'rgba(70,85,50,.28)');
      poly([R(0.3, 2.45), R(0.9, 2.65), R(1.05, 2.15), R(0.55, 1.95)], '#d9cdb0');
      poly([L(6.2, 2.9), L(6.8, 3.05), L(6.75, 2.5), L(6.3, 2.45)], '#cfc3a6');
      linha([L(0.9, 3.2), L(1.1, 2.8), L(0.85, 2.4), L(1.2, 2.0), L(1.0, 1.6)], 'rgba(40,40,40,.55)', 1.5);
      linha([R(7.6, 0.2), R(7.8, 0.7), R(7.5, 1.1), R(7.7, 1.4)], 'rgba(40,40,40,.55)', 1.5);
      // pôster rasgado
      poly([L(1.8, 1.3), L(2.9, 1.3), L(2.9, 2.25), L(2.6, 2.6), L(1.8, 2.6)], '#e6d3a3');
      poly([L(1.95, 1.75), L(2.75, 1.75), L(2.75, 2.35), L(1.95, 2.35)], 'rgba(200,107,74,.55)');
      linha([L(1.95, 1.55), L(2.75, 1.55)], 'rgba(0,0,0,.3)', 2);
      poly([L(2.6, 2.6), L(2.9, 2.25), L(2.63, 2.3)], '#c4ae7c');
    } else if (rep('pintura')) {
      // quadro novo na parede
      poly([L(1.7, 1.4), L(3.0, 1.4), L(3.0, 2.5), L(1.7, 2.5)], '#2d2a3e');
      poly([L(1.8, 1.5), L(2.9, 1.5), L(2.9, 2.4), L(1.8, 2.4)], '#ffe8b8');
      poly([L(1.8, 1.5), L(2.4, 2.1), L(2.9, 1.5)], '#ff9f1c');
      poly([L(2.2, 1.5), L(2.65, 1.95), L(2.9, 1.7), L(2.9, 1.5)], '#2ea8e6');
      const [sx, sy] = L(2.55, 2.2); circulo(sx, sy, Math.max(3, TW * 0.08), '#e84a5f');
    }

    // janelas
    if (rep('janelas')) janela(1.5, 3.3, 1.4, 2.75, true);
    else {
      poly([R(1.5, 1.4), R(3.3, 1.4), R(3.3, 2.75), R(1.5, 2.75)], '#6d5236');
      poly([R(1.6, 1.5), R(3.2, 1.5), R(3.2, 2.65), R(1.6, 2.65)], '#34434a');
      const tabua = (x0, z0, x1, z1) => poly([R(x0, z0), R(x1, z1), R(x1, z1 + 0.22), R(x0, z0 + 0.22)], '#a37c50', 'rgba(0,0,0,.4)');
      tabua(1.35, 1.6, 3.45, 2.25); tabua(1.35, 2.35, 3.45, 1.7);
    }
    janela(5, 7.2, 1.3, 2.75, rep('janelas'));
    if (W >= 12) janela(9.4, 11.4, 1.3, 2.75, true);       // pontos maiores têm mais janelas
    if (W >= 15) janela(12.6, 14.4, 1.3, 2.75, true);
    if (D >= 9) poly([L(7.2, 1.3), L(8.6, 1.3), L(8.6, 2.75), L(7.2, 2.75)], '#6d5236'),
      poly([L(7.3, 1.4), L(8.5, 1.4), L(8.5, 2.65), L(7.3, 2.65)], '#cdeaf3');
    if (st.mapa > 0) desenharMapa(st.mapa);
    // placas douradas: uma por nível de carreira conquistado
    const passoP = st.medalhas ? Math.min(0.42, (D - 1.0) / st.medalhas) : 0.42, kP = Math.min(1, passoP / 0.42);   // sempre cabem na parede
    for (let i = 0; i < st.medalhas; i++) {
      const y0 = 0.75 + i * passoP;
      poly([L(y0, 2.62), L(y0 + 0.32 * kP, 2.62), L(y0 + 0.32 * kP, 3.05), L(y0, 3.05)], '#6d4c2a', '#4a321b', 1);
      poly([L(y0 + 0.05 * kP, 2.68), L(y0 + 0.27 * kP, 2.68), L(y0 + 0.27 * kP, 2.99), L(y0 + 0.05 * kP, 2.99)], i === 4 ? '#ffd700' : '#e8b84a');
      const [mx, my] = L(y0 + 0.16 * kP, 2.84); circulo(mx, my, Math.max(2, TW * 0.035), '#fff3c4');
    }
    if (!rep('janelas')) {
      linha([R(6.6, 2.4), R(6.85, 2.2), R(6.75, 2.0)], 'rgba(255,255,255,.8)', 1);
      linha([R(6.6, 2.4), R(6.4, 2.55)], 'rgba(255,255,255,.8)', 1);
    }

    // porta (pode ter mudado de lugar na reforma: dp = deslocamento ao longo da parede)
    const dp = (Number.isInteger(st.porta) ? st.porta : 5) - 5;
    poly([L(4.5 + dp, 0), L(5.9 + dp, 0), L(5.9 + dp, 2.45), L(4.5 + dp, 2.45)], '#5b3f27');
    poly([L(4.6 + dp, 0), L(5.8 + dp, 0), L(5.8 + dp, 2.35), L(4.6 + dp, 2.35)], rep('pintura') ? '#a0714a' : '#83603f');
    poly([L(4.75 + dp, 1.3), L(5.65 + dp, 1.3), L(5.65 + dp, 2.15), L(4.75 + dp, 2.15)], null, 'rgba(0,0,0,.25)');
    poly([L(4.75 + dp, 0.2), L(5.65 + dp, 0.2), L(5.65 + dp, 1.1), L(4.75 + dp, 1.1)], null, 'rgba(0,0,0,.25)');
    const [kx, ky] = L(5.68 + dp, 1.15); circulo(kx, ky, Math.max(2, TW * 0.04), '#e0b84a');

    // letreiro com o nome da empresa (melhoria de marketing)
    if (st.letreiro) {
      poly([L(4.25 + dp, 2.58), L(6.15 + dp, 2.58), L(6.15 + dp, 3.2), L(4.25 + dp, 3.2)], '#2b2d42', '#ff9f1c', 2);
      textoNaParede(st.letreiro, L(5.2 + dp, 2.89), 1, -0.5, TW * 0.82, TW * 0.22, '#ffd27a', true);
    }
    // cartaz de campanha no ar
    if (st.cartaz) {
      const b = Math.sin(t * 3) * 0.02;
      poly([R(3.55, 0.95), R(4.85, 0.95), R(4.85, 2.2 + b), R(3.55, 2.2 + b)], '#ff9f1c', '#fff', 2);
      textoNaParede(st.cartaz, R(4.2, 1.8), 1, 0.5, TW, TW * 0.34, '#fff');
      textoNaParede('OFERTA!', R(4.2, 1.2), 1, 0.5, TW * 0.55, TW * 0.15, '#fff');
    }

    // arandelas
    poly([R(4.1, 2.55), R(4.3, 2.55), R(4.3, 2.75), R(4.1, 2.75)], '#555');
    if (rep('eletrica')) poly([L(3.4, 2.55), L(3.6, 2.55), L(3.6, 2.75), L(3.4, 2.75)], '#555');

    // teias de aranha
    if (!rep('faxina')) {
      teia(P(0, 0, H), [P(0, 1.2, H), P(0, 0.8, H - 0.75), P(0, 0, H - 1.2), P(0.8, 0, H - 0.75), P(1.2, 0, H)]);
      teia(P(W, 0, H), [P(W - 1, 0, H), P(W - 0.7, 0, H - 0.6), P(W, 0, H - 0.95)]);
      teia(P(0, D, H), [P(0, D - 1, H), P(0, D - 0.7, H - 0.6), P(0, D, H - 0.95)]);
    }
  }

  // Quadro de cortiça com o mapa da cidade e um alfinete por filial
  function desenharMapa(n) {
    poly([L(1.0, 1.25), L(2.9, 1.25), L(2.9, 2.45), L(1.0, 2.45)], '#8b5e34', '#5b3f27', 2);
    poly([L(1.1, 1.35), L(2.8, 1.35), L(2.8, 2.35), L(1.1, 2.35)], '#e8f1e4');
    linha([L(1.1, 1.8), L(2.8, 1.95)], 'rgba(120,140,160,.6)', 2);
    linha([L(1.9, 1.35), L(2.1, 2.35)], 'rgba(120,140,160,.6)', 2);
    const pinos = [[1.45, 2.05], [2.4, 2.15], [1.6, 1.55], [2.5, 1.6]];
    const cores = ['#e84a5f', '#2ea8e6', '#2fb36d', '#7b61ff'];
    const [cx, cy] = L(2.0, 1.85); circulo(cx, cy, Math.max(3, TW * 0.06), '#ff9f1c', '#fff', 1.5);   // matriz
    pinos.slice(0, n).forEach(([y, z], i) => { const [px, py] = L(y, z); circulo(px, py, Math.max(3, TW * 0.05), cores[i], '#fff', 1.5); });
  }

  // Escreve texto "colado" na parede (inclinado junto com o plano)
  function textoNaParede(texto, [cx, cy], a, b, larguraMax, tamanho, cor, brilho) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(a, b, 0, 1, 0, 0);
    ctx.font = `700 ${tamanho}px Fredoka, "Segoe UI", "Segoe UI Emoji", sans-serif`;
    const w = ctx.measureText(texto).width;
    if (w > larguraMax) ctx.font = `700 ${tamanho * larguraMax / w}px Fredoka, "Segoe UI", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (brilho) { ctx.shadowColor = cor; ctx.shadowBlur = 8; }
    ctx.fillStyle = cor;
    ctx.fillText(texto, 0, 0);
    ctx.restore();
  }

  function teia(c, raios) {
    const cor = 'rgba(255,255,255,.7)';
    raios.forEach(r => linha([c, r], cor, 0.8));
    [0.35, 0.65, 0.95].forEach(f => {
      const pts = raios.map(r => [c[0] + (r[0] - c[0]) * f, c[1] + (r[1] - c[1]) * f]);
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const mx = (pts[i - 1][0] + pts[i][0]) / 2, my = (pts[i - 1][1] + pts[i][1]) / 2;
        ctx.quadraticCurveTo(mx + (c[0] - mx) * 0.18, my + (c[1] - my) * 0.18, pts[i][0], pts[i][1]);
      }
      ctx.strokeStyle = cor; ctx.lineWidth = 0.8; ctx.stroke();
    });
  }

  function desenharChao() {
    const novo = st.piso;
    for (let gx = 0; gx < W; gx++) for (let gy = 0; gy < D; gy++) {
      const tile = [P(gx, gy), P(gx + 1, gy), P(gx + 1, gy + 1), P(gx, gy + 1)];
      if (novo) {
        poly(tile, (gx + gy) % 2 ? novo.a : novo.b, novo.tipo === 'madeira' ? null : 'rgba(0,0,0,.08)');
        if (novo.tipo === 'madeira') {
          linha([P(gx, gy + 0.5), P(gx + 1, gy + 0.5)], 'rgba(90,55,25,.25)');
          linha([P(gx, gy), P(gx + 1, gy)], 'rgba(90,55,25,.3)');
          linha([P(gx + (gy % 2 ? 0.3 : 0.7), gy), P(gx + (gy % 2 ? 0.3 : 0.7), gy + 0.5)], 'rgba(90,55,25,.2)');
        }
      } else {
        let cor = (gx + gy) % 2 ? '#cdb791' : '#c0a982';
        if (rnd(gx * 13 + gy * 7) < 0.3) cor = '#a08a66';
        poly(tile, cor, 'rgba(70,50,30,.2)');
        if (rnd(gx * 5 + gy * 17) < 0.2) linha([P(gx + 0.2, gy + 0.3), P(gx + 0.5, gy + 0.45), P(gx + 0.8, gy + 0.4)], 'rgba(50,35,20,.45)', 1);
      }
    }
    if (!rep('faxina')) {
      for (let i = 0; i < 10; i++) {
        elipseChao(0.6 + rnd(i * 3 + 1) * (W - 1.2), 0.6 + rnd(i * 3 + 2) * (D - 1.2), 0.3 + rnd(i * 3 + 3) * 0.6, 'rgba(90,70,40,.16)');
      }
      for (let i = 0; i < 8; i++) {
        const x = 0.8 + rnd(i * 7 + 40) * (W - 1.6), y = 1.5 + rnd(i * 7 + 41) * (D - 2.2);
        poly([P(x - 0.13, y - 0.08), P(x + 0.1, y - 0.13), P(x + 0.14, y + 0.08), P(x - 0.09, y + 0.13)], '#f2ecdf', 'rgba(0,0,0,.25)');
      }
    }
    // feixe de luz da janela
    poly([R(5.1, 1.4), R(7.1, 1.4), P(7.9, 2.5, 0), P(5.9, 2.5, 0)], `rgba(255,245,205,${rep('janelas') ? 0.24 : 0.15})`);
    if (rep('janelas')) poly([R(1.6, 1.5), R(3.2, 1.5), P(4.0, 2.6, 0), P(2.4, 2.6, 0)], 'rgba(255,245,205,.2)');
  }

  function desenharGrade() {
    for (let gx = 0; gx <= W; gx++) linha([P(gx, 0), P(gx, D)], 'rgba(255,255,255,.45)');
    for (let gy = 0; gy <= D; gy++) linha([P(0, gy), P(W, gy)], 'rgba(255,255,255,.45)');
    // área da porta (precisa ficar livre)
    const pyG = Number.isInteger(st.porta) ? st.porta : 5;
    [[0, pyG - 1], [0, pyG]].forEach(([gx, gy]) => poly([P(gx, gy), P(gx + 1, gy), P(gx + 1, gy + 1), P(gx, gy + 1)], 'rgba(255,159,28,.3)'));
  }

  // ---------- objetos originais da sala ----------
  const OBJETOS = [
    { id: 'caixas', k: 1.8, tralha: true, d() {
      box(0.9, 0.3, 0, 1.0, 0.9, 0.75, '#c79a5b');
      poly([P(1.35, 0.3, 0.751), P(1.47, 0.3, 0.751), P(1.47, 1.2, 0.751), P(1.35, 1.2, 0.751)], '#ead7aa');
      box(1.0, 0.4, 0.75, 0.8, 0.7, 0.55, '#b8894f');
      poly([P(1.34, 0.4, 1.301), P(1.46, 0.4, 1.301), P(1.46, 1.1, 1.301), P(1.34, 1.1, 1.301)], '#ead7aa');
      box(2.0, 0.35, 0, 0.75, 0.75, 0.5, '#cfa569');
    } },
    { id: 'mesa', k: 7.3, fixo: true, d() {
      const c = '#8a6440';
      box(3.45, 2.45, 0, 0.1, 0.1, 0.92, c); box(5.25, 2.45, 0, 0.1, 0.1, 0.92, c);
      box(3.45, 2.5, 0.35, 1.9, 0.05, 0.57, '#76532f');
      box(3.45, 3.25, 0, 0.1, 0.1, 0.92, c); box(5.25, 3.25, 0, 0.1, 0.1, 0.92, c);
      box(3.35, 2.35, 0.92, 2.1, 1.1, 0.1, '#9b7148');
      linha([P(3.6, 3.2, 1.021), P(4.0, 3.3, 1.021)], 'rgba(60,40,20,.5)');
      linha([P(5.0, 2.6, 1.021), P(5.3, 2.75, 1.021)], 'rgba(60,40,20,.5)');
    } },
    { id: 'notebook', k: 7.31, d() {
      box(3.9, 2.82, 1.02, 0.75, 0.48, 0.04, '#c8ced8');
      poly([P(3.97, 2.88, 1.061), P(4.58, 2.88, 1.061), P(4.58, 3.1, 1.061), P(3.97, 3.1, 1.061)], '#98a1ad');
      box(3.9, 2.76, 1.06, 0.75, 0.06, 0.52, '#3b414c');
      const luz = 62 + Math.sin(t * 3) * 6;
      poly([P(3.95, 2.82, 1.1), P(4.6, 2.82, 1.1), P(4.6, 2.82, 1.54), P(3.95, 2.82, 1.54)], `hsl(200,90%,${luz}%)`);
      linha([P(4.02, 2.82, 1.45), P(4.4, 2.82, 1.45)], 'rgba(255,255,255,.7)', 1.5);
      linha([P(4.02, 2.82, 1.36), P(4.5, 2.82, 1.36)], 'rgba(255,255,255,.5)', 1.5);
    } },
    { id: 'celular', k: 7.32, d() {
      box(4.85, 3.0, 1.02, 0.2, 0.34, 0.035, '#1f2228');
      const cor = st.notificacao ? (Math.sin(t * 8) > 0 ? '#7ef0b0' : '#3fa673') : '#2c3440';
      poly([P(4.87, 3.03, 1.056), P(5.03, 3.03, 1.056), P(5.03, 3.31, 1.056), P(4.87, 3.31, 1.056)], cor);
    } },
    { id: 'cadeira', k: 8.3, tralha: true, d() {
      const p = '#4a3b30', c = '#6b5646';
      box(3.92, 3.72, 0, 0.07, 0.07, 0.5, p); box(4.43, 3.72, 0, 0.07, 0.07, 0.5, p); box(3.92, 4.22, 0, 0.07, 0.07, 0.5, p);
      box(3.88, 3.68, 0.5, 0.64, 0.62, 0.07, c);
      box(3.9, 4.22, 0.57, 0.6, 0.08, 0.75, c);
      box(4.7, 4.65, 0, 0.5, 0.07, 0.07, p);
    } },
    { id: 'planta', k: 8.85, tralha: true, d() {
      box(8.0, 0.35, 0, 0.5, 0.5, 0.45, '#b5653a');
      poly([P(8.05, 0.4, 0.451), P(8.45, 0.4, 0.451), P(8.45, 0.8, 0.451), P(8.05, 0.8, 0.451)], '#4b3826');
      const b = P(8.25, 0.6, 0.45), cor = '#7d6b3c';
      const pontas = [P(8.05, 0.5, 1.0), P(8.5, 0.72, 1.05), P(8.42, 0.48, 0.72)];
      linha([b, P(8.2, 0.55, 0.9), pontas[0]], cor, 2);
      linha([b, P(8.32, 0.62, 1.0), pontas[1]], cor, 2);
      linha([b, P(8.28, 0.58, 0.8), pontas[2]], cor, 2);
      pontas.forEach(([x, y]) => circulo(x, y, Math.max(2, TW * 0.05), '#8b7340'));
    } },
    { id: 'voce', k: 9.9, d() {
      const b = Math.sin(t * 2.2) * 0.03, pele = '#f1c27d', camisa = '#e8833a', calca = '#2f3b52';
      elipseChao(6.27, 3.62, 0.35, 'rgba(0,0,0,.18)');
      box(6.1, 3.55, 0, 0.13, 0.13, 0.72, calca); box(6.3, 3.55, 0, 0.13, 0.13, 0.72, calca);
      box(5.94, 3.53, 0.82 + b, 0.1, 0.15, 0.55, camisa);
      box(5.94, 3.53, 0.7 + b, 0.1, 0.15, 0.12, pele);
      box(6.04, 3.48, 0.72 + b, 0.45, 0.26, 0.68, camisa);
      box(6.49, 3.53, 0.82 + b, 0.1, 0.15, 0.55, camisa);
      box(6.49, 3.53, 0.7 + b, 0.1, 0.15, 0.12, pele);
      const [hx, hy] = P(6.265, 3.61, 1.68 + b), r = TW * 0.17;
      circulo(hx, hy, r, pele, 'rgba(45,32,20,.5)', glow ? 2.2 : 1);
      ctx.beginPath(); ctx.arc(hx, hy, r, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fillStyle = '#3d2817'; ctx.fill();
      circulo(hx - r * 0.38, hy + r * 0.15, Math.max(1.2, r * 0.1), '#2a1d12');
      circulo(hx + r * 0.05, hy + r * 0.25, Math.max(1.2, r * 0.1), '#2a1d12');
    } },
    { id: 'lixeira', k: 12, tralha: true, d() {
      box(7.2, 4.4, 0, 0.6, 0.38, 0.38, '#5d6b73');
      poly([P(7.85, 4.75), P(8.1, 4.7), P(8.15, 4.9), P(7.9, 4.95)], '#f2ecdf', 'rgba(0,0,0,.25)');
      const [px, py] = P(8.05, 4.55, 0.08); circulo(px, py, Math.max(2, TW * 0.07), '#f4efe4', 'rgba(0,0,0,.3)');
    } },
  ];

  // ---------- móveis comprados ----------
  // Cada desenho usa coordenadas locais: u = comprimento, v = profundidade (fundo em v = 0).
  // B(u, v, z, lu, lv, h, cor) desenha uma caixa; T(u, v, z) devolve o ponto na tela.
  const DESENHOS = {
    mesa({ B, L }) {
      [[0.1, 0.15], [L - 0.18, 0.15], [0.1, 0.77], [L - 0.18, 0.77]].forEach(([u, v]) => B(u, v, 0, 0.08, 0.08, 0.75, '#5c5f66'));
      B(0.05, 0.1, 0.75, L - 0.1, 0.8, 0.07, '#d9b382');
    },
    cadeira({ B }) {
      B(0.42, 0.42, 0, 0.16, 0.16, 0.35, '#444');
      B(0.25, 0.25, 0.35, 0.5, 0.5, 0.1, '#2e6fd8');
      B(0.25, 0.7, 0.45, 0.5, 0.08, 0.55, '#2e6fd8');
    },
    estacao({ B, T, Q, L }) {
      DESENHOS.mesa({ B, L });
      B(L / 2 - 0.05, 0.25, 0.82, 0.1, 0.08, 0.2, '#333');
      B(L / 2 - 0.42, 0.2, 1.0, 0.84, 0.06, 0.48, '#222');
      Q([[L / 2 - 0.37, 0.26, 1.04], [L / 2 + 0.37, 0.26, 1.04], [L / 2 + 0.37, 0.26, 1.43], [L / 2 - 0.37, 0.26, 1.43]], `hsl(200,85%,${60 + Math.sin(t * 2.5) * 5}%)`);
      Q([[L / 2 - 0.3, 0.5, 0.821], [L / 2 + 0.3, 0.5, 0.821], [L / 2 + 0.3, 0.65, 0.821], [L / 2 - 0.3, 0.65, 0.821]], '#e9ecf1', 'rgba(0,0,0,.3)');
    },
    reuniao({ B, L, D }) {
      B(L / 2 - 0.15, D / 2 - 0.15, 0, 0.3, 0.3, 0.72, '#555');
      B(0.15, 0.15, 0.72, L - 0.3, D - 0.3, 0.08, '#f4f1ea');
      B(0.5, 0.6, 0.8, 0.4, 0.3, 0.03, '#c8ced8');
      B(1.2, 1.1, 0.8, 0.3, 0.4, 0.02, '#ffffff');
    },
    sofa({ B, L }) {
      const c = '#d9534f';
      B(0.05, 0.15, 0, L - 0.1, 0.75, 0.35, c);
      B(0.05, 0.1, 0.35, L - 0.1, 0.22, 0.45, '#c4403c');
      B(0.05, 0.1, 0.35, 0.18, 0.8, 0.22, c);
      B(L - 0.23, 0.1, 0.35, 0.18, 0.8, 0.22, c);
    },
    estanteVelha({ B }) {
      B(0.4, 0.05, 0, 0.08, 0.55, 2.0, '#7b5a3c'); B(1.52, 0.05, 0, 0.08, 0.55, 2.0, '#7b5a3c');
      [0, 0.65, 1.3, 1.94].forEach(z => B(0.48, 0.05, z, 1.04, 0.55, 0.06, '#8d6a48'));
      B(1.28, 0.12, 0.71, 0.12, 0.32, 0.36, '#a23b3b');
    },
    estante({ B }) {
      B(0.1, 0.1, 0, 0.8, 0.35, 1.8, '#c8a27a');
      [0.15, 0.7, 1.25].forEach(z => {
        B(0.16, 0.45, z, 0.28, 0.05, 0.38, '#d94f4f');
        B(0.5, 0.45, z, 0.3, 0.05, 0.3, '#3b7dd8');
      });
    },
    balcao({ B, Q, L }) {
      B(0, 0.2, 0, L, 0.7, 0.95, '#efe8db');
      Q([[0, 0.9, 0.35], [L, 0.9, 0.35], [L, 0.9, 0.5], [0, 0.9, 0.5]], '#ff9f1c');
      B(-0.03, 0.15, 0.95, L + 0.06, 0.8, 0.07, '#6b4f3a');
      B(L - 0.55, 0.3, 1.02, 0.32, 0.26, 0.2, '#333');
    },
    gondola({ B, L }) {
      B(0.05, 0.25, 0, L - 0.1, 0.5, 0.1, '#999');
      B(0.05, 0.25, 0.1, L - 0.1, 0.08, 1.4, '#c3c7cc');
      const cores = ['#e84a5f', '#2ea8e6', '#2fb36d', '#ff9f1c', '#7b61ff'];
      [0.4, 0.85, 1.3].forEach((z, j) => {
        B(0.05, 0.33, z, L - 0.1, 0.42, 0.05, '#e3e5e8');
        for (let i = 0; i < 4; i++) B(0.15 + i * 0.44, 0.42, z + 0.05, 0.26, 0.22, 0.24, cores[(i + j) % 5]);
      });
    },
    mesinha({ B }) {
      B(0.45, 0.45, 0, 0.1, 0.1, 0.7, '#333');
      B(0.2, 0.2, 0.7, 0.6, 0.6, 0.05, '#f2e6d0');
      B(0.44, 0.44, 0.75, 0.12, 0.12, 0.12, '#ffffff');
    },
    cafeteira({ B, Q }) {
      B(0.1, 0.15, 0, 0.8, 0.7, 0.9, '#7a5a43');
      B(0.2, 0.25, 0.9, 0.6, 0.45, 0.6, '#c0c4cc');
      Q([[0.35, 0.7, 1.0], [0.65, 0.7, 1.0], [0.65, 0.7, 1.3], [0.35, 0.7, 1.3]], '#3a3a3a');
      B(0.45, 0.55, 0.9, 0.1, 0.1, 0.1, '#ffffff');
    },
    geladeira({ B, Q }) {
      B(0.1, 0.1, 0, 0.8, 0.75, 1.9, '#e9edf2');
      Q([[0.1, 0.85, 1.25], [0.9, 0.85, 1.25]].concat([[0.9, 0.85, 1.27], [0.1, 0.85, 1.27]]), '#9aa1ad');
      B(0.72, 0.85, 0.7, 0.05, 0.05, 0.45, '#888');
      B(0.72, 0.85, 1.4, 0.05, 0.05, 0.35, '#888');
    },
    treino({ B, T, L }) {
      B(0.1, 0.1, 0, 0.08, 0.08, 1.25, '#333');
      B(L - 0.18, 0.1, 0, 0.08, 0.08, 1.25, '#333');
      linha([T(0, 0.14, 1.12), T(L, 0.14, 1.12)], '#777', 3);
      [T(0.06, 0.14, 1.12), T(L - 0.06, 0.14, 1.12)].forEach(([x, y]) => circulo(x, y, TW * 0.14, '#222', '#555'));
      B(0.35, 0.4, 0, 0.1, 0.3, 0.38, '#333');
      B(L - 0.45, 0.4, 0, 0.1, 0.3, 0.38, '#333');
      B(0.25, 0.35, 0.38, L - 0.5, 0.4, 0.12, '#d62d2d');
    },
    cadeira_salao({ B }) {
      B(0.4, 0.4, 0, 0.2, 0.2, 0.3, '#999');
      B(0.2, 0.12, 0.45, 0.6, 0.12, 0.85, '#222');
      B(0.2, 0.2, 0.3, 0.6, 0.6, 0.15, '#2b2b2b');
      B(0.12, 0.25, 0.45, 0.08, 0.5, 0.2, '#222');
      B(0.8, 0.25, 0.45, 0.08, 0.5, 0.2, '#222');
    },
    lavadora({ B, T, Q }) {
      B(0.1, 0.1, 0, 0.8, 0.8, 1.0, '#f4f6f8');
      Q([[0.1, 0.9, 0.85], [0.9, 0.9, 0.85], [0.9, 0.9, 0.98], [0.1, 0.9, 0.98]], '#cfd6dd');
      const [x, y] = T(0.5, 0.9, 0.45);
      circulo(x, y, TW * 0.2, '#8cc6e6', '#8a9099', 2);
    },
    banheira({ B, Q, L }) {
      [[0.15, 0.15], [L - 0.23, 0.15], [0.15, 0.77], [L - 0.23, 0.77]].forEach(([u, v]) => B(u, v, 0, 0.08, 0.08, 0.5, '#888'));
      B(0.1, 0.1, 0.5, L - 0.2, 0.8, 0.45, '#e8eef2');
      Q([[0.2, 0.2, 0.951], [L - 0.2, 0.2, 0.951], [L - 0.2, 0.8, 0.951], [0.2, 0.8, 0.951]], '#8fd0f2');
      B(L / 2 - 0.03, 0.05, 0.95, 0.06, 0.06, 0.35, '#999');
    },
    bancada({ B, L }) {
      [[0.1, 0.15], [L - 0.18, 0.15], [0.1, 0.77], [L - 0.18, 0.77]].forEach(([u, v]) => B(u, v, 0, 0.08, 0.08, 0.78, '#3d4148'));
      B(0.05, 0.1, 0.78, L - 0.1, 0.8, 0.06, '#9aa3ad');
      B(0.3, 0.3, 0.84, 0.4, 0.25, 0.18, '#e74c3c');
      B(1.2, 0.25, 0.84, 0.15, 0.45, 0.12, '#333');
    },
    podcast({ B, T }) {
      B(0.45, 0.45, 0, 0.1, 0.1, 0.72, '#333');
      B(0.15, 0.15, 0.72, 0.7, 0.7, 0.06, '#2d2a3e');
      [[0.3, 0.35], [0.7, 0.65]].forEach(([u, v]) => {
        linha([T(u, v, 0.78), T(u, v, 1.15)], '#222', 2);
        const [x, y] = T(u, v, 1.2); circulo(x, y, TW * 0.06, '#555', '#222');
      });
    },
    planta({ B, T }) {
      B(0.3, 0.3, 0, 0.4, 0.4, 0.4, '#e07a5f');
      const [x, y] = T(0.5, 0.5, 0.8);
      circulo(x, y, TW * 0.24, '#3fa34d', 'rgba(0,0,0,.25)');
      circulo(x - TW * 0.12, y - TW * 0.08, TW * 0.15, '#57c065');
      circulo(x + TW * 0.1, y - TW * 0.14, TW * 0.13, '#4bb459');
    },
    luminaria({ B, T }) {
      B(0.38, 0.38, 0, 0.24, 0.24, 0.04, '#333');
      linha([T(0.5, 0.5, 0), T(0.5, 0.5, 1.5)], '#333', 2);
      B(0.3, 0.3, 1.45, 0.4, 0.4, 0.32, '#f6e7b5');
    },
    bebedouro({ B }) {
      B(0.25, 0.25, 0, 0.5, 0.5, 1.0, '#dfe5ea');
      B(0.32, 0.32, 1.0, 0.36, 0.36, 0.5, '#8fd3f4');
    },
    tapete({ Q, L, D }) {
      Q([[0.1, 0.1, 0.01], [L - 0.1, 0.1, 0.01], [L - 0.1, D - 0.1, 0.01], [0.1, D - 0.1, 0.01]], glow ? '#e36f6c' : '#c0504d', glow ? '#ffcc33' : 'rgba(0,0,0,.25)');
      Q([[0.3, 0.3, 0.012], [L - 0.3, 0.3, 0.012], [L - 0.3, D - 0.3, 0.012], [0.3, D - 0.3, 0.012]], null, '#f0d9a8');
    },
    puff({ B }) { B(0.22, 0.22, 0, 0.56, 0.56, 0.38, '#f08a3c'); },
    frigobar({ B }) { B(0.18, 0.18, 0, 0.64, 0.62, 0.86, '#e9edf2'); B(0.3, 0.4, 0.86, 0.3, 0.07, 0.2, '#2fb36d'); },
    armario({ B }) { B(0.1, 0.12, 0, 0.8, 0.5, 1.85, '#4f6d8a'); },
    videogame({ B }) { B(0.08, 0.15, 0, 0.84, 0.45, 0.45, '#6b4a2f'); B(0.1, 0.3, 0.6, 0.8, 0.05, 0.5, '#15161a'); },
    pingpong({ B, L }) {
      [[0.15, 0.15], [L - 0.21, 0.15], [0.15, 0.79], [L - 0.21, 0.79]].forEach(([u, v]) => B(u, v, 0, 0.06, 0.06, 0.72, '#2b2d31'));
      B(0.05, 0.08, 0.72, L - 0.1, 0.84, 0.04, '#1f6f4a');
      B(L / 2 - 0.01, 0.06, 0.76, 0.02, 0.88, 0.14, '#f4f4f4');
    },
    kitLive({ B }) {
      B(0.48, 0.48, 0, 0.04, 0.04, 1.45, '#2b2d31');
      B(0.3, 0.46, 1.4, 0.4, 0.06, 0.4, '#fff6e0');
    },
    divisoria({ B, L }) { B(-0.08, -0.08, 0, L + 0.16, 0.16, 2.4, '#b9c7b9'); },
    divisoria_canto({ B, L, D }) { B(-0.08, -0.08, 0, L + 0.16, 0.16, 2.4, '#b9c7b9'); B(-0.08, 0.08, 0, 0.16, D, 2.4, '#b9c7b9'); },
    divisoria_vidro_canto({ B, L, D }) { B(-0.05, -0.05, 0.1, L + 0.1, 0.06, 2.2, '#bfe3f0'); B(-0.05, 0.05, 0.1, 0.06, D, 2.2, '#bfe3f0'); },
    divisoria_porta({ B, L }) {
      B(-0.08, -0.08, 0, 1.08, 0.16, 2.4, '#b9c7b9'); B(L - 1, -0.08, 0, 1.08, 0.16, 2.4, '#b9c7b9');
      B(1, -0.08, 2.08, L - 2, 0.16, 0.32, '#b9c7b9');
    },
    divisoria_vidro({ B, L }) {
      B(0, -0.07, 0, L, 0.14, 0.1, '#3d4047');
      B(0.05, -0.02, 0.1, L - 0.1, 0.04, 2.2, '#bfe3f0');
    },
    mureta({ B, L }) {
      B(0, 0.3, 0, L, 0.4, 0.85, '#b9c7b9');
      B(0.06, 0.34, 0.85, L - 0.12, 0.32, 0.3, '#4bb459');
    },
    trofeu({ B }) {
      B(0.2, 0.2, 0, 0.6, 0.6, 0.8, '#5b3a29');
      B(0.42, 0.42, 0.8, 0.16, 0.16, 0.25, '#e8b730');
      B(0.32, 0.32, 1.05, 0.36, 0.36, 0.25, '#f6cd57');
    },
    neon({ B, L }) {
      B(0.15, 0.4, 0, 0.1, 0.2, 1.0, '#333'); B(L - 0.25, 0.4, 0, 0.1, 0.2, 1.0, '#333');
      B(0.1, 0.45, 1.0, L - 0.2, 0.1, 0.7, '#1d1b2b');
      B(0.2, 0.42, 1.15, L - 0.4, 0.03, 0.4, '#ff7ab8');
    },
    aquarioFundador(p) { this.aquario(p); },
    aquario({ B, L }) {
      B(0.1, 0.15, 0, L - 0.2, 0.7, 0.6, '#2c3e50');
      B(0.12, 0.17, 0.6, L - 0.24, 0.66, 0.6, '#9fd8f0');
      B(0.6, 0.45, 0.85, 0.15, 0.08, 0.1, '#ff8c42');
    },
    placa({ B }) {
      B(0.3, 0.42, 0, 0.4, 0.16, 0.05, '#3e271b');
      B(0.46, 0.46, 0.05, 0.08, 0.08, 0.75, '#5b3a29');
      B(0.18, 0.44, 0.8, 0.64, 0.12, 0.6, '#5b3a29');
      B(0.23, 0.42, 0.85, 0.54, 0.03, 0.5, '#e8b730');
    },
    estatua({ B }) {
      B(0.2, 0.2, 0, 0.6, 0.6, 0.68, '#ece8de');
      B(0.38, 0.4, 0.68, 0.24, 0.2, 0.7, '#f2c14e');
      B(0.42, 0.42, 1.38, 0.16, 0.16, 0.16, '#f6cd57');
      B(0.42, 0.42, 1.54, 0.16, 0.16, 0.16, '#222');
    },
    coroa({ B }) {
      B(0.35, 0.35, 0, 0.3, 0.3, 0.8, '#5b3a29');
      B(0.25, 0.25, 0.8, 0.5, 0.5, 0.12, '#b0213a');
      B(0.33, 0.33, 0.92, 0.34, 0.34, 0.22, '#f2c14e');
    },
  };

  function desenharMovel(tipo, x, y, rot) {
    const def = defMovel(tipo);
    if (!def) return;
    const T = (u, v, z = 0) => rot & 1 ? P(x + v, y + u, z) : P(x + u, y + v, z);
    const B = (u, v, z, lu, lv, h, c) => rot & 1 ? box(x + v, y + u, z, lv, lu, h, c) : box(x + u, y + v, z, lu, lv, h, c);
    const Q = (pts, fill, stroke) => poly(pts.map(p => T(p[0], p[1], p[2] || 0)), fill, stroke);
    // modo simples (sem 3D): móvel sem desenho próprio vira um bloco discreto do tamanho certo
    if (DESENHOS[tipo]) DESENHOS[tipo]({ B, T, Q, L: def.w, D: def.d });
    else B(0.1, 0.1, 0, def.w - 0.2, def.d - 0.2, 0.75, '#9c8a76');
  }

  const tamanho = (def, rot) => rot & 1 ? [def.d, def.w] : [def.w, def.d];

  // ---------- clientes ----------
  function desenharPessoa(a) {
    const x = a.x - 0.2, y = a.y - 0.13;
    const anda = a.estado !== 'atendido', p = anda ? Math.sin(a.fase) * 0.07 : 0;
    elipseChao(a.x, a.y, 0.28, 'rgba(0,0,0,.16)');
    box(x + 0.06, y + 0.07, 0, 0.11, 0.11, 0.58 + p, '#2f3b52');
    box(x + 0.23, y + 0.07, 0, 0.11, 0.11, 0.58 - p, '#2f3b52');
    box(x, y + 0.02, 0.6, 0.4, 0.22, 0.54, a.camisa);
    const [hx, hy] = P(x + 0.2, y + 0.13, 1.34 + (anda ? Math.abs(p) * 0.3 : 0)), r = TW * 0.14;
    circulo(hx, hy, r, a.pele, 'rgba(45,32,20,.5)');
    ctx.beginPath(); ctx.arc(hx, hy, r, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fillStyle = a.cabelo; ctx.fill();
  }

  // ---------- funcionários (avental branco, balançando de leve) ----------
  function desenharFuncionario(f) {
    const bal = Math.sin(t * 2 + f.fase) * 0.025;
    const x = f.x + 0.3, y = f.y + 0.37;
    elipseChao(f.x + 0.5, f.y + 0.5, 0.28, 'rgba(0,0,0,.16)');
    box(x + 0.06, y + 0.07, 0, 0.11, 0.11, 0.58, '#2f3b52');
    box(x + 0.23, y + 0.07, 0, 0.11, 0.11, 0.58, '#2f3b52');
    box(x, y + 0.02, 0.6, 0.4, 0.22, 0.54 + bal, f.camisa);
    box(x + 0.04, y + 0.2, 0.5, 0.32, 0.05, 0.56 + bal, '#fbfbf7');   // avental
    const [hx, hy] = P(x + 0.2, y + 0.13, 1.34 + bal), r = TW * 0.14;
    circulo(hx, hy, r, f.pele, 'rgba(45,32,20,.5)');
    ctx.beginPath(); ctx.arc(hx, hy, r, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath(); ctx.fillStyle = f.cabelo; ctx.fill();
    if (f.triste) {
      ctx.font = `${Math.max(12, TW * 0.22)}px "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('💢', hx + r * 1.3, hy - r * 1.3);
    }
  }

  function desenharBolhas() {
    st.bolhas.forEach(b => {
      const [x, y] = P(b.x, b.y, b.z + b.vida * 0.9);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, b.vida - 0.8) / 0.8);
      ctx.font = `700 ${Math.max(11, TW * 0.21)}px Fredoka, "Segoe UI", sans-serif`;
      const w = ctx.measureText(b.texto).width + 14, h = Math.max(18, TW * 0.33);
      ctx.fillStyle = '#2fb36d';
      ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.texto, x, y + 1);
      ctx.restore();
    });
  }

  // ---------- luz, partículas e marcadores ----------
  function piscar() {
    if (rep('eletrica')) return 1;
    const n = Math.sin(t * 13) * Math.sin(t * 3.7) + Math.sin(t * 1.3);
    return n > -1.25 ? 1 : 0.15;
  }

  function luz(x, y, f, forca) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, TW * 2.4);
    g.addColorStop(0, `rgba(255,220,140,${forca * f})`); g.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g; ctx.fillRect(x - TW * 2.4, y - TW * 2.4, TW * 4.8, TW * 4.8);
    ctx.restore();
    circulo(x, y, Math.max(3, TW * 0.08), f > 0.5 ? '#fff3b0' : '#8a8460', 'rgba(0,0,0,.3)');
  }

  function desenharLuzes() {
    const f = piscar();
    const [lx, ly] = R(4.2, 2.45);
    luz(lx, ly, f, rep('eletrica') ? 0.22 : 0.3);
    if (rep('eletrica')) { const [mx, my] = L(3.5, 2.45); luz(mx, my, 1, 0.22); }

    for (let i = 0; i < 24; i++) {
      const x = 5.4 + rnd(i) * 2 + Math.sin(t * 0.6 + i) * 0.12;
      const y = 0.2 + rnd(i + 50) * 1.8;
      const z = 0.1 + ((rnd(i + 90) * 2.2 + t * 0.07) % 2.2);
      const [px, py] = P(x, y, z);
      ctx.fillStyle = `rgba(255,250,225,${(rep('faxina') ? 0.15 : 0.35) + 0.3 * Math.sin(t * 2 + i)})`;
      ctx.fillRect(px, py, 1.6, 1.6);
    }
  }

  function desenharEtiquetaNome() {
    if (!st.nome) return;
    const [x, y] = P(6.265, 3.61, 2.15 + Math.sin(t * 2.2) * 0.03);
    ctx.font = `700 ${Math.max(11, TW * 0.2)}px Fredoka, "Segoe UI", sans-serif`;
    const w = ctx.measureText(st.nome).width + 14, h = Math.max(18, TW * 0.32);
    ctx.fillStyle = 'rgba(30,30,45,.75)';
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(st.nome, x, y + 1);
  }

  function desenharMarcador() {
    const alvo = alvos.find(a => a.id === st.marcador);
    if (!alvo) return;
    const b = alvo.b, x = (b.x0 + b.x1) / 2, y = b.y0 - 22 - Math.abs(Math.sin(t * 3)) * 9, r = Math.max(13, TW * 0.22);
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath(); ctx.moveTo(x - 6, y + r - 3); ctx.lineTo(x + 6, y + r - 3); ctx.lineTo(x, y + r + 7); ctx.fill();
    circulo(x, y, r, '#ff9f1c', '#fff', 3);
    ctx.fillStyle = '#fff'; ctx.font = `800 ${r * 1.2}px Fredoka, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x, y + 1);
  }

  function desenharFantasma() {
    const f = st.fantasma, tile = st.tileHover;
    if (!f || !tile) return;
    const def = defMovel(f.tipo);
    const [w, d] = tamanho(def, f.rot);
    const tx = tile[0], ty = tile[1];
    const ok = cb.podeColocar ? cb.podeColocar(tx, ty, w, d) : true;
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
      const gx = tx + i, gy = ty + j;
      poly([P(gx, gy, 0.02), P(gx + 1, gy, 0.02), P(gx + 1, gy + 1, 0.02), P(gx, gy + 1, 0.02)],
        ok ? 'rgba(47,179,109,.45)' : 'rgba(232,74,95,.45)', '#fff', 1.5);
    }
    ctx.save(); ctx.globalAlpha = 0.8;
    desenharMovel(f.tipo, tx, ty, f.rot);
    ctx.restore();
  }

  // ---------- loop ----------
  function quadro(ts) {
    t = ts / 1000;
    const dt = Math.min(0.1, (ts - (ultimoQuadro || ts)) / 1000);
    ultimoQuadro = ts;
    if (cb.tick) cb.tick(dt);
    st.escuro += (st.escuroAlvo - st.escuro) * 0.035;
    const alvoDesloc = st.construcao && cw > 1000 ? -Math.min(190, cw * 0.14) : 0;
    desloc += (alvoDesloc - desloc) * 0.12;
    ox = oxBase + desloc;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    desenharBase();
    desenharParedes();
    desenharChao();
    if (st.construcao) desenharGrade();
    if (st.poca) [[1.2, 2.2, 0.55], [2.3, 1.4, 0.4], [1.0, 3.6, 0.35]].forEach(([x, y, r], i) =>
      elipseChao(x, y, r * (1 + Math.sin(t * 1.5 + i) * 0.04), 'rgba(90,170,230,.45)'));

    // lista única de tudo que tem profundidade (objetos da sala + móveis)
    const lista = OBJETOS.filter(o => !(o.tralha && rep('tralhas'))).map(o => ({ ...o, interativo: !o.fixo && !st.construcao }));
    st.moveis.forEach((m, i) => {
      const def = defMovel(m.tipo);
      if (!def) return;
      const [w, d] = tamanho(def, m.rot);
      lista.push({
        id: 'm' + i, k: def.piso ? -10 + m.x + m.y : m.x + m.y + (w + d) / 2,
        interativo: !st.fantasma, d: () => desenharMovel(m.tipo, m.x, m.y, m.rot),
      });
    });
    st.andantes.forEach(a => lista.push({ id: 'cliente', k: a.x + a.y + 0.15, interativo: false, d: () => desenharPessoa(a) }));
    if (!st.construcao) st.funcionarios.forEach((f, i) => lista.push({
      id: 'f' + i, k: f.x + f.y + 1.15, interativo: true, d: () => desenharFuncionario(f),
    }));
    lista.sort((a, b) => a.k - b.k);

    alvos = [];
    lista.forEach(o => {
      if (!o.interativo) { o.d(); return; }
      bbox = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
      glow = st.interativo && hoverId === o.id;
      o.d();
      glow = false;
      alvos.push({ id: o.id, b: bbox });
      bbox = null;
    });

    desenharLuzes();
    if (st.construcao) desenharFantasma();
    desenharEtiquetaNome();
    desenharBolhas();
    st.alertas.forEach((a, i) => {
      const [x, y] = P(a.x, a.y, 2.0 + Math.sin(t * 3 + i) * 0.08), r = Math.max(12, TW * 0.2);
      circulo(x, y, r, '#fff', '#e84a5f', 3);
      ctx.font = `${r * 1.15}px "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(a.icone, x, y + 1);
    });

    if (st.escuro > 0.01) { ctx.fillStyle = `rgba(14,16,32,${st.escuro})`; ctx.fillRect(0, 0, cw, ch); }
    if (st.interativo && !st.construcao) desenharMarcador();
    requestAnimationFrame(quadro);
  }

  function ajustar() {
    const r = cv.parentElement.getBoundingClientRect();
    cw = r.width; ch = r.height; dpr = window.devicePixelRatio || 1;
    cv.width = cw * dpr; cv.height = ch * dpr;
    TW = Math.min(cw * 0.94 / ((W + D) / 2 + 0.4), ch * 0.86 / (H * 0.58 + (W + D) / 4 + 0.6));
    TH = TW / 2; ZH = TW * 0.58;
    const altura = H * ZH + (W + D) * TH / 2 + 0.45 * ZH;
    oxBase = cw / 2 - (W - D) * TW / 4;
    oy = (ch - altura) / 2 + H * ZH + 10;
  }

  function pontoLocal(e) {
    const r = cv.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  function idNoPonto(e) {
    if (!st.interativo || st.fantasma) return null;
    const [x, y] = pontoLocal(e);
    for (let i = alvos.length - 1; i >= 0; i--) {
      const b = alvos[i].b;
      if (x >= b.x0 - 4 && x <= b.x1 + 4 && y >= b.y0 - 4 && y <= b.y1 + 4) return alvos[i].id;
    }
    return null;
  }

  // Converte o mouse em quadrado do piso, já centralizando o móvel no cursor
  function tileNoPonto(e) {
    if (!st.fantasma) return null;
    const [sx, sy] = pontoLocal(e);
    const a = (sx - ox) / (TW / 2), b = (sy - oy) / (TH / 2);
    const fx = (a + b) / 2, fy = (b - a) / 2;
    const [w, d] = tamanho(defMovel(st.fantasma.tipo), st.fantasma.rot);
    return [Math.round(fx - w / 2), Math.round(fy - d / 2)];
  }

  function init(canvas, callbacks) {
    cv = canvas; ctx = cv.getContext('2d'); cb = callbacks || {};
    new ResizeObserver(ajustar).observe(cv.parentElement);
    ajustar();
    cv.addEventListener('mousemove', e => {
      st.tileHover = tileNoPonto(e);
      hoverId = idNoPonto(e);
      cv.style.cursor = st.fantasma ? 'crosshair' : hoverId ? 'pointer' : 'default';
      cb.hover && cb.hover(hoverId, e.clientX, e.clientY);
    });
    cv.addEventListener('mouseleave', () => { hoverId = null; st.tileHover = null; cb.hover && cb.hover(null); });
    cv.addEventListener('click', e => {
      if (st.fantasma) {
        const tile = tileNoPonto(e);
        if (tile && cb.colocar) cb.colocar(tile[0], tile[1]);
        return;
      }
      const id = idNoPonto(e);
      if (id && cb.click) cb.click(id, e.clientX, e.clientY);
    });
    cv.addEventListener('contextmenu', e => {
      if (st.fantasma) { e.preventDefault(); cb.cancelar && cb.cancelar(); }
    });
    requestAnimationFrame(quadro);
  }

  function set(valores) {
    for (const k in valores) {
      if (k === 'escuro') st.escuroAlvo = valores[k];
      else if (k === 'tamanho') {
        const [w, d] = valores[k];
        if (w !== W || d !== D) { W = w; D = d; if (cv) ajustar(); }
      }
      else st[k] = valores[k];
    }
  }

  return { init, set, get W() { return W; }, get D() { return D; } };
})();
