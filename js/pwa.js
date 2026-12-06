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

  let registro = null;
  // troca para a versão que já foi baixada (a página recarrega sozinha no controllerchange)
  const aplicar = sw => { if (!sw) return; if (emJogo()) salvar(); sw.postMessage('atualizar'); };
  const temAtualizacao = () => !!(registro && registro.waiting && navigator.serviceWorker.controller);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        registro = reg;
        // versão nova baixada e esperando: oferece atualizar
        const avisar = sw => {
          if (!navigator.serviceWorker.controller) return;   // primeira instalação: nada a atualizar
          if (naTitulo && ui.overlay.querySelector('.card-home')) telaTitulo();   // mostra o botão na home
          if (document.querySelector('.toast-fixo')) return;
          const t = toast('Versão nova do jogo disponível! Toque aqui para atualizar.', '⬆️', true);
          t.style.pointerEvents = 'auto'; t.style.cursor = 'pointer';
          t.onclick = () => { t.textContent = '⬆️ Atualizando...'; aplicar(sw); };
        };
        if (reg.waiting) avisar(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const sw = reg.installing;
          sw && sw.addEventListener('statechange', () => { if (sw.state === 'installed') avisar(sw); });
        });
      }).catch(() => {});
      let recarregando = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recarregando) { recarregando = true; location.reload(); } });
    });
  }

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    pedidoInstalar = e;
    if (naTitulo) telaTitulo();   // mostra o botão na home
  });
  window.addEventListener('appinstalled', () => {
    pedidoInstalar = null;
    toast('Jogo instalado! Agora ele abre direto da tela inicial.', '📲');
    if (naTitulo) telaTitulo();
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
      try { await registro.update(); } catch (e) { return 'offline'; }
      const sw = registro.installing;
      if (sw) await new Promise(ok => {   // espera terminar de baixar (até 20 s)
        const fim = () => ['installed', 'redundant', 'activated'].includes(sw.state) && ok();
        sw.addEventListener('statechange', fim); setTimeout(ok, 20000); fim();
      });
      return temAtualizacao() ? 'nova' : 'atual';
    },
    podeInstalar: () => !instalado() && (!!pedidoInstalar || ehIOS),
    async instalar() {
      if (pedidoInstalar) {
        pedidoInstalar.prompt();
        await pedidoInstalar.userChoice.catch(() => null);
        pedidoInstalar = null;
        if (naTitulo) telaTitulo();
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
