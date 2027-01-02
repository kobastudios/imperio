// =============================================================
//  NEGÓCIO — abertura, simulação dos dias, clientes e finanças
// =============================================================

const VELOCIDADES = [0, 1, 2, 3, 5];      // ⏸ ▶ ▶▶ ▶▶▶ ⏩ (v1.36.2: turbo 5x = 4 s por dia; era 10x)
const DURACAO_DIA = 20;                   // segundos reais por dia em ▶ (no ▶▶▶, ~500 dias ≈ 1 h)
const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const PELES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const CABELOS = ['#3d2817', '#1c1c1c', '#a0522d', '#d4a017', '#6b4423', '#b03a2e'];
const CAMISAS = ['#2ea8e6', '#2fb36d', '#7b61ff', '#e84a5f', '#ff9f1c', '#14b8a6', '#f472b6', '#64748b'];

let diaAtual = null;      // dados do dia em andamento (não é salvo)
let agenda = [];          // momentos do dia em que chegam clientes
const andantes = [];      // clientes caminhando na sala
const bolhas = [];        // "+US$" flutuando
let tUI = 0;

const op = () => OPERACAO[estado.segmento];
const sorteia = lista => lista[Math.floor(Math.random() * lista.length)];

function novoNegocio() {
  return {
    aberto: false, velocidade: 1, progressoDia: 0, totalClientes: 0, diasNoMes: 0,
    mes: { receita: 0, insumos: 0, salarios: 0, marketing: 0, clientes: 0, perdidos: 0, repInicio: 0 },
    historico: [], melhorMes: 0, folgaAmanha: false, emprestimo: null, ontem: null, avisouPerdidos: false,
  };
}
function garantirEstadoNegocio() {
  estado.empresa = estado.empresa || { nome: '', cnpj: false };
  estado.negocio = estado.negocio || novoNegocio();
}

// ---------- números do negócio ----------
const temMovel = id => estado.moveis.some(m => m.tipo === id);
const kitFaltando = () => op().kit.filter(id => !temMovel(id));
const kitCompleto = () => !!estado.segmento && kitFaltando().length === 0;

// v1.29: móveis que só rendem com alguém operando (balcão, estação, bancada, cadeira de salão...).
// O resto é autoatendimento: mesinha, sofá, gôndola, geladeira, aparelhos de treino, lavadora.
// v1.53: exclusivos de atendimento com gente também entram aqui (tosa, carrinho de café, lavatório, manicure, solda, seladora, panelões, mesa de som, câmera)
const OPERADOS = {
  marketing: ['estacao', 'mesa', 'mesaEmPe', 'mesaCriacao'], ecommerce: ['estacao', 'bancada', 'mesaEmbalagem'], software: ['estacao', 'estacaoDev'],
  cafeteria: ['balcao', 'cafeteira', 'caixa', 'fogao', 'carrinhoCafe'], marmitas: ['bancada', 'balcao', 'fogao', 'caixa', 'seladora', 'panelao'], petshop: ['banheira', 'balcao', 'caixa', 'mesaTosa'],
  estetica: ['cadeira_salao', 'maca', 'lavatorio', 'manicure'], academia: ['balcao'], assistencia: ['bancada', 'balcao', 'estacaoSolda'],
  educacao: ['estacao', 'podcast', 'lousaDigital'], consultoria: ['reuniao', 'mesa', 'mesaEmPe', 'reuniaoExecutiva'], estudio: ['podcast', 'estacao', 'mesaSom', 'cameraTripe'],
  solar: ['mesa', 'reuniao', 'bancada', 'mesaEmPe', 'bancadaInversor'], coworking: [], lavanderia: [],
};
const precisaOperador = tipo => (OPERADOS[estado.segmento] || []).includes(tipo);
// no começo você se vira sozinho em toda a estrutura essencial (ex.: balcão + cafeteira);
// cada móvel de trabalho além disso precisa de mais uma pessoa
const vagasDono = () => Math.max(1, (op().kit || []).filter(precisaOperador).length);
// quem pode operar um móvel: você, a equipe e os freelancers do dia
const operadores = () => vagasDono() + (estado.equipe ? equipe().length : 0) + freelasHoje();
// v1.30: só dá para comprar móvel de trabalho até ter gente para todos (equipe + freelancers que você deixou chamar)
const limiteMoveisTrabalho = () => vagasDono() + (estado.equipe ? equipe().length : 0) + (estado.freelas && estado.freelas.auto ? estado.freelas.max : 0);
const moveisTrabalho = () => estado.moveis.filter(m => precisaOperador(m.tipo)).length;
const semGenteParaMovel = tipo => !!estado.segmento && precisaOperador(tipo) && moveisTrabalho() + (typeof moveisTrabalhoACaminho === 'function' ? moveisTrabalhoACaminho() : 0) >= limiteMoveisTrabalho();
// móveis de atendimento: os de autoatendimento sempre rendem; dos que precisam de gente,
// os que mais rendem ganham alguém primeiro e o que sobrar fica parado
// v1.36.1: móvel cercado (sem nenhum quadrado livre que dê para alcançar a partir da porta) não atende:
// ninguém chega até ele para trabalhar nem para ser atendido
let cacheAcesso = { chave: null, set: new Set() };
function moveisAcessiveis() {
  const chave = estado.segmento + '#' + estado.moveis.map(m => `${m.tipo}:${m.x},${m.y},${m.rot || 0}`).join('|') + '#' + PORTA().join(',') + '#' + TW() + 'x' + TD() + JSON.stringify(lotes()) + '#' + (estado.sala.semEstanteVelha ? 1 : 0) + (reparoFeito('tralhas') ? 1 : 0);
  if (chave === cacheAcesso.chave) return cacheAcesso.set;
  const bloq = tilesLivresBase(), paredes = typeof bordasParede === 'function' ? bordasParede() : new Set();
  const inicio = PORTA(), visto = new Set([inicio.join(',')]), fila = [inicio];
  while (fila.length) {
    const a = fila.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = [a[0] + dx, a[1] + dy], k = v.join(',');
      if (v[0] < 0 || v[1] < 0 || v[0] >= TW() || v[1] >= TD() || visto.has(k) || bloq.has(k)) continue;
      if (paredes.size && paredes.has(bordaEntre(a, v))) continue;
      visto.add(k); fila.push(v);
    }
  }
  const ok = new Set();
  tilesAtendimentoBase().forEach(a => { if (visto.has(a.tile.join(','))) ok.add(estado.moveis.indexOf(a.movel)); });   // por índice: o save recarregado cria objetos novos
  cacheAcesso = { chave, set: ok };
  return ok;
}
const movelBloqueado = m => !moveisAcessiveis().has(estado.moveis.indexOf(m));
function moveisEmOperacao() {
  const o = op(), acesso = moveisAcessiveis(), servem = estado.moveis.filter((m, i) => o.servico[m.tipo] && acesso.has(i));
  const comGente = servem.filter(m => precisaOperador(m.tipo)).sort((a, b) => o.servico[b.tipo] - o.servico[a.tipo]);
  const n = operadores(), operados = comGente.slice(0, n);
  return { ativos: [...servem.filter(m => !precisaOperador(m.tipo)), ...operados], operados, parados: comGente.slice(n) };
}
function capacidade() {
  const o = op(), mo = moveisEmOperacao(), soma = l => l.reduce((s, m) => s + o.servico[m.tipo], 0);
  const moveis = Math.max(0, soma(mo.ativos) - menosMoveis());
  const moveisTotal = Math.max(0, soma(mo.ativos) + soma(mo.parados) - menosMoveis());   // se todos tivessem alguém
  const eq = Math.max(0, capacidadeEquipe() * multOrganizacao() * multSupervisor() + freelasHoje() * capFreela() - menosPessoas()), pessoas = o.soloMax + eq;
  return { moveis, moveisTotal, parados: mo.parados.length, solo: o.soloMax, equipe: eq, pessoas, efetiva: kitCompleto() ? Math.min(moveis, pessoas) : 0 };
}
function ambiente() {
  const o = op();
  const v = estado.moveis.reduce((s, m) => s + (o.servico[m.tipo] ? 0 : (DECORACAO[m.tipo] || 0)), 0);
  return Math.min(0.3, v) + (temaAtivo() ? 0.05 : 0) + (typeof bonusConjuntos === 'function' ? bonusConjuntos() : 0);   // decoração temática e conjuntos completos (v2.44) somam por cima
}
// equipe bem cuidada rende mais: até +12% pelo bem-estar da sala e +3% com decoração temática
const multAmbienteEquipe = () => 1 + bemEstar().total / 100 * 0.12 + (temaAtivo() ? 0.03 : 0);
function demandaEsperada() {
  return dif().procura * op().demanda * (0.2 + estado.reputacao / 100 * 1.6) * (1 + ambiente()) * multProcura() * multProcuraNivel() * multComercial() * multMarketing() * multEventoProcura() * multExpansao() * multSazonal() * multGrupoProcura() * multTraco() * (typeof multRivais === "function" ? multRivais() : 1) * (typeof multEventoSazonal === "function" ? multEventoSazonal() : 1);   // v1.74: evento sazonal · v1.56: jeito do ramo · v1.71: rivais
}
const arredondaSorte = v => Math.floor(v) + (Math.random() < v % 1 ? 1 : 0);
// v1.69: dá para abrir com a sala só limpa (faxina + tralhas). O resto da reforma melhora a nota da loja e a qualidade do atendimento
const CONSERVACAO_ABRIR = 30;
const prontoParaInaugurar = () =>
  estado.sala.conservacao >= CONSERVACAO_ABRIR && kitCompleto() && !!estado.empresa.nome && estado.empresa.cnpj;

// ---------- loop (chamado pelo motor a cada quadro) ----------
function tickNegocio(dt) {
  if (!estado || !estado.negocio) return;
  verificarNivel(dt);
  if (typeof betaTick === 'function') betaTick(dt);
  const n = estado.negocio;
  const pausado = !emJogo() || !n.aberto || n.velocidade === 0 || ocupado() || (typeof modoFoto !== 'undefined' && modoFoto) || (typeof tempoParado === 'function' && tempoParado());   // v2.44: o tempo para no modo foto (v2.51: e quando a nave passa)
  if (typeof tickTurbo === "function") tickTurbo(dt, pausado);   // v1.76: turbo 2x e aviso de energia
  const mult = pausado ? 0 : VELOCIDADES[n.velocidade];
  atualizarAndantes(dt * mult);
  if (typeof atualizarRotinas === "function") atualizarRotinas(dt * mult);
  atualizarBolhas(dt);
  const horaVista = typeof fotoHora === 'number' ? fotoHora : emJogo() && n.aberto ? n.progressoDia : 0.35;   // v2.44: o modo foto escolhe a hora
  if (Iso.hora) Iso.hora(horaVista);
  if (typeof atualizarCeu === "function") atualizarCeu(horaVista);   // v1.80: céu segue a hora
  if (pausado) return;

  if (!diaAtual) iniciarDia();
  const dur = DURACAO_DIA / (diaAtual.fechado ? 4 : 1);
  n.progressoDia += dt * mult / dur;
  while (agenda.length && agenda[0] <= n.progressoDia) { agenda.shift(); chegadaCliente(); }
  liveTick();
  if (typeof segredosTick === 'function') segredosTick();   // v2.51
  if (n.progressoDia >= 1) encerrarDia();

  tUI += dt;
  if (tUI > 0.2) { tUI = 0; atualizarRelogio(); atualizarHud(); }
}

