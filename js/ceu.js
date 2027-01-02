// =============================================================
//  CÉU (v1.80; v2.64: céu e cidade desenhados aqui): o fundo atrás da sala acompanha a hora do expediente.
//  0 = abertura (manhã), 1 = fechamento (noite). Fora do expediente: fim de manhã.
//  São cinco pinturas prontas (manhã, dia, tarde, pôr do sol e noite): a hora só muda a transparência de uma
//  sobre a outra e a posição do sol, sem repintar nada (o dia passa em 20 s; repintar pesaria no celular).
// =============================================================

const CEU_PONTOS = [
  // [progresso do dia, alto, horizonte, prédios longe, meio, perto, árvores, nuvens]
  [0.00, '#8db4e6', '#e6edf8', '#c3d3ec', '#a9c0e0', '#8fabd3', '#86b0a6', '#ffffff'],   // manhã cedo azulada
  [0.25, '#63aeea', '#e6f4fb', '#bcd9ef', '#9cc5e6', '#7fb0d8', '#7fbb9c', '#ffffff'],   // manhã
  [0.50, '#56a8ec', '#ecf7fc', '#bfddf2', '#9fcaea', '#80b5de', '#80c096', '#ffffff'],   // meio-dia
  [0.70, '#6f9fd8', '#ffdca6', '#e9c6a8', '#cfa79c', '#a98c9c', '#8f9f7c', '#fff0d8'],   // tarde dourada
  [0.85, '#5868ac', '#ffb088', '#d695a0', '#a8789c', '#7a628f', '#5d6677', '#ffc9b0'],   // pôr do sol
  [1.00, '#17223f', '#46598f', '#35477a', '#293a68', '#1e2c54', '#1b2b48', '#5b6b9c'],   // noite
];
const NOITE_A_PARTIR = 0.8;   // as janelas da cidade acendem

const misturarCor = (a, b, t) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const canal = s => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
  return '#' + ((1 << 24) | (canal(16) << 16) | (canal(8) << 8) | canal(0)).toString(16).slice(1);
};
function corDoCeu(h) {   // [alto, horizonte, longe, meio, perto, árvores, nuvens]
  h = Math.max(0, Math.min(1, h));
  let i = 1;
  while (i < CEU_PONTOS.length - 1 && h > CEU_PONTOS[i][0]) i++;
  const [h0, ...a] = CEU_PONTOS[i - 1], [h1, ...b] = CEU_PONTOS[i], t = (h - h0) / (h1 - h0);
  return a.map((c, k) => misturarCor(c, b[k], t));
}

