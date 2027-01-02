// =============================================================
//  CONFIGURAÇÕES — guardadas à parte do save (sobrevivem a
//  "recomeçar do zero"): volumes, qualidade gráfica
// =============================================================

// Proteção contra "clickjacking": o jogo não roda dentro de moldura (iframe) de outro site,
// para ninguém esconder botões do jogo por baixo de uma página falsa. (O GitHub Pages não
// deixa mandar o cabeçalho frame-ancestors, então a checagem é feita aqui.)
(() => {
  let emMoldura = true;
  try { emMoldura = window.top !== window.self && window.top.location.origin !== location.origin; } catch (e) { emMoldura = true; }
  if (window.top === window.self) emMoldura = false;
  if (!emMoldura) return;
  try { window.top.location.replace(location.href); } catch (e) {}
  document.documentElement.style.display = 'none';
  throw new Error('Do Zero ao Império não roda dentro de outro site.');
})();

// versão mostrada no jogo — suba junto com a VERSAO do sw.js
const VERSAO_APP = '2.72';
const ESTUDIO = 'Studio Krona';
// Para onde vai o "Enviar feedback" da tela Sobre. Vazio = o botão só copia/compartilha o resumo.
// email: 'contato@exemplo.com'  ·  whatsapp: só números com DDI, ex.: '5511999999999'
const FEEDBACK = { email: '', whatsapp: '' };

// Anúncios recompensados (Google AdSense, programa de jogos H5). Vazio = desligado.
// Depois da aprovação: cliente: 'ca-pub-0000000000000000'
const ANUNCIOS = { cliente: '' };
// Pacote Fundador: id do produto criado no Play Console (Monetizar → Produtos no app)
const PACOTE_FUNDADOR = { sku: 'pacote_fundador' };
// Ranking online (Firebase: login por link no email + Firestore). Vazio = ranking desligado.
// Os dois valores aparecem no console do Firebase em Configurações do projeto › Seus apps › Web.
// (A apiKey do Firebase para web não é secreta: quem protege os dados são as regras do Firestore.)
const FIREBASE = { apiKey: 'AIzaSyA4PzZC_9KAz2nu6vAvue-jQcIXhUgfKno', projectId: 'do-zero-ao-imperio-cf3c9',
  measurementId: 'G-FW8TP177F8',   // v1.40: ID de medição do Google Analytics (G-XXXXXXX), em Configurações do projeto › Seus apps. Vazio = sem estatísticas
  googleClientId: '67974881252-hd91fip01c3vhi537634e05vkf1gsa4c.apps.googleusercontent.com',   // v1.38: ID do cliente OAuth da Web (Google Cloud › Credenciais). Vazio = sem o botão "Entrar com Google"
};
// Metas do lançamento (painel do desenvolvedor e metricas.html). receita em R$.
const METAS_DEV = { mau: 100000, receita: 100000, lancamento: 'fevereiro de 2027' };
// Fase de beta: selo BETA, botão de feedback na tela inicial e convites nos níveis abaixo.
// v2.43: no app da Play Store (TWA: referrer android-app:// ou ?origem=play) o beta fica desligado sozinho;
// no site continua ligado para os testadores. Para encerrar o beta em todo lugar, mude ativo para false.
const NO_APP_PLAY = (() => {
  try {
    if (document.referrer.startsWith('android-app://') || /[?&]origem=play\b/.test(location.search)) sessionStorage.setItem('dzi_plataforma', 'play');
    return sessionStorage.getItem('dzi_plataforma') === 'play';
  } catch (e) { return false; }
})();
const BETA = { ativo: !NO_APP_PLAY, convidarNos: [5, 12, 22] };

const CFG_KEY = 'dzi_config';
const CFG_PADRAO = { efeitos: 0.7, musica: 0.4, ambiente: 0.5, qualidade: 'alta', mudo: false, vibracao: true };
const cfg = (() => {
  try { return { ...CFG_PADRAO, ...(JSON.parse(localStorage.getItem(CFG_KEY)) || {}) }; } catch (e) { return { ...CFG_PADRAO }; }
})();
function salvarCfg() { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {} }

