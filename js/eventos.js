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
// ---------- calendário do jogo: o dia 1 é 1º de janeiro, meses de 30 dias ----------
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesDoAno = () => Math.floor((estado.dia - 1) / 30) % 12;          // 0 = janeiro
const diaDoMes = () => ((estado.dia - 1) % 30) + 1;
const ehData = (mes, dia) => mesDoAno() === mes && diaDoMes() === dia;
// temporada do ano: cada mês tem um ritmo de procura (ver SAZONALIDADE em data-rotina.js)
const tabelaSazonal = () => SAZONALIDADE[estado.segmento] || (estado.segmento && op().presencial ? SAZONALIDADE.presencial : SAZONALIDADE.online);
const multSazonal = (mes = mesDoAno()) => estado.segmento ? tabelaSazonal()[mes] : 1;
// decoração temática ativa (Natal, Festa Junina...)
const temaAtivo = () => { const m = modsDo('tema')[0]; return m ? m.tema : null; };

const podeAcontecer = ev => {
  if (typeof eventoEvitado === 'function' && eventoEvitado(ev.id)) return false;   // v1.35: equipe de apoio evita
  const visto = evs().vistos[ev.id];
  if (ev.unico && visto !== undefined) return false;
  if (visto !== undefined && estado.dia - visto < (ev.repetirApos || EVENTOS_CONFIG.repetirApos)) return false;
  try { return ev.cond(); } catch (err) { return false; }
};

function eventosDia(podeSortear) {
  const e = evs();
  e.mods.forEach(m => m.dias--);
  e.mods.filter(m => m.dias <= 0).forEach(m => toast(`Fim do efeito: ${m.rotulo}`, m.icone));
  e.mods = e.mods.filter(m => m.dias > 0);
  if (!podeSortear || estado.negocio.totalClientes < EVENTOS_CONFIG.clientesMin) return;
  if (typeof rivaisDia === 'function' && rivaisDia()) return;   // v1.71: chegada, jogada ou derrota de um rival
  if (typeof problemasDia === 'function' && problemasDia()) return;   // v2.56: problemas na rede (problemas.js)
  if (contratosDia()) return;   // v2.67: proposta de contrato (contratos.js)
  // datas do calendário (Natal, Black Friday...) acontecem sempre no dia marcado
  const datado = EVENTOS.find(ev => ev.data && ehData(...ev.data) && podeAcontecer(ev));
  if (datado) return mostrarEvento(datado);
  // eventos especiais (ex.: Receita cobrando imposto atrasado) furam a fila quando a condição aparece
  const especial = EVENTOS.find(ev => ev.especial && podeAcontecer(ev) && Math.random() < (ev.chance || 0.2));
  if (especial) return mostrarEvento(especial);
  if (estado.dia - e.ultimo < EVENTOS_CONFIG.intervaloMin || Math.random() > EVENTOS_CONFIG.chanceDia * dif().eventos) return;
  const ev = sortearEvento();
  if (ev) mostrarEvento(ev);
}

// ---------- compromissos de vários meses (ex.: sócio investidor) ----------
// chamado no fechamento do mês, antes de calcular o relatório final
function obrigacoesMes(rel) {
  const e = evs();
  e.obrigacoes = (e.obrigacoes || []).filter(o => o.meses > 0);
  e.obrigacoes.forEach(o => {
    o.meses--;
    if (o.tipo === 'socio' && rel.lucro > 0) {
      const v = Math.round(rel.lucro * o.pct);
      estado.dinheiro -= v;
      rel.socio = (rel.socio || 0) + v;
      rel.lucro -= v;
    }
    if (o.tipo === 'imposto') {
      estado.dinheiro -= o.valor;
      rel.parcImposto = (rel.parcImposto || 0) + o.valor;
      rel.lucro -= o.valor;
    }
    if (o.meses <= 0) { registrar(`${o.icone} Fim do acordo: ${o.rotulo}.`); toast(`Fim do acordo: ${o.rotulo}`, o.icone); }
  });
  e.obrigacoes = e.obrigacoes.filter(o => o.meses > 0);
}

function sortearEvento() {
  const candidatos = EVENTOS.filter(ev => !ev.data && !ev.especial && podeAcontecer(ev));
  const peso = ev => typeof ev.peso === 'function' ? ev.peso() : ev.peso;
  let total = candidatos.reduce((s, ev) => s + peso(ev), 0), r = Math.random() * total;
  for (const ev of candidatos) { r -= peso(ev); if (r <= 0) return ev; }
  return candidatos[0] || null;
}

// ---------- cartão do evento ----------
// v1.84: a dica "US$ 300 · +1 reputação · força do Rui −6" vira selinhos coloridos (bom = verde, ruim = vermelho, custo = dourado)
function chipsDica(dica) {
  return String(dica || '').split(' · ').filter(Boolean).map(p => {
    const t = p.trim(), forca = /força d/i.test(t);
    const menos = /[−-]\s?\d/.test(t), mais = /\+\s?(US\$\s?)?\d/.test(t);
    const gasto = /^(insumos|salário|imposto|aluguel|contas|juros)|na folha|encargos|^\+US\$[^·]*\/mês/i.test(t), sorte = /chance/i.test(t);   // v2.67: nestes, subir é ruim e cair é bom
    let tipo = 'neutro';
    if (sorte) tipo = 'neutro';
    else if (forca || gasto) tipo = menos ? 'bom' : mais ? 'ruim' : 'neutro';
    else if (/^[−-]?US\$/.test(t)) tipo = 'custo';
    else if (menos) tipo = 'ruim';
    else if (mais || /^(resolve|recebe)/.test(t)) tipo = 'bom';
    return `<span class="ev-chip ev-${tipo}">${esc(t)}</span>`;
  }).join('');
}
function mostrarEvento(ev) {
  const ctx = ev.preparar ? ev.preparar() : {};
  if (!ctx) return;
  evs().ultimo = estado.dia;
  evs().vistos[ev.id] = estado.dia;
  if (!ev.reaberto) stat('eventos');
  som('evento');
  const escolhas = ev.escolhas(ctx);
  const algumaCabe = escolhas.some(c => !c.custo || c.custo <= estado.dinheiro);

  abrirOverlay(`
    <div class="card card-evento">
      <div class="evento-selo">${ev.selo || 'Imprevisto'} · Dia ${estado.dia}</div>
      <div class="card-emoji evento-emoji">${ev.icone}</div>
      <h2>${esc(ev.titulo)}</h2>
      <p class="evento-texto">${esc(ev.texto(ctx))}</p>
      <div class="evento-pergunta">O que você faz?</div>
      <div class="evento-escolhas">
        ${escolhas.map((c, i) => `
          <button class="evento-escolha" data-escolha="${i}" ${c.custo && c.custo > estado.dinheiro && algumaCabe ? 'disabled' : ''}>
            <span class="ev-num">${i + 1}</span>
            <span class="ev-txt"><strong>${esc(c.rotulo)}</strong><span class="ev-chips">${chipsDica(c.dica)}</span></span>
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
