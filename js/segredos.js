// =============================================================
//  v2.51 · O MISTÉRIO DE 1998 E AS VISITAS RARAS
//  O que aconteceu na sala em 1998? São sete pistas; as três
//  primeiras já estão no jogo e as outras chegam depois.
//  O que foi descoberto fica na conta (vale para todos os jogos).
//  Carrega antes de game.js.
// =============================================================
const PISTA_OURO = 5, TOTAL_PISTAS = 7;
const PISTAS = {
  trofeu: { icone: '🎳', nome: 'O troféu de boliche', dica: 'O passado fica guardado em caixas velhas. Se as suas já foram embora, uma foto de antes ainda mostra.',
    texto: 'Debaixo da poeira aparece uma placa: “Campeões de 1998 · Equipe da Sala”. São quatro nomes. O primeiro é Ernesto. O último foi riscado com força.' },
  hora: { icone: '🕰️', nome: 'A hora que não existe', dica: 'O relógio desta sala nunca atrasa. Mas, de vez em quando, ele mente.',
    texto: 'Os ponteiros andaram para trás e o relógio marcou 19:98. Essa hora não existe. No verso, alguém gravou: “parei quando ele saiu”.' },
  recado: { icone: '✍️', nome: 'O recado na parede', dica: 'Parede consertada guarda segredo até ser pintada. Depois da tinta, só a noite mostra. O modo foto sabe esperar por ela.',
    texto: '“Não vendam a sala. Eu volto. 1998.” A letra não é a do Tio Ernesto.' },
};
const VISITAS_RARAS = {
  gato: { icone: '🐈', nome: 'Boleto', texto: 'Ninguém sabe de quem é este gato. A vizinhança chama de Boleto: aparece sem avisar e sempre volta.' },
  ovni: { icone: '🛸', nome: 'Luzes no céu', texto: 'Passou uma nave, parou o tempo e levou a planta seca que você jogou fora. A planta, pelo menos, viu o mundo.' },
};
// chance por dia do jogo (um dia dura 20 s) e descanso em horas de verdade depois de aparecer
const VISITA_CFG = { gato: { dia: 10, primeira: 0.12, depois: 0.04, descanso: 12 }, ovni: { dia: 25, primeira: 0.03, depois: 0.015, descanso: 72 } };

const segredos = () => { const c = conta(); if (!c.segredos || typeof c.segredos !== 'object') c.segredos = {}; return c.segredos; };
const achou = id => !!segredos()[id];
const pistasAchadas = () => Object.keys(PISTAS).filter(achou).length;
const misterioLiberado = () => !!estado.conta && (!!segredos().aviso || pistasAchadas() > 0);
function anotarSegredo(id) { segredos()[id] = Date.now(); salvarConta(); salvar(); }

// ---------- pistas ----------
function acharPista(id) {
  if (!PISTAS[id] || !estado.conta) return;
  if (achou(id)) return falar([{ quem: estado.nome, retrato: PISTAS[id].icone, texto: PISTAS[id].texto }]);
  anotarSegredo(id);
  ganharDiamantes(PISTA_OURO, `pista de 1998: ${PISTAS[id].nome}`);
  registrar(`🕵️ Pista de 1998: ${PISTAS[id].nome}.`);
  if (typeof evento === 'function') evento('pista_' + id, { total: pistasAchadas() });
  som('evento'); salvar(); render();
  abrirMisterio(id);
}

