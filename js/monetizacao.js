// =============================================================
//  MONETIZAÇÃO — tudo opcional, nada de vantagem paga:
//   • anúncios recompensados (o jogador escolhe assistir em troca
//     de um prêmio pequeno) pelo Google AdSense para jogos H5
//   • Pacote Fundador: compra única pela Google Play (Play Billing
//     do app Android); dá os prêmios sem anúncio, 3 móveis
//     exclusivos e o selo 👑
//  Configuração em config.js (ANUNCIOS e PACOTE_FUNDADOR).
// =============================================================

const PREMIOS = {
  energia: { ganho: 40, porDia: 3 },       // recarga de energia: até 3 por dia
};

// ---------- anúncios ----------
const Anuncio = (() => {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const real = /^ca-pub-\d{10,20}$/.test(ANUNCIOS.cliente || '');
  const teste = !real && local;            // desenvolvimento: anúncio simulado, nunca no site publicado
  let carregou = false;

  function carregar() {
    if (!real || carregou) return;
    carregou = true;
    window.adsbygoogle = window.adsbygoogle || [];
    window.adBreak = window.adConfig = o => window.adsbygoogle.push(o);
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ANUNCIOS.cliente;
    s.setAttribute('data-ad-client', ANUNCIOS.cliente);
    s.setAttribute('data-ad-frequency-hint', '30s');
    if (local) s.setAttribute('data-adbreak-test', 'on');
    document.head.appendChild(s);
    window.adConfig({ preloadAdBreaks: 'on', sound: 'on' });
  }

  // anúncio de mentira para testar o fluxo no computador
  function simular(aoVer, aoFalhar) {
    const el = document.createElement('div');
    el.className = 'anuncio-teste';
    el.innerHTML = '<div><strong>Anúncio de teste</strong><p>No app de verdade, aqui passa um vídeo curto.</p><span id="at-conta">3</span><button class="btn" id="at-fechar">Fechar sem prêmio</button></div>';
    document.body.appendChild(el);
    Som.pausar(true);
    let n = 3, fim = false;
    const terminar = ok => { if (fim) return; fim = true; clearInterval(rel); el.remove(); Som.pausar(false); ok ? aoVer() : aoFalhar && aoFalhar('dismissed'); };
    const rel = setInterval(() => { n--; const c = el.querySelector('#at-conta'); if (c) c.textContent = n; if (n <= 0) terminar(true); }, 1000);
    el.querySelector('#at-fechar').onclick = () => terminar(false);
  }

  // pede um anúncio recompensado: pronto(mostrar) só é chamado se houver anúncio carregado
  function recompensado(nome, { pronto, aoVer, aoFalhar }) {
    if (teste) { setTimeout(() => pronto(() => simular(aoVer, aoFalhar)), 600); return; }
    if (!real) { aoFalhar && aoFalhar('desligado'); return; }
    carregar();
    let viu = false;
    window.adBreak({
      type: 'reward', name: nome,
      beforeAd: () => Som.pausar(true),
      afterAd: () => Som.pausar(false),
      beforeReward: mostrar => pronto(mostrar),
      adDismissed: () => {},
      adViewed: () => { viu = true; aoVer(); },
      adBreakDone: info => { if (!viu && info.breakStatus !== 'dismissed') aoFalhar && aoFalhar(info.breakStatus); },
    });
  }

  if (real) carregar();
  return { disponivel: () => real || teste, recompensado };
})();

