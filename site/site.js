// Site do jogo: troca de cena na abertura, seletor de negócios e texto do lançamento.
(() => {
  const $$ = s => [...document.querySelectorAll(s)];
  const marca = (botoes, ativo) => botoes.forEach(b => b.setAttribute('aria-pressed', String(b === ativo)));

  const cenas = $$('[data-cena]'), tempos = $$('[data-ver]');
  const verCena = qual => {
    cenas.forEach(i => { if (i.dataset.cena === qual) i.loading = 'eager'; i.classList.toggle('visivel', i.dataset.cena === qual); });
    marca(tempos, tempos.find(b => b.dataset.ver === qual));
  };
  let mexeu = false;
  tempos.forEach(b => b.addEventListener('click', () => { mexeu = true; verCena(b.dataset.ver); }));
  // quando a cena aparece, comeca na sala vazia e mostra uma vez em que ela pode se transformar
  const palco = document.querySelector('.cena');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) new IntersectionObserver((vistos, olho) => {
    if (!vistos.some(v => v.isIntersecting)) return;
    olho.disconnect(); if (mexeu) return;
    verCena('zero');
    const dia = cenas.find(i => i.dataset.cena === 'dia');
    Promise.all([dia.decode().catch(() => {}), new Promise(r => setTimeout(r, 2200))]).then(() => { if (!mexeu) verCena('dia'); });
  }, { threshold: .5 }).observe(palco);

  const negocios = $$('[data-neg]'), foto = document.getElementById('neg-foto');
  negocios.forEach(b => b.addEventListener('click', () => {
    marca(negocios, b);
    foto.src = 'img/neg-' + b.dataset.neg + '.webp';
    document.getElementById('neg-nome').textContent = b.textContent;
    document.getElementById('neg-texto').textContent = b.dataset.texto;
  }));

  // mesmas datas do evento em js/sazonal.js (horário de Brasília)
  const agora = Date.now(), fase = agora < Date.UTC(2027, 1, 25, 21) ? 'antes' : agora < Date.UTC(2027, 2, 15, 3) ? 'festa' : 'depois';
  ['antes', 'festa', 'depois'].forEach(id => { document.getElementById(id).hidden = id !== fase; });
})();
