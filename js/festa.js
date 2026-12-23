// =============================================================
//  FESTA — chuva de confete para os grandes momentos
//  (novo nível, semana perfeita, inauguração, final do jogo)
// =============================================================

const CORES_CONFETE = ['#ff9f1c', '#2ea8e6', '#2fb36d', '#7b61ff', '#e84a5f', '#ffd166', '#f472b6'];
const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function confete(qtd = 120, duracao = 3200) {
  if (semMovimento()) return;
  if (typeof Iso3D !== 'undefined' && Iso3D.festejar) try { Iso3D.festejar(qtd >= 100 ? 2 : 1); } catch (e) {}   // v2.44: a sala comemora junto
  const cv = document.createElement('canvas');
  cv.className = 'confete';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  // sai de dois "canhões" nos cantos de baixo + um pouco do topo
  const pedacos = Array.from({ length: qtd }, (_, i) => {
    const doTopo = i % 4 === 0, esq = i % 2 === 0;
    const ang = doTopo ? Math.PI / 2 + (Math.random() - 0.5) * 0.8 : (esq ? -Math.PI / 3 : -Math.PI * 2 / 3) + (Math.random() - 0.5) * 0.6;
    const vel = doTopo ? 1 + Math.random() * 2 : 9 + Math.random() * 7;
    return {
      x: doTopo ? Math.random() * W : (esq ? -10 : W + 10), y: doTopo ? -20 - Math.random() * H * 0.3 : H * 0.85,
      vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel,
      w: 6 + Math.random() * 6, h: 3 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
      cor: CORES_CONFETE[i % CORES_CONFETE.length], fase: Math.random() * 6,
    };
  });
  const inicio = performance.now();
  const quadro = agora => {
    const t = agora - inicio;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = t > duracao - 600 ? Math.max(0, (duracao - t) / 600) : 1;
    for (const p of pedacos) {
      p.vy += 0.22; p.vx *= 0.985; p.vy *= 0.985;
      p.x += p.vx + Math.sin((t / 300) + p.fase) * 0.6; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.scale(1, Math.abs(Math.cos(t / 180 + p.fase)));   // "vira" no ar
      ctx.fillStyle = p.cor; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (t < duracao) requestAnimationFrame(quadro); else cv.remove();
  };
  requestAnimationFrame(quadro);
}
