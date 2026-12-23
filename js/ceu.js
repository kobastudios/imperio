// =============================================================
//  CÉU (v1.80): o fundo atrás da sala acompanha a hora do expediente.
//  0 = abertura (manhã), 1 = fechamento (noite). Fora do expediente: fim de manhã.
// =============================================================

const CEU_PONTOS = [
  // [progresso do dia, cor do alto, cor do horizonte]
  // v1.87: céu de dia bem claro (nada de "sala flutuando no escuro")
  [0.00, '#9dbbe6', '#dbe7f6'],   // v2.44: manhã cedo azulada
  [0.25, '#7fb5e8', '#e3f0f8'],   // manhã
  [0.50, '#72aee8', '#eaf4fb'],   // meio-dia
  [0.70, '#86a6d2', '#f8d39a'],   // tarde dourada
  [0.85, '#5f74ad', '#f2ad80'],   // pôr do sol
  [1.00, '#1f2d4f', '#40568a'],   // noite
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