function abrirMisterio(nova) {
  const p = nova && PISTAS[nova], n = pistasAchadas();
  const linha = ([id, x]) => `<li class="pista ${achou(id) ? 'achada' : ''}"><span class="pista-icone">${achou(id) ? x.icone : '❔'}</span>
    <div><strong>${achou(id) ? x.nome : 'Pista escondida'}</strong><small>${achou(id) ? x.texto : x.dica}</small></div></li>`;
  const visitas = Object.entries(VISITAS_RARAS).map(([id, v]) => `<li class="pista ${achou(id) ? 'achada' : ''}"><span class="pista-icone">${achou(id) ? v.icone : '❔'}</span>
    <div><strong>${achou(id) ? v.nome : 'Ainda não apareceu'}</strong>${achou(id) ? `<small>${v.texto}</small>` : ''}</div></li>`).join('');
  abrirOverlay(p ? `
    <div class="card card-misterio">
      <div class="card-emoji">${p.icone}</div>
      <h2>${p.nome}</h2>
      <p class="pista-texto">${p.texto}</p>
      <p class="sub-card">Pista ${n} de ${TOTAL_PISTAS} · +${PISTA_OURO} barras de ouro</p>
      <div class="acoes"><button class="btn" id="mt-todas">Ver o caderno</button><button class="btn btn-primario" id="mt-ok">Continuar</button></div>
    </div>` : `
    <div class="card card-misterio">
      <h2>O mistério de 1998</h2>
      <p class="sub-card">O que aconteceu nesta sala? Você achou ${n} de ${TOTAL_PISTAS} pistas.</p>
      <ul class="pistas">${Object.entries(PISTAS).map(linha).join('')}
        <li class="pista"><span class="pista-icone">🔒</span><div><strong>Mais ${TOTAL_PISTAS - Object.keys(PISTAS).length} pistas</strong><small>Ainda não chegaram. Fique de olho nas próximas versões.</small></div></li></ul>
      <h3>Visitas raras</h3>
      <ul class="pistas">${visitas}</ul>
      <div class="acoes"><button class="btn btn-primario" id="mt-ok">Fechar</button></div>
    </div>`, 'fechavel');
  $('mt-ok').onclick = fecharOverlay;
  if ($('mt-todas')) $('mt-todas').onclick = () => abrirMisterio();
}

// toques na sala; devolve true quando o toque era de um segredo
let toquesCaixa = 0;
function tocarSegredo(id) {
  if (id === 'caixas' && !achou('trofeu')) {
    toquesCaixa++;
    if (toquesCaixa < 2) return false;   // o primeiro toque continua com a fala de sempre
    if (toquesCaixa === 2) falar([{ quem: estado.nome, retrato: '🎳', texto: 'O troféu tem uma placa embaixo da poeira. Mais uma esfregada e dá para ler...' }]);
    else acharPista('trofeu');
    return true;
  }
  if (id === 'relogio') {
    if (hora98Ativa()) { acharPista('hora'); return true; }
    if (typeof modoFoto !== 'undefined' && modoFoto) return true;
    const min = Math.floor(480 + (estado.negocio.aberto ? estado.negocio.progressoDia : 0.35) * 600);
    falar([{ quem: estado.nome, retrato: '🕰️', texto: `São ${Math.floor(min / 60)}h${String(Math.floor(min % 60 / 10) * 10).padStart(2, '0')}. O tio jura que este relógio nunca atrasou.${achou('hora') ? '' : ' Quase nunca.'}` }]);
    return true;
  }
  if (id === 'recado98') { if (typeof sairModoFoto === 'function') sairModoFoto(); acharPista('recado'); return true; }
  if (id === 'gato') { tocarGato(); return true; }
  if (id === 'ovni') return true;
  return false;
}

// ---------- 19:98 ----------
let hora98Ate = 0;
const hora98Ativa = () => performance.now() < hora98Ate;
function comecarHora98() {
  hora98Ate = performance.now() + 12000;
  Iso.set({ hora98: true }); som('tique');
  setTimeout(() => { if (!hora98Ativa()) { Iso.set({ hora98: false }); if (typeof atualizarRelogio === 'function' && emJogo()) atualizarRelogio(); } }, 12100);
}
document.addEventListener('click', e => { if (hora98Ativa() && emJogo() && !ocupado() && e.target.closest && e.target.closest('.relogio-info')) acharPista('hora'); });

