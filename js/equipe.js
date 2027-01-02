// =============================================================
//  EQUIPE — candidatos, contratação, satisfação e painel
// =============================================================

const HABILIDADES = [1, 2, 2, 3, 3, 3, 4, 4, 5];
const cargo = () => CARGOS[estado.segmento];
const equipe = () => estado.equipe.funcionarios;
const estrelas = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const contaTraco = id => equipe().filter(f => f.traco === id).length;
const arred10 = v => Math.round(v / 10) * 10;

function garantirEstadoEquipe() {
  estado.equipe = estado.equipe || { funcionarios: [], candidatos: [], semana: -1, avisouTio: false };
  if (estado.negocio && estado.negocio.mes && estado.negocio.mes.salarios === undefined) estado.negocio.mes.salarios = 0;
}

// ---------- números ----------
const salarioMercado = hab => arred10(cargo().salario * (0.7 + hab * 0.15));

function capFuncionario(f) {
  const mult = f.traco === 'rapido' ? 1.25 : f.traco === 'desastrado' ? 0.8 : 1;
  return cargo().capacidade * (0.6 + f.hab * 0.15) * mult * humorRende(f) * multAmbienteEquipe();
}
// quem está feliz rende mais; quem está insatisfeito faz corpo mole
const humorRende = f => f.satisfacao >= 80 ? 1.05 : f.satisfacao >= 50 ? 1 : f.satisfacao >= 30 ? 0.9 : 0.8;
const capacidadeEquipe = () => estado.segmento ? equipe().reduce((s, f) => s + capFuncionario(f), 0) : 0;
const folhaMensal = () => equipe().reduce((s, f) => s + f.salario, 0) + salarioFaxineira() + (estado.gestao ? salariosGestao() : 0);

// ---------- v2.67: quem atendeu cada cliente ----------
// Cada venda vai para quem está com menos trabalho em relação ao que consegue atender (você, a equipe ou os freelancers).
// É só para mostrar o resultado de cada pessoa: não muda quanto a loja vende.
function creditarVenda(d, total) {
  const por = d.por = d.por || {}, quem = [['eu', op().soloMax], ...equipe().map(f => [f.id, capFuncionario(f)]), ...(freelasHoje() ? [['freela', freelasHoje() * capFreela()]] : [])];
  let melhor = null, menor = Infinity;
  quem.forEach(([id, cap]) => { const v = ((por[id] ? por[id].n : 0) + 1) / Math.max(0.1, cap); if (v < menor) { menor = v; melhor = id; } });
  const r = por[melhor] = por[melhor] || { n: 0, r: 0 };
  r.n++; r.r += total;
  const f = equipe().find(x => x.id === melhor);
  if (f && !f.vendeu) { f.vendeu = true; if (estado.dia - (f.desde || 0) > 5) return; toast(`Primeira venda de ${f.nome}: ${fmt(total)}!`, '🎉'); registrar(`${f.nome} fez a primeira venda: ${fmt(total)}.`); }
}
function fecharVendasDia(d, n) {
  const por = d.por || {};
  let time = 0, vendeu = 0;
  equipe().forEach(f => {
    const v = por[f.id] || { n: 0, r: 0 }, m = f.vendasMes || { n: 0, r: 0 };
    f.vendasOntem = { n: v.n, r: Math.round(v.r) };
    f.vendasMes = { n: m.n + v.n, r: Math.round(m.r + v.r) };
    time += v.n; vendeu += v.r;
  });
  n.ontem.equipe = time; n.ontem.vendaEquipe = Math.round(vendeu); n.ontem.eu = por.eu ? por.eu.n : 0; n.ontem.freelas = por.freela ? por.freela.n : 0;
}
// zera a conta do mês e devolve quem mais vendeu
function fecharVendasMes() {
  const melhor = equipe().filter(f => f.vendasMes && f.vendasMes.n).sort((a, b) => b.vendasMes.r - a.vendasMes.r)[0];
  const destaque = melhor ? { nome: melhor.nome, ...melhor.vendasMes } : null;
  equipe().forEach(f => { f.vendasMes = { n: 0, r: 0 }; });
  return destaque;
}
function htmlEntregaEquipe() {
  const o = estado.negocio.ontem;
  if (!equipe().length || !estado.negocio.aberto || !o || o.fechado || o.equipe === undefined) return '';
  return `<div class="entrega-eq"><strong>📋 Ontem na loja</strong>
      <p>A equipe atendeu <b>${pl(o.equipe, 'cliente')}</b> e vendeu <b>${fmt(o.vendaEquipe)}</b>. Você atendeu <b>${o.eu}</b>${o.freelas ? ` e os freelancers, <b>${o.freelas}</b>` : ''}.${o.perdidos ? ` Foram embora sem atendimento: <b>${o.perdidos}</b>.` : ''}</p></div>`;
}
function linhaVendas(f) {
  const m = f.vendasMes;
  if (!m) return estado.negocio.aberto && estado.dia - (f.desde || 0) <= 1 ? '<small class="func-vendas">Começou agora. O resultado aparece no fim do dia.</small>' : '';
  return `<small class="func-vendas">${f.vendasOntem && !(estado.negocio.ontem || {}).fechado ? `Ontem: <b>${pl(f.vendasOntem.n, 'cliente')}</b> · ` : ''}No mês: <b>${pl(m.n, 'cliente')}</b>, <b>${fmt(m.r)}</b> em vendas</small>`;
}

