// =============================================================
//  DADOS DO JOGO — história de abertura e segmentos de negócio
//  (edite aqui para ajustar textos, valores e equilíbrio)
// =============================================================

const CONFIG = {
  dinheiroInicial: 10000,
  moeda: 'US$',
};

// Introdução em formato de diálogo, sobre a sala isométrica.
//  escuro: quanto a cena fica escurecida (0 = sala iluminada, 1 = preto)
const HISTORIA = [
  {
    escuro: 0.82,
    falas: [
      { quem: 'Narrador', retrato: '📧', texto: 'Segunda-feira, 8h12 da manhã. Chega um e-mail com o assunto mais frio possível: "Comunicado de desligamento".' },
      { quem: 'Narrador', retrato: '📧', texto: 'Depois de anos dedicados à mesma empresa, você está oficialmente desempregado.' },
      { quem: 'Narrador', retrato: '💵', texto: 'O lado bom? A rescisão caiu na conta: US$ 10.000. É tudo o que você tem.' },
    ],
  },
  {
    escuro: 0.65,
    falas: [
      { quem: 'Tio Ernesto', retrato: '👴', texto: 'Fiquei sabendo da demissão... Olha, tenho aquela salinha comercial no centro, parada faz uns anos.' },
      { quem: 'Tio Ernesto', retrato: '👴', texto: 'Tá meio largada, mas se quiser montar um negócio lá, é sua. Sem aluguel por enquanto!' },
      { quem: 'Narrador', retrato: '📱', texto: 'Você aceita antes mesmo de pensar duas vezes.' },
    ],
  },
  {
    escuro: 0,
    falas: [
      { quem: 'Narrador', retrato: '🏚️', texto: 'A porta range. O cheiro de mofo chega antes da luz, e a lâmpada pisca, teimosa.' },
      { quem: 'Narrador', retrato: '🕸️', texto: 'Teias de aranha, uma mesa velha, uma cadeira de três pernas e caixas empilhadas pelos cantos.' },
      { quem: 'Narrador', retrato: '💻', texto: 'Você coloca sobre a mesa tudo o que trouxe: um notebook e o seu celular. É aqui que tudo começa.' },
    ],
  },
];

// O que o personagem pensa ao clicar nos objetos da sala
const FALAS_OBJETOS = {
  caixas: 'Caixas velhas do tio... papelada, fios e um troféu de boliche de 1998. Depois eu vejo isso.',
  estante: 'Uma estante quase vazia e uma lata de tinta seca. Pelo menos aguenta peso.',
  cadeira: 'Três pernas. Sentar aqui é esporte radical.',
  planta: 'Essa planta já foi pro céu das plantas faz tempo.',
  lixeira: 'A lixeira tombada resume bem o estado da sala.',
  voce: 'Respira. Um passo de cada vez. Ninguém vai fazer isso por você.',
};

const ROTULOS_OBJETOS = {
  notebook: 'Notebook',
  celular: 'Celular',
  caixas: 'Caixas velhas',
  estante: 'Estante',
  cadeira: 'Cadeira quebrada',
  planta: 'Planta (descanse em paz)',
  lixeira: 'Lixeira',
};

// Objetivos da jornada. "pronto: true" = já implementado no jogo
const OBJETIVOS = [
  { id: 'segmento', icone: '💻', titulo: 'Escolher o segmento do negócio', dica: 'Clique no notebook em cima da mesa.', pronto: true },
  { id: 'reforma', icone: '🧹', titulo: 'Limpar e reformar a sala', dica: 'Clique em 🔨 Reforma na barra de baixo.', pronto: true },
  { id: 'equipamentos', icone: '🛠️', titulo: 'Montar a estrutura essencial', dica: 'Veja o que falta em 🚀 Abertura.', pronto: true },
  { id: 'cnpj', icone: '📝', titulo: 'Dar nome e abrir o CNPJ', dica: 'Em 🚀 Abertura, na barra de baixo.', pronto: true },
  { id: 'inaugurar', icone: '🎉', titulo: 'Inaugurar o negócio', dica: 'Tudo pronto? Inaugure em 🚀 Abertura!', pronto: true },
  { id: 'cliente', icone: '🤝', titulo: 'Atender o primeiro cliente', dica: 'Deixe o tempo correr (▶) e aguarde.', pronto: true },
  { id: 'contratar', icone: '👥', titulo: 'Contratar o primeiro funcionário', dica: 'Abra 👥 Equipe na barra de baixo e escolha um candidato.', pronto: true },
  { id: 'marketing', icone: '📣', titulo: 'Investir em marketing', dica: 'Em 📣 Marketing, lance uma campanha ou compre uma melhoria.', pronto: true },
  { id: 'meta_fat', icone: '💰', titulo: 'Faturar US$ 5.000 em um mês', dica: 'Mais capacidade e reputação = mais vendas.', pronto: true },
  { id: 'meta_rep', icone: '⭐', titulo: 'Chegar a 25 de reputação', dica: 'Atenda bem, sem deixar clientes irem embora.', pronto: true },
  { id: 'expandir', icone: '🏙️', titulo: 'Mudar para um ponto maior ou abrir uma filial', dica: 'Veja os requisitos em 🏙️ Expansão.', pronto: true },
];

