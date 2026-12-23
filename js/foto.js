// =============================================================
//  MODO FOTO (v2.44): esconde a interface, deixa girar e aproximar
//  a câmera, escolher a hora do dia e tirar uma foto da sala pronta
//  para mandar no WhatsApp ou postar (com o nome do jogo no rodapé).
// =============================================================

let modoFoto = false, fotoHora = null;
const FOTO_HORAS = [[null, 'Hora atual'], [0.04, 'Manhã'], [0.45, 'Meio-dia'], [0.76, 'Fim de tarde'], [0.98, 'Noite']];
let fotoIdx = 0;

function abrirModoFoto() {
  if (modoFoto || typeof Iso3D === 'undefined' || !Iso3D.foto) return toast('O modo foto precisa do 3D ligado', '📷');
  fecharOverlay();
  modoFoto = true; fotoIdx = 0; fotoHora = null;
  document.body.classList.add('modo-foto');
  const bar = document.createElement('div');
  bar.className = 'foto-barra'; bar.id = 'foto-barra';
  bar.innerHTML = `
    <div class="foto-grupo">
      <button type="button" data-f="girar" data-v="0.785" aria-label="Girar a câmera">⟲</button>
      <button type="button" data-f="girar" data-v="-0.785" aria-label="Girar para o outro lado">⟳</button>
      <button type="button" data-f="zoom" data-v="1.2" aria-label="Aproximar">＋</button>
      <button type="button" data-f="zoom" data-v="0.83" aria-label="Afastar">－</button>
    </div>
    <button type="button" class="foto-hora" id="foto-hora"></button>
    <button type="button" class="foto-tirar" id="foto-tirar" aria-label="Tirar foto">📸</button>
    <button type="button" class="foto-sair" id="foto-sair" aria-label="Sair do modo foto">✕</button>`;
  document.body.appendChild(bar);
  bar.querySelectorAll('[data-f]').forEach(b => b.onclick = () => Iso.camera(b.dataset.f, +b.dataset.v));
  const mostrarHora = () => { $('foto-hora').textContent = FOTO_HORAS[fotoIdx][1]; };
  $('foto-hora').onclick = () => { fotoIdx = (fotoIdx + 1) % FOTO_HORAS.length; fotoHora = FOTO_HORAS[fotoIdx][0]; mostrarHora(); };
  $('foto-tirar').onclick = tirarFoto;
  $('foto-sair').onclick = sairModoFoto;
  mostrarHora();
  if (typeof evento === 'function') evento('modo_foto', { nivel: estado.metas.nivel });
}

function sairModoFoto() {
  if (!modoFoto) return;
  modoFoto = false; fotoHora = null;
  document.body.classList.remove('modo-foto');
  const bar = $('foto-barra'); if (bar) bar.remove();
  render();
}

// ---------- formatos (v2.51) ----------
// H = altura da imagem, ROD = altura do rodapé, base = altura do conteúdo do rodapé.
// Nos stories o rodapé é mais alto: a parte de baixo fica atrás dos botões do Instagram e do TikTok.
const FOTO_FMT = {
  feed: { nome: 'Feed', W: 1080, H: 1350, ROD: 150, base: 75, topo: 40 },
  stories: { nome: 'Stories', W: 1080, H: 1920, ROD: 330, base: 82, topo: 250 },
};
// a sala como o Tio Ernesto entregou
const salaAntiga = () => ({
  tamanho: [10, 8], terreno: { dims: [10, 8], lotes: [] }, reparos: {}, corParede: null, piso: null, conservacao: 5, sujeira: 0, porta: 5,
  moveis: [{ ...MESA_TIO_INICIAL }, { ...ESTANTE_VELHA_INICIAL }], entregas: [], funcionarios: [], andantes: [], bolhas: [], parados: [], alertas: [],
  letreiro: '', cartaz: '', mapa: 0, medalhas: 0, poca: false, tema: null, carro: false, notificacao: false, hora98: false, hora: 0.35,
});
let fotoIcone = null;
const carregarFotoIcone = () => fotoIcone || (fotoIcone = new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'icones/icone-192.png'; }));