// ---------- Pacote Fundador (Google Play Billing, só no app Android) ----------
const Fundador = (() => {
  const PLAY = 'https://play.google.com/billing';
  let servico = null, preco = null;
  const ativo = () => cfg.fundador === true;
  const naLoja = () => 'getDigitalGoodsService' in window && !!window.PaymentRequest;

  async function obterServico() {
    if (servico || !naLoja()) return servico;
    try { servico = await window.getDigitalGoodsService(PLAY); } catch (e) { servico = null; }
    return servico;
  }

  function marcar(sim) {
    if (ativo() === sim) return;
    cfg.fundador = sim; salvarCfg();
    if (sim) { toast(flex('Obrigado, fundador(a)!'), '👑'); som('nivel'); }
    if (typeof emJogo === 'function' && emJogo()) render();
  }

  // a Google é a fonte da verdade: confirma a compra (e tira se foi reembolsada)
  async function conferir() {
    const s = await obterServico();
    if (!s) return false;
    try {
      const compras = await s.listPurchases();
      marcar(compras.some(c => c.itemId === PACOTE_FUNDADOR.sku));
    } catch (e) {}
    try {
      const [d] = await s.getDetails([PACOTE_FUNDADOR.sku]);
      if (d && d.price) preco = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: d.price.currency }).format(+d.price.value);
    } catch (e) {}
    return true;
  }

  // 'ok' | 'cancelado' | 'erro' | 'indisponivel'
  async function comprar() {
    const s = await obterServico();
    if (!s) return 'indisponivel';
    try {
      const pedido = new PaymentRequest(
        [{ supportedMethods: PLAY, data: { sku: PACOTE_FUNDADOR.sku } }],
        { total: { label: 'Total', amount: { currency: 'BRL', value: '0' } } });
      const resp = await pedido.show();
      const token = resp.details && resp.details.purchaseToken;
      if (token && typeof s.acknowledge === 'function') { try { await s.acknowledge(token, 'onetime'); } catch (e) {} }
      await resp.complete('success');
      marcar(true);
      evento('purchase', { currency: 'BRL', items: [{ item_id: PACOTE_FUNDADOR.sku }] });
      return 'ok';
    } catch (e) {
      return e && e.name === 'AbortError' ? 'cancelado' : 'erro';
    }
  }

  setTimeout(conferir, 1500);
  return { ativo, naLoja, conferir, comprar, preco: () => preco };
})();

// ---------- botão de prêmio: Fundador ganha direto, os outros assistem um anúncio ----------
function botaoPremio(idCaixa, nome, rotulo, aoGanhar) {
  const caixa = $(idCaixa);
  if (!caixa) return;
  if (Fundador.ativo()) {
    caixa.innerHTML = `<button class="btn btn-premio" id="${idCaixa}-b">👑 ${rotulo}</button>`;
    $(idCaixa + '-b').onclick = aoGanhar;
    return;
  }
  if (!Anuncio.disponivel()) { caixa.innerHTML = ''; return; }
  caixa.innerHTML = `<button class="btn btn-premio" id="${idCaixa}-b" disabled>📺 Carregando anúncio...</button>`;
  Anuncio.recompensado(nome, {
    pronto: mostrar => {
      const b = $(idCaixa + '-b');
      if (!b) return;
      b.disabled = false; b.textContent = `📺 ${rotulo}`;
      evento('ad_oferta', { premio: nome });
      b.onclick = () => { b.disabled = true; mostrar(); };
    },
    aoVer: () => { if ($(idCaixa)) { evento('ad_reward', { premio: nome }); aoGanhar(); } },
    aoFalhar: motivo => {
      const c = $(idCaixa);
      if (c) c.innerHTML = motivo === 'dismissed' ? '<small class="premio-aviso">O prêmio vem só com o anúncio até o fim.</small>' : '';
    },
  });
}

// ---------- recarga de energia ----------
const hojeTexto = () => new Date().toLocaleDateString('sv');   // AAAA-MM-DD no fuso do aparelho
function recargasHoje() {
  if (!cfg.premios || cfg.premios.dia !== hojeTexto()) cfg.premios = { dia: hojeTexto(), energia: 0 };
  return cfg.premios.energia;
}

function abrirEnergia() {
  if (!emJogo() || ocupado()) return;
  const usadas = recargasHoje(), resta = PREMIOS.energia.porDia - usadas;
  const pode = resta > 0 && estado.energia < 100 && (Fundador.ativo() || Anuncio.disponivel());
  abrirOverlay(`
    <div class="card card-energia">
      <div class="card-emoji">⚡</div>
      <h2>Energia: ${Math.round(estado.energia)}%</h2>
      <div class="en-barra" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, Math.round(estado.energia)))}%"></i></div>
      <p>Trabalhar, limpar e reformar gastam energia. Ela volta com <b>folga</b>, <b>descanso</b> ou quando você fica um tempo fora do jogo.</p>
      ${pode ? `<div class="premio-caixa" id="en-premio"></div><small class="premio-aviso">Recarga de +${PREMIOS.energia.ganho}% · ${resta} de ${PREMIOS.energia.porDia} hoje</small>` : ''}
      ${!pode && resta <= 0 ? '<small class="premio-aviso">As recargas de hoje acabaram. Amanhã tem mais!</small>' : ''}
      <div class="acoes"><button class="btn ${pode ? '' : 'btn-primario'}" id="en-ok">Voltar ao jogo</button></div>
    </div>`, 'fechavel');
  $('en-ok').onclick = fecharOverlay;
  if (pode) botaoPremio('en-premio', 'recarga_energia', `Recarregar +${PREMIOS.energia.ganho}%`, () => {
    recargasHoje(); cfg.premios.energia++; salvarCfg();
    estado.energia = Math.min(100, estado.energia + PREMIOS.energia.ganho);
    salvar(); som('moeda'); toast(`Energia +${PREMIOS.energia.ganho}%`, '⚡');
    fecharOverlay(); render();
  });
}

