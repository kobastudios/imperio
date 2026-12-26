// =============================================================
//  APP INSTALÁVEL — registra o service worker (offline), mostra
//  o botão "Instalar app" e avisa quando há versão nova
// =============================================================

const Pwa = (() => {
  let pedidoInstalar = null;
  const instalado = () => window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // pede ao navegador para não apagar o save quando faltar espaço
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  let registro = null, pediuAtualizar = false;
  // troca para a versão que já foi baixada (só sobra "esperando" em casos raros; o normal é ativar sozinha)
  const aplicar = sw => { if (!sw) return; pediuAtualizar = true; if (emJogo()) salvar(); sw.postMessage('atualizar'); };
  const temAtualizacao = () => !!(registro && registro.waiting && navigator.serviceWorker.controller);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const jaTinhaVersao = !!navigator.serviceWorker.controller;   // false na primeira visita
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        registro = reg;
        if (reg.waiting) aplicar(reg.waiting);   // versão nova parada esperando: entra agora
        // app que fica dias aberto em segundo plano: confere versão nova ao voltar para ele
        document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      }).catch(() => {});
      // a versão nova assumiu: na tela inicial recarrega direto; no meio da partida salva e pergunta
      let recarregando = false;
      const recarregar = () => { if (!recarregando) { recarregando = true; location.reload(); } };
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!jaTinhaVersao && !pediuAtualizar) return;   // primeira instalação: nada mudou na tela
        if (pediuAtualizar || naTitulo) return recarregar();   // v2.50: na história e na criação do personagem não recarrega (voltava ao começo)
        salvar();
        if (document.querySelector('.toast-fixo')) return;
        const t = toast('Versão nova instalada! Toque aqui para recarregar (seu progresso está salvo).', '⬆️', true);
        t.style.pointerEvents = 'auto'; t.style.cursor = 'pointer';
        t.onclick = () => { t.textContent = '⬆️ Recarregando...'; salvar(); recarregar(); };
      });
    });
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    pedidoInstalar = e;
    if (naTitulo && document.querySelector('.card-home')) telaTitulo();   // mostra o botão na home
  });
  window.addEventListener('appinstalled', () => {
    pedidoInstalar = null;
    toast('Jogo instalado! Agora ele abre direto da tela inicial.', '📲');
    if (naTitulo && document.querySelector('.card-home')) telaTitulo();
  });

  return {
    instalado,
    temAtualizacao,
    atualizarAgora: () => aplicar(registro && registro.waiting),
    // pergunta ao servidor se há versão nova: 'nova' | 'atual' | 'offline' | 'indisponivel'
    async procurarAtualizacao() {
      if (!registro) return 'indisponivel';
      if (temAtualizacao()) return 'nova';
      if (!navigator.onLine) return 'offline';
      pediuAtualizar = true;   // se achar versão nova, ela entra e o jogo recarrega sozinho
      if (emJogo()) salvar();
      try { await registro.update(); } catch (e) { pediuAtualizar = false; return 'offline'; }
      if (registro.installing || registro.waiting) return 'nova';
      pediuAtualizar = false;
      return 'atual';
    },
    podeInstalar: () => !instalado() && !(typeof NO_APP_PLAY !== 'undefined' && NO_APP_PLAY) && (!!pedidoInstalar || ehIOS),   // v2.43: no app da Play nunca
    async instalar() {
      if (pedidoInstalar) {
        pedidoInstalar.prompt();
        await pedidoInstalar.userChoice.catch(() => null);
        pedidoInstalar = null;
        if (naTitulo && document.querySelector('.card-home')) telaTitulo();
        return;
      }
      if (ehIOS) abrirOverlay(`
        <div class="card">
          <div class="card-emoji">📲</div>
          <h2>Instalar no iPhone / iPad</h2>
          <p>No Safari, toque em <strong>Compartilhar</strong> (o quadrado com a seta ⬆️) e depois em <strong>Adicionar à Tela de Início</strong>.</p>
          <div class="acoes"><button class="btn btn-primario" id="ios-ok">Entendi</button></div>
        </div>`, '');
      const ok = $('ios-ok'); if (ok) ok.onclick = telaTitulo;
    },
  };
})();