function fotoCeu(c, y, w, h, hora) {
  const [topo, base] = typeof corDoCeu === 'function' ? corDoCeu(hora) : ['#7fb5e8', '#e3f0f8'];
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, topo); g.addColorStop(1, base);
  c.fillStyle = g; c.fillRect(0, y, w, h);
}
async function fotoRodape(c, F) {
  const { W, H, ROD } = F, y0 = H - ROD, meio = y0 + 8 + F.base;
  c.fillStyle = '#14213d'; c.fillRect(0, y0, W, ROD);
  c.fillStyle = '#ff9f1c'; c.fillRect(0, y0, W, 8);
  const icone = await carregarFotoIcone();
  let x = 44;
  if (icone) { c.save(); const s = 96; c.beginPath(); c.roundRect ? c.roundRect(x, meio - s / 2, s, s, 22) : c.rect(x, meio - s / 2, s, s); c.clip(); c.drawImage(icone, x, meio - s / 2, s, s); c.restore(); x += 122; }
  try { await document.fonts.load('48px "Lilita One"'); } catch (e) {}
  c.fillStyle = '#ffffff'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.font = '52px "Lilita One", Fredoka, sans-serif'; c.fillText('Do Zero ao Império', x, meio);
  const emp = (estado.empresa && estado.empresa.nome) || '';
  c.fillStyle = '#c9d3ea'; c.font = '600 30px Fredoka, "Segoe UI", sans-serif';
  c.fillText(emp ? `${emp} · nível ${estado.metas.nivel}` : `Nível ${estado.metas.nivel}`, x, meio + 44, W - x - 40);
}
function fotoEtiqueta(c, texto, x, y, cor) {
  c.font = '46px "Lilita One", Fredoka, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
  const w = c.measureText(texto).width + 48;
  c.fillStyle = cor; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, 74, 20) : c.rect(x, y, w, 74); c.fill();
  c.fillStyle = '#ffffff'; c.fillText(texto, x + 24, y + 39);
}
const fotoArquivo = cv => new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.92));

// foto do momento: céu da hora + sala em 3D + rodapé
async function montarFoto(F, sala, hora) {
  const cv = document.createElement('canvas'); cv.width = F.W; cv.height = F.H;
  const c = cv.getContext('2d'), alt = F.H - F.ROD;
  fotoCeu(c, 0, F.W, alt, hora); c.drawImage(sala, 0, 0);
  await fotoRodape(c, F);
  return fotoArquivo(cv);
}
// antes em cima, depois embaixo, vistos do mesmo ângulo
async function montarAntesDepois(F) {
  const cv = document.createElement('canvas'); cv.width = F.W; cv.height = F.H;
  const c = cv.getContext('2d'), alt = (F.H - F.ROD) / 2, hora = fotoHora != null ? fotoHora : 0.35;
  try { await document.fonts.load('48px "Lilita One"'); } catch (e) {}
  const depois = Iso3D.fotoFrente(F.W, alt);   // primeiro o de agora: o "antes" desmonta a sala
  const antes = Iso3D.fotoFrente(F.W, alt, salaAntiga(), [2.37, 0.52, 0.72]);   // o ponto é o troféu nas caixas velhas
  fotoCeu(c, 0, F.W, alt, 0.35); c.drawImage(antes.c, 0, 0);
  c.fillStyle = 'rgba(58, 48, 40, .16)'; c.fillRect(0, 0, F.W, alt);   // um tom envelhecido
  fotoCeu(c, alt, F.W, alt, hora); c.drawImage(depois.c, 0, alt);
  c.fillStyle = '#ffffff'; c.fillRect(0, alt - 5, F.W, 10);
  fotoEtiqueta(c, 'Antes', 40, F.topo, '#6b5a4a'); fotoEtiqueta(c, `Depois · dia ${estado.dia}`, 40, alt + 36, '#ff9f1c');
  await fotoRodape(c, F);
  return { blob: await fotoArquivo(cv), trofeu: [antes.xy[0], antes.xy[1] * alt / F.H] };
}

// guarda o momento nos dois formatos; a tela de compartilhar só troca qual aparece
async function tirarFoto() {
  const bt = $('foto-tirar'); if (bt.disabled) return;
  bt.disabled = true;
  try {
    const hora = fotoHora != null ? fotoHora : (estado.negocio.aberto ? estado.negocio.progressoDia : 0.35);
    const salas = {}; for (const f in FOTO_FMT) salas[f] = Iso3D.foto(FOTO_FMT[f].W, FOTO_FMT[f].H - FOTO_FMT[f].ROD);
    const fl = document.createElement('div'); fl.className = 'foto-flash'; document.body.appendChild(fl); setTimeout(() => fl.remove(), 450);
    som('moeda');
    await mostrarFoto(salas, hora);
  } catch (e) { console.error(e); toast('Não deu para tirar a foto', '📷'); }
  bt.disabled = false;
}