function iniciarDia() {
  const n = estado.negocio;
  let motivo = null;
  if ((estado.dia - 1) % 7 === 6) motivo = 'Domingo: fechado';
  else if (n.folgaAmanha) motivo = 'Dia de folga';
  else if (fechadoPorEvento()) motivo = fechadoPorEvento();
  else if (estado.energia < 15) motivo = 'Exausto: dia de descanso';
  n.folgaAmanha = false;
  receberAdiados();   // v1.58: clientes de ontem buscam o aparelho
  verificarSemana();
  if (motivo) { diaAtual = { fechado: true, motivo }; agenda = []; if (freelasHoje()) { n.freelasHoje = 0; render(); } return; }

  const primeiroDia = !n.totalClientes;   // v1.69: no primeiro dia aberto, a primeira venda é garantida e logo cedo
  const demanda = Math.max(primeiroDia ? 1 : 0, arredondaSorte(demandaEsperada() * (0.75 + Math.random() * 0.5)));
  const freelasAntes = freelasHoje();
  chamarFreelas(demanda);
  if (freelasHoje() !== freelasAntes) render();   // freelancers aparecem (ou somem) nos postos da sala
  const atender = Math.max(primeiroDia ? 1 : 0, Math.min(demanda, arredondaSorte(capacidade().efetiva)));
  const efetiva = capacidade().efetiva;
  diaAtual = { fechado: false, demanda, perdidos: demanda - atender, atendidos: 0, receita: 0, custo: 0, gorjetas: 0, repClientes: 0,
    pressao: efetiva > 0 ? demanda / efetiva : 2 };
  agenda = Array.from({ length: atender }, horarioCliente).sort((a, b) => a - b);
  if (primeiroDia && agenda.length) agenda[0] = Math.min(agenda[0], 0.08);   // uns 2 segundos depois de abrir
  liveNoInicioDoDia();
}

// ---------- perfis de cliente ----------
function sortearTipoCliente() {
  const ids = Object.keys(TIPOS_CLIENTE), pesos = ids.map(id => Math.max(0, TIPOS_CLIENTE[id].peso()));
  let r = Math.random() * pesos.reduce((s, p) => s + p, 0);
  for (let i = 0; i < ids.length; i++) { r -= pesos[i]; if (r <= 0) return ids[i]; }
  return 'comum';
}
// 0 a 1: o quanto a loja impressiona (conservação + decoração)
const notaLoja = () => Math.min(1, estado.sala.conservacao / 100 * 0.6 + ambiente() / 0.3 * 0.4);

function chegadaCliente() {
  const o = op(), n = estado.negocio, d = diaAtual, tipo = n.totalClientes ? sortearTipoCliente() : 'comum';   // v1.69: o primeiro cliente é sempre um cliente comum e sai satisfeito
  const res = TIPOS_CLIENTE[tipo].atender({ pressao: d.pressao, nota: notaLoja(), equipe: equipe().length });
  if (!n.totalClientes && res.saiu) { res.saiu = false; res.humor = 'feliz'; }
  const m = n.mes;
  m.tipos = m.tipos || {};
  const reg = m.tipos[tipo] = m.tipos[tipo] || { n: 0, felizes: 0, bravos: 0 };
  reg.n++;
  if (res.humor === 'feliz') reg.felizes++;
  if (res.humor === 'bravo') reg.bravos++;
  if (TIPOS_CLIENTE[tipo].viral) { d.repViral = (d.repViral || 0) + (res.rep || 0); d.teveViral = true; n.ultimoViral = estado.dia; }
  else { d.repClientes = (d.repClientes || 0) + (res.rep || 0); d.opinioes = (d.opinioes || 0) + 1; }
  if (res.aviso && !d.avisou) { d.avisou = true; toast(res.aviso, TIPOS_CLIENTE[tipo].icone); registrar(`${TIPOS_CLIENTE[tipo].icone} ${res.aviso}`); }

  if (res.saiu) {          // desistiu: entra, reclama e vai embora
    d.perdidos++;
    som('bravo');
    if (o.presencial && andantes.length < 6) criarAndante(tipo, res);
    return;
  }
  const sorte = sorteClienteTraco();   // v1.58: contrato grande do software
  const preco = Math.round(ticketAtual() * multTicketTraco() * sorte), extra = Math.round(preco * (res.extra || 0)), gorjeta = Math.round(preco * (res.gorjeta || 0));
  if (sorte > 1) { toast(`Contrato grande fechado: ${fmt(preco)}!`, "📑"); registrar(`📑 Contrato grande fechado: ${fmt(preco)}.`); }
  const total = Math.round((preco + extra + gorjeta) * (typeof multTurbo === "function" ? multTurbo() : 1));   // v1.76: turbo 2x
  d.atendidos++;
  d.receita += total;
  creditarVenda(d, total);   // v2.67: quem da equipe atendeu
  d.gorjetas = (d.gorjetas || 0) + gorjeta;
  d.custo += o.ticket * o.custoVar * multCustoTraco() * (1 + (res.extra || 0));   // o insumo custa o mesmo, com ou sem desconto
  if (pagamentoAdiado()) n.aReceber = (n.aReceber || 0) + total;   // v1.58: assistência recebe no dia seguinte
  else estado.dinheiro += total;
  som('caixa');
  n.totalClientes++;
  indicacaoTraco(res);   // v1.59: consultoria ganha indicações
  if (n.totalClientes === 1) {
    registrar('Primeiro cliente atendido.');
    toast('Primeiro cliente atendido!', '🥳');
    render();
  }
  if (o.presencial && andantes.length < 6 && criarAndante(tipo, res, total)) return;
  bolhaEmMovel(`${tipo === 'comum' ? '' : TIPOS_CLIENTE[tipo].icone + ' '}${o.venda} +${fmt(total)}`);
}

// v2.44: números para o painel de vendas da TV de apresentação
function dadosPainel() {
  if (!emJogo() || !estado.segmento) return null;
  const n = estado.negocio, d = diaAtual, hoje = d && !d.fechado && n.aberto;
  const meses = n.historico.slice(-5).map(h => h.receita).concat([(n.mes.receita || 0) + (hoje ? d.receita : 0)]);
  return { aberto: !!hoje, hoje: hoje ? Math.round(d.receita) : 0, clientes: hoje ? d.atendidos : 0, rep: Math.round(estado.reputacao), meses: meses.map(v => Math.round(v || 0)) };
}

function encerrarDia() {
  liveNoFimDoDia();
  const n = estado.negocio, o = op(), d = diaAtual;
  n.mes.salarios = (n.mes.salarios || 0) + folhaMensal() / 30;   // salário corre todo dia, aberto ou não
  pagarFreelas();                                                 // diária de quem veio ajudar hoje
  if (d.fechado) {
    estado.energia = Math.min(100, estado.energia + 40);
    n.ontem = { fechado: true, motivo: d.motivo };
  } else {
    planoMensalTraco(d);   // v1.60: diária dos assinantes do coworking
    const insumos = Math.round(d.custo * multInsumos() * multEventoInsumos());
    estado.dinheiro -= insumos;
    Object.assign(n.mes, {
      receita: n.mes.receita + d.receita, insumos: n.mes.insumos + insumos,
      clientes: n.mes.clientes + d.atendidos, perdidos: n.mes.perdidos + d.perdidos,
    });
    const qualidade = 0.6 + estado.sala.conservacao / 100 * 0.4 + ambiente();
    // pesa a fração de gente bem atendida (não a quantidade), e cada ponto fica mais difícil perto do topo
    const total = d.atendidos + d.perdidos, servido = total ? d.atendidos / total : 0, perdeu = total ? d.perdidos / total : 0;
    const ganho = servido * 0.28 * qualidade * multReputacao() * multRepTraco() * (1 - estado.reputacao / 115) * dif().rep - perdeu * 0.5 * multPerdaRep() * (dif().perda || 1);
    // o que os perfis de cliente acharam: a média do dia pesa, não a quantidade de gente
    const media = d.opinioes ? d.repClientes / d.opinioes : 0;
    let humor = Math.max(-0.4, Math.min(0.4, media * 3)) + Math.max(-1, Math.min(1, d.repViral || 0));
    if (humor > 0) humor *= 1 - estado.reputacao / 110;   // elogio vale menos para quem já é famoso
    estado.reputacao = Math.max(0, Math.min(100, estado.reputacao + ganho + humor));
    n.mes.gorjetas = (n.mes.gorjetas || 0) + (d.gorjetas || 0);
    estado.energia = Math.max(0, estado.energia - gastoEnergiaDia());
    n.ontem = { fechado: false, clientes: d.atendidos, perdidos: d.perdidos, receita: d.receita, insumos };
    fecharVendasDia(d, n);
    if (d.perdidos > 0 && !n.avisouPerdidos) {
      n.avisouPerdidos = true;
      registrar(`${pl(d.perdidos, 'cliente')} foram embora sem atendimento.`);
      toast(`${pl(d.perdidos, 'cliente')} foram embora! Falta capacidade.`, '😕');
    }
    const cap = capacidade();
    if (d.perdidos > 0 && !estado.equipe.avisouTio && !equipe().length && cap.moveis >= cap.pessoas) {
      estado.equipe.avisouTio = true;
      estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Soube que tá perdendo cliente porque tá sozinho aí. Ninguém constrói nada sozinho! Contrata alguém de confiança. 👥' });
      estado.naoLidas++;
    }
  }
  // v2.44: dia bom (bastante gente e quase ninguém foi embora): a equipe comemora na sala
  if (!d.fechado && d.atendidos >= 3 && d.perdidos <= d.atendidos * 0.1 && typeof Iso3D !== 'undefined' && Iso3D.festejar) try { Iso3D.festejar(0); } catch (e) {}
  atualizarEquipeDia(d);
  gestaoDia(d);
  confortoDia(d);
  marketingDia(d);
  livesDia();
  estado.dia++;
  n.progressoDia = 0;
  n.diasNoMes++;
  diaAtual = null; agenda = [];
  registrarDiaMetas();
  semanaisDia(d);
  contratosFimDia(d);   // v2.67
  if (n.diasNoMes < 30) avisarCaixaDia();   // v2.04
  const fimDoMes = n.diasNoMes >= 30;
  if (fimDoMes) fecharMes();
  eventosDia(!fimDoMes);          // no dia do fechamento não sorteia imprevisto
  salvar(); render();
}

function fecharMes() {
  const n = estado.negocio, m = n.mes, caixaAntes = estado.dinheiro;
  const contas = contasDoMes();   // solar e coworking do grupo ajudam
  let parcela = 0, quitado = false;
  if (n.emprestimo) {
    parcela = n.emprestimo.parcela;
    n.emprestimo.restantes--;
    if (n.emprestimo.restantes <= 0) { n.emprestimo = null; quitado = true; stat('quitou', true); }
  }
  mensalidadesTraco(m);   // v1.57: academia recebe mensalidades
  const salarios = Math.round(m.salarios || 0), marketing = m.marketing || 0;   // marketing já foi pago no lançamento
  const beneficios = custoBeneficios();
  estado.dinheiro -= contas + parcela + salarios + beneficios;
  const fil = fecharMesFiliais(m.receita, n.historico.length + 1);   // já soma/subtrai do caixa
  const rel = {
    mes: n.historico.length + 1, receita: m.receita, ausencia: m.ausencia || 0, insumos: m.insumos, salarios, marketing, contas, parcela, beneficios,
    filiais: fil.total, detalheFiliais: fil.detalhes,
    lucro: m.receita - m.insumos - salarios - marketing - contas - parcela - beneficios + fil.total, clientes: m.clientes, perdidos: m.perdidos,
    rep: estado.reputacao - m.repInicio, tipos: m.tipos || {}, gorjetas: m.gorjetas || 0, mensalidades: m.mensalidades || 0, lives: m.lives || null,
    freelas: m.freelas || 0, freelaDias: m.freelaDias || 0, caixaAntes,
  };
  freioMes = freioMercado();   // v1.36.3: mercado saturado acima de R$ 100 mi
  fecharMesImperio(rel); if (typeof fecharMesRivais === "function") fecharMesRivais(rel); if (typeof eventoFechaMes === "function") eventoFechaMes(rel); fecharMesPorte(rel); if (typeof fecharMesComplexidade === "function") fecharMesComplexidade(rel); fecharMesGrupo(rel); fecharMesSaturacao(rel);   // regiões, franquias, investimentos e (v1.35) a estrutura de empresa grande
  impostosMes(rel, m.receita + fil.receita);   // imposto sobre o faturamento (matriz + filiais)
  obrigacoesMes(rel);           // parte do lucro do sócio investidor, se houver
  if (typeof fecharMesBolsa === 'function') fecharMesBolsa(rel);   // v1.36: parte dos acionistas e cotação
  registrarMesMetas(rel);
  if (typeof rankingMes === 'function') rankingMes();   // atualiza o ranking online (se estiver conectado)
  rel.destaque = fecharVendasMes();   // v2.67
  n.historico.push(rel);
  n.melhorMes = Math.max(n.melhorMes, m.receita);
  n.mes = { receita: 0, insumos: 0, salarios: 0, marketing: 0, clientes: 0, perdidos: 0, repInicio: estado.reputacao, tipos: {}, gorjetas: 0 };
  n.diasNoMes = 0;
  registrar(`Fechamento do mês ${rel.mes}: ${rel.lucro >= 0 ? 'lucro' : 'prejuízo'} de ${fmt(Math.abs(rel.lucro))}.`);
  if (estado.dinheiro < limiteFalencia()) mostrarFalencia(rel);
  else mostrarRelatorioMes(rel, quitado);
}

