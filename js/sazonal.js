// =============================================================
//  EVENTOS SAZONAIS (v1.74): Natal, e depois Páscoa, Halloween,
//  patrocinador... Cada evento tem data de início e fim (relógio
//  real), uma moeda própria (🎁 no Natal), missões, uma trilha de
//  prêmios pessoais (móveis exclusivos, 💎 e troféus) e um placar
//  online com pódio 🥇🥈🥉. O progresso fica na conta (estado.conta),
//  então continua mesmo se a pessoa começar um jogo novo.
//  Justo para quem começou agora: os pontos diários têm teto, e as
//  missões medem o que você fez durante o evento, não o tamanho do império.
// =============================================================

const EVENTOS_SAZONAIS = [
  {
    id: 'natal2026', tema: 'natal', icone: '🎄', nome: 'Natal do Império', moeda: '🎁', moedaNome: 'presentes',
    // v2.27: textos de cada evento (antes o Natal estava escrito direto nas telas)
    curto: 'Natal', art: 'o', missaoDe: 'de Natal', brindeTexto: 'uma Árvore de Natal', resumo: '⛄🎀🎁🛷🦌 Seis enfeites exclusivos', podioTexto: 'troféus que só existem neste Natal', clima: '🛍️ Clima de Natal',
    inicio: Date.UTC(2026, 11, 14, 3), fim: Date.UTC(2026, 11, 27, 3),     // até 26/12, 23h59 (Brasília)
    procura: 0.12,                                                       // clima de Natal: mais gente na rua
    diario: 10, porClientes: 5, tetoClientesDia: 30,                     // 🎁 por dia jogado; 1 🎁 a cada 5 clientes (até 30/dia)
    brinde: 'arvoreNatal',
    missoes: [
      { id: 'arvore', icone: '🎄', nome: 'Monte a árvore', desc: 'Coloque a Árvore de Natal no escritório', pts: 20, ok: ev => temMovelNoEscritorio('arvoreNatal') },
      { id: 'cli50', icone: '🤝', nome: 'Movimento de fim de ano', desc: 'Atenda 50 clientes durante o evento', pts: 30, ok: ev => ev.clientes >= 50, prog: ev => [ev.clientes, 50] },
      { id: 'campanha', icone: '📣', nome: 'Promoção de Natal', desc: 'Lance uma campanha de marketing durante o evento', pts: 20, ok: ev => ev.campanhas >= 1 },
      { id: 'dias3', icone: '📅', nome: 'Visita de fim de ano', desc: 'Jogue em 3 dias diferentes do evento', pts: 30, ok: ev => ev.dias.length >= 3, prog: ev => [ev.dias.length, 3] },
      { id: 'lucro', icone: '💵', nome: 'Décimo terceiro', desc: 'Feche um mês com lucro durante o evento', pts: 30, ok: ev => ev.mesesLucro >= 1 },
      { id: 'enfeites', icone: '✨', nome: 'Escritório natalino', desc: 'Tenha 3 enfeites de Natal no escritório', pts: 40, ok: ev => enfeitesNoEscritorio('natal') >= 3, prog: () => [enfeitesNoEscritorio('natal'), 3] },
      { id: 'cli300', icone: '🎅', nome: 'Noite feliz', desc: 'Atenda 300 clientes durante o evento', pts: 60, ok: ev => ev.clientes >= 300, prog: ev => [ev.clientes, 300] },
      { id: 'dias7', icone: '🔥', nome: 'Espírito de Natal', desc: 'Jogue em 7 dias diferentes do evento', pts: 60, ok: ev => ev.dias.length >= 7, prog: ev => [ev.dias.length, 7] },
    ],
    trilha: [
      { pts: 60, icone: '⛄', nome: 'Boneco de neve', item: 'bonecoNeve', diamantes: 10 },
      { pts: 100, icone: '🎀', nome: 'Porta com guirlanda', item: 'guirlanda' },   // v2.26: 100, 220 e 400
      { pts: 150, icone: '🎁', nome: 'Pilha de presentes', item: 'pilhaPresentes', diamantes: 20 },
      { pts: 220, icone: '🛷', nome: 'Trenó do Noel', item: 'trenoNoel' },
      { pts: 300, icone: '🦌', nome: 'Rena de luz', item: 'renaLuz', diamantes: 30, trofeu: 'ev_natal2026_espirito' },
      { pts: 400, icone: '🎅', nome: 'Poltrona do Noel', item: 'poltronaNoel' },
      { pts: 500, icone: '🎅', nome: 'Noel dos Negócios', diamantes: 50, trofeu: 'ev_natal2026_noel' },
    ],
    trilhaAntiga: [60, 150, 300, 500],   // até a v2.25 a trilha era só esta, contada por posição
    podio: [   // prêmios do placar final (posição até)
      { ate: 1, diamantes: 500, trofeu: 'ev_natal2026_campeao', rotulo: '🥇 1º lugar' },
      { ate: 2, diamantes: 300, trofeu: 'ev_natal2026_vice', rotulo: '🥈 2º lugar' },
      { ate: 3, diamantes: 200, trofeu: 'ev_natal2026_terceiro', rotulo: '🥉 3º lugar' },
      { ate: 10, diamantes: 100, rotulo: 'Top 10' },
      { ate: 50, diamantes: 40, rotulo: 'Top 50' },
    ],
    maxPontos: 2000,
  },
  {   // v2.27: começa na hora em que o Natal acaba e vai até o Dia de Reis
    id: 'anonovo2027', tema: 'anonovo', icone: '🎆', nome: 'Virada do Império', moeda: '🥂', moedaNome: 'brindes',
    curto: 'Virada', art: 'a', missaoDe: 'da Virada', brindeTexto: 'um Letreiro 2027', resumo: '🍾🕛 Mesa do brinde, Relógio da virada', podioTexto: 'troféus que só existem nesta Virada', clima: '🛍️ Clima de festa',
    inicio: Date.UTC(2026, 11, 27, 3), fim: Date.UTC(2027, 0, 7, 3),      // de 27/12 até 06/01, 23h59 (Brasília)
    procura: 0.12, diario: 10, porClientes: 5, tetoClientesDia: 30,
    brinde: 'painel2027',
    missoes: [
      { id: 'painel', icone: '🎆', nome: 'Acenda o letreiro', desc: 'Coloque o Letreiro 2027 no escritório', pts: 20, ok: () => temMovelNoEscritorio('painel2027') },
      { id: 'cli50', icone: '🤝', nome: 'Últimos pedidos do ano', desc: 'Atenda 50 clientes durante o evento', pts: 30, ok: ev => ev.clientes >= 50, prog: ev => [ev.clientes, 50] },
      { id: 'campanha', icone: '📣', nome: 'Ano novo, cliente novo', desc: 'Lance uma campanha de marketing durante o evento', pts: 20, ok: ev => ev.campanhas >= 1 },
      { id: 'virada', icone: '🥂', nome: 'Brinde da virada', desc: 'Jogue no dia 31/12 ou no dia 01/01', pts: 40, ok: ev => ev.dias.includes('2026-12-31') || ev.dias.includes('2027-01-01') },
      { id: 'dias3', icone: '📅', nome: 'Contagem regressiva', desc: 'Jogue em 3 dias diferentes do evento', pts: 30, ok: ev => ev.dias.length >= 3, prog: ev => [ev.dias.length, 3] },
      { id: 'lucro', icone: '💵', nome: 'Começar no azul', desc: 'Feche um mês com lucro durante o evento', pts: 30, ok: ev => ev.mesesLucro >= 1 },
      { id: 'enfeites', icone: '✨', nome: 'Festa completa', desc: 'Tenha os 3 enfeites da Virada no escritório', pts: 40, ok: () => enfeitesNoEscritorio('anonovo') >= 3, prog: () => [enfeitesNoEscritorio('anonovo'), 3] },
      { id: 'cli300', icone: '🎉', nome: 'Casa cheia', desc: 'Atenda 300 clientes durante o evento', pts: 60, ok: ev => ev.clientes >= 300, prog: ev => [ev.clientes, 300] },
      { id: 'dias7', icone: '🔥', nome: 'Promessa cumprida', desc: 'Jogue em 7 dias diferentes do evento', pts: 60, ok: ev => ev.dias.length >= 7, prog: ev => [ev.dias.length, 7] },
    ],
    trilha: [
      { pts: 60, icone: '🍾', nome: 'Mesa do brinde', item: 'baldeEspumante', diamantes: 10 },
      { pts: 200, icone: '🕛', nome: 'Relógio da virada', item: 'relogioVirada', diamantes: 20 },
      { pts: 300, icone: '🥂', nome: 'Brinde do Império', diamantes: 30, trofeu: 'ev_anonovo2027_brinde' },
      { pts: 500, icone: '🎆', nome: 'Virada de Ouro', diamantes: 50, trofeu: 'ev_anonovo2027_ouro' },
    ],
    podio: [
      { ate: 1, diamantes: 500, trofeu: 'ev_anonovo2027_campeao', rotulo: '🥇 1º lugar' },
      { ate: 2, diamantes: 300, trofeu: 'ev_anonovo2027_vice', rotulo: '🥈 2º lugar' },
      { ate: 3, diamantes: 200, trofeu: 'ev_anonovo2027_terceiro', rotulo: '🥉 3º lugar' },
      { ate: 10, diamantes: 100, rotulo: 'Top 10' },
      { ate: 50, diamantes: 40, rotulo: 'Top 50' },
    ],
    maxPontos: 2000,
  },
  {   // v2.29: lançamento do jogo (v2.66: das 18h de 25/02 até 14/03)
    id: 'lancamento2027', tema: 'lancamento', icone: '🎉', nome: 'Grande Inauguração', moeda: '🎈', moedaNome: 'balões',
    curto: 'Estreia', art: 'a', missaoDe: 'da Inauguração', brindeTexto: 'a Placa "Estive no começo"', resumo: '✂️ Troféu de inauguração', podioTexto: 'troféus que só existem na Inauguração', clima: '🛍️ Clima de estreia',
    inicio: Date.UTC(2027, 1, 25, 21), fim: Date.UTC(2027, 2, 15, 3),      // 25/02 às 18h até 14/03, 23h59 (Brasília)
    procura: 0.12, diario: 10, porClientes: 5, tetoClientesDia: 30,
    brinde: 'placaComeco',
    missoes: [
      { id: 'placa', icone: '🎖️', nome: 'Eu estava lá', desc: 'Coloque a Placa "Estive no começo" no escritório', pts: 20, ok: () => temMovelNoEscritorio('placaComeco') },
      { id: 'cli50', icone: '🤝', nome: 'Casa aberta', desc: 'Atenda 50 clientes durante o evento', pts: 30, ok: ev => ev.clientes >= 50, prog: ev => [ev.clientes, 50] },
      { id: 'campanha', icone: '📣', nome: 'Espalhe a notícia', desc: 'Lance uma campanha de marketing durante o evento', pts: 20, ok: ev => ev.campanhas >= 1 },
      { id: 'equipe', icone: '👥', nome: 'Time de estreia', desc: 'Tenha pelo menos 1 funcionário', pts: 30, ok: () => equipe().length >= 1 },
      { id: 'dias3', icone: '📅', nome: 'Voltou para ver', desc: 'Jogue em 3 dias diferentes do evento', pts: 30, ok: ev => ev.dias.length >= 3, prog: ev => [ev.dias.length, 3] },
      { id: 'nivel5', icone: '⭐', nome: 'Subindo na vida', desc: 'Chegue ao nível 5 da carreira', pts: 30, ok: () => estado.metas.nivel >= 5, prog: () => [estado.metas.nivel, 5] },
      { id: 'lucro', icone: '💵', nome: 'Estreia no azul', desc: 'Feche um mês com lucro durante o evento', pts: 30, ok: ev => ev.mesesLucro >= 1 },
      { id: 'cli300', icone: '🛍️', nome: 'Fila na porta', desc: 'Atenda 300 clientes durante o evento', pts: 60, ok: ev => ev.clientes >= 300, prog: ev => [ev.clientes, 300] },
      { id: 'dias7', icone: '🔥', nome: 'Freguês da casa', desc: 'Jogue em 7 dias diferentes do evento', pts: 60, ok: ev => ev.dias.length >= 7, prog: ev => [ev.dias.length, 7] },
    ],
    trilha: [
      { pts: 60, icone: '🎈', nome: 'Primeiros balões', diamantes: 15 },
      { pts: 200, icone: '✂️', nome: 'Troféu de inauguração', item: 'trofeuInauguracao', diamantes: 20 },
      { pts: 300, icone: '🎉', nome: 'Fita cortada', diamantes: 30, trofeu: 'ev_lancamento2027_fita' },
      { pts: 500, icone: '🚀', nome: 'Presente na estreia', diamantes: 50, trofeu: 'ev_lancamento2027_ouro' },
    ],
    podio: [
      { ate: 1, diamantes: 500, trofeu: 'ev_lancamento2027_campeao', rotulo: '🥇 1º lugar' },
      { ate: 2, diamantes: 300, trofeu: 'ev_lancamento2027_vice', rotulo: '🥈 2º lugar' },
      { ate: 3, diamantes: 200, trofeu: 'ev_lancamento2027_terceiro', rotulo: '🥉 3º lugar' },
      { ate: 10, diamantes: 100, rotulo: 'Top 10' },
      { ate: 50, diamantes: 40, rotulo: 'Top 50' },
    ],
    maxPontos: 2000,
  },
];
// troféus de evento: contam para o nível de troféus, mas não para a platina (não dá para voltar no tempo)
const TROFEUS_EVENTO = [
  { id: 'ev_natal2026_espirito', tipo: 'bronze', icone: '🦌', nome: 'Espírito Natalino 2026', desc: 'Juntar 300 🎁 no Natal do Império 2026' },
  { id: 'ev_natal2026_noel', tipo: 'prata', icone: '🎅', nome: 'Noel dos Negócios 2026', desc: 'Juntar 500 🎁 no Natal do Império 2026' },
  { id: 'ev_natal2026_terceiro', tipo: 'ouro', icone: '🥉', nome: 'Pódio do Natal 2026', desc: 'Terminar em 3º no placar do Natal do Império 2026' },
  { id: 'ev_natal2026_vice', tipo: 'ouro', icone: '🥈', nome: 'Vice do Natal 2026', desc: 'Terminar em 2º no placar do Natal do Império 2026' },
  { id: 'ev_natal2026_campeao', tipo: 'ouro', icone: '🥇', nome: 'Campeão do Natal 2026', desc: 'Terminar em 1º no placar do Natal do Império 2026' },
  { id: 'ev_anonovo2027_brinde', tipo: 'bronze', icone: '🥂', nome: 'Brinde do Império 2027', desc: 'Juntar 300 🥂 na Virada do Império 2027' },
  { id: 'ev_anonovo2027_ouro', tipo: 'prata', icone: '🎆', nome: 'Virada de Ouro 2027', desc: 'Juntar 500 🥂 na Virada do Império 2027' },
  { id: 'ev_anonovo2027_terceiro', tipo: 'ouro', icone: '🥉', nome: 'Pódio da Virada 2027', desc: 'Terminar em 3º no placar da Virada do Império 2027' },
  { id: 'ev_anonovo2027_vice', tipo: 'ouro', icone: '🥈', nome: 'Vice da Virada 2027', desc: 'Terminar em 2º no placar da Virada do Império 2027' },
  { id: 'ev_anonovo2027_campeao', tipo: 'ouro', icone: '🥇', nome: 'Campeão da Virada 2027', desc: 'Terminar em 1º no placar da Virada do Império 2027' },
  { id: 'ev_lancamento2027_fita', tipo: 'bronze', icone: '🎉', nome: 'Fita cortada', desc: 'Juntar 300 🎈 na Grande Inauguração' },
  { id: 'ev_lancamento2027_ouro', tipo: 'prata', icone: '🚀', nome: 'Presente na estreia', desc: 'Juntar 500 🎈 na Grande Inauguração' },
  { id: 'ev_lancamento2027_terceiro', tipo: 'ouro', icone: '🥉', nome: 'Pódio da Inauguração', desc: 'Terminar em 3º no placar da Grande Inauguração' },
  { id: 'ev_lancamento2027_vice', tipo: 'ouro', icone: '🥈', nome: 'Vice da Inauguração', desc: 'Terminar em 2º no placar da Grande Inauguração' },
  { id: 'ev_lancamento2027_campeao', tipo: 'ouro', icone: '🥇', nome: 'Campeão da Inauguração', desc: 'Terminar em 1º no placar da Grande Inauguração' },
];

