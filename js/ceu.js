// =============================================================
//  CÉU (v1.80): o fundo atrás da sala acompanha a hora do expediente.
//  0 = abertura (manhã), 1 = fechamento (noite). Fora do expediente: fim de manhã.
// =============================================================

const CEU_PONTOS = [
  // [progresso do dia, cor do alto, cor do horizonte]
  [0.00, '#3b5b8a', '#e3b27a'],   // amanhecer
  [0.25, '#4d7cb2', '#a9c6df'],   // manhã
  [0.50, '#4a76aa', '#bcd2e3'],   // meio-dia
  [0.70, '#3e5f92', '#e0b37c'],   // tarde dourada
  [0.85, '#2a3f6b', '#d9805a'],   // pôr do sol
  [1.00, '#0f1930', '#2a3f6b'],   // noite
];
const NOITE_A_PARTIR = 0.8;   // as janelas da cidade acendem

const misturarCor = (a, b, t) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const canal = s => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
  return '#' + ((1 << 24) | (canal(16) << 16) | (canal(8) << 8) | canal(0)).toString(16).slice(1);
};
function corDoCeu(h) {
  h = Math.max(0, Math.min(1, h));
  for (let i = 1; i < CEU_PONTOS.length; i++) {
    const [h1, topo1, base1] = CEU_PONTOS[i];
    if (h <= h1) {
      const [h0, topo0, base0] = CEU_PONTOS[i - 1], t = (h - h0) / (h1 - h0);
      return [misturarCor(topo0, topo1, t), misturarCor(base0, base1, t)];
    }
  }
  const u = CEU_PONTOS[CEU_PONTOS.length - 1];
  return [u[1], u[2]];
}

let ceuUltimo = -1;
function atualizarCeu(h) {
  if (h == null || !Number.isFinite(h) || Math.abs(h - ceuUltimo) < 0.004) return;   // só repinta quando muda de verdade
  ceuUltimo = h;
  const [topo, base] = corDoCeu(h), s = document.body.style;
  s.setProperty('--ceu-topo', topo);
  s.setProperty('--ceu-base', base);
  document.body.classList.toggle('noite', h >= NOITE_A_PARTIR);
}
