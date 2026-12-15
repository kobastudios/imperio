// =============================================================
//  DADOS DO IMPÉRIO — expansão para outras cidades, estados e
//  países, franquias da marca e investimentos (fim de jogo)
// =============================================================

// Camadas de expansão. Cada região aceita várias unidades; cada
// unidade custa "custo" e, madura, dá "lucro" por mês (já sem custos
// de operação), ajustado pela reputação e pela dificuldade.
//  nivel: nível da carreira que libera a camada
const CAMADAS = [
  { id: 'interior', icone: '🏘️', nome: 'Cidades vizinhas', nivel: 20, custo: 40000, lucro: 1150, unidades: 4,
    desc: 'Cidades do interior que já conhecem a sua marca de ouvir falar.',
    regioes: [['Vale Verde', 1], ['Monte Alto', 1.05], ['Rio Claro', 0.95], ['Santa Aurora', 1.1], ['Pedra Branca', 0.9]] },
  { id: 'capital', icone: '🏙️', nome: 'Capitais', nivel: 24, custo: 250000, lucro: 7100, unidades: 5,
    desc: 'Capitais de outros estados: mais caras, muito mais movimento.',
    regioes: [['Capital do Norte', 0.95], ['Capital do Sul', 1.05], ['Capital do Leste', 1], ['Capital Serrana', 0.9], ['Capital Litorânea', 1.1]] },
  { id: 'metropole', icone: '🌆', nome: 'Metrópoles', nivel: 30, custo: 1500000, lucro: 43000, unidades: 6,
    desc: 'As maiores cidades do país. Quem está lá, está em todo lugar.',
    regioes: [['Grande Metrópole', 1.1], ['Metrópole do Rio', 1.05], ['Metrópole Mineira', 0.95], ['Metrópole Gaúcha', 0.9]] },
  { id: 'exterior', icone: '✈️', nome: 'Exterior', nivel: 35, custo: 8000000, lucro: 235000, unidades: 6,
    desc: 'Sua marca cruza a fronteira. Cada país é um mundo novo.',
    regioes: [['Portugal', 1], ['Argentina', 0.95], ['México', 1.05], ['Espanha', 1.05], ['Chile', 0.95]] },
  { id: 'global', icone: '🌍', nome: 'Centros globais', nivel: 41, custo: 40000000, lucro: 1200000, unidades: 8,
    desc: 'Lojas-conceito nas capitais do mundo. Coisa de império.',
    regioes: [['Nova York', 1.1], ['Londres', 1.05], ['Tóquio', 1], ['Dubai', 0.95]] },
  { id: 'mundo', icone: '🛰️', nome: 'Mercados do mundo', nivel: 50, custo: 150000000, lucro: 4350000, unidades: 10,
    desc: 'Depois do primeiro bilhão, o mapa inteiro vira o seu tabuleiro.',
    regioes: [['Paris', 1.05], ['Singapura', 1.05], ['Seul', 1], ['Sydney', 0.95], ['Toronto', 1], ['Berlim', 1],
      ['Mumbai', 0.95], ['São Francisco', 1.1], ['Xangai', 1.05], ['Joanesburgo', 0.9], ['Estocolmo', 0.95], ['Cairo', 0.9]] },
];

const IMPERIO_CONFIG = {
  maturidade: [0.35, 0.7, 1],     // % do lucro no 1º, 2º e 3º+ meses de cada unidade
  encarece: 0.08,                 // cada unidade a mais na mesma região custa 8% a mais
  variacao: 0.15,                 // resultado do mês varia ±15%
  valorPatrimonio: 1,             // cada unidade entra no patrimônio pelo que custou
};

// Franquias: outras pessoas abrem lojas com a sua marca e pagam royalties
const FRANQUIA = {
  nivel: 18,
  taxa: 8000,                     // taxa de entrada que o franqueado paga (× nível da marca)
  royalty: 700,                   // royalty mensal base por franquia
  maxBase: 3,                     // franquias possíveis: 3 + 1 por unidade própria (filiais + regiões)
  porUnidade: 1,
  interessadosMes: 1,             // novos interessados por mês (mais com reputação alta)
  repMinima: 60,                  // abaixo disso, franquias insatisfeitas podem fechar
  // v1.70 — Franquia 2.0
  royaltyPadrao: 0.06, royaltyMin: 0.04, royaltyMax: 0.10,   // % do faturamento do franqueado
  fundoMax: 0.03,                 // fundo de marketing: % do faturamento para propaganda conjunta
  fundoEfeito: 2, fundoTeto: 0.25, // cada 1% de fundo numa franquia dá +2% de procura para a rede (até +25%)
  fracaoMatriz: 0.6,              // uma franquia madura fatura ~60% do que a matriz fatura (× território)
  fatMinimo: 8000,
  maturidade: [0.4, 0.7, 1],
  canibal: 0.06,                  // cada outra franquia na mesma cidade tira 6% do movimento
  escala: [1.2, 2, 3.5, 6, 10, 15], // potencial das cidades por camada (vizinhas, capitais, ...)
  padraoRuim: 40,                 // abaixo disso a franquia mancha a reputação
  padraoFecha: 25,                // abaixo disso o franqueado pode desistir
  multaMeses: 3,                  // rescisão: multa de 3 meses de royalty
  maxCandidatos: 4,
  perfis: {
    experiente: { icone: '👔', nome: 'Experiente', padrao: 80, fat: 1, desc: 'Cuida bem da loja e paga em dia.' },
    apressado: { icone: '🔥', nome: 'Apressado', padrao: 50, fat: 1.35, desc: 'Vende muito, mas descuida do padrão.' },
    iniciante: { icone: '🌱', nome: 'Iniciante', padrao: 55, fat: 0.8, aprende: 4, desc: 'Começa devagar e melhora a cada mês.' },
  },
  manual: [                       // "padrão da marca": melhora o royalty de todas as franquias
    { nome: 'Manual de operação', custo: 60000, bonus: 0.25 },
    { nome: 'Treinamento dos franqueados', custo: 300000, bonus: 0.5 },
    { nome: 'Central de compras', custo: 1500000, bonus: 1 },
    { nome: 'Marca nacional na TV', custo: 8000000, bonus: 2 },
    { nome: 'Licença internacional', custo: 40000000, bonus: 4 },
  ],
};

// Investimentos (rendimento por mês de jogo)
const INVESTIMENTOS = [
  { id: 'renda', icone: '🏦', nome: 'Renda fixa', nivel: 8, taxa: 0.008, risco: 0,
    desc: 'Rende pouco, mas nunca perde. Saque quando quiser.' },
  { id: 'imoveis', icone: '🏠', nome: 'Imóveis para alugar', nivel: 12, taxa: 0.006, valoriza: 0.003, risco: 0.01,
    desc: 'Aluguel todo mês e o imóvel valoriza devagar. Vender custa 5% de corretagem.' },
  { id: 'bolsa', icone: '📈', nome: 'Fundo de ações', nivel: 15, taxa: 0.012, risco: 0.06,
    desc: 'Na média rende mais, mas tem mês que cai bastante. Para quem aguenta o susto.' },
];
const CORRETAGEM_IMOVEL = 0.05;