const agoraEvento = () => Date.now() + (window.__eventoOffset || 0);   // __eventoOffset: só para testes
const eventoAtivo = () => EVENTOS_SAZONAIS.find(e => agoraEvento() >= e.inicio && agoraEvento() < e.fim) || null;
// v2.72: coleções de época (COLECOES_EPOCA): à venda nas datas da coleção; quem comprou uma vez continua podendo comprar
const colecaoNoAr = c => { const h = diaEvento(); return h >= c.de && h <= c.ate; };
const colecaoDe = m => COLECOES_EPOCA.find(c => c.id === m.epoca);
const epocaLiberada = m => !m.epoca || colecaoNoAr(colecaoDe(m)) || temItemConta(m.id);
const diaCurto = d => d.slice(8) + '/' + d.slice(5, 7);
const diaEvento = () => { const d = new Date(agoraEvento() - 3 * 3600e3); return d.toISOString().slice(0, 10); };   // dia no horário de Brasília
const multEventoSazonal = () => { const e = eventoAtivo(); return e && emJogo() ? 1 + e.procura : 1; };
const temItemConta = id => !!(estado && estado.conta && estado.conta.itens.includes(id));
const temMovelNoEscritorio = tipo => (estado.moveis || []).some(m => m.tipo === tipo);
const rotuloTemaEvento = tema => { if (tema === 'festa') return '🚩 Festa da rua'; const e = EVENTOS_SAZONAIS.find(x => x.tema === tema); return e ? `${e.icone} ${e.curto}` : '🎁 Evento'; };   // etiqueta no catálogo
const enfeitesNoEscritorio = tema => new Set((estado.moveis || []).filter(m => { const d = defMovel(m.tipo); return d && d.evento === tema; }).map(m => m.tipo)).size;

