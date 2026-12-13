// =============================================================
//  ESTATÍSTICAS (v1.40) — Firebase Analytics (Google Analytics 4).
//  Só liga quando:
//   1. FIREBASE.measurementId está preenchido (config.js), e
//   2. o jogador respondeu "pode" no aviso (cfg.estatisticas === true).
//  Sem sinais do Google nem anúncios personalizados; nada de nome,
//  email ou texto digitado: só eventos do jogo (ramo, nível, etc.).
//  DAU/MAU/retenção saem prontos no console do Firebase › Analytics.
// =============================================================

const Estatisticas = (() => {
  let carregado = false;
  const configurado = () => !!(typeof FIREBASE !== 'undefined' && FIREBASE.measurementId);
  const ligado = () => configurado() && cfg.estatisticas === true;

  // de onde o jogo está rodando: app da Play Store (TWA), app instalado (PWA) ou navegador
  const plataforma = (() => {
    try {
      if (document.referrer.startsWith('android-app://')) sessionStorage.setItem('dzi_plataforma', 'play');
      const salvo = sessionStorage.getItem('dzi_plataforma');
      if (salvo) return salvo;
    } catch (e) {}
    return matchMedia('(display-mode: standalone)').matches || navigator.standalone ? 'app' : 'web';
  })();

  function carregar() {
    if (carregado || !ligado()) return;
    carregado = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('config', FIREBASE.measurementId, {
      app_version: VERSAO_APP,
      page_location: location.origin + location.pathname,   // nunca manda ?oobCode= nem #id_token= do login
      page_referrer: '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    gtag('set', 'user_properties', { plataforma, versao: VERSAO_APP });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(FIREBASE.measurementId)}`;
    document.head.appendChild(s);
  }

  // evento('nome', { parametro: valor }) — ignora em silêncio se estiver desligado
  function evento(nome, params = {}) {
    if (!ligado()) return;
    carregar();
    try { gtag('event', nome, { ...params, plataforma }); } catch (e) {}
  }
  function propriedades(p) {
    if (!ligado()) return;
    carregar();
    try { gtag('set', 'user_properties', p); } catch (e) {}
  }
  function escolher(sim) {
    cfg.estatisticas = !!sim; salvarCfg();
    if (sim) { carregar(); evento('estatisticas_ligadas'); }
    else if (carregado) {   // desligou no meio: para de mandar já (o script some ao reabrir o jogo)
      try { window['ga-disable-' + FIREBASE.measurementId] = true; } catch (e) {}
    }
  }

  // v1.41: janela na entrada do jogo que só fecha com uma resposta (não fecha no fundo nem no Esc).
  // Aparece uma vez para todo mundo — novos e quem já jogava, inclusive quem tinha dito "Não" no aviso antigo.
  // Recusar continua possível ("Agora não"): o consentimento precisa ser livre (LGPD).
  const PERGUNTA_VERSAO = 2;
  function perguntar() {
    if (!configurado() || document.querySelector('.overlay-estat')) return;
    if ((cfg.estatPergunta || 0) >= PERGUNTA_VERSAO) return;
    if (cfg.estatisticas === true) { cfg.estatPergunta = PERGUNTA_VERSAO; salvarCfg(); return; }   // já ajuda: nada a perguntar
    const el = document.createElement('div');
    el.className = 'overlay overlay-estat';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="card card-estat">
        <div class="card-emoji">📊</div>
        <h2>Ajude a melhorar o jogo</h2>
        <p>Podemos receber <strong>estatísticas anônimas</strong> de como você joga, como o ramo escolhido, até que nível chegou e se algo deu erro?</p>
        <p class="estat-letra">Nada de nome, email ou o que você digita. Você pode mudar isso quando quiser em Configurações. <a href="politica-privacidade.html#estatisticas" target="_blank" rel="noopener">Saiba mais</a></p>
        <button class="btn btn-primario btn-grande" data-estat="1">👍 Pode, quero ajudar</button>
        <button class="btn-link estat-nao" data-estat="0">Agora não</button>
      </div>`;
    document.body.appendChild(el);
    el.querySelectorAll('[data-estat]').forEach(b => b.onclick = () => {
      cfg.estatPergunta = PERGUNTA_VERSAO;
      escolher(b.dataset.estat === '1');
      el.remove();
    });
  }

  // erros de JavaScript viram eventos "exception" (o "crash" do jogo na web)
  let errosEnviados = 0;
  window.addEventListener('error', e => {
    if (errosEnviados >= 5 || !e || !e.message) return;
    errosEnviados++;
    const onde = e.filename ? String(e.filename).split('/').pop() + ':' + (e.lineno || 0) : '';
    evento('exception', { description: `${String(e.message).slice(0, 80)} @${onde}`.slice(0, 100), fatal: false });
  });

  window.addEventListener('load', () => { carregar(); setTimeout(perguntar, 1200); });
  return { evento, propriedades, escolher, ligado, configurado, plataforma };
})();
const evento = (nome, params) => Estatisticas.evento(nome, params);