async function mostrarFoto(salas, hora) {
  const emp = (estado.empresa && estado.empresa.nome) || '';
  const slug = emp.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sala';
  const prontas = {}, urls = [];
  let fmt = FOTO_FMT[cfg.fotoFormato] ? cfg.fotoFormato : 'stories', tipo = 'agora', atual = null, vez = 0;
  const el = document.createElement('div');
  el.className = 'foto-previa'; el.id = 'foto-previa';
  el.innerHTML = `
    <div class="foto-quadro">
      <div class="foto-opcoes">
        <div class="foto-chips" role="group" aria-label="O que mostrar"><button type="button" data-tipo="agora">Agora</button><button type="button" data-tipo="antes">Antes e depois</button></div>
        <div class="foto-chips" role="group" aria-label="Formato">${Object.entries(FOTO_FMT).map(([k, f]) => `<button type="button" data-fmt="${k}">${f.nome}</button>`).join('')}</div>
      </div>
      <img alt="Foto da sua sala">
      <div class="foto-acoes">
        <button type="button" class="btn btn-primario" id="foto-compartilhar" hidden>Compartilhar</button>
        <a class="btn" id="foto-salvar">Salvar imagem</a>
        <button type="button" class="btn" id="foto-outra">Tirar outra</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  const img = el.querySelector('img'), bC = $('foto-compartilhar'), bS = $('foto-salvar');
  const mostrar = async () => {
    const chave = tipo + '-' + fmt, minha = ++vez;
    el.querySelectorAll('[data-tipo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tipo === tipo));
    el.querySelectorAll('[data-fmt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fmt === fmt));
    if (!prontas[chave]) {
      img.classList.add('revelando');
      await new Promise(ok => setTimeout(ok, 40));   // deixa o botão responder antes do trabalho pesado
      try {
        const r = tipo === 'antes' ? await montarAntesDepois(FOTO_FMT[fmt]) : { blob: await montarFoto(FOTO_FMT[fmt], salas[fmt], hora) };
        const nome = `imperio-${slug}${tipo === 'antes' ? '-antes-e-depois' : ''}.jpg`;
        r.url = URL.createObjectURL(r.blob); r.nome = nome; r.arq = new File([r.blob], nome, { type: 'image/jpeg' }); urls.push(r.url);
        prontas[chave] = r;
      } catch (e) { console.error(e); img.classList.remove('revelando'); toast('Não deu para montar a imagem', '📷'); return; }
    }
    if (minha !== vez || !el.isConnected) return;
    atual = prontas[chave]; img.src = atual.url; img.classList.remove('revelando');
    bS.href = atual.url; bS.download = atual.nome;
    const pode = !!(navigator.canShare && navigator.canShare({ files: [atual.arq] }));
    bC.hidden = !pode; bS.classList.toggle('btn-primario', !pode);
  };
  el.querySelectorAll('[data-tipo]').forEach(b => b.onclick = () => { tipo = b.dataset.tipo; mostrar(); });
  el.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => { fmt = cfg.fotoFormato = b.dataset.fmt; salvarCfg(); mostrar(); });
  const fechar = () => { el.remove(); setTimeout(() => urls.forEach(u => URL.revokeObjectURL(u)), 1000); };
  $('foto-outra').onclick = fechar;
  bS.onclick = () => { if (typeof evento === 'function') evento('foto_salva', { tipo, formato: fmt }); };
  bC.onclick = async () => {
    try {
      await navigator.share({ files: [atual.arq], title: 'Do Zero ao Império', text: tipo === 'antes' ? 'Olha como era e como ficou o meu escritório em Do Zero ao Império!' : 'Olha como está ficando o meu escritório em Do Zero ao Império!' });
      if (typeof evento === 'function') evento('foto_compartilhada', { tipo, formato: fmt });
    } catch (e) { /* cancelou */ }
  };
  // segredo: tocar no troféu da foto antiga
  img.onclick = e => {
    if (!atual || !atual.trofeu || achou('trofeu')) return;
    const r = img.getBoundingClientRect(), dx = e.clientX - r.left - atual.trofeu[0] * r.width, dy = e.clientY - r.top - atual.trofeu[1] * r.height;
    if (Math.hypot(dx, dy) < Math.max(26, r.width * 0.07)) { fechar(); sairModoFoto(); acharPista('trofeu'); }
  };
  await mostrar();
}

addEventListener('keydown', e => { if (e.key === 'Escape' && modoFoto) { const p = $('foto-previa'); if (p) $('foto-outra').click(); else sairModoFoto(); } });