function estadoEvento(e) {
  const c = estado.conta;
  c.eventos = c.eventos || {};
  const ev = c.eventos[e.id] = c.eventos[e.id] || { pts: 0, dias: [], missoes: {}, trilha: 0, clientes: 0, campanhas: 0, mesesLucro: 0, hoje: '', cliHoje: 0, sobra: 0, entrou: false, premiado: false };
  // v2.26: cada prêmio da trilha é marcado pelos pontos dele, então dá para incluir prêmios novos no meio sem repetir os já entregues
  ev.premios = ev.premios || {};
  (e.trilhaAntiga || []).slice(0, ev.trilha || 0).forEach(p => { ev.premios[p] = 1; });
  return ev;
}
function ganharPontosEvento(e, ev, n, motivo) {
  if (n <= 0) return;
  ev.pts = Math.min(e.maxPontos, ev.pts + n);
  if (motivo) registrar(`${e.moeda} +${n} ${e.moedaNome}: ${motivo}.`);
  conferirTrilha(e, ev);
  ev.mudou = true;
}
function darItemConta(id) {
  const c = estado.conta;
  if (!c.itens.includes(id)) c.itens.push(id);
}
function darTrofeuEvento(id) {
  const c = estado.conta, t = TROFEUS_EVENTO.find(x => x.id === id);
  if (!t || c.trofeus[id]) return;
  c.trofeus[id] = Date.now();
  const tp = TROFEU_TIPOS[t.tipo];
  c.diamantes += tp.diamantes;
  registrar(`${tp.icone} Troféu de ${tp.nome.toLowerCase()}: ${t.nome} (+${tp.diamantes} 💎).`);
  toast(`${tp.icone} ${t.nome} · +${tp.diamantes} 💎`, t.icone);
  som('nivel'); if (typeof confete === 'function') confete(80, 2000);
}
function conferirTrilha(e, ev) {
  for (const p of e.trilha) {
    if (ev.pts < p.pts || ev.premios[p.pts]) continue;
    ev.premios[p.pts] = 1; ev.mudou = true;
    ev.trilha = (e.trilhaAntiga || []).filter(x => ev.premios[x]).length;   // versões antigas do jogo ainda leem este número
    if (p.item) darItemConta(p.item);
    if (p.diamantes) estado.conta.diamantes += p.diamantes;
    toast(`${p.icone} Prêmio d${e.art} ${e.nome}: ${p.nome}${p.diamantes ? ` · +${p.diamantes} 💎` : ''}`, e.icone);
    registrar(`${e.icone} Prêmio do evento: ${p.nome}${p.item ? ' (já está no catálogo de móveis)' : ''}${p.diamantes ? `, +${p.diamantes} 💎` : ''}.`);
    if (p.trofeu) darTrofeuEvento(p.trofeu);
  }
}