// Efeitos das características (com teto)
const multInsumos = () => 1 - Math.min(0.15, 0.05 * contaTraco('economico'));
const multReputacao = () => Math.min(1.3, 1 + 0.1 * contaTraco('simpatico'));
const multProcura = () => 1 + 0.03 * contaTraco('criativo');
const gastoEnergiaDia = () => Math.max(2, 7 - 2 * equipe().length);

// ---------- postos de trabalho na sala ----------
// Funcionários ficam nos quadrados de atendimento mais ao fundo,
// sem nunca fechar o caminho da porta até os clientes.
function postosEquipe() { return postosDetalhados().map(p => p.tile); }
// v1.29: cada um fica primeiro ao lado de um móvel que precisa de operador (olhando para ele);
// quem sobrar ajuda nos outros quadrados de atendimento
const MOVEIS_COM_TELA = ['estacao', 'estacaoDev', 'mesaCriacao'];
// 1 se o quadrado fica na frente do teclado; 0 nos outros lados
function ladoDaTela(m, tile) {
  if (!MOVEIS_COM_TELA.includes(m.tipo)) return 0;
  const def = defMovel(m.tipo), w = def.w || 1, d = def.d || 1;
  const c = localParaMundo(m.x, m.y, m.rot, w, d, w / 2, d / 2), f = localParaMundo(m.x, m.y, m.rot, w, d, w / 2, d + 0.5);
  const fx = f[0] - c[0], fy = f[1] - c[1];
  return ((tile[0] + 0.5 - c[0]) * fx + (tile[1] + 0.5 - c[1]) * fy) / Math.hypot(fx, fy) > 0.5 ? 1 : 0;
}
// v2.32: os postos só mudam quando mudam móveis, equipe, porta, terreno ou entregas; antes a conta (cheia de buscas de
// caminho) era refeita a cada render e travava o fim do dia em salas grandes
let postosCache = { chave: '', postos: [] };
function postosDetalhados() {
  if (!estado.segmento) return [];
  const total = equipe().length + freelasHoje();   // freelancers do dia também ocupam um posto
  const chave = JSON.stringify([estado.segmento, total, operadores(), portaY(), reparoFeito('tralhas'), typeof lotes === 'function' ? lotes() : 0, salaBase(),
    (estado.entregas || []).map(e => [e.tipo, e.x, e.y, e.rot]), estado.moveis.map(m => [m.tipo, m.x, m.y, m.rot])]);
  if (postosCache.chave !== chave) postosCache = { chave, postos: calcularPostos(total) };
  return postosCache.postos.map(p => ({ ...p }));
}
function calcularPostos(total) {
  const base = tilesAtendimentoBase();
  const unicos = [...new Map(base.map(a => [a.tile.join(','), a.tile])).values()]
    .sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
  const naPassagem = t => t[0] === 1 && t[1] === PORTA()[1] ? 1 : 0;   // v2.67: logo na frente da porta, só se não houver outro lugar
  unicos.sort((a, b) => naPassagem(a) - naPassagem(b));
  const livresBase = tilesLivresBase(), postos = [], paredes = typeof bordasParede === 'function' ? bordasParede() : new Set(), porta = PORTA();
  const cabe = t => {
    if (postos.some(p => p.tile === t)) return false;
    if (t[0] === porta[0] && t[1] === porta[1]) return false;   // v2.67: ninguém trabalha em cima da entrada (os clientes passavam por dentro da pessoa)
    const teste = [...postos.map(p => p.tile), t];
    const alcance = alcancaveis(porta, new Set([...livresBase, ...teste.map(p => p.join(','))]), paredes);   // v2.32: uma busca por teste
    return unicos.some(u => !teste.includes(u) && alcance.has(u.join(',')));
  };
  // v2.67: um posto no meio da única passagem fazia todo mundo atravessar aquela pessoa; esses lugares ficam por último
  const alcanceCom = lista => alcancaveis(porta, new Set([...livresBase, ...lista.map(p => p.join(','))]), paredes);
  let atual = { n: -1, set: null };
  const cortaPassagem = t => {
    const tiles = postos.map(p => p.tile);
    if (atual.n !== postos.length) atual = { n: postos.length, set: alcanceCom(tiles) };
    const depois = alcanceCom([...tiles, t]);
    return atual.set.size - depois.size > 1;   // isolou mais do que o próprio quadrado
  };
  const tileUnico = a => unicos.find(u => u[0] === a.tile[0] && u[1] === a.tile[1]);
  for (const m of moveisEmOperacao().operados) {
    if (postos.length >= total) break;
    // v2.09: em mesa com computador, senta do lado do teclado (antes podia ficar de costas para a tela)
    const op = base.filter(a => a.movel === m).map(a => ({ tile: tileUnico(a), centro: a.centro, movel: m.tipo, vizinho: a.vizinho }))
      .sort((a, b) => ladoDaTela(m, b.tile) - ladoDaTela(m, a.tile) || naPassagem(a.tile) - naPassagem(b.tile)).filter(a => cabe(a.tile));
    if (op.length) postos.push(op.find(a => !cortaPassagem(a.tile)) || op[0]);
  }
  for (const vez of [0, 1]) for (const t of unicos) {   // 1ª volta: só onde não atrapalha a passagem
    if (postos.length >= total) break;
    if (cabe(t) && (vez || !cortaPassagem(t))) { const a = base.find(a => a.tile[0] === t[0] && a.tile[1] === t[1]) || {}; postos.push({ tile: t, centro: a.centro, movel: a.movel && a.movel.tipo, vizinho: a.vizinho }); }
  }
  return postos;
}
const vagasNaSala = () => {
  if (!estado.segmento) return 0;
  const tiles = new Set(tilesAtendimentoBase().map(a => a.tile.join(',')));
  return Math.max(0, tiles.size - 1);   // sempre sobra um lugar para o cliente
};

