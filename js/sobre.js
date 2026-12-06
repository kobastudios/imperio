// =============================================================
//  SOBRE — estúdio, versão e o botão de procurar/aplicar
//  atualização (para quem perdeu ou adiou o aviso)
// =============================================================

function abrirSobre(voltar) {
  const pwa = typeof Pwa !== 'undefined' ? Pwa : null;
  const onde = pwa && pwa.instalado() ? '📲 Instalado como app' : '🌐 Rodando no navegador';
  const motor = Iso.motor === '3d' ? 'Gráficos 3D' : 'Gráficos 2D';
  abrirOverlay(`
    <div class="card card-sobre">
      <img class="sobre-icone" src="icones/icone-192.png" alt="" width="84" height="84">
      <h2>Do Zero ao Império</h2>
      <p class="sobre-estudio">Um jogo da <strong>${ESTUDIO}</strong></p>
      <div class="sobre-info">
        <div><small>Versão</small><strong>${VERSAO_APP}</strong></div>
        <div><small>Aparelho</small><strong>${onde}</strong></div>
        <div><small>Motor</small><strong>${motor}</strong></div>
        ${emJogo() ? `<div><small>Dificuldade</small><strong>${dif().icone} ${dif().nome}</strong></div>` : ''}
        ${Fundador.ativo() ? '<div><small>Apoio</small><strong>👑 Fundador(a)</strong></div>' : ''}
      </div>
      <div class="sobre-atualizacao">
        <p id="sb-status">${pwa && pwa.temAtualizacao() ? '⬆️ Há uma versão nova pronta para instalar.' : 'Veja se há uma versão nova do jogo.'}</p>
        <div class="acoes" id="sb-acoes"></div>
        <small>Seu progresso continua salvo depois de atualizar.</small>
      </div>
      ${emJogo() && dif().ordem > 0 ? `<div class="sobre-dif"><small>Está difícil demais? Dá para baixar a dificuldade (não tem volta).</small><div class="acoes">${Object.entries(DIFICULDADES).filter(([, d]) => d.ordem < dif().ordem).map(([id, d]) => `<button class="btn-mini" data-baixar="${id}">${d.icone} Mudar para ${d.nome}</button>`).join('')}</div></div>` : ''}
      <div class="acoes"><button class="btn" id="sb-feedback">💬 Enviar feedback</button><button class="btn btn-fundador" id="sb-fundador">👑 Pacote Fundador</button></div>
      <p class="sobre-copy">© ${new Date().getFullYear()} ${ESTUDIO}. Todos os direitos reservados.<br><a href="politica-privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></p>
      <div class="acoes"><button class="btn" id="sb-voltar">← Voltar</button></div>
    </div>`, voltar ? '' : 'fechavel');
  $('sb-voltar').onclick = () => voltar ? voltar() : fecharOverlay();
  $('sb-feedback').onclick = () => abrirFeedback(() => abrirSobre(voltar));
  $('sb-fundador').onclick = () => abrirFundador(() => abrirSobre(voltar));
  let confirmaDif = null;
  ui.overlay.querySelectorAll('[data-baixar]').forEach(b => b.onclick = () => {
    const id = b.dataset.baixar;
    if (confirmaDif !== id) { confirmaDif = id; b.textContent = `Confirmar: ${DIFICULDADES[id].nome}?`; b.classList.add('confirmar'); return; }
    if (baixarDificuldade(id)) abrirSobre(voltar);
  });

  const status = t => { $('sb-status').textContent = t; };
  const botoes = () => {
    if (!$('sb-acoes')) return;
    if (pwa && pwa.temAtualizacao()) {
      $('sb-acoes').innerHTML = '<button class="btn btn-primario" id="sb-atualizar">⬆️ Atualizar agora</button>';
      $('sb-atualizar').onclick = () => { status('Atualizando... o jogo vai recarregar.'); $('sb-atualizar').disabled = true; pwa.atualizarAgora(); };
    } else {
      $('sb-acoes').innerHTML = '<button class="btn btn-primario" id="sb-procurar">🔄 Procurar atualização</button>';
      $('sb-procurar').onclick = procurar;
    }
  };
  const procurar = async () => {
    if (!pwa) return status('Atualização automática indisponível neste navegador.');
    $('sb-procurar').disabled = true;
    status('🔎 Procurando...');
    const r = await pwa.procurarAtualizacao();
    if (!$('sb-status')) return;   // fechou a janela enquanto procurava
    status({
      nova: '⬆️ Versão nova encontrada! Instalando... o jogo vai recarregar sozinho.',
      atual: `✅ Você já está na versão mais recente (${VERSAO_APP}).`,
      offline: '📴 Sem internet. Conecte-se e tente de novo.',
      indisponivel: 'Atualização automática indisponível neste navegador.',
    }[r]);
    if (r === 'nova') { som('notificacao'); if ($('sb-acoes')) $('sb-acoes').innerHTML = ''; return; }
    botoes();
  };
  botoes();
}