// ---------- tela do Pacote Fundador ----------
function abrirFundador(voltar) {
  if (!Fundador.ativo()) evento('fundador_oferta', { na_loja: Fundador.naLoja() });
  const ativo = Fundador.ativo(), naLoja = Fundador.naLoja(), preco = Fundador.preco();
  const exclusivos = MOVEIS.filter(m => m.fundador);
  abrirOverlay(`
    <div class="card card-fundador">
      <div class="card-emoji">👑</div>
      <h2>Pacote Fundador</h2>
      <p class="sub-card">${ativo ? flex('Você é fundador(a) do império.') + ' Obrigado por apoiar a ' + ESTUDIO + '.' : 'Uma compra única para quem quer apoiar o jogo.'}</p>
      <ul class="lista-fundador">
        <li><span>📺</span><div><strong>Prêmios sem anúncio</strong><small>Dobrar os ganhos de quando esteve fora e recarregar energia, na hora.</small></div></li>
        <li><span>${exclusivos.map(m => m.icone).join('')}</span><div><strong>${exclusivos.length} móveis exclusivos</strong><small>${exclusivos.map(m => m.nome).join(', ')}.</small></div></li>
        <li><span>👑</span><div><strong>Selo de Fundador(a)</strong><small>Na tela inicial e no Sobre.</small></div></li>
        <li><span>💛</span><div><strong>Apoia novos conteúdos</strong><small>Novos negócios, bairros e eventos.</small></div></li>
      </ul>
      <p class="fundador-justo">Não vende vantagem: quem não compra ganha os mesmos prêmios assistindo um anúncio curto.</p>
      <p class="fundador-status" id="fd-status">${!ativo && !naLoja ? 'A compra é feita pelo app do jogo na Google Play.' : ''}</p>
      <div class="acoes coluna">
        ${!ativo && naLoja ? `<button class="btn btn-primario" id="fd-comprar">Comprar${preco ? ' · ' + preco : ''}</button>` : ''}
        ${naLoja ? '<button class="btn btn-mini" id="fd-restaurar">Restaurar compra</button>' : ''}
        <button class="btn" id="fd-voltar">← Voltar</button>
      </div>
    </div>`, voltar ? '' : 'fechavel');
  const status = t => { if ($('fd-status')) $('fd-status').textContent = t; };
  $('fd-voltar').onclick = () => voltar ? voltar() : fecharOverlay();
  if ($('fd-comprar')) $('fd-comprar').onclick = async () => {
    $('fd-comprar').disabled = true; status('Abrindo a Google Play...');
    evento('begin_checkout', { currency: 'BRL', items: [{ item_id: PACOTE_FUNDADOR.sku }] });
    const r = await Fundador.comprar();
    if (r === 'ok') return abrirFundador(voltar);
    if ($('fd-comprar')) $('fd-comprar').disabled = false;
    status({ cancelado: 'Compra cancelada.', indisponivel: 'A compra só funciona no app da Google Play.', erro: 'Não deu para concluir a compra. Tente de novo.' }[r] || '');
  };
  if ($('fd-restaurar')) $('fd-restaurar').onclick = async () => {
    status('Conferindo com a Google Play...');
    await Fundador.conferir();
    if (Fundador.ativo()) abrirFundador(voltar); else status('Nenhuma compra encontrada nesta conta Google.');
  };
  // o preço chega um pouco depois na primeira abertura
  if (!ativo && naLoja && !preco) Fundador.conferir().then(() => { const b = $('fd-comprar'); if (b && Fundador.preco()) b.textContent = 'Comprar · ' + Fundador.preco(); });
}