// ---------- clientes andando ----------
// Quadrados bloqueados para quem anda (móveis, objetos fixos), sem contar funcionários
function tilesLivresBase() {
  const ocupados = tilesOcupados();
  ocupados.delete(PORTA().join(','));   // a entrada acompanha a porta (v1.33 deixou mover)
  return ocupados;
}
// ...e contando os funcionários parados nos postos
function tilesLivres() {
  const ocupados = tilesLivresBase();
  postosEquipe().forEach(p => ocupados.add(p.join(',')));
  return ocupados;
}
function tilesAtendimento() {
  const postos = new Set(postosEquipe().map(p => p.join(','))), ativos = new Set(moveisEmOperacao().ativos);
  let livres = tilesAtendimentoBase().filter(a => !postos.has(a.tile.join(',')));
  const foraDaPorta = livres.filter(a => a.tile[0] !== 0 || a.tile[1] !== portaY());   // v2.67: ninguém é atendido no vão da porta, se houver outro lugar
  if (foraDaPorta.length) livres = foraDaPorta;
  // v2.67: só lugares com caminho livre desde a porta (com a loja lotada de móveis, o cliente era sorteado para um canto fechado e nem aparecia)
  const chega = alcancaveis(PORTA(), tilesLivres()), comCaminho = livres.filter(a => chega.has(a.tile.join(',')));
  if (comCaminho.length) livres = comCaminho;
  const comGente = livres.filter(a => ativos.has(a.movel));   // cliente vai até um móvel que tem alguém atendendo
  return comGente.length ? comGente : livres;
}

function tilesAtendimentoBase() {
  const o = op(), ocupados = tilesLivresBase(), alvos = [];
  estado.moveis.forEach(m => {
    if (!o.servico[m.tipo]) return;
    const def = defMovel(m.tipo);
    const [w, d] = tamanhoMovel(def, m.rot);
    const centro = [m.x + w / 2, m.y + d / 2];
    for (let i = -1; i <= w; i++) for (let j = -1; j <= d; j++) {
      const borda = (i === -1 || i === w) !== (j === -1 || j === d);
      const tx = m.x + i, ty = m.y + j;
      if (!borda || tx < 0 || ty < 0 || tx >= TW() || ty >= TD()) continue;
      const vizinho = [Math.min(Math.max(tx, m.x), m.x + w - 1), Math.min(Math.max(ty, m.y), m.y + d - 1)];
      if (typeof temParedeEntre === 'function' && temParedeEntre([tx, ty], vizinho)) continue;   // atendimento não atravessa divisória
      if (!ocupados.has(`${tx},${ty}`)) alvos.push({ tile: [tx, ty], centro, movel: m, vizinho });
    }
  });
  return alvos;
}

function caminhoBFS(inicio, fim, bloqueados) {
  const ocupados = bloqueados || tilesLivres(), chave = p => p.join(',');
  const paredes = typeof bordasParede === 'function' ? bordasParede() : new Set();   // v1.35: divisórias barram a passagem pela borda
  const veio = new Map([[chave(inicio), null]]);
  const fila = [inicio];
  while (fila.length) {
    const atual = fila.shift();
    if (atual[0] === fim[0] && atual[1] === fim[1]) {
      const caminho = [];
      for (let p = atual; p; p = veio.get(chave(p))) caminho.unshift(p);
      return caminho;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = [atual[0] + dx, atual[1] + dy], k = chave(v);
      if (v[0] < 0 || v[1] < 0 || v[0] >= TW() || v[1] >= TD() || veio.has(k) || ocupados.has(k)) continue;
      if (paredes.size && paredes.has(bordaEntre(atual, v))) continue;
      veio.set(k, atual); fila.push(v);
    }
  }
  return null;
}

// v2.37: corta os degraus do caminho (que só anda em 4 direções): de cada ponto, segue reto até o mais longe que
// dá para ver sem raspar em móvel nem atravessar divisória. Assim a pessoa atravessa a sala na diagonal, como gente.
const FOLGA_CAMINHO = 0.27;   // meia largura do corpo: o trecho reto não pode passar mais perto que isso de um móvel
function temVista(a, b, bloq, paredes) {
  const ax = a[0] + 0.5, ay = a[1] + 0.5, dx = b[0] - a[0], dy = b[1] - a[1], dist = Math.hypot(dx, dy);
  if (!dist) return true;
  const px = -dy / dist * FOLGA_CAMINHO, py = dx / dist * FOLGA_CAMINHO, n = Math.ceil(dist / 0.1);
  const ant = [[a[0], a[1]], [a[0], a[1]], [a[0], a[1]]];
  for (let i = 1; i <= n; i++) {
    const t = i / n, cx = ax + dx * t, cy = ay + dy * t;
    const amostras = [[cx, cy], [cx + px, cy + py], [cx - px, cy - py]];
    for (let k = 0; k < 3; k++) {
      const tx = Math.floor(amostras[k][0]), ty = Math.floor(amostras[k][1]);
      if (tx < 0 || ty < 0 || tx >= TW() || ty >= TD() || bloq.has(tx + ',' + ty)) return false;
      const [qx, qy] = ant[k];
      if (paredes.size && (tx !== qx || ty !== qy)) {
        if (tx !== qx && ty !== qy) return false;   // quina de divisória: não arrisca
        if (paredes.has(bordaEntre([qx, qy], [tx, ty]))) return false;
      }
      ant[k] = [tx, ty];
    }
  }
  return true;
}
function suavizarCaminho(cam, bloq) {
  if (!cam || cam.length < 3) return cam;
  const b = bloq || tilesLivres(), paredes = typeof bordasParede === 'function' ? bordasParede() : new Set(), saida = [cam[0]];
  let i = 0;
  while (i < cam.length - 1) {
    let j = i + 1;
    while (j + 1 < cam.length && temVista(cam[i], cam[j + 1], b, paredes)) j++;
    saida.push(cam[j]); i = j;
  }
  return saida;
}

// v2.32: todos os quadrados que dá para alcançar a partir de um ponto (uma busca só, em vez de uma por destino)
function alcancaveis(inicio, bloqueados, paredes = typeof bordasParede === 'function' ? bordasParede() : new Set()) {
  const visto = new Set([inicio.join(',')]), fila = [inicio];
  for (let i = 0; i < fila.length; i++) {
    const atual = fila[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = [atual[0] + dx, atual[1] + dy], k = v[0] + ',' + v[1];
      if (v[0] < 0 || v[1] < 0 || v[0] >= TW() || v[1] >= TD() || visto.has(k) || bloqueados.has(k)) continue;
      if (paredes.size && paredes.has(bordaEntre(atual, v))) continue;
      visto.add(k); fila.push(v);
    }
  }
  return visto;
}

const TEMPO_SENTAR = 0.7;   // v2.37: segundos para sentar ou levantar (antes a pose trocava de uma vez)
const VELOCIDADE_TIPO = { apressado: 3.3, indeciso: 1.6, influencer: 1.9 };

// v2.23: pontos do lado de fora, de quem chega até a porta. No 3D a porta é um vão de verdade: a pessoa vem pela
// calçada, atrás da parede. No desenho 2D não há vão, então ela continua surgindo na própria porta.
// v2.53: quem entra vem pela faixa de fora da calçada e quem sai usa a faixa junto da parede, para não se cruzarem no mesmo ponto
const pontosDeFora = () => typeof Iso.miniatura === 'function' ? [[-1.4, portaY() + 1.9], [-1.4, portaY() + 0.9], [-0.5, portaY() + 0.25]] : [[-0.3, portaY() + 0.3]];
const pontosDeSaida = () => typeof Iso.miniatura === 'function' ? [[-0.4, portaY() + 0.25], [-0.85, portaY() + 0.75], [-0.85, portaY() + 1.9]] : [[-0.3, portaY() + 0.3]];
// volta pelo mesmo caminho por dentro da sala e sai pela faixa de saída
const caminhoDeVolta = a => [[a.x, a.y], ...a.pts.slice(a.fora || 0, a.i + 1).reverse(), ...pontosDeSaida()];
// um de cada vez no vão da porta: quem chega espera do lado de fora quem está saindo; quem sai espera quem já está entrando
// v2.67: a equipe que sai para almoçar segue a mesma regra dos clientes
const passandoNaPorta = () => typeof rotinas === 'undefined' ? andantes
  : [...andantes, ...rotinas.filter(r => (r.estado === 'indo' && r.tipo === 'fora') || (r.estado === 'voltando' && r.deFora)).map(comoPassante)];
const comoPassante = r => ({ dono: r, estado: r.estado === 'indo' ? 'saindo' : 'entrando', x: r.x, y: r.y, parou: r.parou });
function esperaNaPorta(a, dono = a) {
  const py = portaY() + 0.3, gente = passandoNaPorta().filter(b => b !== a && b.dono !== dono);
  // v2.67: na calçada, cada um para atrás de quem já está esperando (antes ficavam no mesmo ponto)
  if (a.estado === 'entrando' && a.x < -1.1 && gente.some(b => b.estado === 'entrando' && b.x < -1.1 && a.y - b.y > 0.001 && a.y - b.y < 0.6)) return true;
  if (a.estado === 'entrando') return a.x < -1.2 && a.y < portaY() + 1.25 && gente.some(b => b.estado === 'saindo' && b.x > -0.75 && b.x < 3 && Math.abs(b.y - py) < 1.6);
  if (a.estado === 'saindo') return a.x > 1.05 && a.x < 1.9 && Math.abs(a.y - py) < 1 && gente.some(b => b.estado === 'entrando' && b.x > -1.2 && b.x < 1 && Math.abs(b.y - py) < 1 && !b.parou);
  return false;
}
// quem vem atrás, no mesmo rumo, não passa por dentro de quem está na frente
function freioDaFila(a, ux, uy) {
  let f = 1;
  // v2.67: a equipe andando pela sala também entra na fila
  const gente = typeof rotinas === 'undefined' ? andantes : [...andantes, ...rotinas.filter(r => r.rumo && (r.estado === 'indo' || r.estado === 'voltando'))
    .map(r => ({ dono: r, estado: 'saindo', x: r.x, y: r.y, rumo: r.rumo, levantando: r.levantando, parou: r.parou }))];
  for (const b of gente) {
    if (b === a || b.dono === a || !b.rumo || b.levantando > 0) continue;
    const rx = b.x - a.x, ry = b.y - a.y, d = Math.hypot(rx, ry);
    if (b.estado === 'pensando' && a.estado === 'entrando' && d < 0.6 && d > 0.02 && rx * ux + ry * uy > d * 0.6) return 0;   // o indeciso parou na frente: espera ele decidir
    if (!['entrando', 'saindo', 'indoSentar'].includes(b.estado)) continue;
    if (d < 0.55 && d > 0.02 && rx * ux + ry * uy > d * 0.6 && b.rumo[0] * ux + b.rumo[1] * uy > 0.3) f = Math.min(f, b.parou ? 0 : 0.35);
  }
  return f;
}