// ---------- a cada render (junto com conquistas e troféus) ----------
function verificarEvento() {
  if (!estado || !estado.conta || estado.etapa !== 'jogo' || !emJogo()) return;
  const e = eventoAtivo();
  if (e) {
    const ev = estadoEvento(e), n = estado.negocio;
    if (!ev.entrou) { if (n.aberto && n.totalClientes >= 3 && !ocupado() && Date.now() - ultimaJanelaFechada > 20000) mostrarChegadaEvento(e, ev); return; }   // v2.00.1: espera 20 s de jogo depois de outra janela
    conferirTrilha(e, ev);   // v2.26: quem já tinha os pontos recebe os prêmios novos
    const hoje = diaEvento();
    if (ev.hoje !== hoje) {   // primeiro acesso do dia
      ev.hoje = hoje; ev.cliHoje = 0;
      if (!ev.dias.includes(hoje)) { ev.dias.push(hoje); ganharPontosEvento(e, ev, e.diario, 'visita do dia'); }
    }
    // clientes atendidos (um jogo novo começa do zero: só conta o que subir)
    const tot = n.totalClientes || 0;
    if (ev.ultClientes == null || tot < ev.ultClientes) ev.ultClientes = tot;
    if (tot > ev.ultClientes) {
      const novos = tot - ev.ultClientes; ev.ultClientes = tot; ev.clientes += novos;
      ev.sobra += novos;
      const ganho = Math.min(Math.floor(ev.sobra / e.porClientes), Math.max(0, e.tetoClientesDia - ev.cliHoje));
      ev.sobra %= e.porClientes;
      if (ganho > 0) { ev.cliHoje += ganho; ganharPontosEvento(e, ev, ganho); }
    }
    const camp = (estado.stats && estado.stats.campanhas) || 0;
    if (ev.ultCampanhas == null || camp < ev.ultCampanhas) ev.ultCampanhas = camp;
    if (camp > ev.ultCampanhas) { ev.campanhas += camp - ev.ultCampanhas; ev.ultCampanhas = camp; }
    e.missoes.forEach(m => {
      if (ev.missoes[m.id]) return;
      let ok = false; try { ok = !!m.ok(ev); } catch (er) {}
      if (!ok) return;
      ev.missoes[m.id] = Date.now();
      toast(`${m.icone} Missão ${e.missaoDe}: ${m.nome} · +${m.pts} ${e.moeda}`, e.icone);
      ganharPontosEvento(e, ev, m.pts, `missão "${m.nome}"`);
      som('moeda');
    });
    if (ev.mudou) { ev.mudou = false; salvarConta(); enviarPlacarEvento(e, false).catch(() => {}); }
  }
  premiarEventosEncerrados();
}
function eventoFechaMes(rel) {
  const e = eventoAtivo();
  if (!e || !estado.conta) return;
  const ev = estadoEvento(e);
  if (ev.entrou && rel.lucro > 0) ev.mesesLucro++;
}