// ---------- a cidade: três fileiras de prédios, sempre as mesmas (sorteio com semente) ----------
const CIDADE = (() => {
  let s = 20270115;
  const ale = (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
  // medidas em "u" (1 u = altura da tela / 100); x a partir do meio da tela
  const fileira = (larg, alt, vao, janela) => {
    const predios = [];
    for (let x = -190; x < 190;) {
      const w = ale(...larg), centro = 1 - Math.min(1, Math.abs(((x + 400) % 95) - 47) / 47);   // sobe e desce em "bairros"
      const h = ale(...alt) * (0.62 + 0.5 * centro), sorte = Math.floor(ale(0, 7)), topo = sorte === 3 && w > 6.5 ? 1 : sorte, js = [];
      if (janela) {
        const cols = Math.max(2, Math.floor((w - 1.4) / 1.5)), passo = (w - 1.4) / cols;
        for (let y = 1.8; y < h * 0.8; y += 2) for (let c = 0; c < cols; c++) if (ale() > 0.16) js.push([0.7 + passo * (c + 0.22), y, passo * 0.5, 0.95, ale()]);
      }
      predios.push({ x, w, h, topo, js, k: ale(0.3, 0.7), par: predios.length % 2 });
      x += w + (ale() < 0.3 ? ale(...vao) : 0);
    }
    return predios;
  };
  const copas = [];
  for (let x = -190; x < 190; x += ale(2.2, 4.6)) copas.push([x, ale(2.4, 4.4), ale(-0.8, 0.9)]);
  const nuvens = [[-62, 15, 1.1], [-20, 27, 0.7], [18, 12, 0.85], [58, 21, 1.25], [96, 11, 0.8], [-104, 25, 0.9]].map(([x, y, k]) => ({ x, y, k, b: Array.from({ length: 6 }, (_, i) => [(i - 2.5) * 2.9 + ale(-0.4, 0.4), ale(-0.3, 0.5), (4.3 - Math.abs(i - 2.5) * 0.95) * ale(0.9, 1.15)]) }));
  return {
    longe: fileira([3.4, 7], [20, 38], [1, 4], false), meio: fileira([4, 7.5], [13, 27], [1, 5], true), perto: fileira([4.5, 8], [7, 17], [1, 6], true),
    copas, nuvens, estrelas: Array.from({ length: 80 }, () => [ale(), ale(0, 0.62), ale(0.5, 1.5), ale(0.35, 1)]),
  };
})();

function contornoPredio(c, p, x, y, w, h, u) {
  c.rect(x, y - h, w, h);
  const k = p.k;
  if (p.topo === 1) c.rect(x + w * 0.2, y - h - 1.6 * u, w * 0.6, 1.7 * u);                                                  // recuo
  else if (p.topo === 2) { c.rect(x + w * 0.16, y - h - 1.5 * u, w * 0.68, 1.6 * u); c.rect(x + w * 0.34, y - h - 3 * u, w * 0.32, 1.6 * u); c.rect(x + w * 0.49, y - h - 6 * u, 0.28 * u, 3.1 * u); }   // torre com antena
  else if (p.topo === 3) { c.moveTo(x, y - h + 0.1); c.lineTo(x + w, y - h + 0.1); c.lineTo(x + w, y - h - 1.7 * u); c.closePath(); }     // teto inclinado
  else if (p.topo === 4) { const cx = x + w * k; c.rect(cx - 1.1 * u, y - h - 2.4 * u, 2.2 * u, 1.7 * u); c.rect(cx - 0.8 * u, y - h - 0.8 * u, 0.25 * u, 0.9 * u); c.rect(cx + 0.55 * u, y - h - 0.8 * u, 0.25 * u, 0.9 * u); }   // caixa d'água
  else if (p.topo === 5) { c.moveTo(x + w, y - h + 0.1); c.arc(x + w / 2, y - h + 0.1, w / 2, 0, Math.PI, true); }               // topo redondo
}

const alturaSol = (hora, emPe) => 0.3 - Math.sin(Math.min(1, hora * 1.1) * Math.PI) * 0.17 + Math.max(0, hora - 0.62) * 0.8 + (emPe ? 0.13 : 0);
const ladoSol = (hora, emPe) => (emPe ? 0.36 : 0.14) + hora * (emPe ? 0.55 : 0.8);   // no celular começa à direita do botão Objetivos
const brilhoSol = hora => Math.max(0, Math.min(1, (0.93 - hora) / 0.1));
function desenharSol(c, x, y, u, hora) {
  const tarde = Math.max(0, 1 - Math.abs(hora - 0.78) / 0.2), r = u * (30 + tarde * 26), cor = misturarCor('#fff6da', '#ffb463', tarde);
  const b = c.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, cor); b.addColorStop(0.45, cor + '55'); b.addColorStop(1, cor + '00');
  c.globalAlpha = 0.6 + tarde * 0.3; c.fillStyle = b; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
  c.fillStyle = misturarCor('#fffbea', '#ffdf9e', tarde); c.beginPath(); c.arc(x, y, u * 3.3, 0, 7); c.fill();
}