// v2.53: quem está parado sendo atendido conta como obstáculo para quem ainda vai escolher o caminho
function comClientesParados(s) { andantes.forEach(a => { if (a.estado === 'atendido' || a.estado === 'pensando' || (a.estado === 'sentado' && a.lugar && a.lugar.tipo === 'cafe')) s.add(`${Math.floor(a.x)},${Math.floor(a.y)}`); }); return s; }
// quadrados onde alguém está (ou vai ficar) em pé: equipe na pausa e clientes tomando café na mesinha
function quadradosDePausa() {
  const s = new Set();
  if (typeof rotinas !== 'undefined') rotinas.forEach(r => { if (r.destino && !r.assento) s.add(r.destino.join(',')); });
  andantes.forEach(a => { if (a.lugar && a.lugar.tipo === 'cafe') s.add(a.acesso.join(',')); });
  return s;
}
// v2.70: o indeciso para no meio do caminho DENTRO da loja (com o caminho reto, o meio caía no vão da porta e todo mundo passava por dentro dele)
function pontoDeDuvida(pts, porta) {
  let total = 0;
  for (let k = porta; k < pts.length - 1; k++) total += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
  if (total < 2.6) return -1;   // o lugar fica logo na entrada: vai direto
  let falta = Math.max(1.6, total / 2);
  for (let k = porta; k < pts.length - 1; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], d = Math.hypot(x1 - x0, y1 - y0);
    if (falta <= d) { pts.splice(k + 1, 0, [x0 + (x1 - x0) * falta / d, y0 + (y1 - y0) * falta / d]); return k + 1; }
    falta -= d;
  }
  return -1;
}
function criarAndante(tipo = 'comum', res = {}, total = 0) {
  const alvos = tilesAtendimento();
  if (!alvos.length) return false;
  // v2.53: um cliente por quadrado (dois podiam ser atendidos no mesmo ponto)
  const tomados = new Set(andantes.filter(a => a.tile && (a.estado === 'entrando' || a.estado === 'pensando' || a.estado === 'atendido')).map(a => a.tile.join(',')));
  if (typeof Iso.ondeVoce === 'function' && Iso.ondeVoce()) tomados.add(Iso.ondeVoce());   // v2.67: nem onde o jogador está parado
  quadradosDePausa().forEach(k => tomados.add(k));   // v2.67: nem onde alguém da equipe está em pé na pausa, nem na mesinha ocupada
  const vagos = alvos.filter(a => !tomados.has(a.tile.join(',')));
  let alvo = sorteia(vagos.length ? vagos : alvos);
  if (!vagos.length) {   // todo mundo ocupado: espera na fila, num quadrado livre ao lado de quem está sendo atendido
    const chao = tilesLivres(), pt = PORTA().join(','), fila = [];
    alvos.forEach(a => [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([i, j]) => { const q = [a.tile[0] + i, a.tile[1] + j], k = q.join(','); if (q[0] >= 0 && q[1] >= 0 && q[0] < TW() && q[1] < TD() && k !== pt && !chao.has(k) && !tomados.has(k)) fila.push({ ...a, tile: q }); }));
    if (fila.length) alvo = sorteia(fila);
  }
  const chaoComGente = comClientesParados(tilesLivres());
  const caminho = suavizarCaminho(caminhoBFS(PORTA(), alvo.tile, chaoComGente), chaoComGente) || suavizarCaminho(caminhoBFS(PORTA(), alvo.tile));
  if (!caminho) return false;
  // cada pessoa anda um pouco deslocada do centro do quadrado, para a fila não virar uma pilha
  const jx = (Math.random() - 0.5) * 0.3, jy = (Math.random() - 0.5) * 0.3;
  const fora = pontosDeFora();
  if (fora.length > 1) fora[0][1] += 0.65 * passandoNaPorta().filter(a => a.estado === 'entrando' && a.x < -0.9).length;   // v2.53: fila na calçada, um atrás do outro
  const pts = [...fora, ...caminho.map(([x, y], i) => i === 0 ? [x + 0.5, y + 0.5] : [x + 0.5 + jx, y + 0.5 + jy])];
  const pausa = tipo === 'indeciso' ? pontoDeDuvida(pts, fora.length) : -1;
  andantes.push({
    pts, i: 0, fora: fora.length, tile: alvo.tile, x: pts[0][0], y: pts[0][1], fase: Math.random() * 6, estado: 'entrando', espera: 0,
    camisa: sorteia(CAMISAS), pele: sorteia(PELES), cabelo: sorteia(CABELOS),
    estilo: sorteia(ESTILOS_CABELO), corpo: sorteia(CORPOS), altura: sorteia(ALTURAS), barba: Math.random() < 0.18 ? sorteia(BARBAS) : null, calca: sorteia(CALCAS), roupa: (r => r < 0.2 ? 'vestido' : r < 0.32 ? 'social' : r < 0.44 ? 'moletom' : 'camiseta')(Math.random()),   // v1.77: camisa e moletom também
    extra: Math.random() < 0.55 ? sorteia(EXTRAS_CLIENTE) : null, corExtra: sorteia(CORES_EXTRA),
    ...vestirCliente(tipo),
    tipo, humor: 'neutro', resultado: res, total, alvo: alvo.centro,
    pausa,   // o indeciso para no meio do caminho
    fala: null, falaVida: 0,
  });
  som('porta');
  return true;
}

function falarAndante(a, texto, dur = 2.2) { a.fala = texto; a.falaVida = dur; }

// ---------- assentos: onde clientes e equipe sentam (v2.36: todos os sofás, poltronas, bancos, pufes e mesas de refeitório) ----------
// Cada móvel: altura do assento (h) e lugares [u, v, a] no desenho de frente (0–L × 0–D); a = para onde a pessoa olha
// (0 = para a frente do móvel). mesa: true = lugar à mesa (a equipe almoça ali)
const ASSENTOS = {
  sofa: { h: 0.46, pts: [[0.5, 0.7], [1.5, 0.7]] },
  cadeira: { h: 0.5, lado: true, pts: [[0.5, 0.42, Math.PI]] },
  poltrona: { h: 0.42, pts: [[0.5, 0.64]] },
  cadeiraSuspensa: { h: 0.49, pts: [[0.5, 0.58]] }, namoradeira: { h: 0.45, pts: [[0.62, 0.64], [1.38, 0.64]] },   // v2.65
  poltronaPalhinha: { h: 0.44, pts: [[0.5, 0.6]] }, cadeiraFio: { h: 0.4, pts: [[0.5, 0.56]] }, diva: { h: 0.46, pts: [[0.85, 0.66], [1.45, 0.66]] },   // v2.73
  cabineConversa: { h: 0.45, mesa: true, pts: [[0.36, 0.5, Math.PI / 2], [1.64, 0.5, -Math.PI / 2]] },
  poltronaChefe: { h: 0.46, pts: [[0.5, 0.56]] },
  poltronaNoel: { h: 0.47, pts: [[0.5, 0.64]] },
  massagem: { h: 0.5, pts: [[0.5, 0.7]] },
  puff: { h: 0.41, gira: 0.2, pts: [[0.5, 0.5]] },
  chesterfield: { h: 0.48, pts: [[0.68, 0.62], [1.5, 0.62], [2.32, 0.62]] },
  sofaL: { h: 0.42, pts: [[1.45, 0.7], [0.7, 0.7, Math.PI / 4], [0.7, 1.45, Math.PI / 2]] },
  bancoJardim: { h: 0.46, pts: [[0.6, 0.5], [1.4, 0.5]] },
  loungeEspera: { h: 0.38, pts: [[0.38, 0.64], [1.62, 0.64]] },
  mesaAlmoco: { h: 0.48, mesa: true, pts: [[0.7, 0.32], [1.5, 0.32], [2.3, 0.32], [0.7, 1.72, Math.PI], [1.5, 1.72, Math.PI], [2.3, 1.72, Math.PI]] },
  // v2.43: mesa bistrô: as duas banquetas (altas), viradas para o tampo; antes os clientes só ficavam de pé no balcão
  bistro: { h: 0.69, mesa: true, pts: [[0.12, 0.85, Math.atan2(0.38, -0.35)], [0.88, 0.15, Math.atan2(-0.38, 0.35)]] },
  mesaRefeitorio: { h: 0.47, mesa: true, pts: [[0.7, 0.32], [1.5, 0.32], [2.3, 0.32], [0.7, 1.68, Math.PI], [1.5, 1.68, Math.PI], [2.3, 1.68, Math.PI]] },
};
// lugares de um móvel, já na sala: ponto, ângulo, altura e quadrados de onde se chega (o da frente primeiro)
function assentosDoMovel(m, idx, livres) {
  const a = ASSENTOS[m.tipo], def = a && defMovel(m.tipo);
  if (!def) return [];
  const L = def.w || 1, D = def.d || 1, ang0 = angFrente(m.rot);
  return a.pts.map(([u, v, al = 0], k0) => {
    const [x, y] = localParaMundo(m.x, m.y, m.rot, L, D, u, v), ang = ang0 + al, tx = Math.floor(x), ty = Math.floor(y);
    const fx = Math.sin(ang), fy = Math.cos(ang);
    if (!a.mesa && !a.lado && !a.gira) {   // v2.53: sofá e poltrona só pela frente (antes dava para entrar pelo encosto ou pelo braço)
      const dono = new Set(quadradosMovel(def, m.rot).map(([i, j]) => `${m.x + i},${m.y + j}`));
      let k = 0.2, dentro = [tx, ty], q = dentro;
      while (k < 4) { q = [Math.floor(x + fx * k), Math.floor(y + fy * k)]; if (!dono.has(q.join(','))) break; dentro = q; k += 0.05; }
      const [p0, p1] = q, dist = Math.min(k + 0.1, 0.56);
      const livre = p0 >= 0 && p1 >= 0 && p0 < TW() && p1 < TD() && !livres.has(`${p0},${p1}`)
        && !(typeof temParedeEntre === 'function' && (p0 === dentro[0] || p1 === dentro[1]) && temParedeEntre(q, dentro));
      return { id: `${idx}-${k0}`, tipo: 'sentar', altura: a.h, mesa: false, x, y, ang, pe: [x + fx * dist, y + fy * dist], acesso: livre ? [q] : [] };
    }
    // v2.53: banqueta colada na parede ou em outro móvel não serve (o corpo entrava neles)
    if (a.mesa) {
      const meu = new Set(quadradosMovel(def, m.rot).map(([i, j]) => `${m.x + i},${m.y + j}`));
      if ([[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].some(([i, j]) => { const p = Math.floor(x + i), q = Math.floor(y + j), c = `${p},${q}`; return !meu.has(c) && (p < 0 || q < 0 || p >= TW() || q >= TD() || livres.has(c)); })) return { id: `${idx}-${k0}`, tipo: 'sentar', altura: a.h, mesa: true, x, y, ang, acesso: [] };
    }
    const acesso = [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]]
      .filter(([p, q]) => p >= 0 && q >= 0 && p < TW() && q < TD() && !livres.has(`${p},${q}`)
        && !(typeof temParedeEntre === 'function' && temParedeEntre([p, q], [tx, ty])))
      .sort((p, q) => ((q[0] - tx) * fx + (q[1] - ty) * fy) - ((p[0] - tx) * fx + (p[1] - ty) * fy));
    return { id: `${idx}-${k0}`, tipo: 'sentar', altura: a.h, mesa: !!a.mesa, gira: a.gira, x, y, ang, acesso };
  });
}
// v2.53: escolhido o lado de chegada, define onde a pessoa para de pé antes de sentar (o pufe vira para quem chega)
function chegarNoAssento(l, ac) {
  if (l.tipo !== 'sentar' || l.pe) return l;
  const cx = ac[0] + 0.5 - l.x, cy = ac[1] + 0.5 - l.y, d = Math.hypot(cx, cy) || 1;
  if (l.gira) return { ...l, x: l.x + cx / d * l.gira, y: l.y + cy / d * l.gira, ang: Math.atan2(cx, cy), pe: [l.x + cx / d * 0.62, l.y + cy / d * 0.62] };
  let k = 0; while (k < d && (Math.floor(l.x + cx / d * k) !== ac[0] || Math.floor(l.y + cy / d * k) !== ac[1])) k += 0.05;
  k = Math.min(d, k + 0.2);
  return { ...l, pe: [l.x + cx / d * k, l.y + cy / d * k] };
}
// lugares já tomados por clientes ou pela equipe em pausa
function assentosOcupados() {
  const ids = new Set(andantes.filter(a => a.lugar).map(a => a.lugar.id));
  if (typeof rotinas !== 'undefined') rotinas.forEach(r => { if (r.assento) ids.add(r.assento.id); });
  return ids;
}
// depois de comprar, alguns clientes ficam um pouco: sentados ou tomando um café na mesinha
function lugaresParaFicar() {
  const livres = tilesLivres(), lugares = [];
  const vizinhos = (x, y) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .filter(([a, b]) => a >= 0 && b >= 0 && a < TW() && b < TD() && !livres.has(`${a},${b}`));
  estado.moveis.forEach((m, idx) => {
    if (ASSENTOS[m.tipo]) lugares.push(...assentosDoMovel(m, idx, livres));
    else if (m.tipo === 'mesinha') {
      vizinhos(m.x, m.y).forEach(([vx, vy], k) => {
        const ox = (m.x - vx) * 0.22, oy = (m.y - vy) * 0.22;
        lugares.push({ id: `${idx}-c${k}`, tipo: 'cafe', x: vx + 0.5 + ox, y: vy + 0.5 + oy, ang: Math.atan2(m.x - vx, m.y - vy), acesso: [[vx, vy]] });
      });
    }
  });
  const ocupados = assentosOcupados(), emPe = quadradosDePausa();
  andantes.forEach(a => { if (a.tile && (a.estado === 'entrando' || a.estado === 'pensando' || a.estado === 'atendido')) emPe.add(a.tile.join(',')); });
  return lugares.filter(l => l.acesso.length && !ocupados.has(l.id) && !(l.tipo === 'cafe' && emPe.has(l.acesso[0].join(','))));
}

