// =============================================================
//  DADOS DA OPERAÇÃO — economia de cada segmento
// =============================================================
//  presencial: clientes entram pela porta (true) ou vendas online (false)
//  kit:        móveis obrigatórios para inaugurar
//  servico:    quantos clientes por dia cada móvel consegue atender
//  ticket:     quanto cada cliente paga (US$)
//  custoVar:   parte do faturamento gasta com insumos/produtos (0 a 1)
//  demanda:    clientes por dia com reputação média (~50)
//  soloMax:    limite de atendimentos por dia trabalhando sozinho
//  fixo:       contas mensais (luz, água, internet, sistemas...)
//  venda:      ícone que aparece a cada venda
const OPERACAO = {
  marketing:   { presencial: false, kit: ['estacao'], servico: { estacao: 3, mesa: 1, mesaEmPe: 1, mesaCriacao: 3 }, ticket: 70, custoVar: 0.15, demanda: 6, soloMax: 5, fixo: 250, venda: '📣' },
  ecommerce:   { presencial: false, kit: ['estacao', 'gondola'], servico: { estacao: 12, gondola: 10, bancada: 10, estanteEstoque: 10, mesaEmbalagem: 10 }, ticket: 35, custoVar: 0.55, demanda: 16, soloMax: 18, fixo: 300, venda: '📦' },
  software:    { presencial: false, kit: ['estacao'], servico: { estacao: 3, estacaoDev: 3 }, ticket: 120, custoVar: 0.05, demanda: 2, soloMax: 4, fixo: 200, venda: '💻' },
  cafeteria:   { presencial: true, kit: ['balcao', 'cafeteira', 'mesinha'], servico: { balcao: 25, cafeteira: 20, mesinha: 8, sofa: 6, caixa: 15, fogao: 10, vitrine: 12, carrinhoCafe: 14 }, ticket: 9, custoVar: 0.35, demanda: 45, soloMax: 40, fixo: 400, venda: '☕' },
  marmitas:    { presencial: false, kit: ['geladeira', 'bancada'], servico: { geladeira: 20, bancada: 15, balcao: 8, fogao: 18, caixa: 8, vitrine: 10, seladora: 15, panelao: 16 }, ticket: 12, custoVar: 0.45, demanda: 30, soloMax: 30, fixo: 350, venda: '🥗' },
  petshop:     { presencial: true, kit: ['banheira', 'balcao'], servico: { banheira: 8, gondola: 12, balcao: 10, caixa: 8, mesaTosa: 8, prateleiraPet: 10 }, ticket: 30, custoVar: 0.4, demanda: 18, soloMax: 16, fixo: 350, venda: '🐶' },
  estetica:    { presencial: true, kit: ['cadeira_salao'], servico: { cadeira_salao: 9, maca: 7, lavatorio: 7, manicure: 6, cadeiraPedicure: 6 }, ticket: 28, custoVar: 0.2, demanda: 14, soloMax: 10, fixo: 300, venda: '💇' },
  academia:    { presencial: true, kit: ['treino', 'bebedouro'], servico: { treino: 10, balcao: 4, esteira: 9, bicicleta: 7, rackHalteres: 8, sacoBoxe: 6, bancoSupino: 8 }, ticket: 15, custoVar: 0.1, demanda: 20, soloMax: 22, fixo: 450, venda: '🏋️' },
  assistencia: { presencial: true, kit: ['bancada', 'balcao'], servico: { bancada: 7, balcao: 6, gondola: 8, estacaoSolda: 7, armarioPecas: 6, vitrineCelulares: 7 }, ticket: 40, custoVar: 0.4, demanda: 12, soloMax: 10, fixo: 250, venda: '🔧' },
  educacao:    { presencial: false, kit: ['estacao'], servico: { estacao: 5, podcast: 6, lousaDigital: 5 }, ticket: 45, custoVar: 0.1, demanda: 6, soloMax: 8, fixo: 200, venda: '🎓' },
  consultoria: { presencial: true, kit: ['mesa', 'reuniao'], servico: { reuniao: 3, mesa: 1, mesaEmPe: 1, reuniaoExecutiva: 3 }, ticket: 90, custoVar: 0.1, demanda: 3, soloMax: 4, fixo: 250, venda: '📊' },
  estudio:     { presencial: true, kit: ['podcast', 'estacao'], servico: { podcast: 3, estacao: 2, mesaSom: 3, cameraTripe: 2, cabineVocal: 3 }, ticket: 70, custoVar: 0.15, demanda: 5, soloMax: 5, fixo: 300, venda: '🎙️' },
  solar:       { presencial: true, kit: ['mesa', 'bancada'], servico: { mesa: 1, reuniao: 1, bancada: 1, mesaEmPe: 1, bancadaInversor: 1 }, ticket: 1100, custoVar: 0.55, demanda: 0.8, soloMax: 1, fixo: 400, venda: '☀️' },
  coworking:   { presencial: true, kit: ['mesa', 'cadeira', 'cafeteira'], servico: { mesa: 2, estacao: 2, reuniao: 3, sofa: 1, mesinha: 1, cadeira: 1, cafeteira: 2, mesaEmPe: 2, cabineFoco: 2, mesaCompartilhada: 4 }, ticket: 18, custoVar: 0.1, demanda: 12, soloMax: 20, fixo: 400, venda: '🏢' },
  lavanderia:  { presencial: true, kit: ['lavadora'], servico: { lavadora: 12, arara: 8, secadora: 12, mesaPassar: 8, lavaSeca: 14 }, ticket: 9, custoVar: 0.2, demanda: 30, soloMax: 40, fixo: 450, venda: '🧺' },
};

