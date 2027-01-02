// =============================================================
//  DADOS DA EQUIPE — cargos, características e nomes
// =============================================================
//  cargo:     função principal contratada em cada segmento
//  vaga:      nome da área na lista de vagas, quando ainda não há uma pessoa (v2.70)
//  salario:   salário mensal de referência (habilidade média)
//  capacidade: clientes/dia a mais que um funcionário mediano atende
const CARGOS = {
  marketing:   { cargo: 'Analista de marketing', icone: '🧑‍🎨', salario: 1300, capacidade: 3 },
  ecommerce:   { cargo: 'Assistente de logística', icone: '📦', salario: 1000, capacidade: 10 },
  software:    { cargo: 'Programador(a)', vaga: 'Programação', icone: '👩‍💻', salario: 2000, capacidade: 2 },
  cafeteria:   { cargo: 'Barista', icone: '☕', salario: 950, capacidade: 22 },
  marmitas:    { cargo: 'Cozinheiro(a)', vaga: 'Cozinha', icone: '👨‍🍳', salario: 1000, capacidade: 16 },
  petshop:     { cargo: 'Tosador(a)', vaga: 'Banho e tosa', icone: '✂️', salario: 1100, capacidade: 7 },
  estetica:    { cargo: 'Cabeleireiro(a)', vaga: 'Cabelo e beleza', icone: '💈', salario: 1200, capacidade: 7 },
  academia:    { cargo: 'Instrutor(a)', vaga: 'Treino', icone: '🏋️', salario: 1200, capacidade: 11 },
  assistencia: { cargo: 'Técnico(a)', vaga: 'Consertos', icone: '🔧', salario: 1200, capacidade: 6 },
  educacao:    { cargo: 'Editor(a) de vídeo', vaga: 'Edição de vídeo', icone: '🎬', salario: 1200, capacidade: 4 },
  consultoria: { cargo: 'Consultor(a)', vaga: 'Consultoria', icone: '💼', salario: 1800, capacidade: 2 },
  estudio:     { cargo: 'Operador(a) de estúdio', vaga: 'Operação do estúdio', icone: '🎧', salario: 1200, capacidade: 3 },
  solar:       { cargo: 'Instalador(a)', vaga: 'Instalação', icone: '🦺', salario: 1500, capacidade: 0.6 },
  coworking:   { cargo: 'Recepcionista', icone: '🛎️', salario: 950, capacidade: 10 },
  lavanderia:  { cargo: 'Atendente', icone: '🧺', salario: 850, capacidade: 18 },
};

// Características: cada candidato tem uma
const TRACOS = {
  simpatico:  { nome: 'Simpático(a)', icone: '😊', desc: '+10% no ganho de reputação' },
  rapido:     { nome: 'Rápido(a)', icone: '⚡', desc: '+25% de capacidade' },
  economico:  { nome: 'Econômico(a)', icone: '🧾', desc: '−5% no custo de insumos' },
  pontual:    { nome: 'Pontual', icone: '⏰', desc: 'Fica insatisfeito(a) mais devagar' },
  criativo:   { nome: 'Criativo(a)', icone: '🎨', desc: '+3% de procura' },
  desastrado: { nome: 'Desastrado(a)', icone: '🙈', desc: '−20% de capacidade, mas cobra menos' },
};

const EQUIPE_CONFIG = {
  maximo: 6,                 // funcionários no máximo (a sala é pequena!)
  candidatos: 3,             // candidatos por rodada
  custoAnuncio: 50,          // anunciar vaga para trazer novos candidatos
  custoTreino: 250,          // × nível atual de habilidade
  satisfacaoInicial: 70,
  pedeDemissao: 15,          // abaixo disso, a pessoa pede as contas
};

const NOMES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Felipe', 'Gabi', 'Heitor', 'Isabela', 'João', 'Kátia', 'Lucas',
  'Marina', 'Nicolas', 'Olívia', 'Pedro', 'Rafaela', 'Samuel', 'Tainá', 'Vitor', 'Yasmin', 'Caio', 'Bia', 'Davi', 'Lara', 'Theo',
  'Júlia', 'Enzo', 'Luana', 'Rodrigo', 'Camila', 'Mateus', 'Paula', 'André', 'Sofia', 'Igor'];
const SOBRENOMES = ['Araújo', 'Souza', 'Oliveira', 'Costa', 'Pereira', 'Lima', 'Rocha', 'Alves', 'Ribeiro', 'Martins', 'Gomes',
  'Barbosa', 'Freitas', 'Moura', 'Cardoso', 'Carvalho', 'Nunes', 'Mendes'];