function tentarFicar(a) {
  const lugares = lugaresParaFicar();
  if (!lugares.length) return false;
  const inicio = [Math.floor(a.x), Math.floor(a.y)], bloq = tilesLivres();
  bloq.delete(inicio.join(','));
  for (const l of lugares.map(l => [l, Math.random() + (l.mesa ? 0.7 : 0)]).sort((p, q) => q[1] - p[1]).map(p => p[0])) {   // v2.43: mesa primeiro
    for (const ac of l.acesso) {
      const cam = suavizarCaminho(caminhoBFS(inicio, ac, bloq), bloq);
      if (!cam) continue;
      const lug = chegarNoAssento(l, ac);
      a.pts = [[a.x, a.y], ...cam.slice(1).map(([x, y]) => [x + 0.5, y + 0.5]), lug.pe || [l.x, l.y]];
      a.i = 0; a.estado = 'indoSentar'; a.lugar = lug; a.acesso = ac; a.assento = null;
      return true;
    }
  }
  return false;
}

function sairDoLugar(a) {
  const cheio = comClientesParados(tilesLivres()), base = tilesLivresBase();
  const cam = suavizarCaminho(caminhoBFS(a.acesso, PORTA(), cheio), cheio) || suavizarCaminho(caminhoBFS(a.acesso, PORTA(), base), base);   // v2.67: na saída também desvia de quem está parado
  if (a.assento && a.assento.tipo === 'sentar') { a.levantando = TEMPO_SENTAR; a.alturaSaida = a.assento.altura; }
  a.saiDe = a.assento && a.assento.pe ? a.assento : null;
  a.assento = null; a.lugar = null;
  if (!cam) { a.remover = true; return; }
  a.pts = [[a.x, a.y], ...cam.map(([x, y]) => [x + 0.5, y + 0.5]), ...pontosDeSaida()];
  a.i = 0; a.estado = 'saindo';
}

function atualizarAndantes(dtJogo) {
  const o = estado.segmento ? op() : null;
  for (const a of andantes) {
    if (a.falaVida > 0) { a.falaVida -= dtJogo; if (a.falaVida <= 0) a.fala = null; }
    if (a.levantando > 0) { a.levantando -= dtJogo; continue; }   // v2.37: primeiro levanta, depois anda
    if (a.sentando > 0) a.sentando -= dtJogo;
    if (a.estado === 'atendido' || a.estado === 'pensando' || a.estado === 'sentado') {
      a.espera -= dtJogo;
      if (a.espera > 0) continue;
      if (a.estado === 'pensando') { a.estado = 'entrando'; a.pausa = -1; }
      else if (a.estado === 'sentado') { sairDoLugar(a); continue; }
      else {
        // quem saiu feliz às vezes fica um pouco no sofá ou na mesinha
        if (a.humor !== 'bravo' && a.tipo !== 'apressado' && Math.random() < 0.55 && tentarFicar(a)) continue;
        a.pts = caminhoDeVolta(a); a.estado = 'saindo'; a.i = 0; continue;
      }
    }
    a.parou = esperaNaPorta(a);
    let ritmo = a.parou ? 0 : 1;
    if (ritmo && a.i < a.pts.length - 1) {
      const vx = a.pts[a.i + 1][0] - a.x, vy = a.pts[a.i + 1][1] - a.y, vd = Math.hypot(vx, vy);
      if (vd > 1e-4) { a.rumo = [vx / vd, vy / vd]; ritmo = freioDaFila(a, vx / vd, vy / vd); a.parou = !ritmo; }
    }
    let passo = (VELOCIDADE_TIPO[a.tipo] || 2.2) * dtJogo * ritmo;
    while (passo > 0 && a.i < a.pts.length - 1) {
      const [tx, ty] = a.pts[a.i + 1], dx = tx - a.x, dy = ty - a.y, dist = Math.hypot(dx, dy);
      if (dist <= passo) { a.x = tx; a.y = ty; a.i++; passo -= dist; som('passo'); }
      else { a.x += dx / dist * passo; a.y += dy / dist * passo; passo = 0; }
      if (a.estado === 'entrando' && a.i === a.pausa) {
        a.estado = 'pensando'; a.espera = 1.4; passo = 0;
        falarAndante(a, sorteia(['Hmm... o que eu levo?', 'Será que entro?', 'Deixa eu pensar...']), 1.4);
      }
      // o apressado que vai desistir dá meia-volta no meio do caminho
      if (a.estado === 'entrando' && a.resultado.saiu && a.i >= Math.min(2 + a.fora, a.pts.length - 1)) {
        a.humor = 'bravo'; falarAndante(a, a.resultado.fala, 2.4);
        a.pts = caminhoDeVolta(a); a.estado = 'saindo'; a.i = 0; passo = 0;
      }
    }
    if (a.estado !== 'pensando') a.fase += ritmo * dtJogo * (VELOCIDADE_TIPO[a.tipo] || 2.2) * 4;
    if (a.i >= a.pts.length - 1) {
      if (a.estado === 'entrando') {
        a.estado = 'atendido'; a.espera = a.tipo === 'indeciso' ? 2.4 : 1.8;
        a.humor = a.resultado.humor || 'neutro';
        if (a.resultado.fala) falarAndante(a, a.resultado.fala, a.espera + 0.8);
        // loja cheia: no máximo 5 balões de venda ao mesmo tempo, para não poluir a tela
        if (o && bolhas.filter(b => b.moedas).length < 5) bolhas.push({ x: a.x, y: a.y, z: 1.9, texto: `${o.venda} +${fmt(a.total || ticketAtual())}`, vida: 0, moedas: true });
      } else if (a.estado === 'indoSentar') {
        a.estado = 'sentado'; a.assento = a.lugar; a.espera = 4 + Math.random() * 4; if (a.lugar.tipo === 'sentar') a.sentando = TEMPO_SENTAR;
        if (Math.random() < 0.4) falarAndante(a, sorteia(a.lugar.tipo === 'cafe'
          ? ['Que café bom ☕', 'Vou ficar mais um pouquinho', 'Delícia!'] : a.lugar.mesa ? ['Hmm, que delícia!', 'Esse lugar é ótimo', 'Vou voltar mais vezes'] 
          : ['Que confortável!', 'Ahh, sentar é bom demais', 'Só um minutinho...']), 2.2);
      } else if (a.estado === 'saindo') a.remover = true;
    }
  }
  for (let i = andantes.length - 1; i >= 0; i--) if (andantes[i].remover) andantes.splice(i, 1);
}

function bolhaEmMovel(texto) {
  const o = op();
  const servem = moveisEmOperacao().ativos;   // móvel parado (sem ninguém) não vende
  if (!servem.length || bolhas.filter(b => b.moedas).length >= 5) return;
  const m = sorteia(servem), [w, d] = tamanhoMovel(defMovel(m.tipo), m.rot);
  bolhas.push({ x: m.x + w / 2, y: m.y + d / 2, z: 1.5, texto, vida: 0, moedas: true });
}

function atualizarBolhas(dt) {
  for (let i = bolhas.length - 1; i >= 0; i--) {
    bolhas[i].vida += dt;
    if (bolhas[i].vida > 1.6) bolhas.splice(i, 1);
  }
}

function limparAndantes() { if (typeof rotinas !== 'undefined') rotinas.forEach(voltarJa); andantes.length = 0; bolhas.length = 0; diaAtual = null; agenda = []; }

// ---------- relógio e velocidade ----------
function renderRelogio() {
  const n = estado.negocio;
  const visivel = emJogo() && n && n.aberto;
  ui.relogio.classList.toggle('oculto', !visivel);
  if (!visivel) return;
  ui.relogio.innerHTML = `
    <div class="relogio-linha">
      <div class="relogio-info"><strong id="rl-dia"></strong><span id="rl-hora"></span></div>
      <div class="relogio-vel">${(typeof svgIcone === 'function' ? [svgIcone('pausa'), svgIcone('play'), svgIcone('play').repeat(2), svgIcone('play').repeat(3), svgIcone('raio')] : ['⏸', '▶', '▶▶', '▶▶▶', '⏩']).map((r, i) =>
        `<button class="vel ${n.velocidade === i ? 'ativa' : ''}" data-emoji data-vel="${i}" title="${['Pausar (espaço)', 'Normal (1)', 'Rápido (2)', 'Muito rápido (3)', 'Turbo (4)'][i]}">${r}</button>`).join('')}</div>
    </div>
    <div class="relogio-trilho"><div id="rl-prog"></div></div>
    <div class="relogio-rodape"><span id="rl-status"></span><span id="rl-ontem"></span></div>
    <div class="relogio-efeitos" id="rl-efeitos"></div>
    <button class="rl-recolher" id="rl-recolher" data-emoji aria-label="${cfg.relogioRecolhido ? 'Mostrar detalhes do dia' : 'Recolher detalhes do dia'}" aria-expanded="${!cfg.relogioRecolhido}"><i></i></button>`;
  // v2.14: o jogador recolhe os detalhes (status, ontem, eventos) para ver mais do escritório; a escolha fica salva
  ui.relogio.classList.toggle('recolhido', !!cfg.relogioRecolhido);
  $('rl-recolher').onclick = () => { cfg.relogioRecolhido = !cfg.relogioRecolhido; salvarCfg(); renderRelogio(); };
  ui.relogio.querySelectorAll('.vel').forEach(b => b.onclick = () => mudarVelocidade(+b.dataset.vel));
  atualizarRelogio();
}

function mudarVelocidade(v) {
  estado.negocio.velocidade = v;
  salvar();
  renderRelogio();
}

