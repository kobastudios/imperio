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

// monta a imagem: céu da hora + a sala em 3D + rodapé com o nome do jogo
async function tirarFoto() {
  const bt = $('foto-tirar'); if (bt.disabled) return;
  bt.disabled = true;
  try {
    const W = 1080, H = 1350, ROD = 150;   // 4:5, o formato que melhor ocupa o feed
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const h = fotoHora != null ? fotoHora : (estado.negocio.aberto ? estado.negocio.progressoDia : 0.35);
    const [topo, base] = typeof corDoCeu === 'function' ? corDoCeu(h) : ['#7fb5e8', '#e3f0f8'];
    const g = c.createLinearGradient(0, 0, 0, H - ROD); g.addColorStop(0, topo); g.addColorStop(1, base);
    c.fillStyle = g; c.fillRect(0, 0, W, H - ROD);
    const gl = Iso3D.foto();   // desenha um quadro agora e devolve o canvas (tem que copiar na mesma hora)
    const r = Math.max(W / gl.width, (H - ROD) / gl.height), w = gl.width * r, hh = gl.height * r;
    c.drawImage(gl, (W - w) / 2, (H - ROD - hh) / 2, w, hh);
    // flash
    const fl = document.createElement('div'); fl.className = 'foto-flash'; document.body.appendChild(fl); setTimeout(() => fl.remove(), 450);
    som('moeda');
    // rodapé
    c.fillStyle = '#14213d'; c.fillRect(0, H - ROD, W, ROD);
    c.fillStyle = '#ff9f1c'; c.fillRect(0, H - ROD, W, 8);
    const icone = await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'icones/icone-192.png'; });
    let x = 44;
    if (icone) { c.save(); const s = 96, y = H - ROD / 2 - s / 2 + 4; c.beginPath(); c.roundRect ? c.roundRect(x, y, s, s, 22) : c.rect(x, y, s, s); c.clip(); c.drawImage(icone, x, y, s, s); c.restore(); x += 122; }
    try { await document.fonts.load('48px "Lilita One"'); } catch (e) {}
    c.fillStyle = '#ffffff'; c.textBaseline = 'alphabetic';
    c.font = '52px "Lilita One", Fredoka, sans-serif'; c.fillText('Do Zero ao Império', x, H - ROD / 2 + 4);
    const emp = (estado.empresa && estado.empresa.nome) || '';
    c.fillStyle = '#c9d3ea'; c.font = '600 30px Fredoka, "Segoe UI", sans-serif';
    c.fillText(emp ? `${emp} · nível ${estado.metas.nivel}` : `Nível ${estado.metas.nivel}`, x, H - ROD / 2 + 48);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.92));
    const nome = `imperio-${(emp || 'sala').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sala'}.jpg`;
    mostrarFoto(blob, nome);
  } catch (e) { console.error(e); toast('Não deu para tirar a foto', '📷'); }
  bt.disabled = false;
}

function mostrarFoto(blob, nome) {
  const url = URL.createObjectURL(blob), arq = new File([blob], nome, { type: 'image/jpeg' });
  const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [arq] }));
  const el = document.createElement('div');
  el.className = 'foto-previa'; el.id = 'foto-previa';
  el.innerHTML = `
    <div class="foto-quadro">
      <img src="${url}" alt="Foto da sua sala">
      <div class="foto-acoes">
        ${podeCompartilhar ? '<button type="button" class="btn btn-primario" id="foto-compartilhar">Compartilhar</button>' : ''}
        <a class="btn ${podeCompartilhar ? '' : 'btn-primario'}" id="foto-salvar" href="${url}" download="${nome}">Salvar imagem</a>
        <button type="button" class="btn" id="foto-outra">Tirar outra</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  const fechar = () => { el.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  $('foto-outra').onclick = fechar;
  $('foto-salvar').onclick = () => { if (typeof evento === 'function') evento('foto_salva', {}); };
  if (podeCompartilhar) $('foto-compartilhar').onclick = async () => {
    try { await navigator.share({ files: [arq], title: 'Do Zero ao Império', text: 'Olha como está ficando o meu escritório em Do Zero ao Império!' }); if (typeof evento === 'function') evento('foto_compartilhada', {}); }
    catch (e) { /* cancelou */ }
  };
}

addEventListener('keydown', e => { if (e.key === 'Escape' && modoFoto) { const p = $('foto-previa'); if (p) p.remove(); else sairModoFoto(); } });