// v2.36: nestas mesas a pessoa trabalha sentada, numa cadeira de frente para o tampo
const CHEGA_MESA = 0.2;   // quanto a pessoa sentada fica à frente do meio do quadrado, perto da mesa
const MESAS_SENTADO = ['estacao', 'estacaoDev', 'mesa', 'mesaCriacao', 'mesaSom', 'mesaCompartilhada'];
const RAMOS_ESCRITORIO = ['marketing', 'ecommerce', 'software', 'educacao', 'consultoria', 'solar', 'coworking', 'estudio'];   // v1.48: equipe sem avental
function visuaisEquipe() {
  if (!estado.segmento || !estado.equipe) return [];
  const todos = postosDetalhados(), ocup = tilesLivresBase();
  return todos.map(({ tile: t, centro, movel, vizinho }, i) => {
    const f = equipe()[i] || FREELA_VISUAIS[(i - equipe().length) % FREELA_VISUAIS.length];   // freela: colete laranja
    const sentado = MESAS_SENTADO.includes(movel) && !!vizinho;
    // de frente para o móvel; sentado, olha reto para a borda da mesa (e não para o meio dela, na diagonal)
    const olha = sentado ? Math.atan2(vizinho[0] - t[0], vizinho[1] - t[1]) : centro ? Math.atan2(centro[0] - t[0] - 0.5, centro[1] - t[1] - 0.5) : null;
    // sentado: escorrega pela borda até ficar na frente do teclado (o meio da mesa), sem sair do quadrado
    let desloc = null;
    if (sentado && centro) {
      const fx = vizinho[0] - t[0], fy = vizinho[1] - t[1], cx = centro[0] - t[0] - 0.5, cy = centro[1] - t[1] - 0.5;
      const vizinhoDeMesa = todos.some(p => (p.tile[0] !== t[0] || p.tile[1] !== t[1]) && p.centro && p.centro[0] === centro[0] && p.centro[1] === centro[1] && (fx ? p.tile[0] === t[0] : p.tile[1] === t[1]));
      const lat = fx ? cy : cx, ao = fx ? [t[0], t[1] + Math.sign(lat)] : [t[0] + Math.sign(lat), t[1]];
      const apertado = ao[0] < 0 || ao[1] < 0 || ao[0] >= TW() || ao[1] >= TD() || ocup.has(ao.join(','));   // móvel ou parede do lado: a cadeira não pode escorregar para lá
      const max = vizinhoDeMesa ? 0.05 : apertado ? 0.12 : 0.4, lim = v => Math.max(-max, Math.min(max, v));   // v2.53: dois na mesma mesa não se juntam no meio
      desloc = fx ? [fx * CHEGA_MESA, lim(lat)] : [lim(lat), fy * CHEGA_MESA];   // v2.37: já chegando perto do tampo
    }
    return { x: t[0], y: t[1], olha, sentado, desloc, pele: f.pele, cabelo: f.cabelo, camisa: f.camisa, fase: i * 1.7, triste: f.satisfacao < 30, escritorio: RAMOS_ESCRITORIO.includes(estado.segmento), ramo: estado.segmento, movel, freela: i >= equipe().length };
  });
}