function mostrarChegadaEvento(e, ev) {
  ev.entrou = true;
  darItemConta(e.brinde);
  salvarConta();
  const fim = new Date(e.fim - 1).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  abrirOverlay(`
    <div class="card card-evento card-sazonal">
      <div class="card-emoji evento-emoji">${e.icone}</div>
      <h2>Chegou ${e.art} ${e.nome}!</h2>
      <p>Até <b>${fim}</b>, junte ${e.moeda} ${e.moedaNome} atendendo clientes, voltando todo dia e cumprindo as missões ${e.missaoDe}.</p>
      <ul class="lista-sazonal">
        <li>${e.icone} <b>Presente de boas-vindas:</b> ${e.brindeTexto} no catálogo de móveis, que fica com você para sempre</li>
        <li>${e.resumo} e barras de ouro pelo caminho</li>
        <li>🥇🥈🥉 Pódio no placar do evento: até 500 💎 e ${e.podioTexto}</li>
        <li>${e.clima}: +${Math.round(e.procura * 100)}% de clientes durante o evento</li>
      </ul>
      <p class="sub-card">Quem começou agora tem a mesma chance: os ${e.moedaNome} de cada dia têm limite e as missões valem para todo mundo.</p>
      <div class="acoes"><button class="btn" id="sz-depois">Depois</button><button class="btn btn-primario" id="sz-ver">Ver o evento</button></div>
    </div>`);
  som('festa'); if (typeof confete === 'function') confete(90, 2200);
  registrar(`${e.icone} Começou ${e.art} ${e.nome}! Ganhou ${e.brindeTexto}.`);
  $('sz-depois').onclick = () => { fecharOverlay(); render(); };
  $('sz-ver').onclick = () => abrirEvento();
}