function atualizarRelogio() {
  const n = estado.negocio;
  if (!n || !n.aberto || ui.relogio.classList.contains('oculto')) return;
  const minutos = Math.floor(8 * 60 + n.progressoDia * 10 * 60);
  const hh = String(Math.floor(minutos / 60)).padStart(2, '0'), mm = String(Math.floor(minutos % 60 / 10) * 10).padStart(2, '0');
  $('rl-dia').innerHTML = `${DIAS_SEMANA[(estado.dia - 1) % 7]} ${diaDoMes()}/${MESES_CURTOS[mesDoAno()]}<span class="rl-num-dia"> · Dia ${estado.dia}</span>`;
  const falha98 = typeof hora98Ativa === 'function' && hora98Ativa();
  $('rl-hora').textContent = falha98 ? '19:98' : `${hh}:${mm}`;   // v2.51
  $('rl-hora').classList.toggle('hora98', falha98);
  $('rl-prog').style.width = Math.min(100, n.progressoDia * 100) + '%';
  const status = diaAtual ? (diaAtual.fechado ? `🔒 ${diaAtual.motivo}` : `🟢 Aberto · ${pl(diaAtual.atendidos, 'atendido')}`) : (n.velocidade ? '🟢 Aberto' : '⏸ Pausado');
  const camp = estado.marketing && estado.marketing.ativas.length;
  const live = liveHoje(), rotLive = live && live.fase === 1 ? ' · 🔴 AO VIVO' : live && live.fase === 0 ? ' · 🔴 live às 18h' : '';
  $('rl-status').textContent = (n.velocidade === 0 ? '⏸ Pausado' : status) + (camp ? ` · 📣 ${pl(camp, 'campanha')}` : '') + rotLive + (rotuloDiaTraco() && diaAtual && !diaAtual.fechado ? ` · ${rotuloDiaTraco()}` : "") + (freelasHoje() && diaAtual && !diaAtual.fechado ? ` · 🧑‍💻 ${pl(freelasHoje(), 'freela')}` : '');
  const efeitos = estado.eventos ? evs().mods : [];
  const sinal = m => m.tipo === 'procura' ? ` ${m.valor > 0 ? '+' : '−'}${Math.round(Math.abs(m.valor) * 100)}%`
    : m.tipo === 'insumos' ? `${/insumos/i.test(m.rotulo) ? '' : ' insumos'} ${m.valor > 0 ? '+' : '−'}${Math.round(Math.abs(m.valor) * 100)}%` : '';
  const efeitoBom = m => m.tipo === 'tema' || (m.tipo === 'insumos' ? m.valor < 0 : m.valor > 0 && m.tipo === 'procura');   // v2.67: decoração e custo menor são boas notícias
  const chips = efeitos.map(m => `<span class="efeito ${efeitoBom(m) ? 'bom' : 'ruim'}" title="${esc(m.rotulo)}">${m.icone} ${esc(m.rotulo)}${sinal(m)} · ${m.dias}d</span>`).join('') + chipCaixa();
  const el = $('rl-efeitos');
  if (el.dataset.chips !== chips) { el.innerHTML = chips; el.dataset.chips = chips; const cx = el.querySelector('[data-caixa]'); if (cx) cx.onclick = () => { if (!ocupado()) abrirRelatorios(); }; }
  const o = n.ontem;
  $('rl-ontem').textContent = !o ? '' : o.fechado ? `Ontem: ${o.motivo}` :
    `Ontem: ${pl(o.clientes, 'cliente')} · ${fmt(o.receita)}${o.equipe ? ` · equipe atendeu ${o.equipe}` : ''}${o.perdidos ? ` · ${pl(o.perdidos, 'perdido')}` : ''}`;
}

// ---------- abertura ----------
// v2.04: móvel chegou ou reparo terminou com a Abertura na tela: redesenha sem perder o nome que está sendo digitado
function atualizarAbertura() {
  if (ui.overlay.classList.contains('oculto') || !ui.overlay.querySelector('.card-abertura')) return;
  const campo = $('nome-empresa'), texto = campo && campo.value, foco = campo && document.activeElement === campo, pos = foco ? campo.selectionStart : 0;
  abrirAbertura();
  const novo = $('nome-empresa');
  if (novo && texto !== null) { novo.value = texto; if (foco) { novo.focus(); novo.setSelectionRange(pos, pos); } }
}
function abrirAbertura() {
  if (!emJogo() || !estado.segmento) return;
  const o = op(), s = segAtual(), emp = estado.empresa, cons = estado.sala.conservacao;
  const cap = capacidade(), dem = demandaEsperada();
  const clientesDia = Math.min(dem, cap.moveis ? Math.min(cap.moveis, cap.pessoas) : cap.pessoas);
  const fatMes = clientesDia * o.ticket * 26;
  const item = (ok, icone, titulo, corpo) => `
    <li class="check-item ${ok ? 'ok' : ''}">
      <span class="check-bola">${ok ? '✓' : icone}</span>
      <div><strong>${titulo}</strong>${corpo || ''}</div>
    </li>`;

  abrirOverlay(`
    <div class="card card-largo card-abertura">
      <button class="nav-fechar canto" id="fechar-ab" aria-label="Fechar">✕</button>
      <h2>🚀 Abertura do negócio</h2>
      <p class="sub-card">${s.icone} ${s.nome}</p>
      <ul class="checklist">
        ${item(cons >= CONSERVACAO_ABRIR, '🧹', `Sala limpa para abrir (mínimo ${CONSERVACAO_ABRIR}%) · agora ${cons}%${cons >= CONSERVACAO_ABRIR && cons < 80 ? ' · quanto mais reformada, mais os clientes gostam' : ''}`,
          cons >= CONSERVACAO_ABRIR ? '' : limpezaPrevista() >= CONSERVACAO_ABRIR ? '<small>🔨 Limpeza em andamento, já termina.</small>' : '<button class="btn-mini" id="ab-reforma">Ir para a reforma</button>')}
        ${item(kitCompleto(), '🛠️', 'Estrutura essencial', `<div class="kit">${o.kit.map(id => {
          const d = defMovel(id);
          return temMovel(id)
            ? `<span class="kit-item ok">${d.icone} ${d.nome} ✓</span>`
            : (estado.entregas || []).some(e => e.tipo === id) ? `<span class="kit-item a-caminho">📦 ${d.nome} a caminho</span>`
            : `<button class="kit-item" data-comprar="${id}" ${precoMovel(d) > estado.dinheiro ? 'disabled' : ''}>${d.icone} ${d.nome} · ${fmt(precoMovel(d))}</button>`;
        }).join('')}</div>`)}
        ${item(!!emp.nome, '🏷️', 'Nome da empresa', `
          <form class="linha-form" id="form-empresa">
            <input id="nome-empresa" maxlength="28" placeholder="Ex.: ${esc(sugestaoEmpresa(s))}" value="${esc(emp.nome)}" autocomplete="off">
            <button class="btn-mini" type="submit">${emp.nome ? 'Alterar' : 'Salvar'}</button>
          </form>`)}
        ${item(emp.cnpj, '📝', 'CNPJ e alvará', emp.cnpj ? '<small>Empresa regularizada.</small>' :
          `<button class="btn-mini" id="ab-cnpj" ${estado.dinheiro < CNPJ.custo ? 'disabled' : ''}>Abrir com contador · ${fmt(CNPJ.custo)} · ${CNPJ.dias} dias</button>
           ${!emp.nome ? '<small>Sem nome escolhido, usa a sugestão acima. Dá para alterar depois.</small>' : ''}`)}
        ${item(estado.dinheiro >= 1000, '💵', `Capital de giro (recomendado US$ 1.000) · caixa ${fmt(estado.dinheiro)}`,
          estado.dinheiro >= 1000 ? '' : '<small>Pouco dinheiro para as primeiras contas.</small> <button class="btn-mini" id="ab-banco">🏦 Ir ao banco</button>')}
      </ul>
      <div class="previsao">
        📈 <b>Previsão inicial:</b> cerca de ${pl(clientesDia.toFixed(1).replace('.', ','), 'cliente')}/dia ·
        ≈${fmt(fatMes)} de faturamento por mês · contas fixas de ${fmt(o.fixo)}/mês
      </div>
      <div class="acoes">
        <button class="btn btn-primario btn-grande" id="inaugurar" ${prontoParaInaugurar() ? '' : 'disabled'}>🎉 Inaugurar!</button>
      </div>
    </div>`, 'fechavel');

  $('fechar-ab').onclick = fecharOverlay;
  const r = $('ab-reforma'); if (r) r.onclick = () => { fecharOverlay(); abaObra = 'reparos'; abrirObra(); };
  const b = $('ab-banco'); if (b) b.onclick = abrirBanco;
  ui.overlay.querySelectorAll('[data-comprar]').forEach(el => el.onclick = () => {
    fecharOverlay(); abaObra = 'moveis'; abrirObra(); iniciarColocacao(el.dataset.comprar);
  });
  $('form-empresa').onsubmit = e => {
    e.preventDefault();
    const nome = $('nome-empresa').value.trim();
    if (!nome) return;
    estado.empresa.nome = nome;
    salvar(); render(); abrirAbertura();
  };
  const c = $('ab-cnpj');
  if (c) c.onclick = () => {
    registrarEmpresa($('nome-empresa').value);
    abrirAbertura();
  };
  $('inaugurar').onclick = inaugurar;
}

// v2.63: quem ainda não escolheu o próprio nome não batiza a empresa com o nome provisório
const sugestaoEmpresa = s => `${s.nome.split(' ')[0]} ${estado.inicio === 'personagem' ? 'Império' : estado.nome}`.slice(0, 28);

// usa o nome digitado (mesmo sem tocar em Salvar) ou a sugestão
function registrarEmpresa(nome) {
  if (estado.empresa.cnpj || estado.dinheiro < CNPJ.custo) return false;
  estado.empresa.nome = String(nome || '').trim() || estado.empresa.nome || sugestaoEmpresa(segAtual());
  estado.dinheiro -= CNPJ.custo;
  passarDias(CNPJ.dias);
  estado.empresa.cnpj = true;
  registrar(`CNPJ da ${estado.empresa.nome} aberto.`);
  toast(`CNPJ aberto: −${fmt(CNPJ.custo)} e ${pl(CNPJ.dias, 'dia')} no calendário. Hoje é dia ${estado.dia}.`, '📝');
  salvar(); render();
  return true;
}

// v2.68: tela curta para registrar a empresa. Abre sozinha (uma vez) quando o equipamento fica pronto: antes a pessoa
// precisava achar a Abertura e entender uma lista de cinco itens, e parte dos novos parava aí, a um passo de inaugurar
function abrirRegistro() {
  if (!emJogo() || !estado.segmento || estado.negocio.aberto) return;
  const emp = estado.empresa;
  if (!emp.cnpj && estado.dinheiro < CNPJ.custo) return abrirAbertura();   // sem dinheiro: a lista completa tem o banco
  estado.registroVisto = true;
  const pronto = prontoParaInaugurar();
  abrirOverlay(`
    <div class="card card-escolha card-registro">
      <button class="nav-fechar canto" id="reg-fechar" aria-label="Fechar">✕</button>
      ${emp.cnpj ? `<h2>Empresa registrada!</h2>
      <p>${pronto ? `<b>${esc(emp.nome)}</b> já existe no papel, a sala está limpa e o equipamento chegou. Agora é abrir as portas.` : `<b>${esc(emp.nome)}</b> já existe no papel. Falta só terminar o que está em andamento na sala.`}</p>
      <div class="acoes"><button class="btn btn-primario btn-grande" id="reg-ok" ${pronto ? '' : 'disabled'}>${pronto ? 'Inaugurar a loja' : 'Terminando a sala…'}</button></div>`
    : `<h2>Que nome vai na fachada?</h2>
      <p>É o último passo antes de inaugurar. Você pode mudar o nome depois.</p>
      <form id="reg-form">
        <div class="linha-form"><input id="reg-nome" maxlength="28" aria-label="Nome da empresa" value="${esc(emp.nome || sugestaoEmpresa(segAtual()))}" autocomplete="off"></div>
        <div class="acoes"><button class="btn btn-primario btn-grande" type="submit">Registrar a empresa</button></div>
        <small>O contador cobra ${fmt(CNPJ.custo)} e leva ${pl(CNPJ.dias, 'dia')} do calendário.</small>
      </form>`}
    </div>`, 'fechavel');
  $('reg-fechar').onclick = fecharOverlay;
  if ($('reg-ok')) $('reg-ok').onclick = inaugurar;
  if ($('reg-form')) $('reg-form').onsubmit = e => { e.preventDefault(); if (registrarEmpresa($('reg-nome').value)) abrirRegistro(); };
}
// chamada a cada segundo: espera qualquer janela fechar e não interrompe quem está colocando um móvel
function convidarRegistro() {
  if (!emJogo() || !estado.segmento || estado.negocio.aberto) return;
  if (ui.overlay.querySelector('#reg-ok:disabled') && prontoParaInaugurar()) return abrirRegistro();   // a sala ficou pronta com a tela aberta
  if (estado.registroVisto || estado.empresa.cnpj || !kitCompleto() || limpezaPrevista() < CONSERVACAO_ABRIR || estado.dinheiro < CNPJ.custo || ocupado() || colocando) return;
  if (obraAberta) fecharObra();
  abrirRegistro();
}