// ---------- candidatos ----------
function gerarCandidato() {
  const hab = temVantagem(5) ? Math.max(2, sorteia(HABILIDADES)) : sorteia(HABILIDADES);   // prêmio do nível 5
  const traco = sorteia(Object.keys(TRACOS));
  const mercado = salarioMercado(hab);
  let pede = mercado * (0.85 + Math.random() * 0.3);
  if (traco === 'desastrado') pede *= 0.8;
  const usados = new Set([...equipe(), ...estado.equipe.candidatos].map(p => p.nome));
  let nome;
  do nome = `${sorteia(NOMES)} ${sorteia(SOBRENOMES)}`; while (usados.has(nome));
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    nome, hab, traco, salario: arred10(pede),
    pele: sorteia(PELES), cabelo: sorteia(CABELOS), camisa: sorteia(CAMISAS),
  };
}
function renovarCandidatos() {
  estado.equipe.candidatos = [];
  for (let i = 0; i < EQUIPE_CONFIG.candidatos; i++) estado.equipe.candidatos.push(gerarCandidato());
}
// Toda segunda-feira chegam currículos novos
function verificarSemana() {
  const semana = Math.floor((estado.dia - 1) / 7);
  if (estado.equipe.semana !== semana) {
    estado.equipe.semana = semana;
    renovarCandidatos();
  }
}

// ---------- satisfação diária ----------
// Teto de satisfação: só com salário de mercado ninguém fica 100% feliz.
// Benefícios, salário acima do mercado, sala decorada e reconhecimento recente liberam o resto.
function motivosTeto(f) {
  return [
    ['Salário acima do mercado', f.salario > salarioMercado(f.hab) * 1.1, 10],
    ['Ar-condicionado ou café', confortoSatisfacao().pos > 0, 10],
    ['Os dois benefícios', temBeneficio('ar') && temBeneficio('cafe'), 5],
    ...(b => [[`Bem-estar da sala (${b}/100)`, b >= 7, Math.round(b * 0.15)]])(bemEstar().total),
    ['Reconhecimento recente (bônus, aumento ou treino)', estado.dia - (f.agrado ?? f.desde ?? 0) < 90, 10],
  ];
}
function tetoSatisfacao(f) { return Math.min(100, 65 + motivosTeto(f).reduce((s, [, ok, v]) => s + (ok ? v : 0), 0)); }
function atualizarEquipeDia(dia) {
  if (!equipe().length) return;
  const cap = capacidade();
  const carga = dia.fechado ? 0 : (dia.atendidos + dia.perdidos) / Math.max(1, cap.pessoas);
  const bem = bemEstar().total, conforto = confortoSatisfacao();
  const saidas = [];
  equipe().forEach(f => {
    let delta = 0;
    if (dia.fechado) delta += 0.5;
    else {
      delta -= 0.15;                                                   // a rotina desgasta um pouco todo dia
      if (estado.dia - (f.agrado ?? f.desde ?? 0) > 180) delta -= 0.25; // meses sem nenhum reconhecimento
      const neg = [];
      if (carga > 0.95) neg.push(-0.6);
      if (f.salario < salarioMercado(f.hab) * 0.9) neg.push(-0.5);
      if (conforto.neg) neg.push(conforto.neg);   // calor do verão sem ar-condicionado
      let somaNeg = neg.reduce((s, v) => s + v, 0);
      if (f.traco === 'pontual') somaNeg /= 2;
      if (ges().rh) somaNeg *= 0.7;               // o RH escuta e resolve antes de virar problema
      delta += somaNeg;
      // bem-estar mexe no humor: sala sem descanso, copa nem verde desanima; sala bem cuidada anima
      delta += bem < 10 ? -0.12 : bem / 100 * 0.45;
      if (temaAtivo()) delta += 0.25;             // decoração temática deixa todo mundo no clima
      delta += conforto.pos;                      // ar-condicionado e café
      delta += humorGrupoDia();                   // parcerias com empresas do grupo (academia, salão...)
      if (carga < 0.5) delta += 0.15;
      if (f.salario > salarioMercado(f.hab) * 1.1) delta += 0.3;
    }
    // acima do teto (ex.: logo depois de um bônus) a alegria vai baixando aos poucos até ele
    const teto = tetoSatisfacao(f);
    f.satisfacao = f.satisfacao > teto ? Math.max(teto, f.satisfacao - 0.5 + Math.min(0, delta)) : Math.max(0, Math.min(teto, f.satisfacao + delta));
    if (f.satisfacao < 30 && !f.avisado) {
      f.avisado = true;
      toast(flexDe(f.nome, `${f.nome} está insatisfeito(a)! Veja 👥 Equipe.`), '😠');
    }
    if (f.satisfacao > 40) f.avisado = false;
    if (f.satisfacao < EQUIPE_CONFIG.pedeDemissao) saidas.push(f);
  });
  saidas.forEach(f => {
    talvezProcesso(f, false);
    removerFuncionario(f);
    registrar(`${f.nome} pediu demissão.`);
    toast(`${f.nome} pediu demissão!`, '🚪');
    estado.mensagens.push({ de: f.nome, texto: 'Desculpa, chefe, mas não dá mais. Tô saindo. Foi bom enquanto durou.' });
    estado.naoLidas++;
  });
}