// ---------- placar online ----------
const urlPlacar = (e, uid) => `${URL_DOCS()}/eventos/${e.id}/placar${uid ? '/' + uid : ''}`;
let placarEnviadoEm = 0;
async function enviarPlacarEvento(e, forcar) {
  if (typeof rankingAtivo !== 'function' || !rankingAtivo() || !logado() || !rk.apelido) return false;
  const ev = estadoEvento(e);
  if (!ev.pts || (!forcar && Date.now() - placarEnviadoEm < 120e3) || ev.enviado === ev.pts) return false;
  placarEnviadoEm = Date.now();
  const seg = SEGMENTOS.find(s => s.id === ((typeof segMatriz === 'function' && segMatriz()) || estado.segmento));
  const fields = {
    apelido: { stringValue: rk.apelido }, pontos: { integerValue: String(Math.floor(ev.pts)) },
    icone: { stringValue: seg ? seg.icone : '🏁' }, nivel: { integerValue: String(estado.metas ? estado.metas.nivel : 0) },
  };
  // v2.16: "atualizado" com a hora do servidor
  await commitar([{ update: { name: nomeDoc(`eventos/${e.id}/placar/${rk.uid}`), fields }, updateTransforms: agoraServidor(['atualizado']) }]);
  ev.enviado = ev.pts; salvarConta();
  return true;
}
async function lerPlacarEvento(e) {
  const consulta = { from: [{ collectionId: 'placar' }], orderBy: [{ field: { fieldPath: 'pontos' }, direction: 'DESCENDING' }], limit: 50 };
  const linhas = await chamar(`${URL_DOCS()}/eventos/${e.id}:runQuery`, { structuredQuery: consulta });
  const valor = f => f ? (f.stringValue ?? (f.integerValue !== undefined ? +f.integerValue : f.doubleValue)) : undefined;
  return linhas.filter(l => l.document).map(l => {
    const f = l.document.fields || {}, o = { uid: l.document.name.split('/').pop() };
    Object.keys(f).forEach(k => { o[k] = valor(f[k]); });
    return o;
  });
}

