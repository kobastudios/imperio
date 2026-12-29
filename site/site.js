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

  const vitrine = document.getElementById('negocios'), negocios = $$('[data-neg]'), foto = document.getElementById('neg-foto');
  const cena = id => 'img/neg-' + id + '.webp', texto = (id, t) => { document.getElementById(id).textContent = t; };
  const nota = (id, n) => { const e = document.getElementById(id); e.dataset.n = n; e.firstElementChild.textContent = n + ' de 5'; };
  let pedido = 0;
  negocios.forEach(b => {
    const d = b.dataset, adianta = () => { new Image().src = cena(d.neg); };
    b.addEventListener('pointerenter', adianta); b.addEventListener('focus', adianta);
    b.addEventListener('click', async () => {
      const vez = ++pedido; marca(negocios, b);
      const nova = new Image(); nova.src = cena(d.neg); await nova.decode().catch(() => {});
      if (vez !== pedido) return;   // a pessoa ja escolheu outro
      foto.src = nova.src; vitrine.dataset.cor = d.neg;
      texto('neg-nome', d.nome); texto('neg-texto', d.texto); texto('neg-fala', d.fala); texto('neg-venda', d.venda); nota('neg-pot', d.pot); nota('neg-dif', d.dif);
      vitrine.classList.remove('trocou'); void vitrine.offsetWidth; vitrine.classList.add('trocou');
    });
  });

  // mesmas datas do evento em js/sazonal.js (horário de Brasília)
  const agora = Date.now(), fase = agora < Date.UTC(2027, 1, 25, 21) ? 'antes' : agora < Date.UTC(2027, 2, 15, 3) ? 'festa' : 'depois';
  ['antes', 'festa', 'depois'].forEach(id => { document.getElementById(id).hidden = id !== fase; });
})();