function removerFuncionario(f) {
  const lista = equipe(), i = lista.indexOf(f);
  if (i >= 0) lista.splice(i, 1);
}

// ---------- ações ----------
function motivoNaoContratar() {
  if (!estado.empresa.cnpj) return 'Abra o CNPJ antes de contratar.';
  if (equipe().length >= maxEquipe()) return `Este ponto comporta no máximo ${maxEquipe()} funcionários. Para crescer mais, veja 🏙️ Expansão.`;
  if (equipe().length >= vagasNaSala()) return 'Sem lugar para mais alguém trabalhar: compre mais móveis de atendimento.';
  return null;
}

function contratar(id) {
  const c = estado.equipe.candidatos.find(x => x.id === id);
  if (!c || motivoNaoContratar()) return;
  if (confirmando !== 'cand:' + id && avisoContratacao(c.salario, capFuncionario(c))) { confirmando = 'cand:' + id; abrirEquipe(true); return; }   // v2.04
  confirmando = null;
  estado.equipe.candidatos = estado.equipe.candidatos.filter(x => x !== c);
  equipe().push({ ...c, satisfacao: EQUIPE_CONFIG.satisfacaoInicial, desde: estado.dia, avisado: false });
  estado.equipe.jaContratou = true;
  stat('contratados');
  registrar(flexDe(c.nome, `${c.nome} foi contratado(a) como ${cargo().cargo}.`));
  toast(`${c.nome} entrou para a equipe!`, '🤝');
  salvar(); render(); abrirEquipe();
}

function acaoFuncionario(id, acao) {
  const f = equipe().find(x => x.id === id);
  if (!f) return;
  if (acao === 'bonus') {
    const custo = Math.round(f.salario * 0.5);
    if (estado.dinheiro < custo) return;
    estado.dinheiro -= custo;
    f.satisfacao = Math.min(100, f.satisfacao + 25); f.agrado = estado.dia;
    toast(`Bônus pago para ${f.nome}`, '🎁');
  } else if (acao === 'aumento') {
    f.salario = arred10(f.salario * 1.1);
    f.satisfacao = Math.min(100, f.satisfacao + 15); f.agrado = estado.dia;
    toast(`${f.nome} agora ganha ${fmt(f.salario)}/mês`, '📈');
  } else if (acao === 'treinar') {
    const custo = Math.round(EQUIPE_CONFIG.custoTreino * f.hab * multGrupoTreino());
    if (f.hab >= 5 || estado.dinheiro < custo) return;
    estado.dinheiro -= custo;
    f.hab++;
    f.satisfacao = Math.min(100, f.satisfacao + 10); f.agrado = estado.dia;
    toast(`${f.nome} concluiu o treinamento!`, '🎓');
  } else if (acao === 'demitir') {
    if (confirmando !== id) { confirmando = id; abrirEquipe(true); return; }
    estado.dinheiro -= f.salario;
    talvezProcesso(f, true);
    removerFuncionario(f);
    registrar(flexDe(f.nome, `${f.nome} foi demitido(a). Rescisão: ${fmt(f.salario)}.`));
    toast(flexDe(f.nome, `${f.nome} foi desligado(a)`), '📄');
  }
  confirmando = null;
  salvar(); render(); abrirEquipe();
}