function inaugurar() {
  if (!prontoParaInaugurar()) return;
  const n = estado.negocio, emp = estado.empresa;
  n.aberto = true; n.velocidade = 1; n.progressoDia = 0; n.diasNoMes = 0;
  while ((estado.dia - 1) % 7 === 6) estado.dia++;   // ninguém inaugura no domingo
  n.mes.repInicio = estado.reputacao;
  estado.reputacao = Math.min(100, estado.reputacao + 2);
  registrar(`Inauguração da ${emp.nome}.`);
  evento('inaugurar', { ramo: estado.segmento, dia: estado.dia });
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `Parabéns pela inauguração da ${emp.nome}! 🎉 Tô orgulhoso. Vou mandar a família toda aí!` });
  estado.naoLidas++;
  salvar(); fecharOverlay(); render();
  som('festa'); confete(120);
  falar([
    { quem: 'Narrador', retrato: '🎉', texto: `Fita cortada! A ${emp.nome} está de portas abertas. No fim do mês chegam as contas, então fique de olho no caixa!` },
  ]);
  if (typeof convidarLoginGoogle === 'function') setTimeout(convidarLoginGoogle, 1500);   // v1.69: convite para a conta depois de abrir as portas
}

// ---------- banco ----------
const parcelaDe = v => Math.round(v * BANCO.juros / (1 - Math.pow(1 + BANCO.juros, -BANCO.meses)));
// limite de crédito: cresce com o faturamento médio dos últimos 6 meses (até 3 meses de faturamento)
const mediaFaturamento6m = () => { const h = estado.negocio.historico.slice(-6); return h.length ? h.reduce((s, x) => s + x.receita, 0) / h.length : 0; };
const limiteCredito = () => Math.max(BANCO.opcoes[BANCO.opcoes.length - 1], Math.floor(mediaFaturamento6m() * 3 / 1000) * 1000);
function opcoesCredito() {
  const lim = limiteCredito(), base = BANCO.opcoes[BANCO.opcoes.length - 1];
  if (lim <= base) return BANCO.opcoes;
  const extras = [0.5, 0.75, 1].map(k => Math.floor(lim * k / 1000) * 1000).filter(v => v > base);
  // v2.70: valores quase iguais (US$ 20.000 e US$ 21.000) não aparecem juntos: fica o maior
  return [...new Set([BANCO.opcoes[0], BANCO.opcoes[1], base, ...extras])].filter((v, i, l) => i === l.length - 1 || l[i + 1] >= v * 1.25);
}

function abrirBanco() {
  if (!emJogo()) return;
  const e = estado.negocio.emprestimo;
  let corpo;
  if (e) {
    const saldo = e.parcela * e.restantes, quitar = Math.round(saldo * 0.95);
    corpo = `
      <div class="detalhe-numeros">
        <div><small>Empréstimo</small><strong>${fmt(e.valor)}</strong></div>
        <div><small>Parcela mensal</small><strong>${fmt(e.parcela)}</strong></div>
        <div><small>Faltam</small><strong>${pl(e.restantes, 'parcela')}</strong></div>
      </div>
      <p>Saldo devedor: <b>${fmt(saldo)}</b>. Quitando agora você ganha 5% de desconto.</p>
      <div class="acoes"><button class="btn btn-primario" id="quitar" ${estado.dinheiro < quitar ? 'disabled' : ''}>Quitar por ${fmt(quitar)}</button></div>`;
  } else if (semEmprestimo()) {
    corpo = '<p class="aviso">Regra desta partida: sem empréstimo. O banco não libera crédito até você vender o próximo império.</p>';
  } else {
    corpo = `
      <p>Juros de ${(BANCO.juros * 100).toFixed(1).replace('.', ',')}% ao mês, pagos em ${BANCO.meses} parcelas descontadas no fechamento de cada mês.</p>
      <p>Seu limite de crédito: <b>${fmt(limiteCredito())}</b>. ${estado.negocio.historico.length ? `Ele cresce com o faturamento médio dos últimos 6 meses (${fmt(mediaFaturamento6m())}/mês): o banco empresta até 3 meses de faturamento.` : 'Depois da inauguração, o limite cresce com o faturamento dos últimos 6 meses.'}</p>
      <div class="opcoes-banco">${opcoesCredito().map(v => `
        <button class="opcao-banco" data-valor="${v}">
          <strong>${fmt(v)}</strong><span>${BANCO.meses}x de ${fmt(parcelaDe(v))}</span>
          <small>Total: ${fmt(parcelaDe(v) * BANCO.meses)}</small>
        </button>`).join('')}</div>
      ${estado.negocio.aberto ? '' : '<p class="aviso aviso-info">💡 A parcela só começa a ser cobrada no fechamento do mês depois da inauguração.</p>'}`;
  }
  abrirOverlay(`
    <div class="card card-largo">
      <button class="nav-fechar canto" id="fechar-banco" aria-label="Fechar">✕</button>
      <h2>🏦 Banco</h2>
      ${corpo}
      ${htmlImpostoBanco()}
    </div>`, 'fechavel');
  $('fechar-banco').onclick = fecharOverlay;
  const bpi = $('banco-pagar-imp');
  if (bpi) bpi.onclick = () => { if (pagarDividaImposto()) { salvar(); render(); abrirBanco(); } };
  ui.overlay.querySelectorAll('[data-valor]').forEach(b => b.onclick = () => {
    const v = +b.dataset.valor;
    if (estado.negocio.emprestimo || semEmprestimo() || v > limiteCredito()) return;
    estado.dinheiro += v;
    estado.negocio.emprestimo = { valor: v, parcela: parcelaDe(v), restantes: BANCO.meses };
    registrar(`Empréstimo de ${fmt(v)} contratado.`);
    toast(`Empréstimo de ${fmt(v)} na conta!`, '🏦');
    salvar(); render(); fecharOverlay();
  });
  const q = $('quitar');
  if (q) q.onclick = () => {
    const quitar = Math.round(e.parcela * e.restantes * 0.95);
    estado.dinheiro -= quitar;
    estado.negocio.emprestimo = null;
    stat('quitou', true);
    registrar('Empréstimo quitado.');
    toast('Empréstimo quitado!', '🎉');
    salvar(); render(); fecharOverlay();
  };
}

// ---------- relatórios ----------
function linhasRelatorio(r) {
  const linha = (rot, v, cls = '') => `<tr class="${cls}"><td>${rot}</td><td>${v}</td></tr>`;
  return `<table class="tabela">
    ${linha('Faturamento', fmt(r.receita), 'pos')}
    ${r.mensalidades ? linha("↳ 🏋️ mensalidades dos alunos", fmt(r.mensalidades), "neutro") : ""}
    ${r.lives && r.lives.receita ? linha(`↳ 🔴 vindo de ${pl(r.lives.n, 'live')}`, fmt(r.lives.receita), 'neutro') : ''}
    ${linha('Insumos e produtos', '− ' + fmt(r.insumos), 'neg')}
    ${r.salarios ? linha(r.parcial ? 'Salários (acumulados)' : 'Salários da equipe', '− ' + fmt(r.salarios), 'neg') : ''}
    ${r.freelas ? linha(`↳ 🧑‍💻 freelancers (${r.freelaDias} diária${r.freelaDias > 1 ? 's' : ''})`, fmt(r.freelas), 'neutro') : ''}
    ${r.marketing ? linha('Marketing', '− ' + fmt(r.marketing), 'neg') : ''}
    ${r.parcial ? '' : linha(aluguelPonto() ? 'Contas fixas + aluguel' : 'Contas fixas', '− ' + fmt(r.contas), 'neg')}
    ${(r.detalheFiliais || []).map(d => linha(`${d.icone} Filial ${d.nome}`, (d.lucro >= 0 ? '+ ' : '− ') + fmt(Math.abs(d.lucro)), d.lucro >= 0 ? 'pos' : 'neg')).join('')}
    ${(r.detalheImperio || []).map(d => linha(`${d.icone} ${d.nome}`, (d.valor >= 0 ? '+ ' : '− ') + fmt(Math.abs(d.valor)), (d.reinvestido ? 'reinv ' : '') + (d.valor >= 0 ? 'pos' : 'neg'))).join('')}
    ${r.beneficios ? linha('Benefícios da equipe', '− ' + fmt(r.beneficios), 'neg') : ''}
    ${r.estrutura ? linha('🏢 Estrutura corporativa (sede, jurídico, TI)', '− ' + fmt(r.estrutura), 'neg') : ''}
    ${r.complexidade ? linha(`🧩 Complexidade de gestão (${(Math.round((r.taxaComplexidade || 0) * 1000) / 10).toLocaleString('pt-BR')}% do faturamento)`, '− ' + fmt(r.complexidade), 'neg') : ''}
    ${r.refeicao ? linha('🍽️ Refeição da equipe (todas as unidades)', '− ' + fmt(r.refeicao), 'neg') : ''}
    ${r.economiaRef ? linha('↳ economia com cozinha própria e cafeteria do grupo', fmt(r.economiaRef), 'neutro') : ''}
    ${linhasImposto(r)}
    ${r.parcela ? linha('Parcela do empréstimo', '− ' + fmt(r.parcela), 'neg') : ''}
    ${r.socio ? linha('Parte do sócio investidor', '− ' + fmt(r.socio), 'neg') : ''}
    ${r.dividendos ? linha('📈 Parte dos acionistas', '− ' + fmt(r.dividendos), 'neg') : ''}
    ${linha(r.lucro >= 0 ? 'Lucro' : 'Prejuízo', fmt(r.lucro), 'total ' + (r.lucro >= 0 ? 'pos' : 'neg'))}
  </table>`;
}

// Quem passou pela loja: perfis, quantos saíram felizes e quantos reclamaram
function perfilClientes(tipos, gorjetas) {
  const ids = Object.keys(TIPOS_CLIENTE).filter(id => tipos && tipos[id] && tipos[id].n);
  if (!ids.length) return '';
  return `<h4>🧑‍🤝‍🧑 Perfil dos clientes</h4>
    <div class="perfis">${ids.map(id => {
      const t = TIPOS_CLIENTE[id], r = tipos[id];
      return `<div class="perfil" title="${esc(t.desc)}">
        <span class="perfil-icone">${t.icone}</span>
        <div><strong>${t.nome}</strong><small>${r.n} · ${r.felizes ? `😀 ${r.felizes}` : ''} ${r.bravos ? `😠 ${r.bravos}` : ''}</small></div>
      </div>`;
    }).join('')}</div>
    ${gorjetas ? `<p class="sub-card">💰 Gorjetas: ${fmt(gorjetas)} (já somadas ao faturamento)</p>` : ''}`;
}
function dicaClientes(tipos) {
  const ex = tipos && tipos.exigente, ap = tipos && tipos.apressado;
  if (ex && ex.bravos > ex.n / 2) return '🧐 Os clientes exigentes estão saindo insatisfeitos. Conservação alta e decoração (plantas, tapete, luminária) conquistam esse público.';
  if (ap && ap.bravos > 2) return '⏱️ Clientes apressados desistiram por causa da lotação. Mais capacidade de atendimento evita perder essa turma.';
  return null;
}