function desenharCeu(c, w, h, hora, semSol = false) {
  const [topo, base, longe, meio, perto, copas, nuvem] = corDoCeu(hora), u = Math.min(h / 100, w / 64), mx = w / 2;   // no celular em pé os prédios encolhem com a largura
  const noite = Math.max(0, Math.min(1, (hora - 0.78) / 0.17));
  let g = c.createLinearGradient(0, 0, 0, h * 0.86);
  g.addColorStop(0, topo); g.addColorStop(0.55, misturarCor(topo, base, 0.55)); g.addColorStop(1, base);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (noite > 0.05) { c.fillStyle = '#fff'; CIDADE.estrelas.forEach(([x, y, r, a]) => { c.globalAlpha = a * noite * (1 - y); c.beginPath(); c.arc(x * w, y * h, r, 0, 7); c.fill(); }); c.globalAlpha = 1; }
  // sol descendo até o horizonte; à noite, a lua
  const luz = (x, y, r, cor, a) => { const b = c.createRadialGradient(x, y, 0, x, y, r); b.addColorStop(0, cor); b.addColorStop(1, cor + '00'); c.globalAlpha = a; c.fillStyle = b; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };
  if (!semSol && brilhoSol(hora) > 0) desenharSol(c, w * ladoSol(hora, w < h * 0.8), h * alturaSol(hora, w < h * 0.8), u, hora);
  const lua = Math.max(0, (noite - 0.4) / 0.6);
  if (lua > 0) {
    const lx = w * 0.8, ly = h * (w < h * 0.8 ? 0.3 : 0.2); luz(lx, ly, u * 17, '#b9cbff', 0.38 * lua);
    c.globalAlpha = lua; c.fillStyle = '#f3f1e2'; c.beginPath(); c.arc(lx, ly, u * 2.7, 0, 7); c.fill();
    c.fillStyle = '#d9d8cc'; [[-0.9, -0.4, 0.55], [0.7, 0.8, 0.7], [0.6, -1, 0.35]].forEach(([a, b, r]) => { c.beginPath(); c.arc(lx + a * u, ly + b * u, r * u, 0, 7); c.fill(); }); c.globalAlpha = 1;
  }
  // nuvens
  CIDADE.nuvens.forEach(n => {
    const larg = Math.max(w, 90 * u) + 40 * u, x = ((n.x * u + mx + 29 * u) % larg + larg) % larg - 20 * u, y = n.y * h / 100 + (w < h * 0.8 ? 0.14 * h : 0), k = n.k * u;
    const f = c.createLinearGradient(0, y - 4 * k, 0, y + 3 * k); f.addColorStop(0, nuvem); f.addColorStop(1, misturarCor(nuvem, base, 0.75));
    c.fillStyle = f; c.globalAlpha = 0.88 - noite * 0.5; c.beginPath();
    n.b.forEach(([bx, by, r], i) => { if (i === 0 || i === 5) return; c.moveTo(x + (bx + r) * k, y + by * k); c.arc(x + bx * k, y + by * k, r * k, 0, 7); });
    c.save(); const cl = new Path2D(); cl.rect(x - 16 * k, y - 8 * k, 32 * k, 9.4 * k); c.clip(cl);
    // v2.72: a base é uma faixa de pontas redondas (o corte reto deixava quinas), com gomos mais claros no alto
    const a0 = x + (n.b[0][0] - n.b[0][2] * 0.55) * k, a1 = x + (n.b[5][0] + n.b[5][2] * 0.55) * k, e = 1.25 * k, yb = y + 1.4 * k - e;
    c.moveTo(a0, yb + e); c.arc(a0, yb, e, Math.PI / 2, Math.PI * 1.5); c.lineTo(a1, yb - e); c.arc(a1, yb, e, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fill();
    c.globalAlpha = 0.42 - noite * 0.3; c.fillStyle = nuvem; c.beginPath();
    n.b.forEach(([bx, by, r], i) => { if (i && i < 5) { const s = r * 0.72; c.moveTo(x + (bx - 0.5 + s) * k, y + (by - r * 0.24) * k); c.arc(x + (bx - 0.5) * k, y + (by - r * 0.24) * k, s * k, 0, 7); } });
    c.fill(); c.restore(); c.globalAlpha = 1;
  });
  // prédios: cada fileira some na neblina embaixo
  [[CIDADE.longe, longe, 0.8], [CIDADE.meio, meio, 0.835], [CIDADE.perto, perto, 0.875]].forEach(([fila, cor, chao], i) => {
    const y = chao * h, vis = fila.filter(p => mx + (p.x + p.w) * u > 0 && mx + p.x * u < w);
    [0, 1].forEach(par => {   // vizinhos em dois tons, para cada prédio aparecer
      const tom = par ? misturarCor(cor, base, 0.22) : cor, f = c.createLinearGradient(0, y - [36, 25, 15][i] * u, 0, y);
      f.addColorStop(0, tom); f.addColorStop(1, misturarCor(cor, base, [0.85, 0.7, 0.55][i]));
      c.fillStyle = f; c.beginPath(); vis.forEach(p => { if (p.par === par) contornoPredio(c, p, mx + p.x * u, y, p.w * u + 0.5, p.h * u, u); }); c.fill();
    });
    c.fillStyle = misturarCor(cor, base, 0.35); c.globalAlpha = (1 - noite) * 0.75; c.beginPath();
    vis.forEach(p => p.js.forEach(([jx, jy, jw, jh]) => c.rect(mx + (p.x + jx) * u, y - (p.h - jy) * u, jw * u, jh * u))); c.fill(); c.globalAlpha = 1;
    if (noite > 0.03) { c.fillStyle = '#ffd98a'; c.globalAlpha = 0.55 + noite * 0.35; c.beginPath(); vis.forEach(p => p.js.forEach(([jx, jy, jw, jh, a]) => { if (a < noite * 0.42) c.rect(mx + (p.x + jx) * u, y - (p.h - jy) * u, jw * u, jh * u); })); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = misturarCor(cor, base, [0.85, 0.7, 0.55][i]); c.fillRect(0, y - 0.5, w, h - y + 1);
  });
  // copas das árvores do parque, na frente
  const ca = c.createLinearGradient(0, 0.86 * h, 0, h); ca.addColorStop(0, copas); ca.addColorStop(1, misturarCor(copas, base, 0.45));
  c.fillStyle = ca; c.beginPath(); c.rect(0, 0.905 * h, w, 0.1 * h);
  CIDADE.copas.forEach(([x, r, dy]) => { const px = mx + x * u; if (px < -r * u || px > w + r * u) return; const py = 0.905 * h + dy * u; c.moveTo(px + r * u, py); c.arc(px, py, r * u, 0, 7); });
  c.fill();
}

let ceuUltimo = -1, ceuCaixa = null, ceuSol = null, ceuTempo = 0;
const ceuTelas = CEU_PONTOS.filter(p => p[0] !== 0.5).map(p => ({ h: p[0], cv: null, pronta: false }));   // manhã e meio-dia são quase iguais: uma só
function pintarTela(q) {
  if (q.pronta) return;
  const esc = Math.min(1.25, window.devicePixelRatio || 1);
  q.cv.width = Math.max(1, Math.round(innerWidth * esc)); q.cv.height = Math.max(1, Math.round(innerHeight * esc));
  desenharCeu(q.cv.getContext('2d', { alpha: false }), q.cv.width, q.cv.height, q.h, true);
  q.pronta = true;
}
function mostrarCeu() {
  const h = ceuUltimo < 0 ? 0.35 : ceuUltimo, emPe = innerWidth < innerHeight * 0.8;
  let i = 0;
  while (i < ceuTelas.length - 2 && h > ceuTelas[i + 1].h) i++;
  const k = Math.max(0, Math.min(1, (h - ceuTelas[i].h) / (ceuTelas[i + 1].h - ceuTelas[i].h)));
  ceuTelas.forEach((q, n) => {
    const vis = n === i && k < 1 || n === i + 1 && k > 0;
    if (vis) pintarTela(q);
    q.cv.style.display = vis ? '' : 'none';
    q.cv.style.opacity = n === i + 1 ? k : 1;
  });
  ceuSol.style.opacity = brilhoSol(h);
  ceuSol.style.transform = `translate(${(innerWidth * ladoSol(h, emPe)).toFixed(1)}px, ${(innerHeight * alturaSol(h, emPe)).toFixed(1)}px)`;
}
function montarCeu() {
  ceuCaixa = document.createElement('div'); ceuCaixa.id = 'ceu'; ceuCaixa.setAttribute('aria-hidden', 'true');
  ceuTelas.forEach(q => { q.cv = document.createElement('canvas'); ceuCaixa.append(q.cv); });
  ceuSol = document.createElement('i'); ceuCaixa.append(ceuSol);
  document.body.prepend(ceuCaixa);
  mostrarCeu();
  // as outras horas são pintadas com calma, uma de cada vez, depois que o jogo abriu
  const resto = () => { const q = ceuTelas.find(t => !t.pronta); if (q) { pintarTela(q); ceuTempo = setTimeout(resto, 700); } };
  ceuTempo = setTimeout(resto, 4000);
  addEventListener('resize', () => {
    clearTimeout(ceuTempo);
    ceuTempo = setTimeout(() => { ceuTelas.forEach(q => { q.pronta = false; }); mostrarCeu(); ceuTempo = setTimeout(resto, 1500); }, 150);
  });
}
function atualizarCeu(h) {
  if (h == null || !Number.isFinite(h) || Math.abs(h - ceuUltimo) < 0.004) return;
  ceuUltimo = Math.max(0, Math.min(1, h));
  document.body.classList.toggle('noite', ceuUltimo >= NOITE_A_PARTIR);
  mostrarCeu();
}
montarCeu();