// ---------- feedback: monta a mensagem com o contexto do jogo (sem dados pessoais) ----------
function resumoFeedback() {
  const ua = navigator.userAgent;
  const so = /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'Mac' : 'Outro';
  const nav = /edg\//i.test(ua) ? 'Edge' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Outro';
  const s = segAtual();
  return [
    `Do Zero ao Império v${VERSAO_APP}`,
    `Aparelho: ${so} · ${nav} · ${Pwa.instalado() ? 'app instalado' : 'navegador'} · ${Iso.motor} · tela ${screen.width}x${screen.height}`,
    estado.etapa === 'jogo' ? `Jogo: dia ${estado.dia} · nível ${estado.metas.nivel} · ${s ? s.nome : 'sem segmento'} · ${dif().nome}` : 'Jogo: ainda no começo',
  ].join('\n');
}

function abrirFeedback(voltar) {
  const temEmail = !!FEEDBACK.email, temZap = !!FEEDBACK.whatsapp;
  abrirOverlay(`
    <div class="card card-config card-feedback">
      <h2>💬 Enviar feedback</h2>
      <p class="sub-card">Achou um bug, uma parte chata ou tem uma ideia? Conta pra gente! Junto vai só a versão do jogo e o tipo de aparelho, nada pessoal.</p>
      <textarea id="fb-texto" class="backup-texto" rows="5" maxlength="1500" placeholder="Escreva aqui o que achou..."></textarea>
      <div class="acoes">
        ${temZap ? '<button class="btn btn-primario" id="fb-zap">📱 Enviar por WhatsApp</button>' : ''}
        ${temEmail ? `<button class="btn ${temZap ? '' : 'btn-primario'}" id="fb-email">✉️ Enviar por e-mail</button>` : ''}
        ${!temZap && !temEmail && navigator.share ? '<button class="btn btn-primario" id="fb-share">📤 Compartilhar</button>' : ''}
        <button class="btn ${temZap || temEmail || navigator.share ? '' : 'btn-primario'}" id="fb-copiar">📋 Copiar</button>
      </div>
      <p class="backup-msg" id="fb-msg"></p>
      <div class="acoes"><button class="btn" id="fb-voltar">← Voltar</button></div>
    </div>`, '');
  const mensagem = () => `${$('fb-texto').value.trim() || '(sem comentário)'}\n\n---\n${resumoFeedback()}`;
  const msg = t => { $('fb-msg').textContent = t; };
  $('fb-voltar').onclick = voltar;
  if (temZap) $('fb-zap').onclick = () => window.open(`https://wa.me/${FEEDBACK.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(mensagem())}`, '_blank', 'noopener');
  if (temEmail) $('fb-email').onclick = () => { location.href = `mailto:${FEEDBACK.email}?subject=${encodeURIComponent('Feedback — Do Zero ao Império v' + VERSAO_APP)}&body=${encodeURIComponent(mensagem())}`; };
  if ($('fb-share')) $('fb-share').onclick = () => navigator.share({ title: 'Feedback — Do Zero ao Império', text: mensagem() }).catch(() => {});
  $('fb-copiar').onclick = async () => {
    try { await navigator.clipboard.writeText(mensagem()); msg('Copiado! Agora é só colar e enviar.'); som('moeda'); }
    catch (e) { const t = $('fb-texto'); t.value = mensagem(); t.select(); document.execCommand('copy'); msg('Copiado!'); }
  };
  setTimeout(() => $('fb-texto') && $('fb-texto').focus(), 50);
}
