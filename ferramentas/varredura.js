// Ferramenta de teste (não entra no jogo): procura texto que vaza da própria caixa ou da tela.
// Uso no console da página local, com uma partida carregada:
//   carregue com <script src="ferramentas/varredura.js">, depois  await varrerTudo()
(function () {
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const visivel = e => { const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity !== 0; };

  // caixa que deveria conter o texto: o primeiro ancestral com borda, fundo, recorte ou que seja botão
  function caixaDe(el) {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const c = getComputedStyle(p);
      if (p.tagName === 'BUTTON' || c.overflowX !== 'visible' || parseFloat(c.borderLeftWidth) > 0 || parseFloat(c.borderRightWidth) > 0
        || (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent') || c.backgroundImage !== 'none') return p;
    }
    return null;
  }
  const reticencias = (el, ate) => { for (let p = el; p && p !== ate.parentElement; p = p.parentElement) if (getComputedStyle(p).textOverflow === 'ellipsis') return true; return false; };
  const rolagemX = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return p; } return null; };

  function problemas() {
    const achados = [], W = innerWidth;
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.textContent.trim() ? 1 : 2 });
    const rg = document.createRange();
    for (let n; (n = andar.nextNode());) {
      const el = n.parentElement;
      if (!el || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      if (el.closest('script, style, title, .oculto, [hidden], .janela-pega, canvas')) continue;
      const det = el.closest('details:not([open])'); if (det && !el.closest('summary')) continue;   // conteúdo de <details> fechado não aparece
      let ok = true; for (let p = el; p && p !== document.body; p = p.parentElement) if (!visivel(p)) { ok = false; break; } if (!ok) continue;
      rg.selectNodeContents(n); const t = rg.getBoundingClientRect(); if (!t.width || !t.height) continue;
      const cx = caixaDe(el), txt = n.textContent.trim().slice(0, 28);
      const rol = rolagemX(el);
      const recorte = (() => { for (let p = el; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return p; })();
      const recR = recorte && recorte.getBoundingClientRect();
      const cortadoNaTela = recR && recR.right <= W + 1 && recR.left >= -1;   // um pai recorta o texto antes da borda da tela
      if (!rol && !cortadoNaTela && (t.right > W + 1 || t.left < -1)) achados.push(`fora da tela ${Math.round(Math.max(t.right - W, -t.left))}px: "${txt}"`);
      if (!cx || reticencias(el, cx)) continue;
      const c = getComputedStyle(cx), b = cx.getBoundingClientRect();
      const esq = b.left + parseFloat(c.borderLeftWidth), dir = b.right - parseFloat(c.borderRightWidth);
      const cima = b.top + parseFloat(c.borderTopWidth), baixo = b.bottom - parseFloat(c.borderBottomWidth);
      const rolaY = c.overflowY === 'auto' || c.overflowY === 'scroll';
      const fx = Math.max(t.right - dir, esq - t.left), fy = rolaY ? 0 : Math.max(t.bottom - baixo, cima - t.top);
      const recorta = c.overflowX !== 'visible', todoFora = t.left >= dir || t.right <= esq || t.top >= baixo || t.bottom <= cima;
      if (recorta && todoFora) continue;   // carrossel/rolagem: página que não está à vista
      if (fx > 1.5 || fy > 2.5) achados.push(`vaza ${Math.round(Math.max(fx, fy))}px ${fx > 1.5 ? 'dos lados' : 'em altura'} de .${String(cx.className).split(' ')[0] || cx.tagName}: "${txt}"`);
    }
    return achados;
  }

  async function fechar() {
    for (let k = 0; k < 4; k++) {
      while (!ui.dialogo.classList.contains('oculto')) { ui.dialogo.click(); await esperar(20); }
      fecharOverlay(); if (typeof obraAberta !== 'undefined' && obraAberta) fecharObra();
      document.querySelectorAll('.overlay-estat').forEach(e => e.remove());
      await esperar(40);
    }
  }

  // abre cada tela, depois cada aba/página dentro dela
  const ABAS = '[data-aba],[data-aba-imp],[data-aba-loja],[data-aba-metas],[data-aba-mkt],[data-aba-rel],[data-aba-sz],[data-rk-aba],[data-cat],[data-pagina],#ver-todos,#ver-numeros-eq,.entrega-mais';
  async function varrer(nome, abrir, todos) {
    let erro = '';
    try { await fechar(); await abrir(); await esperar(180); } catch (e) { erro = e.message; }
    const reg = (onde, lista) => lista.forEach(p => (todos[p] = todos[p] || new Set()).add(onde));
    if (erro) { reg(nome, ['ERRO ao abrir: ' + erro]); return; }
    reg(nome, problemas());
    const vistas = new Set();
    for (let i = 0; i < 40; i++) {
      const alvo = [...document.querySelectorAll(ABAS)].find(b => b.offsetParent && !vistas.has(b.outerHTML.slice(0, 120)));
      if (!alvo) break;
      vistas.add(alvo.outerHTML.slice(0, 120));
      try { const tri = document.getElementById('cri-trilho'); if (tri) tri.style.transition = 'none'; alvo.click(); await esperar(alvo.dataset.pagina !== undefined ? 700 : 150); } catch (e) { reg(nome, ['ERRO na aba: ' + e.message]); continue; }
      reg(nome + ' › ' + (alvo.innerText || alvo.dataset.cat || alvo.id || '').trim().replace(/\s+/g, ' ').slice(0, 18), problemas());
    }
  }

  window.TELAS_VARREDURA = () => {
    const rel = estado.historico && estado.historico.length ? estado.historico[estado.historico.length - 1] : null;
    const ev = typeof EVENTOS !== 'undefined' ? EVENTOS.slice(0, 40) : [];
    const rv = estado.rivais && estado.rivais.lista ? estado.rivais.lista[0] : null;   // o rival em jogo, não a ficha dele
    const t = {
      jogo: () => {}, menu: abrirMenu, equipe: abrirEquipe, marketing: abrirMarketing, banco: abrirBanco, capital: abrirCapital,
      relatorios: abrirRelatorios, metas: abrirMetas, loja: abrirLojaDiamantes, config: abrirConfiguracoes, backup: abrirBackup,
      celular: abrirCelular, notebook: abrirNotebook, expansao: abrirExpansao, imperio: abrirImperio, rivais: abrirRivais,
      natal: abrirEvento, ranking: abrirRanking, sobre: abrirSobre, fundador: abrirFundador, feedback: abrirFeedback,
      energia: abrirEnergia, turbo: abrirTurbo, trocaRamo: abrirTrocaRamo, personagem: () => abrirCriacao(() => {}, true),
      bonus: mostrarBonusDiario,
      problemas: () => abrirImperio('problemas'), problema: () => { const p = problemasAbertos()[0]; if (p) mostrarProblema(p); },
      legado: () => abrirMetas('legado'), legadoRegra: () => abrirLegado(0), legadoVantagens: () => abrirLegado(1), legadoConfirma: () => abrirLegado(2),
      ausencia: () => { ausenciaPendente = 5 * 3600000; mostrarAusencia(); },   // só aparece depois de horas fora: sem isto a varredura abria nada
      ausenciaBonus: () => { const u = estado.bonusDiario; estado.bonusDiario = { ultimo: '', seq: 3 }; ausenciaPendente = 5 * 3600000; mostrarAusencia(); estado.bonusDiario = u; },
      historia: () => typeof abrirCapitulo === 'function' && abrirCapitulo(), contrato: () => typeof proporContrato === 'function' && proporContrato(),
      encomenda: () => typeof abrirEscolhaEncomenda === 'function' && abrirEscolhaEncomenda(), misterio: () => abrirMisterio(), denuncia: () => abrirDenuncia('teste', 'Loja de Teste com Nome Grande'),
      live: () => abrirLiveRapida(true), filial: () => { const b = (typeof BAIRROS !== 'undefined' ? BAIRROS : [])[0]; if (b) abrirFilial(b.id, 0); },
      reforma: abrirObra, abertura: abrirAbertura, telaFinal: mostrarTelaFinal,
      moveis: () => { if (estado.moveis && estado.moveis.length) abrirMenuMovel(0, innerWidth - 20, innerHeight / 2); },
      porta: () => abrirMenuPorta(innerWidth - 20, innerHeight / 2),
      toast: () => toast('Falta gente para operar mais um móvel desses: você tem 3 pessoas para 10 móveis de trabalho. Contrate em Equipe primeiro.', '👤'),
    };
    if (rel) t.relatorioMes = () => mostrarRelatorioMes(rel, false);
    if (rel) t.falencia = () => mostrarFalencia(rel);
    if (rv) { t.jogadaRival = () => mostrarJogada(rv); t.vitoriaRival = () => mostrarVitoriaRival(rv); }
    ev.forEach((e, i) => { if ((typeof VARRER_TODOS_EVENTOS !== 'undefined') || i % 4 === 0) t['evento ' + e.id] = () => { if (e.id !== 'investidor' || (estado.negocio.historico || []).length) mostrarEvento(e); }; });
    return t;
  };

  // varre a lista de telas em pedaços (cada chamada termina em poucos segundos)
  window.varrerTudo = async (de = 0, ate = 999) => {
    const todos = {}, lista = Object.entries(TELAS_VARREDURA()).slice(de, ate);
    const salvo = window.salvar; window.salvar = () => {};
    for (const [n, f] of lista) await varrer(n, f, todos);
    await fechar(); window.salvar = salvo;
    return { telas: lista.length, largura: innerWidth, problemas: Object.entries(todos).map(([p, s]) => `${p}  ←  ${[...s].slice(0, 3).join(' | ')}${s.size > 3 ? ` (+${s.size - 3})` : ''}`) };
  };
  window.problemasDaTela = problemas;
})();