function anunciarVaga() {
  if (estado.dinheiro < EQUIPE_CONFIG.custoAnuncio) return;
  estado.dinheiro -= EQUIPE_CONFIG.custoAnuncio;
  renovarCandidatos();
  toast('Vaga anunciada: novos currículos chegaram!', '📣');
  salvar(); render(); abrirEquipe();
}

// ---------- painel ----------
let confirmando = null;
let funcAberto = null;   // v2.03: no celular, só o cartão tocado mostra os botões de ação

let numerosEqAbertos = false;
// v2.09: cor do uniforme da equipe (antes saía do nome da empresa, sem escolha)
const CORES_UNIFORME = ['#2b4c7e', '#1f8a9e', '#2fb36d', '#7b4fd6', '#d9578f', '#e84a5f', '#c0392b', '#ff9f1c', '#f2c12e', '#3d4a5c', '#26282c', '#f4f1ea'];
function htmlUniforme() {
  const atual = estado.empresa.uniforme || null, auto = corDaMarca(estado.empresa.nome || estado.nome || '');
  return `<div class="uniforme-eq">
    <h4>👕 Uniforme da equipe</h4>
    <div class="uniforme-cores">
      <button class="uni-cor ${!atual ? 'ativo' : ''}" data-uniforme="" style="background:${auto}" title="Cor da marca">A</button>
      ${CORES_UNIFORME.map(c => `<button class="uni-cor ${atual === c ? 'ativo' : ''}" data-uniforme="${c}" style="background:${c}" aria-label="Uniforme nesta cor"></button>`).join('')}
    </div>
  </div>`;
}
function abrirEquipe(manterConfirmacao = false) {
  if (!emJogo() || !estado.segmento) return;
  if (!manterConfirmacao) confirmando = null;
  verificarSemana();
  const c = cargo(), cap = capacidade(), proc = demandaEsperada(), bloqueio = motivoNaoContratar();
  // v2.02: se a capacidade já passa da procura, o que falta são clientes (não adianta contratar)
  // v2.43: tom de dica, não de bronca; vermelho só quando falta o básico
  const [gargalo, tomGargalo] = !kitCompleto() ? ['falta a estrutura básica: veja a Reforma', 'alerta']
    : cap.efetiva >= proc * 1.1 ? ['sua equipe dá conta: agora é atrair clientes com marketing e reputação', 'dica']
    : cap.moveis <= cap.pessoas && cap.parados ? [`${pl(cap.parados, 'móvel', 'móveis')} sem ninguém operando`, 'atencao']
    : cap.moveis <= cap.pessoas ? ['mais móveis de atendimento', 'atencao'] : ['mais gente para atender', 'atencao'];
  const corSat = s => s >= 60 ? 'verde' : s >= 30 ? 'laranja' : 'vermelho';
  const chipTraco = (t, quem) => `<span class="chip-traco" title="${TRACOS[t].desc}">${TRACOS[t].icone} ${flexDe(quem, TRACOS[t].nome)}</span>`;   // v2.67: Econômica / Econômico conforme a pessoa
  const num = v => v.toFixed(1).replace('.', ',').replace(',0', '');

  const cards = equipe().map(f => {
    const mercado = salarioMercado(f.hab), custoTreino = Math.round(EQUIPE_CONFIG.custoTreino * f.hab * multGrupoTreino()), bonus = Math.round(f.salario * 0.5);
    const conf = confirmando === f.id;
    return `
      <div class="func-card ${conf || funcAberto === f.id ? 'aberto' : ''}" data-func="${f.id}">
        <div class="func-topo">
          <div class="func-avatar" style="background:${f.camisa}">${c.icone}</div>
          <div class="func-info">
            <strong>${esc(f.nome)}</strong>
            <small class="func-linha"><span class="func-cargo">${flexDe(f.nome, c.cargo)} · </span><span class="estrelas">${estrelas(f.hab)}</span>${chipTraco(f.traco, f.nome)}</small>
          </div>
          <div class="func-salario"><strong>${fmt(f.salario)}</strong><small>mercado ${fmt(mercado)}</small></div>
        </div>
        ${linhaVendas(f)}
        <div class="func-sat">
          <small title="${motivosTeto(f).map(([n, ok, v]) => (ok ? '✅ ' : '⬜ ') + n + ' (+' + v + ')').join('\n')}">Satisfação ${Math.round(f.satisfacao)}% · máx. ${tetoSatisfacao(f)}%</small>
          <div class="sat-trilho"><div class="sat-${corSat(f.satisfacao)}" style="width:${f.satisfacao}%"></div></div>
        </div>
        <div class="func-acoes">
          <button class="btn-mini" data-acao="bonus" data-id="${f.id}" ${estado.dinheiro < bonus ? 'disabled' : ''} title="+25 de satisfação">🎁 Bônus ${fmt(bonus)}</button>
          <button class="btn-mini" data-acao="aumento" data-id="${f.id}" title="+10% no salário, +15 de satisfação">📈 Aumento</button>
          <button class="btn-mini" data-acao="treinar" data-id="${f.id}" ${f.hab >= 5 || estado.dinheiro < custoTreino ? 'disabled' : ''} title="+1 estrela (passa a valer mais no mercado)">🎓 ${f.hab >= 5 ? 'Máximo' : 'Treinar ' + fmt(custoTreino)}</button>
          <button class="btn-mini perigo ${conf ? 'confirmar' : ''}" data-acao="demitir" data-id="${f.id}" title="Rescisão de 1 salário">${conf ? `Confirmar? −${fmt(f.salario)}` : '📄 Demitir'}</button>
        </div>
      </div>`;
  }).join('');

  const candidatos = estado.equipe.candidatos.map(k => { const conf = confirmando === 'cand:' + k.id; return `
    <div class="cand-card ${conf ? 'cand-risco' : ''}">
      <div class="func-avatar" style="background:${k.camisa}">${c.icone}</div>
      <div class="func-info">
        <strong>${esc(k.nome)}</strong>
        <small><span class="estrelas">${estrelas(k.hab)}</span> · atende\u00A0≈${num(capFuncionario(k))}/dia</small>
        ${chipTraco(k.traco, k.nome)}
      </div>
      <div class="func-salario"><strong>${fmt(k.salario)}</strong><small>por mês</small></div>
      ${conf ? `<div class="aviso aviso-risco">${avisoContratacao(k.salario, capFuncionario(k))}</div>` : ''}
      <button class="btn btn-primario btn-contratar" data-contratar="${k.id}" ${bloqueio ? 'disabled' : ''}>${conf ? 'Contratar mesmo assim' : 'Contratar'}</button>
    </div>`; }).join('');

  abrirOverlay(`
    <div class="card card-largo card-equipe">
      <button class="nav-fechar canto" id="fechar-eq" aria-label="Fechar">✕</button>
      <h2>👥 Equipe</h2>
      <p class="sub-card">${c.icone} ${c.vaga || c.cargo} · ${equipe().length} de ${pl(Math.min(maxEquipe(), vagasNaSala()), 'vaga')} na sala · folha ${fmt(folhaMensal())}/mês</p>
      <div class="atalhos-eq">
        <button class="atalho" data-ir="eq-cand">➕ Contratar${estado.equipe.candidatos.length && !bloqueio ? ` <b>${estado.equipe.candidatos.length}</b>` : ''}</button>
        <button class="atalho" data-ir="eq-time">👥 Equipe${equipe().length ? ` <b>${equipe().length}</b>` : ''}</button>
        <button class="atalho" data-ir="eq-bem">💚 Bem-estar</button>
      </div>
      <div class="detalhe-numeros ${numerosEqAbertos ? 'aberto' : ''}">
        <div><small>Procura estimada</small><strong>${num(proc)}/dia</strong></div>
        <div><small>Você atende</small><strong>${num(cap.solo)}/dia</strong></div>
        <div><small>Equipe atende</small><strong>${num(cap.equipe)}/dia</strong></div>
        <div><small>Móveis comportam</small><strong>${num(cap.moveis)}/dia</strong>${cap.parados ? `<small>${pl(cap.parados, 'parado')}: falta gente</small>` : ''}</div>
        <div><small>Capacidade real</small><strong>${num(cap.efetiva)}/dia</strong></div>
        <div><small>Móveis de trabalho</small><strong>${moveisTrabalho()} de ${limiteMoveisTrabalho()}</strong><small>você + equipe + freelancers</small></div>
        <div><small>Próximo passo</small><strong class="gargalo ${tomGargalo}">${gargalo}</strong></div>
      </div>
      <button class="btn-link ver-numeros" id="ver-numeros-eq">${numerosEqAbertos ? 'Esconder os números' : 'Ver todos os números'}</button>
      ${htmlEntregaEquipe()}
      ${htmlCaixa()}
      ${htmlUniforme()}
      ${equipe().length ? `<h4 id="eq-time">Sua equipe</h4><div class="lista-func">${cards}</div>`
        : '<div class="aviso aviso-info" id="eq-time">💡 Sozinho você tem um limite de atendimento e se cansa todo dia. Cada funcionário aumenta a capacidade e poupa sua energia.</div>'}
      <span id="eq-bem"></span>${htmlBemEstar()}
      ${htmlFreelas()}
      ${htmlGestaoEquipe()}
      ${htmlConfortoEquipe()}
      <div class="titulo-cand" id="eq-cand">
        <h4>Candidatos da semana</h4>
        <button class="btn-mini" id="anunciar" ${estado.dinheiro < EQUIPE_CONFIG.custoAnuncio ? 'disabled' : ''}>📣 Anunciar vaga · ${fmt(EQUIPE_CONFIG.custoAnuncio)}</button>
      </div>
      ${bloqueio ? `<div class="aviso">${bloqueio}</div>` : ''}
      <div class="lista-cand">${candidatos || '<p class="sub-card">Nenhum candidato agora. Novos currículos chegam toda segunda-feira.</p>'}</div>
      <p class="sub-card rodape-eq">💚 Bem-estar da sala: equipe rendendo <b>+${Math.round((multAmbienteEquipe() - 1) * 100)}%</b>${temaAtivo() ? ` (com a decoração de ${TEMAS[temaAtivo()].nome})` : ''}.</p>
      <details class="como-eq"><summary>Como funciona a satisfação</summary>
        <ul>
          <li><b>Rendimento:</b> acima de 80%, a pessoa rende 5% a mais. Abaixo de 50%, rende menos.</li>
          <li><b>Demissão:</b> abaixo de ${EQUIPE_CONFIG.pedeDemissao}%, a pessoa pede para sair.</li>
          <li><b>O que faz cair:</b> rotina, excesso de trabalho, salário abaixo do mercado e calor no verão.</li>
          <li><b>O que anima a sala:</b> canto de descanso, copa, plantas, lazer, luz e armários.</li>
          <li><b>Como passar de 65%:</b> salário acima do mercado (+10), ar-condicionado ou café (+10; os dois juntos, +15), bem-estar da sala (até +15) e um bônus, aumento ou treino nos últimos 90 dias (+10).</li>
          <li><b>Salários:</b> saem do caixa no fechamento do mês, conforme os dias trabalhados.</li>
        </ul></details>
    </div>`, 'fechavel');

  $('fechar-eq').onclick = fecharOverlay;
  $('anunciar').onclick = anunciarVaga;
  ui.overlay.querySelectorAll('[data-uniforme]').forEach(b => b.onclick = () => {
    estado.empresa.uniforme = b.dataset.uniforme || null;
    salvar(); render(); abrirEquipe();
    toast('Uniforme trocado! Veja a equipe na sala.', '👕');
  });
  // v2.08: no celular a tela é comprida; os atalhos levam direto a cada parte
  ui.overlay.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { const alvo = $(b.dataset.ir); if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('ver-numeros-eq').onclick = () => { numerosEqAbertos = !numerosEqAbertos; ui.overlay.querySelector('.detalhe-numeros').classList.toggle('aberto', numerosEqAbertos); $('ver-numeros-eq').textContent = numerosEqAbertos ? 'Esconder os números' : 'Ver todos os números'; };
  ligarConfortoEquipe();
  ligarGestaoEquipe();
  ligarFreelas();
  ui.overlay.querySelectorAll('[data-contratar]').forEach(b => b.onclick = () => contratar(b.dataset.contratar));
  ui.overlay.querySelectorAll('[data-acao]').forEach(b => b.onclick = () => acaoFuncionario(b.dataset.id, b.dataset.acao));
  ui.overlay.querySelectorAll('.func-card[data-func]').forEach(cd => cd.onclick = e => {
    if (e.target.closest('button, a, input, select')) return;
    const id = cd.dataset.func;
    funcAberto = funcAberto === id ? null : id;
    ui.overlay.querySelectorAll('.func-card[data-func]').forEach(x => x.classList.toggle('aberto', x.dataset.func === funcAberto));
  });
}