function dicaGestao(perdidos) {
  const dc = dicaClientes(estado.negocio.mes.tipos);
  if (dc && !perdidos) return dc;
  const cap = capacidade();
  if (perdidos > 0 && mkt().ativas.length) return `📣 Sua campanha está trazendo mais gente do que você consegue atender: ${pl(perdidos, 'cliente')} foram embora. Aumente a capacidade antes da próxima.`;
  if (perdidos > 0 && cap.parados && cap.moveisTotal > cap.moveis && cap.moveis <= cap.pessoas)
    return `🪑 Você perdeu ${pl(perdidos, 'cliente')} e ${pl(cap.parados, 'móvel', 'móveis')} ${cap.parados === 1 ? 'ficou parado' : 'ficaram parados'} porque não tem ninguém para operar. Contrate em 👥 Equipe ou chame freelancers.`;
  if (perdidos > 0 && equipe().length >= maxEquipe() && cap.moveis >= cap.pessoas)
    return `🏙️ Você perdeu ${pl(perdidos, 'cliente')} e a equipe já está no limite deste ponto. Hora de pensar em 🏙️ Expansão.`;
  if (perdidos > 0 && cap.moveis >= cap.pessoas) return equipe().length
    ? `😓 Você perdeu ${pl(perdidos, 'cliente')}: a equipe atual dá conta de ${Math.floor(cap.pessoas)} por dia. Contrate mais gente ou treine quem já está em 👥 Equipe.`
    : `😓 Você perdeu ${pl(perdidos, 'cliente')}: sozinho você só dá conta de ${cap.solo} por dia. Contrate alguém em 👥 Equipe.`;
  { const u = estado.negocio.historico[estado.negocio.historico.length - 1];   // v1.77
    if (u && u.complexidade > 8000 && estado.gestao && !ges().diretor) return `🧩 A complexidade de gestão custou ${fmt(u.complexidade)} no último mês. Contratar alguém para a diretoria de operações corta 35% disso (👥 Equipe › Gestão e apoio).`; }
  if (equipe().some(f => f.satisfacao < 30)) return '😠 Tem gente insatisfeita na equipe. Um bônus ou aumento evita um pedido de demissão.';
  if (perdidos > 0) return `🛠️ Você perdeu ${pl(perdidos, 'cliente')} por falta de estrutura. Compre mais móveis de atendimento em 🔨 Reforma → Móveis.`;
  if (ambiente() < 0.1) return '🪴 Dica: plantas, luminárias, tapete e sofá deixam o ambiente melhor, atraem mais clientes e aumentam a reputação.';
  if (cap.efetiva > demandaEsperada() * 1.25) return '📣 Sobra capacidade: tem estrutura para atender mais gente. Uma campanha em 📣 Marketing pode encher a casa.';
  return '⭐ A reputação cresce a cada cliente bem atendido. Quanto maior, mais gente aparece.';
}

function mostrarRelatorioMes(r, quitado) {
  abrirOverlay(`
    <div class="card card-largo">
      <h2>📊 Fechamento do mês ${r.mes}</h2>
      <p class="sub-card">${esc(estado.empresa.nome)} · ${pl(r.clientes, 'cliente atendido', 'clientes atendidos')}${r.perdidos ? ` · ${pl(r.perdidos, 'perdido')}` : ''} · reputação ${r.rep >= 0 ? '+' : ''}${r.rep.toFixed(1).replace('.', ',')}</p>
      ${linhasRelatorio(r)}
      ${perfilClientes(r.tipos, r.gorjetas)}
      ${htmlImpostoRelatorio(r)}
      ${quitado ? '<div class="aviso aviso-ok">🎉 Última parcela paga: empréstimo quitado!</div>' : ''}
      ${estado.dinheiro < 0 ? `<div class="aviso">⚠️ Caixa negativo (${fmt(estado.dinheiro)})! Abaixo de ${fmt(limiteFalencia())} a empresa vai à falência. Considere um empréstimo.</div>` : ''}
      ${previsaoCaixa().nivel !== 'ok' ? htmlCaixa() : ''}
${r.destaque ? `<div class="aviso aviso-ok">🏅 Destaque da equipe: <b>${esc(r.destaque.nome)}</b> atendeu ${pl(r.destaque.n, 'cliente')} e vendeu ${fmt(r.destaque.r)}.</div>` : ''}
      <div class="aviso aviso-info">${dicaGestao(r.perdidos)}</div>
      <div class="acoes"><button class="btn btn-primario" id="rel-ok">Continuar</button></div>
    </div>`);
  $('rel-ok').onclick = fecharOverlay;
  ligarImpostoRelatorio(r, () => mostrarRelatorioMes(r, quitado));
}

let abaRelatorio = 'painel';
function abrirRelatorios() {
  if (!emJogo()) return;
  const n = estado.negocio, o = op(), cap = capacidade();
  const sal = Math.round(n.mes.salarios || 0), mk = n.mes.marketing || 0;
  const parcial = { parcial: true, lives: n.mes.lives, freelas: n.mes.freelas || 0, freelaDias: n.mes.freelaDias || 0, receita: n.mes.receita, insumos: n.mes.insumos, salarios: sal, marketing: mk, contas: 0, parcela: 0, lucro: n.mes.receita - n.mes.insumos - sal - mk };
  const hist = n.historico.slice(-6).reverse();
  abrirOverlay(`
    <div class="card card-largo card-relatorios">
      <button class="nav-fechar canto" id="fechar-rel" aria-label="Fechar">✕</button>
      <h2>📊 Relatórios</h2>
      <p class="sub-card">${esc(estado.empresa.nome)} · ${n.totalClientes === 1 ? '1 cliente' : n.totalClientes.toLocaleString('pt-BR') + ' clientes'} desde a inauguração</p>
      ${htmlTraco(estado.segmento)}
      <div class="abas abas-rel">
        <button class="aba ${abaRelatorio === 'painel' ? 'ativa' : ''}" data-aba-rel="painel">📈 Painel</button>
        <button class="aba ${abaRelatorio === 'detalhes' ? 'ativa' : ''}" data-aba-rel="detalhes">📋 Detalhes</button>
      </div>
      ${n.aberto ? htmlCaixa() : ''}
      ${abaRelatorio === 'painel' ? htmlPainel() : `
      <div class="detalhe-numeros">
        <div><small>Procura estimada</small><strong>${demandaEsperada().toFixed(1).replace('.', ',')}/dia</strong></div>
        <div><small>Capacidade dos móveis</small><strong>${cap.moveis}/dia</strong>${cap.parados ? `<small>${pl(cap.parados, 'parado')} sem ninguém</small>` : ''}</div>
        <div><small>Atendimento (você + equipe)</small><strong>${cap.pessoas.toFixed(1).replace('.', ',').replace(',0', '')}/dia</strong></div>
        <div><small>Ambiente</small><strong>+${Math.round(ambiente() * 100)}%</strong></div>
        <div><small>Ticket médio</small><strong>${fmt(o.ticket)}</strong></div>
        <div><small>Empréstimo</small><strong>${n.emprestimo ? `${n.emprestimo.restantes}x ${fmt(n.emprestimo.parcela)}` : 'Nenhum'}</strong></div>
        <div><small>Imposto previsto</small><strong>${(() => { const e = impostoEstimado(); return e ? fmt(e.valor) : 'Carência'; })()}</strong></div>
      </div>
      <h4>Mês atual (dia ${n.diasNoMes} de 30)</h4>
      ${linhasRelatorio(parcial)}
      ${perfilClientes(n.mes.tipos, n.mes.gorjetas)}
      <h4>Meses anteriores</h4>
      ${hist.length ? `<table class="tabela tabela-hist">
        <tr><th>Mês</th><th>Faturamento</th><th>Lucro</th><th>Clientes</th></tr>
        ${hist.map(h => `<tr><td>${h.mes}</td><td>${fmt(h.receita)}</td><td class="${h.lucro >= 0 ? 'pos' : 'neg'}">${fmt(h.lucro)}</td><td>${h.clientes.toLocaleString('pt-BR')}</td></tr>`).join('')}
      </table>` : '<p class="sub-card">O primeiro fechamento acontece após 30 dias de operação.</p>'}
      <div class="aviso aviso-info">${dicaGestao(n.mes.perdidos)}</div>
      `}
    </div>`, 'fechavel');
  $('fechar-rel').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-aba-rel]').forEach(b => b.onclick = () => { abaRelatorio = b.dataset.abaRel; abrirRelatorios(); });
  ligarPainel(ui.overlay);
}

function mostrarFalencia(rel) {
  evento('falencia', { nivel: estado.metas.nivel, dia: estado.dia, ramo: estado.segmento || '', minutos: Math.round((estado.segJogo || 0) / 60) });
  betaFim('falencia');
  estado.negocio.velocidade = 0;
  abrirOverlay(`
    <div class="card card-largo card-falencia">
      <div class="card-emoji">💸</div>
      <h2>Falência</h2>
      <p>O caixa chegou a ${fmt(estado.dinheiro)} e as contas não fecham mais. A ${esc(estado.empresa.nome)} encerrou as atividades.</p>
      ${htmlFalencia(rel)}
      <p class="sub-card">Todo grande empreendedor já quebrou pelo menos uma vez. Bora de novo?</p>
      <div class="acoes"><button class="btn btn-primario" id="falencia-ok">Recomeçar do zero</button></div>
    </div>`);
  $('falencia-ok').onclick = () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    estado = estadoInicial();
    garantirTudo(); limparAndantes();
    fecharOverlay();
    telaTitulo();
  };
}

// v1.50: item e roupa de cliente que combinam com o ramo
// v2.20: junta o visual do tipo (exigente, apressado...) com o que o ramo pede, sem peças que brigam entre si
function vestirCliente(tipo) {
  const v = visualCliente(tipo), r = clienteDoRamo();
  if (r.regata) { v.casaco = null; v.roupa = 'regata'; v.estampa = null; v.baixo = Math.random() < 0.6 ? 'bermuda' : null; v.bengala = false; if (v.item === 'pasta') delete v.item; }
  else if (v.casaco || v.roupa === 'terno' || v.estampa) delete r.camisa;   // a cor da camisa do ramo só vale em roupa simples
  const s = { ...v, ...r };
  if (s.item) { s.bengala = false; if (s.extra === 'sacola' || (s.item === 'violao' && s.extra)) s.extra = null; }   // mãos e costas livres para o que ele traz
  if (s.extra === 'sacola') s.bengala = false;
  if (s.extra === 'oculosSol' && tipo === 'exigente') s.extra = 'bolsa';   // já usa óculos
  if (['influencer', 'indeciso'].includes(tipo) && ['cesto', 'celular', 'violao'].includes(s.item)) delete s.item;   // a mão já está no celular ou no queixo
  if (s.item === 'violao' && s.casaco === 'puffer') { s.casaco = 'jeans'; s.corCasaco = CASACOS_COR.jeans[0]; }
  if (s.roupa === 'vestido' || s.roupa === 'regata' && s.baixo === 'saia') s.baixo = null;
  if (s.estampa && !s.roupa) s.roupa = 'camiseta';
  return s;
}
function clienteDoRamo() {
  const seg = estado.segmento, itens = ITENS_CLIENTE_RAMO[seg], roupa = ROUPA_CLIENTE_RAMO[seg] || {};
  const r = {};
  if (itens && Math.random() < 0.6) {
    const it = sorteia(itens);
    if (EXTRAS_CLIENTE.includes(it)) r.extra = it; else { r.item = it; r.corItem = sorteia(CORES_CACHORRO); }
  }
  if (Math.random() < 0.7) Object.assign(r, roupa);
  return r;
}

// v2.48: mora aqui (e não em ausencia.js, que carrega depois do game.js) porque os Objetivos já usam na abertura do jogo
// lucro bruto médio por dia (vendas - insumos + filiais), pelo mês atual ou o último fechado
function lucroDiarioEstimado() {
  const n = estado.negocio, ult = n.historico[n.historico.length - 1];
  const dias = n.diasNoMes;
  let base = 0;
  if (dias >= 5 || (!ult && dias > 0)) base = (n.mes.receita - (n.mes.ausencia || 0) - n.mes.insumos) / dias;   // v1.36.1: sem contar o que já veio de ausências (não acumula)
  else if (ult) base = (ult.receita - (ult.ausencia || 0) - ult.insumos) / 30;
  const filiais = ult && ult.filiais > 0 ? ult.filiais / 30 : 0;
  const imperio = ult && ult.imperio > 0 ? ult.imperio / 30 : 0;
  return Math.max(0, base + filiais + imperio);
}