// ---------- visitas ----------
function tocarGato() {
  if (typeof modoFoto !== 'undefined' && modoFoto) { if (Iso.carinho) Iso.carinho(); som('ronrom'); return; }
  const v = VISITAS_RARAS.gato;
  abrirOverlay(`
    <div class="card card-misterio">
      <div class="card-emoji">${v.icone}</div>
      <h2>${v.nome}</h2>
      <p class="pista-texto">${v.texto}</p>
      <div class="acoes"><button class="btn" id="gt-carinho">Fazer carinho</button><button class="btn btn-primario" id="gt-foto">Tirar foto</button></div>
    </div>`, 'fechavel');
  som('ronrom');
  $('gt-carinho').onclick = () => { fecharOverlay(); if (Iso.carinho) Iso.carinho(); som('ronrom'); };
  $('gt-foto').onclick = () => abrirModoFoto();
}
// o motor 3D avisa o que está acontecendo na cena
function aoVisitar(tipo, que) {
  if (!estado.conta) return;
  if (que === 'chegou') {
    const nova = !achou(tipo);
    segredos()[tipo + 'Ult'] = Date.now(); if (nova) segredos()[tipo] = Date.now();
    salvarConta(); som(tipo === 'gato' ? 'miau' : 'nave');
    if (typeof evento === 'function') evento('visita_' + tipo, { primeira: nova ? 1 : 0 });
    if (nova) registrar(`${VISITAS_RARAS[tipo].icone} ${VISITAS_RARAS[tipo].texto}`);
  }
  if (que === 'xicara') { som('xicara'); toast('O gato derrubou o café e dormiu no teclado', '🐈'); }
  if (que === 'saiu' && tipo === 'ovni' && emJogo()) toast('O relógio parou por alguns segundos. A planta seca sumiu.', '🛸');
}

// ---------- sorteio do dia ----------
let segredoDia = 0, planoSegredo = null;
const horasDesde = ts => (Date.now() - (ts || 0)) / 36e5;
function sortearSegredos() {
  const d = estado.dia, plano = { gato: 0, ovni: 0, hora: 0 };
  const sorteia = tipo => { const c = VISITA_CFG[tipo]; return d >= c.dia && horasDesde(segredos()[tipo + 'Ult']) >= c.descanso && Math.random() < (achou(tipo) ? c.depois : c.primeira); };
  if (sorteia('gato')) plano.gato = 0.1 + Math.random() * 0.5;
  else if (sorteia('ovni')) plano.ovni = 0.93;
  if (!plano.ovni && d >= 5 && (achou('hora') ? Math.random() < 0.02 : d % 5 === 0)) plano.hora = 0.7;
  return plano;
}
function segredosTick() {
  if (!estado.conta || visitaAtual) return;
  const n = estado.negocio, d = estado.dia;
  if (segredoDia !== d) { segredoDia = d; planoSegredo = sortearSegredos(); }
  // o tio puxa o assunto pelo celular, uma vez só
  if (d >= 6 && !segredos().aviso && n.progressoDia > 0.4) {
    anotarSegredo('aviso');
    estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Achei uma foto da sala de 1998. Nunca te contei o que aconteceu aí, né? Deixa pra lá. Se achar alguma coisa estranha, me fala. (Anotei no ☰ Menu: O mistério de 1998)' });
    estado.naoLidas++; som('notificacao'); render(); salvar();
  }
  if (!planoSegredo) return;
  if (planoSegredo.hora && n.progressoDia >= planoSegredo.hora) { planoSegredo.hora = 0; comecarHora98(); }
  ['gato', 'ovni'].forEach(tipo => {
    if (planoSegredo[tipo] && n.progressoDia >= planoSegredo[tipo]) { planoSegredo[tipo] = 0; if (Iso.visita && !(typeof obraAberta !== 'undefined' && obraAberta)) Iso.visita(tipo); }
  });
}
// a nave para o tempo enquanto está na cena
const tempoParado = () => !!(Iso.visitaAtual && Iso.visitaAtual() === 'ovni');
