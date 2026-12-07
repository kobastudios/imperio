// =============================================================
//  DADOS DE EXPANSÃO — pontos comerciais e bairros para filiais
// =============================================================

// Lugares para onde o negócio principal (matriz) pode se mudar.
//  tamanho:      quadrados do piso [largura, profundidade]
//  aluguel:      somado às contas fixas todo mês
//  visibilidade: aumento permanente da procura
//  equipe:       máximo de funcionários que cabem
//  req:          reputação mínima e meses de operação
const PONTOS = [
  { id: 'sala', icone: '🚪', nome: 'Sala do Tio Ernesto', tamanho: [10, 8], aluguel: 0, custo: 0, dias: 0, visibilidade: 0, equipe: 6,
    desc: 'Pequena, escondida no fundo do corredor, mas de graça. Onde tudo começou.' },
  { id: 'loja', icone: '🏬', nome: 'Loja de rua no Centro', tamanho: [14, 10], aluguel: 1200, custo: 4000, dias: 3, visibilidade: 0.15, equipe: 9,
    req: { rep: 30, meses: 2 }, desc: 'Vitrine para a rua, muito mais espaço e gente passando na porta o dia todo.' },
  { id: 'amplo', icone: '🏢', nome: 'Ponto comercial amplo', tamanho: [18, 12], aluguel: 2800, custo: 10000, dias: 5, visibilidade: 0.3, equipe: 12,
    req: { rep: 55, meses: 5 }, desc: 'Esquina movimentada, pé-direito alto e espaço de sobra para crescer.' },
];

// Bairros onde é possível abrir uma filial (uma por bairro).
//  potencial: multiplicador do movimento (para negócio presencial / à distância)
const BAIRROS = [
  { id: 'vila', icone: '🏘️', nome: 'Vila Esperança', custo: 6000, aluguel: 600, potencial: { presencial: 0.7, distancia: 0.6 },
    desc: 'Residencial e tranquilo. Aluguel barato, movimento modesto.' },
  { id: 'centro', icone: '🏙️', nome: 'Centro', custo: 12000, aluguel: 1500, potencial: { presencial: 1.0, distancia: 0.9 },
    desc: 'Muito movimento durante a semana. Concorrência forte.' },
  { id: 'polo', icone: '🏗️', nome: 'Polo Empresarial', custo: 15000, aluguel: 1800, potencial: { presencial: 0.8, distancia: 1.4 },
    desc: 'Cheio de escritórios. Ótimo para quem vende para empresas.' },
  { id: 'shopping', icone: '🛍️', nome: 'Shopping Parque Sul', custo: 20000, aluguel: 2800, potencial: { presencial: 1.4, distancia: 1.0 },
    desc: 'O ponto mais caro da cidade, e o mais disputado.' },
];

const FILIAL_CONFIG = {
  req: { rep: 40, meses: 3 },      // para abrir a primeira filial
  maturidade: [0.4, 0.7, 1],       // % do potencial no 1º, 2º e 3º+ meses
  fatorReceita: 0.5,               // base: metade do que a matriz fatura (bairro, reputação e gerente ajustam)
  salarioGerente: 1.6,             // × salário de referência do cargo
  fixoFilial: 0.5,                 // × contas fixas da matriz
  devolucao: 0.3,                  // ao fechar, recupera 30% do investimento
  marcaPorFilial: 0.03,            // cada filial aumenta a procura da matriz em 3% (marca mais conhecida)
  custoTreinoGerente: 600,         // × nível atual
};