// ---- alinhamento e quebras de linha ----
(function () {
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const linhasDe = el => {
    const rg = document.createRange(); rg.selectNodeContents(el);
    const tops = []; [...rg.getClientRects()].forEach(r => { if (r.width > 1 && !tops.some(t => Math.abs(t - r.top) < r.height / 2)) tops.push(r.top); });
    return tops.length;
  };
  // última linha com uma palavra só: mede a posição de cada palavra
  function viuva(el) {
    const txt = el.innerText.trim(); if (txt.split(/\s+/).length < 4) return false;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const pal = [];
    for (let n; (n = w.nextNode());) { const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const r = rg.getBoundingClientRect(); if (r.width) pal.push({ t: m[0], top: r.top }); } }
    if (pal.length < 4) return false;
    const ult = pal[pal.length - 1].top, naUlt = pal.filter(p => Math.abs(p.top - ult) < 4);
    return naUlt.length === 1 && pal.some(p => p.top < ult - 4) ? naUlt[0].t : false;
  }
  function quebraRuim(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const pal = [];
    for (let n; (n = w.nextNode());) { const re = /\S+/g; let m; while ((m = re.exec(n.textContent))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const r = rg.getBoundingClientRect(); if (r.width) pal.push({ t: m[0], top: r.top }); } }
    for (let i = 0; i + 1 < pal.length; i++) if (pal[i + 1].top > pal[i].top + 4 && (/^(US\$|[+−-]?US\$|≈US\$|R\$|nº)$/.test(pal[i].t) || /^·/.test(pal[i + 1].t))) return pal[i].t + ' | ' + pal[i + 1].t;
    return false;
  }
  const BLOCOS = 'h1, h2, h3, h4, p, li, label, small, .sub-card, .aviso, button, .btn, strong, .fala-texto, .tutorial-texto, .tut-texto';
  window.auditarTexto = (rotulo) => {
    const out = { cards: [], viuvas: [], quebras: [] };
    const raizes = [...document.querySelectorAll('.overlay:not(.oculto) .card, .obra:not(.oculto), .tutorial:not(.oculto), .dialogo:not(.oculto), .card-titulo, .menu-movel:not(.oculto)')].filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed');
    raizes.forEach(raiz => {
      const al = { titulo: new Set(), texto: new Set() };
      raiz.querySelectorAll(BLOCOS).forEach(el => {
        if (!el.offsetParent || !el.innerText || !el.innerText.trim()) return;
        if (el.closest('details:not([open])') && !el.closest('summary')) return;
        const c = getComputedStyle(el), bloco = c.display === 'block' || c.display === 'list-item' || c.display === 'flex';
        const ta = c.textAlign === 'center' ? 'centro' : c.textAlign === 'right' || c.textAlign === 'end' ? 'direita' : 'esquerda';
        const largo = el.getBoundingClientRect().width > raiz.getBoundingClientRect().width * 0.6;
        if (bloco && largo && !el.closest('button, .btn')) (/^H[1-4]$/.test(el.tagName) ? al.titulo : (el.matches('p, .sub-card, .aviso, .fala-texto') ? al.texto : null))?.add(ta);
        if (el.matches('p, li, .sub-card, .aviso, small, label, .fala-texto, h2, h3') && linhasDe(el) >= 2) { const v = viuva(el); if (v) out.viuvas.push(`"${el.innerText.trim().slice(0, 40)}…" termina com "${v}" sozinha`); }
        const q = quebraRuim(el); if (q) out.quebras.push(`"${q}" em "${el.innerText.trim().slice(0, 30)}"`);
      });
      out.cards.push(`${String(raiz.className).split(' ').slice(0, 2).join('.')}: título ${[...al.titulo].join('/') || '-'} · texto ${[...al.texto].join('/') || '-'}`);
      // bloco largo com alinhamento diferente do da janela
      const base = getComputedStyle(raiz).textAlign === 'center' ? 'centro' : 'esquerda';
      raiz.querySelectorAll('h2, h3, h4, p, .sub-card, .aviso').forEach(el => {
        if (!el.offsetParent || !el.innerText.trim() || el.closest('button, .btn, details:not([open]), li, .cartao, [class*="item"], [class*="linha"]')) return;
        const ta = getComputedStyle(el).textAlign, a = ta === 'center' ? 'centro' : 'esquerda';
        if (a !== base && el.getBoundingClientRect().width > raiz.getBoundingClientRect().width * 0.6 && linhasDe(el) >= 1 && el.innerText.trim().length > 12)
          (out.mistos = out.mistos || []).push(`${el.tagName}.${String(el.className).split(' ')[0]} ${a} numa janela ${base}: "${el.innerText.trim().slice(0, 30)}"`);
      });
    });
    return out;
  };
  window.auditarTextoTudo = async (de = 0, ate = 999) => {
    const lista = Object.entries(TELAS_VARREDURA()).slice(de, ate), res = {};
    const salvo = window.salvar; window.salvar = () => {};
    for (const [n, f] of lista) {
      try { for (let k = 0; k < 3; k++) { while (!ui.dialogo.classList.contains('oculto')) { ui.dialogo.click(); await esperar(20); } fecharOverlay(); if (typeof obraAberta !== 'undefined' && obraAberta) fecharObra(); await esperar(30); } await f(); await esperar(200); } catch (e) { res[n] = 'ERRO ' + e.message; continue; }
      res[n] = auditarTexto(n);
    }
    window.salvar = salvo;
    return res;
  };
})();
