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
  // v2.62: endereços como teste.localhost também são cópias locais (os testes automáticos estavam entrando na conta)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.hostname.endsWith('.localhost') || location.protocol === 'file:';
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

  // v2.69: por onde a pessoa chegou (?de=instagram no link, convite de amigo ou o site que trouxe). Só o nome da rede sai
  // daqui, nunca o endereço da página anterior. A primeira origem fica guardada até o Google contar a primeira visita.
  const REDES = { instagram: 'social', tiktok: 'social', youtube: 'social', facebook: 'social', linkedin: 'social', x: 'social', whatsapp: 'social', google: 'busca', site: 'site', amigo: 'convite', convite: 'convite' };
  const DE = 'dzi_origem';
  const origemAgora = (() => {
    try {
      const p = new URLSearchParams(location.search), de = (p.get('de') || '').toLowerCase();
      if (p.has('de')) { p.delete('de'); history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash); }   // não fica no endereço: quem copiar o link não leva a origem junto
      if (Object.hasOwn(REDES, de)) return de;
      if (p.has('amigo')) return 'amigo';
      const r = document.referrer ? new URL(document.referrer) : null; if (!r) return '';
      if (r.origin === location.origin) return r.pathname.includes('/site/') ? 'site' : '';
      if (/^accounts\.google\./.test(r.hostname)) return '';   // volta do login, não é busca
      const h = [[/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)facebook\.com$/, 'facebook'], [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'linkedin'], [/^t\.co$|(^|\.)(twitter|x)\.com$/, 'x'], [/(^|\.)whatsapp\.com$/, 'whatsapp'], [/(^|\.)google\.[a-z.]+$/, 'google']].find(([re]) => re.test(r.hostname));
      return h ? h[1] : '';
    } catch (e) { return ''; }
  })();
  const aparelhoNovo = !termosAceitos() && !(() => { try { return localStorage.getItem('dzi_contador'); } catch (e) { return null; } })();
  if (origemAgora && aparelhoNovo) { try { if (!localStorage.getItem(DE)) localStorage.setItem(DE, origemAgora); } catch (e) {} }
  function campanha() {   // a origem guardada vale na primeira visita contada; depois, só a de cada abertura
    let o = origemAgora;
    try { const g = localStorage.getItem(DE); if (g) { o = g; localStorage.removeItem(DE); } } catch (e) {}
    return Object.hasOwn(REDES, o) ? { campaign_source: o, campaign_medium: REDES[o] } : {};
  }

  function carregar() {
    if (carregado || !ligado()) return;
    carregado = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    gtag('set', 'user_properties', { plataforma, versao: VERSAO_APP });   // v2.69: antes do config, senão a primeira visita chega sem versão nem plataforma
    gtag('config', FIREBASE.measurementId, {
      plataforma, ...campanha(),
      app_version: VERSAO_APP,
      page_location: location.origin + location.pathname,   // nunca manda ?oobCode= nem #id_token= do login
      page_referrer: '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const s = document.createElement('script');
    s.async = true;
    s.onerror = () => contarUmaVezNoDia('bloq', ['bloqueado']);   // bloqueador de anúncios/rastreamento barrou o Analytics
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(FIREBASE.measurementId)}`;
    document.head.appendChild(s);
  }

  // ---------- v2.15: contador próprio (Firestore), independente do Google Analytics ----------
  // Só soma +1 em totais do dia (coleção "contagem", um documento por data). Não manda nenhum
  // identificador, nome, email ou texto: o servidor não tem como saber quem foi. Serve para ver
  // quantos aparelhos o Analytics deixa de ver (bloqueadores) e quantos fecham na tela dos Termos.
  // Respeita quem desligou as estatísticas; aparelhos da equipe e cópias locais não contam.
  const CONT = 'dzi_contador';
  const diaBR = () => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()).replace(/-/g, ''); } catch (e) { const d = new Date(Date.now() - 3 * 36e5); return d.toISOString().slice(0, 10).replace(/-/g, ''); } };
  const lerCont = () => { try { return JSON.parse(localStorage.getItem(CONT)) || {}; } catch (e) { return {}; } };
  const marcarCont = p => { try { localStorage.setItem(CONT, JSON.stringify({ ...lerCont(), ...p })); } catch (e) {} };
  const podeContar = () => !local && !equipe() && cfg.estatisticas !== false && typeof FIREBASE !== 'undefined' && !!FIREBASE.projectId
    && !/metricas|vitrine|tv=1/.test(location.href);
  function somar(campos, feito) {
    if (!podeContar() || !campos.length) return;
    const base = `projects/${FIREBASE.projectId}/databases/(default)/documents`;
    fetch(`https://firestore.googleapis.com/v1/${base}:commit?key=${encodeURIComponent(FIREBASE.apiKey || '')}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
      body: JSON.stringify({ writes: [{ update: { name: `${base}/contagem/${diaBR()}`, fields: {} }, updateMask: { fieldPaths: [] },
        updateTransforms: campos.map(c => ({ fieldPath: c, increment: { integerValue: '1' } })) }] }),
    }).then(r => { if (r.ok && feito) feito(); }).catch(() => {});
  }
  function contarUmaVezNoDia(chave, campos) {
    const dia = diaBR();
    if (lerCont()[chave] === dia) return;
    somar(campos, () => marcarCont({ [chave]: dia }));
  }
  function contarAbertura() {
    const c = lerCont(), dia = diaBR();
    if (c.dia === dia) return;
    // novo = primeira vez neste aparelho (quem já tinha aceitado os Termos antes do contador não conta como novo)
    somar(['abriu', plataforma].concat(c.visto || termosAceitos() ? [] : ['novo']), () => marcarCont({ dia, visto: 1 }));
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

  // v2.62: guarda o aceite dos Termos. Usado pela entrada do jogador novo (telaTitulo em game.js) e pela janela abaixo.
  function aceitarTermos() {
    if (termosAceitos()) return;
    cfg.termos = TERMOS_VERSAO;
    delete cfg.estatPergunta;   // pergunta da v1.41, não é mais usada
    salvarCfg();
    if (ligado()) { carregar(); evento('termos_aceitos'); }
    if (!lerCont().termos) somar(['termos'], () => marcarCont({ termos: 1 }));
  }

  // v1.42: tela de Termos e Privacidade na entrada, como nos grandes jogos de celular.
  // v2.62: quem é novo aceita na própria entrada do jogo; esta janela ficou para quem já tem jogo salvo.
  // Aparece uma vez para todo mundo (e de novo só se TERMOS_VERSAO subir); só fecha em "Aceitar e jogar".
  // As estatísticas ligam junto, salvo para quem já tinha recusado; desligar fica em Configurações.
  function pedirTermos() {
    if (termosAceitos() || document.querySelector('.overlay-estat, .card-entrada')) return;
    // v2.05: jogador novo que aceita já começa a jogar (antes caía na tela inicial e precisava achar "Novo jogo")
    const novato = () => naTitulo && !temJogoSalvo() && !/metricas|vitrine|tv=1/.test(location.href);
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
    const aceitar = () => { el.remove(); aceitarTermos(); };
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

  window.addEventListener('load', () => { carregar(); contarAbertura(); });
  document.addEventListener('DOMContentLoaded', () => setTimeout(pedirTermos, 150));   // v2.05: antes esperava 1,2 s e aparecia por cima de quem já ia tocar
  return { termosAceitos, aceitarTermos, evento, propriedades, escolher, ligado, configurado, plataforma, equipe, marcarEquipe };
})();
const evento = (nome, params) => Estatisticas.evento(nome, params);