// Os 15 segmentos promissores.
//  investimento: quanto custa para abrir as portas (em US$)
//  potencial / dificuldade / risco: escala de 1 a 5
//  reforma: quanto a sala abandonada precisa ser reformada (1 a 5)
const SEGMENTOS = [
  {
    id: 'marketing', icone: '📣', nome: 'Agência de Marketing Digital', categoria: 'Serviços',
    descricao: 'Gerencie redes sociais, tráfego pago e campanhas para pequenas e médias empresas da região.',
    investimento: 3000, potencial: 4, dificuldade: 3, risco: 2, reforma: 1, retorno: '2 a 4 meses',
    fortes: ['Começa só com notebook e celular', 'Receita recorrente (contratos mensais)', 'Escala contratando equipe'],
    desafios: ['Mercado muito concorrido', 'Depende de resultados para reter clientes'],
  },
  {
    id: 'ecommerce', icone: '🛒', nome: 'E-commerce / Loja Online', categoria: 'Varejo',
    descricao: 'Venda produtos pela internet com loja própria e marketplaces. A sala vira seu estoque e central de envios.',
    investimento: 5000, potencial: 5, dificuldade: 3, risco: 3, reforma: 2, retorno: '3 a 6 meses',
    fortes: ['Alcance nacional desde o início', 'Funciona 24 horas', 'Muitos nichos possíveis'],
    desafios: ['Capital preso em estoque', 'Logística e devoluções', 'Custo de anúncios'],
  },
  {
    id: 'software', icone: '💻', nome: 'Software / SaaS', categoria: 'Tecnologia',
    descricao: 'Desenvolva um sistema por assinatura que resolve um problema específico de algum setor.',
    investimento: 2500, potencial: 5, dificuldade: 5, risco: 4, reforma: 1, retorno: '6 a 12 meses',
    fortes: ['Margens altíssimas', 'Escala quase ilimitada', 'Receita recorrente'],
    desafios: ['Demora para gerar receita', 'Exige conhecimento técnico', 'Precisa achar o encaixe produto-mercado'],
  },
  {
    id: 'cafeteria', icone: '☕', nome: 'Cafeteria Especial', categoria: 'Alimentação',
    descricao: 'Cafés especiais, ambiente aconchegante e público fiel. A sala precisa virar um lugar charmoso.',
    investimento: 18000, potencial: 3, dificuldade: 4, risco: 4, reforma: 5, retorno: '12 a 18 meses',
    fortes: ['Clientela recorrente diária', 'Forte apelo nas redes sociais', 'Pode virar marca'],
    desafios: ['Reforma pesada da sala', 'Equipamentos caros', 'Margem apertada'],
  },
  {
    id: 'marmitas', icone: '🥗', nome: 'Marmitas Saudáveis (Delivery)', categoria: 'Alimentação',
    descricao: 'Refeições congeladas e fit vendidas por assinatura e aplicativos de entrega.',
    investimento: 7000, potencial: 4, dificuldade: 3, risco: 3, reforma: 3, retorno: '4 a 8 meses',
    fortes: ['Demanda crescente por saúde', 'Planos semanais recorrentes', 'Não precisa de salão para clientes'],
    desafios: ['Exige cozinha adequada e licença sanitária', 'Taxas dos aplicativos', 'Perecibilidade'],
  },
  {
    id: 'petshop', icone: '🐶', nome: 'Pet Shop & Banho e Tosa', categoria: 'Varejo / Serviços',
    descricao: 'Produtos e serviços para pets, um dos mercados que mais cresce no mundo.',
    investimento: 14000, potencial: 4, dificuldade: 3, risco: 2, reforma: 4, retorno: '8 a 14 meses',
    fortes: ['Mercado resiliente', 'Clientes muito fiéis', 'Serviço recorrente (banho semanal)'],
    desafios: ['Precisa de estrutura hidráulica', 'Estoque variado', 'Concorrência de grandes redes'],
  },
  {
    id: 'estetica', icone: '💇', nome: 'Barbearia / Estética', categoria: 'Beleza',
    descricao: 'Barbearia moderna ou estúdio de estética com atendimento por agendamento.',
    investimento: 12000, potencial: 3, dificuldade: 3, risco: 2, reforma: 4, retorno: '6 a 12 meses',
    fortes: ['Cliente volta todo mês', 'Planos de assinatura', 'Ticket médio bom'],
    desafios: ['Depende de bons profissionais', 'Reforma e mobiliário', 'Localização importa'],
  },
  {
    id: 'academia', icone: '🏋️', nome: 'Studio de Treino Funcional', categoria: 'Saúde',
    descricao: 'Treinos em pequenos grupos com acompanhamento próximo. Pouco espaço, alto valor percebido.',
    investimento: 22000, potencial: 4, dificuldade: 4, risco: 3, reforma: 4, retorno: '12 a 20 meses',
    fortes: ['Mensalidades recorrentes', 'Comunidade engajada', 'Ticket maior que academia comum'],
    desafios: ['Equipamentos caros', 'Precisa de profissionais formados', 'Alta rotatividade de alunos'],
  },
  {
    id: 'assistencia', icone: '🔧', nome: 'Assistência Técnica de Celulares', categoria: 'Serviços',
    descricao: 'Conserto de celulares, notebooks e venda de acessórios. Sempre tem alguém com a tela quebrada.',
    investimento: 6000, potencial: 3, dificuldade: 3, risco: 2, reforma: 2, retorno: '3 a 6 meses',
    fortes: ['Demanda constante', 'Baixo investimento', 'Venda extra de acessórios'],
    desafios: ['Exige habilidade técnica', 'Peças com qualidade variável', 'Garantias e retrabalho'],
  },
  {
    id: 'educacao', icone: '🎓', nome: 'Cursos Online & Mentoria', categoria: 'Educação',
    descricao: 'Transforme conhecimento em cursos digitais, comunidades e mentorias.',
    investimento: 2000, potencial: 5, dificuldade: 3, risco: 3, reforma: 1, retorno: '3 a 9 meses',
    fortes: ['Investimento mínimo', 'Produto digital vende infinitas vezes', 'Margem enorme'],
    desafios: ['Precisa construir audiência', 'Autoridade leva tempo', 'Dependência de marketing'],
  },
  {
    id: 'consultoria', icone: '📊', nome: 'Consultoria Financeira & Contábil', categoria: 'Serviços B2B',
    descricao: 'Ajude empresas e autônomos a organizar finanças, impostos e crescer com números saudáveis.',
    investimento: 2500, potencial: 3, dificuldade: 4, risco: 1, reforma: 2, retorno: '2 a 5 meses',
    fortes: ['Risco muito baixo', 'Contratos mensais estáveis', 'Toda empresa precisa'],
    desafios: ['Exige formação e credibilidade', 'Crescimento mais lento', 'Responsabilidade alta'],
  },
  {
    id: 'estudio', icone: '🎙️', nome: 'Estúdio de Podcast & Vídeo', categoria: 'Criativo',
    descricao: 'Aluguel de estúdio por hora e produção de conteúdo para marcas e criadores.',
    investimento: 8000, potencial: 4, dificuldade: 3, risco: 3, reforma: 3, retorno: '6 a 10 meses',
    fortes: ['Mercado de criadores em alta', 'Serviços de edição agregam valor', 'Parcerias com marcas'],
    desafios: ['Isolamento acústico na sala', 'Equipamentos ficam obsoletos', 'Agenda irregular'],
  },
  {
    id: 'solar', icone: '☀️', nome: 'Instalação de Energia Solar', categoria: 'Energia',
    descricao: 'Projetos e instalação de painéis solares para casas e empresas. A sala vira escritório comercial.',
    investimento: 25000, potencial: 5, dificuldade: 4, risco: 3, reforma: 2, retorno: '10 a 18 meses',
    fortes: ['Mercado em explosão', 'Ticket altíssimo por projeto', 'Apelo sustentável'],
    desafios: ['Precisa de capital de giro alto', 'Equipe técnica certificada', 'Ciclo de venda longo'],
  },
  {
    id: 'coworking', icone: '🏢', nome: 'Coworking', categoria: 'Imobiliário / Serviços',
    descricao: 'Transforme a sala em estações de trabalho compartilhadas para freelancers e pequenas equipes.',
    investimento: 20000, potencial: 3, dificuldade: 3, risco: 3, reforma: 5, retorno: '12 a 24 meses',
    fortes: ['Aproveita a sala gratuita do tio', 'Receita mensal previsível', 'Rede de contatos poderosa'],
    desafios: ['Sala pequena limita o faturamento', 'Reforma completa', 'Ocupação demora a encher'],
  },
  {
    id: 'lavanderia', icone: '🧺', nome: 'Lavanderia Self-Service', categoria: 'Serviços',
    descricao: 'Máquinas automatizadas, atendimento por app e pouca mão de obra. Negócio quase passivo.',
    investimento: 30000, potencial: 4, dificuldade: 2, risco: 2, reforma: 4, retorno: '18 a 30 meses',
    fortes: ['Opera quase sozinha', 'Pouquíssimos funcionários', 'Modelo replicável'],
    desafios: ['Investimento inicial altíssimo', 'Instalação elétrica e hidráulica', 'Retorno lento'],
  },
];