// Itens de ambiente: aumentam a procura e a qualidade (reputação)
const DECORACAO = { planta: 0.04, luminaria: 0.03, tapete: 0.05, sofa: 0.06, estante: 0.03, bebedouro: 0.03, trofeu: 0.04, neon: 0.05, aquario: 0.05, aquarioFundador: 0.05, placa: 0.04, estatua: 0.06, coroa: 0.07, puff: 0.02, frigobar: 0.01, armario: 0.01, videogame: 0.03, pingpong: 0.03, poltrona: 0.04, cabideiro: 0.01, costela: 0.04, arco: 0.03, snacks: 0.01, relogio: 0.04, lousa: 0.01, nichos: 0.04, mesaAlmoco: 0.02, microondas: 0.01, bistro: 0.03, jardim: 0.05, impressora: 0.01, reciclagem: 0.01,
  // v1.34 · Pack Escritório Completo
  quadroBranco: 0.02, arquivo: 0.01, cabineFoco: 0.03, mesaEmPe: 0.01, rack: 0.02, telao: 0.03, pia: 0.01, fruteira: 0.02, rede: 0.04, pebolim: 0.03,
  dardos: 0.02, esteira: 0.02, bicicleta: 0.02, caixa: 0.01, arara: 0.01, fogao: 0.01, maca: 0.02, vitrine: 0.04, biombo: 0.03, escultura: 0.06,
  vitrola: 0.05, piano: 0.09, sofaL: 0.07, lareira: 0.06, extintor: 0.01, mesaCentro: 0.03, globo: 0.04, massagem: 0.05, bonsai: 0.04, sinuca: 0.05,
  // v1.35
  divisoria_ripado: 0.03, divisoria_ripado_curta: 0.02, divisoria_madeira: 0.02, divisoria_led: 0.06, divisoria_neon: 0.05, cozinhaEquipe: 0.02,
  // v1.51 · exclusivos de ramo
  casinhaPet: 0.06, torrador: 0.06, lousaCardapio: 0.04, espelhoAcademia: 0.05,
  espelhoCamarim: 0.06, painelFerramentas: 0.05, varalRoupas: 0.05,
  motoEntrega: 0.06, paredeAcustica: 0.06, muralComunidade: 0.05, lockers: 0.04,
  quadroEstrategia: 0.05, loungeEspera: 0.06, painelSolarDemo: 0.06, maqueteSolar: 0.05, telaoMetricas: 0.06, cantinhoFoto: 0.05,
  servidorRack: 0.06, quadroKanban: 0.05, pilhaPedidos: 0.04, lousaVerde: 0.05, cantinhoLeitura: 0.06,
  // v1.64 · Pack Decoração
  monstera: 0.04, cactos: 0.03, orquidea: 0.04, cerejeira: 0.07, vasosCeramica: 0.04, gaiola: 0.03, luminariaGlobos: 0.04, aparadorAbajur: 0.05,
  lanternaPedra: 0.05, totemMarca: 0.06, cavalete: 0.04, espelhoChao: 0.05, tapeteRedondo: 0.05, estanteEscada: 0.04, fonteZen: 0.06,
  cristaleira: 0.06, mastroBandeira: 0.04, carrinhoBar: 0.05, telescopio: 0.05, mesaXadrez: 0.04,
  // v1.64: itens das v1.38 e v1.45 que não contavam no ambiente da loja
  oliveira: 0.05, bancoJardim: 0.03, posteJardim: 0.03, arcade: 0.04, robo: 0.07, adega: 0.06, chesterfield: 0.08, mesaMarmore: 0.06, trofeuEstrela: 0.06, geladeiraRetro: 0.03,
  arvoreNatal: 0.06, bonecoNeve: 0.05, pilhaPresentes: 0.05, renaLuz: 0.07, guirlanda: 0.05, trenoNoel: 0.06, poltronaNoel: 0.06, painel2027: 0.06, baldeEspumante: 0.05, relogioVirada: 0.07,
  // v2.28 · prêmios de nível
  notaEmoldurada: 0.04, maqueteCidade: 0.05, mesaPresidente: 0.06, sinoBolsa: 0.06, globoDourado: 0.07, bustoFundador: 0.07, miniaturaJato: 0.07,
  placaComeco: 0.06, trofeuInauguracao: 0.07,   // v2.29
  // v2.39 · sortimento
  tecladoSintetizador: 0.05, recepcao: 0.05, tapeteListrado: 0.05, tapeteGrande: 0.06, passadeira: 0.04,
  quadroAbstrato: 0.04, prateleiraParede: 0.03, tvParede: 0.04, diplomaParede: 0.03,
  // v2.65
  jardineira: 0.05, ficusLira: 0.04, suportePlantas: 0.05, carrinhoFlores: 0.06, cadeiraSuspensa: 0.05, namoradeira: 0.06, abajurLateral: 0.04, luminariaTripe: 0.04, tapetePelo: 0.05, espelhoRedondo: 0.03, jardimParede: 0.05, relogioParede: 0.03,
  // v2.72
  arranhadorGato: 0.05, estantePaes: 0.05, estufaMarmitas: 0.05, bicicletario: 0.05, aparadorBoasVindas: 0.05, carregadorEletrico: 0.06, megafoneGigante: 0.05, impressora3d: 0.06, esteiraPacotes: 0.06, carteiras: 0.04,
  ventilador: 0.03, jukebox: 0.06, basquete: 0.03, arCondicionado: 0.04, mapaParede: 0.04, trioQuadros: 0.04,
  guardaSolPraia: 0.05, carrinhoPicole: 0.05, pranchas: 0.04, boiaFlamingo: 0.03, expositorEscolar: 0.05, lapisGigantes: 0.03, bancoMochilas: 0.04, estandarteBloco: 0.04, bateriaBloco: 0.05, mascaraCarnaval: 0.05, sombrinhasFrevo: 0.03,
  cestoOfertas: 0.03, letreiroDesconto: 0.05, parreiraOvos: 0.06, coelhoChocolate: 0.05, cestaPascoa: 0.04, arvoreOvinhos: 0.04,
  // v2.73
  filtroBarro: 0.03, samambaia: 0.04, poltronaPalhinha: 0.05, cadeiraFio: 0.03, diva: 0.06, sorveteira: 0.05, barSucos: 0.05, carrinhoPipoca: 0.05, airHockey: 0.05, karaoke: 0.05, garraPelucia: 0.06, ferrorama: 0.06, bananeira: 0.04, neonParede: 0.05, discosParede: 0.04,
  dispenserRacao: 0.05, barCoado: 0.06, bolasPilates: 0.05, torreEsmaltes: 0.05, expositorCapinhas: 0.05, carrinhoRoupas: 0.05, freezerMarmitas: 0.05, cabineConversa: 0.06, galeriaPremios: 0.06, turbinaEolica: 0.05, letreiroCinema: 0.06, bracoRobotico: 0.06, empilhadeira: 0.06, bancadaCiencias: 0.05,
  divisoria_cobogo: 0.04, divisoria_cobogo_curta: 0.02, divisoria_canelado: 0.03, divisoria_arco: 0.03, divisoria_estante: 0.05 };

const CNPJ = { custo: 150, dias: 2 };
const BANCO = { juros: 0.025, meses: 12, opcoes: [3000, 6000, 12000, 20000] };
const CAIXA_FALENCIA = -3000;
