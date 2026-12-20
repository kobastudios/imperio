// v2.05: barra da tela de carregamento. Antes a tela ficava vazia até todos os arquivos chegarem.
(() => {
  const el = document.getElementById('carregando'); if (!el) return;
  const barra = el.querySelector('i'), total = +el.dataset.total || 70;
  const anda = setInterval(() => {
    const n = performance.getEntriesByType('resource').filter(r => /\.js(\?|$)/.test(r.name)).length;
    barra.style.width = Math.min(96, 6 + n / total * 90) + '%';
  }, 120);
  const demora = setTimeout(() => { el.querySelector('small').textContent = 'A internet está lenta. Só mais um pouco...'; }, 12000);
  document.addEventListener('DOMContentLoaded', () => { clearInterval(anda); clearTimeout(demora); el.remove(); });
})();
