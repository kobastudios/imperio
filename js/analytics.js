// =============================================================
//  ESTATÍSTICAS (v1.40) — Firebase Analytics (Google Analytics 4).
//  v1.42: modelo dos grandes estúdios — ligado por padrão (interesse
//  legítimo, LGPD art. 7º IX), com desligar em Configurações. Liga quando:
//   1. FIREBASE.measurementId está preenchido (config.js),
//   2. o jogador aceitou os Termos na entrada (cfg.termos), e
//   3. não desligou (cfg.estatisticas !== false; quem recusou antes continua desligado).
//  Sem sinais do Google nem anúncios personalizados; nada de nome,
//  email ou texto digitado: só eventos do jogo (ramo, nível, etc.).
//  DAU/MAU/retenção saem prontos no console do Firebase › Analytics.
// =============================================================

const Estatisticas = (() => {
  let carregado = false;
  const configurado = () => !!(typeof FIREBASE !== 'undefined' && FIREBASE.measurementId);
  const TERMOS_VERSAO = 1;
  const termosAceitos = () => (cfg.termos || 0) >= TERMOS_VERSAO;
  // v1.61: cópia de desenvolvimento no computador local não conta como jogador real
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
  // v1.62: aparelho marcado como da equipe (painel do desenvolvedor) não conta nos números
  const equipe = () => { try { return localStorage.getItem('dzi_equipe') === '1'; } catch (e) { return false; } };
  const ligado = () => !local && !equipe() && configurado() && termosAceitos() && cfg.estatisticas !== false;
  function marcarEquipe(sim) {
    try { if (sim) localStorage.setItem('dzi_equipe', '1'); else localStorage.removeItem('dzi_equipe'); } catch (e) {}
    if (sim && carregado) { try { window['ga-disable-' + FIREBASE.measurementId] = true; } catch (e) {} }
  }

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

  // v1.42: tela de Termos e Privacidade na entrada, como nos grandes jogos de celular.
  // Aparece uma vez para todo mundo (e de novo só se TERMOS_VERSAO subir); só fecha em "Aceitar e jogar".
  // As estatísticas ligam junto, salvo para quem já tinha recusado; desligar fica em Configurações.
  function pedirTermos() {
    if (termosAceitos() || document.querySelector('.overlay-estat')) return;
    // v2.05: jogador novo que aceita já começa a jogar (antes caía na tela inicial e precisava achar "Novo jogo")
    const novato = () => naTitulo && !localStorage.getItem(SAVE_KEY) && !/metricas|vitrine|tv=1/.test(location.href);
    const temConta = novato() && typeof googleAtivo === 'function' && googleAtivo() && !logado();
    const el = document.createElement('div');
    el.className = 'overlay overlay-estat';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="card card-estat">
        <div class="card-emoji">🏢</div>
        <h2>Antes de começar</h2>
        <p>Ao jogar, você concorda com os <a href="termos.html" target="_blank" rel="noopener">Termos de Uso</a> e a <a href="politica-privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p>
        <ul class="estat-lista">
          <li>💾 Seu progresso fica guardado no seu aparelho.</li>
          ${configurado() ? `<li>📊 Coletamos <strong>estatísticas anônimas</strong> de uso para melhorar o jogo e corrigir erros. Nada de nome, email ou o que você digita. Dá para desligar em <strong>⚙️ Configurações</strong>.</li>` : ''}
          <li>🎂 O jogo é para maiores de 13 anos.</li>
        </ul>
        <button class="btn btn-primario btn-grande" id="termos-ok">Aceitar e jogar</button>
        ${temConta ? '<button class="btn" id="termos-conta">Aceitar e entrar na conta</button>' : ''}
      </div>`;
    document.body.appendChild(el);
    const aceitar = () => {
      cfg.termos = TERMOS_VERSAO;
      delete cfg.estatPergunta;   // pergunta da v1.41, não é mais usada
      salvarCfg();
      el.remove();
      if (ligado()) { carregar(); evento('termos_aceitos'); }
    };
    $('termos-ok').onclick = () => { aceitar(); if (novato()) novoJogo(); };
    if ($('termos-conta')) $('termos-conta').onclick = () => { aceitar(); if ($('home-google')) $('home-google').click(); };
  }

  // erros de JavaScript viram eventos "exception" (o "crash" do jogo na web)
  let errosEnviados = 0;
  window.addEventListener('error', e => {
    if (errosEnviados >= 5 || !e || !e.message) return;
    errosEnviados++;
    const onde = e.filename ? String(e.filename).split('/').pop() + ':' + (e.lineno || 0) : '';
    evento('exception', { description: `${String(e.message).slice(0, 80)} @${onde}`.slice(0, 100), fatal: false });
  });

  window.addEventListener('load', carregar);
  document.addEventListener('DOMContentLoaded', () => setTimeout(pedirTermos, 150));   // v2.05: antes esperava 1,2 s e aparecia por cima de quem já ia tocar
  return { evento, propriedades, escolher, ligado, configurado, plataforma, equipe, marcarEquipe };
})();
const evento = (nome, params) => Estatisticas.evento(nome, params);
