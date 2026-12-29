// Site do jogo: troca de cena na abertura, seletor de negócios e texto do lançamento.
(() => {
  const $$ = s => [...document.querySelectorAll(s)];
  const marca = (botoes, ativo) => botoes.forEach(b => b.setAttribute('aria-pressed', String(b === ativo)));

  const cenas = $$('[data-cena]'), tempos = $$('[data-ver]');
  // imagens e video da cena: a versao menor no celular, e so quando faz falta
  const pequena = matchMedia('(max-width: 860px)').matches;
  const carrega = e => {
    const d = e.dataset;
    if (e.src || !d.src) return;
    if (d.poster) e.poster = pequena ? d.posterM : d.poster;
    e.src = pequena ? d.srcM : d.src;
  };
  const verCena = qual => {
    cenas.forEach(i => { if (i.dataset.cena === qual) carrega(i); i.classList.toggle('visivel', i.dataset.cena === qual); });
    marca(tempos, tempos.find(b => b.dataset.ver === qual)); toca();
  };
  // o video so carrega e roda quando esta na tela, e para quando sai dela
  const video = document.querySelector('video[data-cena]'), pausa = document.getElementById('pausa');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const poupa = !!(navigator.connection && navigator.connection.saveData);   // economia de dados ligada: o video espera o toque
  let naTela = false, parou = calmo || poupa;
  const toca = () => {
    const visivel = video.classList.contains('visivel');
    pausa.hidden = !visivel; pausa.classList.toggle('parado', parou); pausa.setAttribute('aria-label', parou ? 'Rodar o vídeo' : 'Pausar o vídeo');
    if (visivel && naTela && !parou) video.play().catch(e => { if (e.name === 'AbortError') return; parou = true; pausa.classList.add('parado'); pausa.setAttribute('aria-label', 'Rodar o vídeo'); }); else video.pause();
  };
  pausa.addEventListener('click', () => { parou = !parou; toca(); });
  new IntersectionObserver(v => { naTela = v[v.length - 1].isIntersecting; toca(); }, { threshold: .25 }).observe(video);
  let mexeu = false;
  tempos.forEach(b => b.addEventListener('click', () => { mexeu = true; verCena(b.dataset.ver); }));
  // quando a cena aparece, comeca na sala vazia e mostra uma vez em que ela pode se transformar
  const palco = document.querySelector('.cena');
  new IntersectionObserver((vistos, olho) => {
    if (!vistos.some(v => v.isIntersecting)) return;
    olho.disconnect(); cenas.filter(i => i.dataset.cena !== 'noite').forEach(carrega);
  }, { rootMargin: '500px' }).observe(palco);
  if (!calmo) new IntersectionObserver((vistos, olho) => {
    if (!vistos.some(v => v.isIntersecting)) return;
    olho.disconnect(); if (mexeu) return;
    verCena('zero');
    if (!poupa) video.preload = 'auto';
    setTimeout(() => { if (!mexeu) verCena('dia'); }, 2200);
  }, { threshold: .5 }).observe(palco);

  const vitrine = document.getElementById('negocios'), negocios = $$('[data-neg]'), foto = document.getElementById('neg-foto');
  const cena = id => 'img/neg-' + id + '.webp', texto = (id, t) => { document.getElementById(id).textContent = t; };
  const nota = (id, n) => { const e = document.getElementById(id); e.dataset.n = n; e.firstElementChild.textContent = n + ' de 5'; };
  const elenco = document.querySelector('.elenco');
  let pedido = 0;
  negocios.forEach(b => {
    const d = b.dataset, adianta = () => { new Image().src = cena(d.neg); };
    b.addEventListener('pointerenter', adianta); b.addEventListener('focus', adianta);
    b.addEventListener('click', async () => {
      const vez = ++pedido; marca(negocios, b);
      elenco.scrollTo({ left: b.offsetLeft - (elenco.clientWidth - b.offsetWidth) / 2, behavior: calmo ? 'auto' : 'smooth' });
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
