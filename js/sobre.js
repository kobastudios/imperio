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
      </div>
      <div class="sobre-atualizacao">
        <p id="sb-status">${pwa && pwa.temAtualizacao() ? '⬆️ Há uma versão nova pronta para instalar.' : 'Veja se há uma versão nova do jogo.'}</p>
        <div class="acoes" id="sb-acoes"></div>
        <small>Seu progresso continua salvo depois de atualizar.</small>
      </div>
      <p class="sobre-copy">© ${new Date().getFullYear()} ${ESTUDIO}. Todos os direitos reservados.</p>
      <div class="acoes"><button class="btn" id="sb-voltar">← Voltar</button></div>
    </div>`, voltar ? '' : 'fechavel');
  $('sb-voltar').onclick = () => voltar ? voltar() : fecharOverlay();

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