// Celular fraco começa na qualidade média
// v2.60: aparelho barato de hoje tem 8 núcleos mas pouca memória; pela memória dá para reconhecer (onde o navegador informa)
if (!localStorage.getItem(CFG_KEY)) {
  const nucleos = navigator.hardwareConcurrency || 8, memoria = navigator.deviceMemory || 8;
  if (memoria <= 2 || (memoria <= 4 && nucleos <= 4)) cfg.qualidade = 'baixa';
  else if (nucleos <= 4 || memoria <= 4) cfg.qualidade = 'media';
}

function abrirConfiguracoes(voltar) {
  const pct = v => Math.round(v * 100);
  abrirOverlay(`
    <div class="card card-config">
      <h2>⚙️ Configurações</h2>
      <div class="cfg-linha">
        <label for="cfg-efeitos">🔊 Efeitos sonoros</label>
        <input type="range" id="cfg-efeitos" min="0" max="100" value="${pct(cfg.efeitos)}"><output id="out-efeitos">${pct(cfg.efeitos)}%</output>
      </div>
      <div class="cfg-linha">
        <label for="cfg-musica">🎵 Música</label>
        <input type="range" id="cfg-musica" min="0" max="100" value="${pct(cfg.musica)}"><output id="out-musica">${pct(cfg.musica)}%</output>
      </div>
      <div class="cfg-linha">
        <label for="cfg-ambiente">🏙️ Som ambiente</label>
        <input type="range" id="cfg-ambiente" min="0" max="100" value="${pct(cfg.ambiente)}"><output id="out-ambiente">${pct(cfg.ambiente)}%</output>
      </div>
      <div class="cfg-linha">
        <label>🖥️ Qualidade gráfica</label>
        <div class="cri-opcoes" id="cfg-qualidade">${[['baixa', 'Baixa', 'mais leve'], ['media', 'Média', 'equilíbrio'], ['alta', 'Alta', 'sombras finas']].map(([id, r, d]) =>
          `<button type="button" class="cri-opcao ${cfg.qualidade === id ? 'ativo' : ''}" data-q="${id}"><strong>${r}</strong><small>${d}</small></button>`).join('')}</div>
      </div>
      ${Iso.motor === '3d' ? '' : '<p class="sub-card">Seu navegador está usando o modo 2D (sem WebGL).</p>'}
      ${podeVibrar() ? `<div class="cfg-linha cfg-chave">
        <label for="cfg-vibrar">📳 Vibração</label>
        <input type="checkbox" id="cfg-vibrar" ${cfg.vibracao ? 'checked' : ''}>
      </div>` : ''}
      ${typeof Estatisticas !== 'undefined' && Estatisticas.configurado() ? `<div class="cfg-linha cfg-chave">
        <label for="cfg-estat">📊 Enviar estatísticas anônimas</label>
        <input type="checkbox" id="cfg-estat" ${cfg.estatisticas !== false ? 'checked' : ''}>
      </div>` : ''}
      ${logado() ? `<div class="cfg-linha cfg-chave">
        <label>👤 Conta conectada${rk.email ? `<small class="cfg-conta">${esc(rk.email)}</small>` : ''}</label>
        <button class="btn btn-mini" id="cfg-sair">Sair da conta</button>
      </div>` : ''}
      <div class="cfg-linha cfg-chave">
        <label>💾 Backup do progresso</label>
        <button class="btn btn-mini" id="cfg-backup">Exportar / Importar</button>
      </div>
      <div class="cfg-perigo" id="cfg-perigo">
        <button class="btn btn-perigo" id="cfg-apagar" ${carregar() ? '' : 'disabled'}>🗑️ Apagar progresso salvo</button>
      </div>
      <div class="acoes"><button class="btn btn-primario" id="cfg-ok">Pronto</button></div>
    </div>`, voltar ? '' : 'fechavel');
  const ligar = (id, campo) => {
    const el = $(id), trilho = () => el.style.setProperty('--v', el.value + '%'); trilho();
    el.oninput = () => {
      trilho();
      cfg[campo] = el.value / 100; $('out-' + campo).textContent = el.value + '%';
      if (typeof aplicarVolumes === 'function') aplicarVolumes();
      salvarCfg();
    };
    el.onchange = () => { if (campo === 'efeitos' && typeof som === 'function') som('clique'); };
  };
  ligar('cfg-efeitos', 'efeitos'); ligar('cfg-musica', 'musica'); ligar('cfg-ambiente', 'ambiente');
  ui.overlay.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    cfg.qualidade = b.dataset.q; cfg.qualidadeManual = true; salvarCfg();
    ui.overlay.querySelectorAll('[data-q]').forEach(x => x.classList.toggle('ativo', x === b));
    if (Iso.qualidade) Iso.qualidade(cfg.qualidade);
  });
  if ($('cfg-vibrar')) $('cfg-vibrar').onchange = e => { cfg.vibracao = e.target.checked; salvarCfg(); vibrar('conquista'); };
  if ($('cfg-estat')) $('cfg-estat').onchange = e => { Estatisticas.escolher(e.target.checked); };
  // v2.04: sair da conta sem precisar do nível 10 (antes só existia dentro do Ranking); o jogo deste aparelho continua
  if ($('cfg-sair')) $('cfg-sair').onclick = async () => {
    const b = $('cfg-sair'); b.disabled = true; b.textContent = 'Saindo...';
    await Promise.race([enviarNuvem(true).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);   // guarda o último progresso na conta antes
    sairRanking(); rkLista = null;
    toast('Você saiu da conta. Seu jogo continua neste aparelho.', '👋');
    if ($('cfg-sair')) abrirConfiguracoes(voltar);
  };
  $('cfg-backup').onclick = () => abrirBackup(voltar);
  $('cfg-apagar').onclick = () => {
    $('cfg-perigo').innerHTML = `
      <p class="confirmar">Apagar todo o progresso? Isso não tem volta.</p>
      <div class="acoes"><button class="btn btn-perigo" id="cfg-sim">Sim, apagar</button><button class="btn" id="cfg-nao">Cancelar</button></div>`;
    $('cfg-nao').onclick = () => abrirConfiguracoes(voltar);
    $('cfg-sim').onclick = () => {
      betaFim('apagou');
      evento('recomecar', { motivo: 'apagou', nivel: estado && estado.metas ? estado.metas.nivel : 0 });
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
      estado = estadoInicial();
      garantirTudo();
      limparAndantes();
      telaTitulo();
    };
  };
  $('cfg-ok').onclick = () => voltar ? voltar() : fecharOverlay();
}

// Aparelho sofrendo (FPS baixo por ~10 s)? Baixa um nível de qualidade sozinho, e só se o jogador nunca
// escolheu a qualidade na mão. v2.43: pode descer de novo (Alta → Média → Baixa) se continuar lento.
let ajustouQualidade = 0;
window.addEventListener('dzi-lento', e => {
  if (ajustouQualidade >= 2 || cfg.qualidadeManual || cfg.qualidade === 'baixa') return;
  ajustouQualidade++;
  cfg.qualidade = cfg.qualidade === 'alta' && !(e.detail && e.detail.fps < 20) ? 'media' : 'baixa';   // v2.60: travando muito, vai direto para a Baixa
  salvarCfg();
  if (Iso.qualidade) Iso.qualidade(cfg.qualidade);
  if (typeof toast === 'function') toast(`Gráficos ajustados para ${cfg.qualidade === 'media' ? 'Média' : 'Baixa'} para o jogo rodar mais liso. Dá para mudar em ⚙️ Configurações.`, '⚡');
});