// depois que o evento acaba: entrega o prêmio do pódio uma vez só
let premiandoEvento = false;
async function premiarEventosEncerrados() {
  if (premiandoEvento || !estado.conta.eventos) return;
  const e = EVENTOS_SAZONAIS.find(x => agoraEvento() >= x.fim && estado.conta.eventos[x.id] && estado.conta.eventos[x.id].pts > 0 && !estado.conta.eventos[x.id].premiado);
  if (!e || typeof rankingAtivo !== 'function' || !rankingAtivo() || !logado() || ocupado()) return;
  premiandoEvento = true;
  try {
    const lista = await lerPlacarEvento(e), ev = estadoEvento(e);
    const pos = lista.findIndex(l => l.uid === rk.uid) + 1;
    ev.premiado = true; ev.posicao = pos || null;
    const p = pos ? e.podio.find(x => pos <= x.ate) : null;
    if (p) { estado.conta.diamantes += p.diamantes; if (p.trofeu) darTrofeuEvento(p.trofeu); }
    salvarConta();
    if (p) mostrarPremioPodio(e, pos, p);
  } catch (er) {} finally { premiandoEvento = false; }
}
function mostrarPremioPodio(e, pos, p) {
  const medalha = pos === 1 ? '🥇' : pos === 2 ? '🥈' : pos === 3 ? '🥉' : '🏅';
  abrirOverlay(`
    <div class="card card-evento card-sazonal ${pos <= 3 ? 'sz-podio-' + pos : ''}">
      <div class="card-emoji evento-emoji">${medalha}</div>
      <h2>${pos <= 3 ? `${pos}º lugar n${e.art} ${e.nome}!` : `${p.rotulo} n${e.art} ${e.nome}!`}</h2>
      <p>Você terminou o evento em <b>${pos}º</b> no placar.</p>
      <p class="bd-valor">+<strong class="ok">${p.diamantes} 💎</strong></p>
      <div class="acoes"><button class="btn btn-primario" id="sz-ok">Receber</button></div>
    </div>`);
  som('festa'); if (typeof confete === 'function') confete(pos <= 3 ? 160 : 80, 2500);
  registrar(`${medalha} ${pos}º lugar n${e.art} ${e.nome}: +${p.diamantes} 💎.`);
  $('sz-ok').onclick = () => { fecharOverlay(); render(); };
}

