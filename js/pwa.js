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
    // v2.67: convite na hora em que a pessoa deixa algo combinado para amanhã. No máximo 3 vezes, com 3 dias de intervalo.
    convidar(motivo) {
      const c = cfg.conviteApp && typeof cfg.conviteApp === 'object' ? cfg.conviteApp : { n: 0, quando: 0 };
      if (!this.podeInstalar() || c.n >= 3 || Date.now() - c.quando < 3 * 864e5) return false;
      cfg.conviteApp = { n: c.n + 1, quando: Date.now() }; salvarCfg();
      evento('app_convite', { vez: c.n + 1 });
      abrirOverlay(`
        <div class="card card-instalar">
          <div class="card-emoji">📲</div>
          <h2>Combinado para amanhã!</h2>
          <p>${esc(motivo)}</p>
          <p class="sub-card">Coloque o jogo na tela inicial do celular ou do computador: fica fácil de achar e abre até sem internet.</p>
          <div class="acoes coluna"><button class="btn btn-primario" id="cv-sim">Colocar na tela inicial</button><button class="btn" id="cv-nao">Agora não</button></div>
        </div>`, '');
      $('cv-nao').onclick = fecharOverlay;
      $('cv-sim').onclick = () => { evento('app_convite_sim'); fecharOverlay(); Pwa.instalar(); };
      return true;
    },
    podeInstalar: () => !instalado() && !(typeof NO_APP_PLAY !== 'undefined' && NO_APP_PLAY) && (!!pedidoInstalar || ehIOS),   // v2.43: no app da Play nunca
    async instalar() {
      if (pedidoInstalar) {
        try { await pedidoInstalar.prompt(); } catch (e) { return; }   // v2.70: o navegador só aceita logo depois de um toque
        await pedidoInstalar.userChoice.catch(() => null);
        pedidoInstalar = null;
        if (naTitulo && document.querySelector('.card-home')) telaTitulo();
        return;
      }
      if (ehIOS) {
        const voltar = naTitulo ? telaTitulo : fecharOverlay, temJogo = temJogoSalvo(), naNuvem = nuvemAtiva() && !nv.indisponivel;
        abrirOverlay(`
        <div class="card card-instalar">
          <div class="card-emoji">📲</div>
          <h2>Instalar no iPhone / iPad</h2>
          <p>No Safari, toque em <strong>Compartilhar</strong> (o quadrado com uma seta para cima) e depois em <strong>Adicionar à Tela de Início</strong>.</p>
          ${!temJogo ? '' : naNuvem ? '<div class="aviso aviso-info">No iPhone, o app abre sem o seu jogo. Entre nele com a mesma conta, e o progresso aparece.</div>'
            : '<div class="aviso aviso-info">No iPhone, o app abre sem o seu jogo. <strong>Copie o código antes</strong> e, no app, cole em Configurações › Backup.</div>'}
          <div class="acoes coluna">${temJogo && !naNuvem ? '<button class="btn btn-primario" id="ios-copiar">Copiar o código do meu jogo</button>' : ''}
            <button class="btn ${temJogo && !naNuvem ? '' : 'btn-primario'}" id="ios-ok">Entendi</button></div>
        </div>`, '');
        $('ios-ok').onclick = voltar;
        if ($('ios-copiar')) $('ios-copiar').onclick = async () => {
          if (emJogo() && !naTitulo) salvar();
          try { await navigator.clipboard.writeText(codificarSave(localStorage.getItem(SAVE_KEY))); $('ios-copiar').textContent = 'Código copiado'; som('moeda'); }
          catch (e) { abrirBackup(naTitulo); }   // sem permissão para copiar: mostra o código na tela
        };
      }
    },
  };
})();
