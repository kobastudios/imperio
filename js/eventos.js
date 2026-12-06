// =============================================================
//  EVENTOS — sorteio, efeitos temporários e cartão de escolha
// =============================================================

const evs = () => estado.eventos;

function garantirEstadoEventos() {
  estado.eventos = estado.eventos || { mods: [], ultimo: 0, vistos: {} };
}

// ---------- ajudantes usados pelos eventos ----------
const pagar = v => { estado.dinheiro -= v; };
const ganhar = v => { estado.dinheiro += v; };
const mudarRep = v => { estado.reputacao = Math.max(0, Math.min(100, estado.reputacao + v)); };
const temMod = id => !!estado.eventos && evs().mods.some(m => m.id === id);
function addMod(m) {
  evs().mods = evs().mods.filter(x => x.id !== m.id);   // o mesmo efeito não acumula
  evs().mods.push({ ...m });
}

// ---------- efeitos na simulação ----------
const modsDo = tipo => estado.eventos ? evs().mods.filter(m => m.tipo === tipo) : [];
const multEventoProcura = () => modsDo('procura').reduce((p, m) => p * (1 + m.valor), 1);
const multEventoInsumos = () => modsDo('insumos').reduce((p, m) => p * (1 + m.valor), 1);
const menosMoveis = () => modsDo('moveis').reduce((s, m) => s + m.valor, 0);
const menosPessoas = () => modsDo('pessoas').reduce((s, m) => s + m.valor, 0);
const fechadoPorEvento = () => { const m = modsDo('fechado')[0]; return m ? `${m.icone} ${m.rotulo}` : null; };

function alertasNaSala() {
  if (!estado.eventos) return [];
  return modsDo('moveis').filter(m => estado.moveis[m.alvo]).map(m => {
    const mv = estado.moveis[m.alvo], [w, d] = tamanhoMovel(defMovel(mv.tipo), mv.rot);
    return { x: mv.x + w / 2, y: mv.y + d / 2, icone: m.icone };
  });
}

// ---------- fim do dia ----------
function eventosDia(podeSortear) {
  const e = evs();
  e.mods.forEach(m => m.dias--);
  e.mods.filter(m => m.dias <= 0).forEach(m => toast(`Fim do efeito: ${m.rotulo}`, m.icone));
  e.mods = e.mods.filter(m => m.dias > 0);
  if (!podeSortear || estado.negocio.totalClientes < EVENTOS_CONFIG.clientesMin) return;
  if (estado.dia - e.ultimo < EVENTOS_CONFIG.intervaloMin || Math.random() > EVENTOS_CONFIG.chanceDia) return;
  const ev = sortearEvento();
  if (ev) mostrarEvento(ev);
}

function sortearEvento() {
  const e = evs();
  const candidatos = EVENTOS.filter(ev => {
    const visto = e.vistos[ev.id];
    if (ev.unico && visto !== undefined) return false;
    if (visto !== undefined && estado.dia - visto < EVENTOS_CONFIG.repetirApos) return false;
    try { return ev.cond(); } catch (err) { return false; }
  });
  const peso = ev => typeof ev.peso === 'function' ? ev.peso() : ev.peso;
  let total = candidatos.reduce((s, ev) => s + peso(ev), 0), r = Math.random() * total;
  for (const ev of candidatos) { r -= peso(ev); if (r <= 0) return ev; }
  return candidatos[0] || null;
}

// ---------- cartão do evento ----------
function mostrarEvento(ev) {
  const ctx = ev.preparar ? ev.preparar() : {};
  if (!ctx) return;
  evs().ultimo = estado.dia;
  evs().vistos[ev.id] = estado.dia;
  stat('eventos');
  const escolhas = ev.escolhas(ctx);
  const algumaCabe = escolhas.some(c => !c.custo || c.custo <= estado.dinheiro);

  abrirOverlay(`
    <div class="card card-evento">
      <div class="evento-selo">Imprevisto · Dia ${estado.dia}</div>
      <div class="card-emoji evento-emoji">${ev.icone}</div>
      <h2>${esc(ev.titulo)}</h2>
      <p>${esc(ev.texto(ctx))}</p>
      <div class="evento-escolhas">
        ${escolhas.map((c, i) => `
          <button class="evento-escolha" data-escolha="${i}" ${c.custo && c.custo > estado.dinheiro && algumaCabe ? 'disabled' : ''}>
            <strong>${esc(c.rotulo)}</strong><small>${esc(c.dica)}</small>
          </button>`).join('')}
      </div>
    </div>`);
  ui.overlay.querySelectorAll('[data-escolha]').forEach(b => b.onclick = () => {
    const c = escolhas[+b.dataset.escolha];
    const resultado = c.fazer(ctx);
    registrar(`${ev.icone} ${ev.titulo} — ${c.rotulo}.`);
    salvar(); render();
    abrirOverlay(`
      <div class="card card-evento">
        <div class="card-emoji evento-emoji">${ev.icone}</div>
        <h2>${esc(ev.titulo)}</h2>
        <p class="evento-resultado">${esc(resultado)}</p>
        <div class="acoes"><button class="btn btn-primario" id="evento-ok">Continuar</button></div>
      </div>`);
    $('evento-ok').onclick = fecharOverlay;
  });
}