// ---------- painel do evento ----------
let abaEvento = 'missoes', placarCache = null;
function abrirEvento() {
  const e = eventoAtivo();
  if (!e) { toast('Nenhum evento no ar agora', '📅'); return; }
  const ev = estadoEvento(e);
  if (!ev.entrou) { mostrarChegadaEvento(e, ev); return; }
  const faltaMs = e.fim - agoraEvento(), dias = Math.floor(faltaMs / 864e5), horas = Math.floor(faltaMs / 36e5) % 24;
  const prox = e.trilha.find(p => !ev.premios[p.pts]);
  let corpo = '';
  if (abaEvento === 'missoes') {
    const missoes = e.missoes.map(m => {
      const feito = !!ev.missoes[m.id], pr = !feito && m.prog ? m.prog(ev) : null;
      // v1.84: mesmo cartão das missões da semana (medalha, selo do prêmio e barra)
      const pct = feito ? 100 : pr ? Math.min(100, Math.round(pr[0] / pr[1] * 100)) : 0;
      const txt = feito ? 'Cumprida' : pr ? `${Math.min(pr[0], pr[1])} / ${pr[1]}` : 'A fazer';
      return `<div class="obj semanal sz-cartao ${feito ? 'feito' : ''}"><span class="sem-ic">${feito ? '✅' : m.icone}</span>
        <div class="sem-corpo"><div class="sem-topo"><strong>${m.nome}</strong><span class="sem-premio">+${m.pts} ${e.moeda}</span></div>
        <small class="sem-desc">${m.desc}</small>
        <div class="sem-barra"><i style="width:${pct}%"></i><span>${txt}</span></div></div></div>`;
    }).join('');
    // v1.88: cartão de prêmio arrumado (ícone, meta em pontos, nome e selos do que vem junto)
    const icE = em => (typeof svgIcone === 'function' && EMOJI_ICONE[em] && svgIcone(EMOJI_ICONE[em])) || em;
    const trilha = e.trilha.map(p => `<div class="sz-premio ${ev.premios[p.pts] ? 'ganho' : ''}">
      <span class="szp-ic">${icE(p.icone)}</span>
      <strong class="szp-pts">${p.pts} ${icE(e.moeda)}</strong>
      <span class="szp-nome">${p.nome}</span>
      <span class="szp-extras">${p.item ? '<b class="szp-trofeu">móvel</b>' : ''}${p.diamantes ? `<b class="szp-ouro">+${p.diamantes} ${icE('💎')}</b>` : ''}${p.trofeu ? `<b class="szp-trofeu">${icE('🏆')} troféu</b>` : ''}</span>
      ${ev.premios[p.pts] ? `<span class="szp-ok">${icE('✅')} ganho</span>` : ''}</div>`).join('');
    corpo = `<h4>🎯 Missões ${e.missaoDe}</h4><div class="sz-missoes">${missoes}</div>
      <h4>${e.moeda} Prêmios pelo caminho</h4><div class="sz-trilha">${trilha}</div>
      <p class="sub-card">Todo dia: +${e.diario} ${e.moeda} por entrar e +1 ${e.moeda} a cada ${e.porClientes} clientes (até ${e.tetoClientesDia} por dia; hoje ${ev.cliHoje}/${e.tetoClientesDia}).</p>`;
  } else {
    const podio = e.podio.map(p => `<span>${p.rotulo}: <b>${p.diamantes} 💎</b>${p.trofeu ? ' + troféu' : ''}</span>`).join('');
    if (!rankingAtivo()) corpo = '<p class="sub-card">O placar online não está disponível nesta versão.</p>';
    else if (!logado() || !rk.apelido) corpo = `<p class="sub-card">Entre com sua conta para aparecer no placar e disputar o pódio. Seus ${e.moedaNome} já contam desde o começo.</p>
      <div class="acoes"><button class="btn btn-primario" id="sz-entrar">Entrar e participar</button></div>`;
    else if (!placarCache) corpo = '<p class="sub-card">Carregando o placar…</p>';
    else if (placarCache.erro) corpo = '<p class="sub-card">Não deu para carregar o placar agora. Tente de novo daqui a pouco.</p>';
    else {
      const l = placarCache.lista, eu = l.findIndex(x => x.uid === rk.uid);
      const topo = [1, 0, 2].map(i => l[i] ? `<div class="sz-degrau sz-lugar-${i + 1} ${l[i].uid === rk.uid ? 'eu' : ''}"><span>${['🥇', '🥈', '🥉'][i]}</span><strong>${esc(l[i].uid === rk.uid ? (l[i].apelido || '') : nomeSeguro(l[i].apelido))}</strong><small>${l[i].pontos} ${e.moeda}</small><div class="sz-base">${i + 1}º</div></div>` : '<div class="sz-degrau vazio"></div>').join('');
      const resto = l.slice(3).map((x, i) => `<div class="sz-linha ${x.uid === rk.uid ? 'eu' : ''}"><b>${i + 4}º</b><span>${esc(x.icone || '')} ${esc(x.uid === rk.uid ? (x.apelido || '') : nomeSeguro(x.apelido))}</span><em>${x.pontos} ${e.moeda}</em></div>`).join('');
      corpo = `<div class="sz-podio">${topo}</div>${resto ? `<div class="sz-lista">${resto}</div>` : ''}
        <p class="sub-card">${eu >= 0 ? `Você está em <b>${eu + 1}º</b>.` : l.length ? 'Você ainda não aparece no top 50.' : 'Ninguém pontuou ainda. Seja o primeiro!'}</p>`;
    }
    corpo += `<h4>🏆 Prêmios do pódio (no fim do evento)</h4><div class="sz-premios-podio">${podio}</div>`;
  }
  abrirOverlay(`
    <div class="card card-largo card-equipe card-sazonal">
      <button class="nav-fechar canto" id="fechar-sz" aria-label="Fechar">✕</button>
      <h2>${e.icone} ${e.nome}</h2>
      <div class="sz-topo">
        <div><small>Seus ${e.moedaNome}</small><strong>${e.moeda} ${ev.pts}</strong></div>
        <div><small>Próximo prêmio</small><strong>${prox ? `${prox.icone} ${prox.pts - ev.pts} ${e.moeda}` : '✅ Todos!'}</strong></div>
        <div><small>Termina em</small><strong>${dias > 0 ? `${dias}d ${horas}h` : `${horas}h`}</strong></div>
      </div>
      <div class="abas">${[['missoes', '🎯 Missões'], ['placar', '🏆 Placar']].map(([id, r]) => `<button class="aba ${abaEvento === id ? 'ativa' : ''}" data-aba-sz="${id}">${r}</button>`).join('')}</div>
      ${corpo}
    </div>`, 'fechavel');
  $('fechar-sz').onclick = () => { fecharOverlay(); render(); };
  ui.overlay.querySelectorAll('[data-aba-sz]').forEach(b => b.onclick = () => { abaEvento = b.dataset.abaSz; if (abaEvento === 'placar') placarCache = null; abrirEvento(); });
  if ($('sz-entrar')) $('sz-entrar').onclick = () => { fecharOverlay(); abrirRanking(); };
  if (abaEvento === 'placar' && rankingAtivo() && logado() && rk.apelido && !placarCache) {
    enviarPlacarEvento(e, true).catch(() => {}).finally(() => lerPlacarEvento(e)
      .then(lista => { placarCache = { lista: semBloqueados(lista) }; }).catch(() => { placarCache = { erro: true }; })
      .finally(() => { if (ui.overlay.querySelector('.card-sazonal') && abaEvento === 'placar') abrirEvento(); }));
  }
}