// ---------- v1.76: mais anúncios premiados ----------
// Turbo 2x: por 2 minutos de jogo (só conta com a loja aberta e o jogo rodando), cada venda vale o dobro. Até 3 por dia.
PREMIOS.turbo = { mult: 2, segundos: 120, porDia: 3 };
const turboAtivo = () => (cfg.turboSeg || 0) > 0;
const multTurbo = () => turboAtivo() ? PREMIOS.turbo.mult : 1;
const turbosHoje = () => { recargasHoje(); return cfg.premios.turbo || 0; };
const turboDisponivel = () => Fundador.ativo() || Anuncio.disponivel();
const relogioTurbo = () => { const s = Math.ceil(cfg.turboSeg || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
let tTurboRender = 0, avisouExausto = false;
function tickTurbo(dt, pausado) {
  if (turboAtivo() && !pausado) {
    cfg.turboSeg = Math.max(0, cfg.turboSeg - dt);
    tTurboRender += dt;
    if (tTurboRender >= 1 || !turboAtivo()) {
      tTurboRender = 0; salvarCfg();
      const b = $('b-turbo');
      if (b) { const em = b.querySelector('em'); if (em) em.textContent = turboAtivo() ? relogioTurbo() : ''; }
      if (!turboAtivo()) { toast('O turbo 2x acabou. Amanhã tem mais!', '📺'); render(); }
    }
  }
  // energia acabando: oferece a recarga com anúncio (uma vez a cada vez que ela cai)
  if (estado.energia >= 30) avisouExausto = false;
  if (!avisouExausto && estado.energia < 15 && emJogo() && estado.negocio.aberto && !ocupado()) {
    avisouExausto = true;
    if (PREMIOS.energia.porDia - recargasHoje() > 0 && turboDisponivel()) avisarExausto();
  }
}
function avisarExausto() {
  const resta = PREMIOS.energia.porDia - recargasHoje();
  abrirOverlay(`
    <div class="card card-energia">
      <div class="card-emoji">🥱</div>
      <h2>Sua energia acabou</h2>
      <p>Com menos de 15% de energia, <b>amanhã a loja não abre</b>: você tira um dia de descanso e perde as vendas do dia.</p>
      <div class="premio-caixa" id="ex-premio"></div>
      <small class="premio-aviso">Recarga de +${PREMIOS.energia.ganho}% · ${resta} de ${PREMIOS.energia.porDia} hoje</small>
      <div class="acoes"><button class="btn" id="ex-nao">Deixa descansar</button></div>
    </div>`, 'fechavel');
  evento('exausto_oferta');
  $('ex-nao').onclick = fecharOverlay;
  botaoPremio('ex-premio', 'recarga_energia', `Recarregar +${PREMIOS.energia.ganho}% e abrir amanhã`, () => {
    recargasHoje(); cfg.premios.energia++; salvarCfg();
    estado.energia = Math.min(100, estado.energia + PREMIOS.energia.ganho);
    salvar(); som('moeda'); toast(`Energia +${PREMIOS.energia.ganho}%: amanhã a loja abre normalmente`, '⚡');
    fecharOverlay(); render();
  });
}
function abrirTurbo() {
  if (!emJogo() || ocupado()) return;
  const usados = turbosHoje(), resta = PREMIOS.turbo.porDia - usados, P = PREMIOS.turbo;
  abrirOverlay(`
    <div class="card card-energia">
      <div class="card-emoji">🚀</div>
      <h2>Vendas em dobro</h2>
      ${turboAtivo()
        ? `<p>O turbo está ligado: cada venda vale <b>${P.mult}×</b> por mais <b>${relogioTurbo()}</b> de jogo.</p>`
        : `<p>Por <b>${P.segundos / 60} minutos de jogo</b>, cada venda vale o <b>dobro</b>. O tempo só corre com a loja aberta e o jogo rodando.</p>
           ${resta > 0 ? `<div class="premio-caixa" id="tb-premio"></div><small class="premio-aviso">${resta} de ${P.porDia} hoje</small>` : '<small class="premio-aviso">Os turbos de hoje acabaram. Amanhã tem mais!</small>'}`}
      <div class="acoes"><button class="btn ${!turboAtivo() && resta > 0 ? '' : 'btn-primario'}" id="tb-ok">Voltar ao jogo</button></div>
    </div>`, 'fechavel');
  $('tb-ok').onclick = fecharOverlay;
  if (!turboAtivo() && resta > 0) botaoPremio('tb-premio', 'turbo_vendas', `Ligar vendas em dobro`, () => {
    recargasHoje(); cfg.premios.turbo = (cfg.premios.turbo || 0) + 1;
    cfg.turboSeg = P.segundos; salvarCfg();
    registrar(`🚀 Turbo ligado: vendas em dobro por ${P.segundos / 60} minutos de jogo.`);
    som('festa'); toast('Turbo ligado: vendas em dobro!', '🚀');
    fecharOverlay(); render();
  });
}
