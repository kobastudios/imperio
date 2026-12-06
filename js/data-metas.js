// =============================================================
//  METAS DE LONGO PRAZO — níveis de empresário e conquistas
// =============================================================
//  Cada requisito: { texto, atual(), alvo, fmt? }  → cumprido quando atual() >= alvo
//  Os ajudantes (patrimonio, faturamentoGrupo, st...) ficam em metas.js

const NIVEIS = [
  { nome: 'Sonhador(a)', icone: '💭', req: [],
    fala: 'Todo império começou com alguém sonhando numa sala vazia.' },
  { nome: 'Microempreendedor(a)', icone: '🌱',
    req: [
      { texto: 'Inaugurar o negócio', atual: () => estado.negocio.aberto ? 1 : 0, alvo: 1 },
      { texto: 'Fechar o primeiro mês', atual: () => estado.negocio.historico.length, alvo: 1 },
    ],
    fala: 'Primeiro mês fechado! Agora você é oficialmente dono(a) do próprio negócio.',
    premio: { dinheiro: 1000, vantagem: 'Móveis 10% mais baratos' } },
  { nome: 'Pequeno(a) empresário(a)', icone: '🏪',
    req: [
      { texto: 'Faturar US$ 8.000 num mês', atual: () => faturamentoRecorde(), alvo: 8000, dinheiro: true },
      { texto: 'Reputação 30', atual: () => estado.reputacao, alvo: 30 },
      { texto: 'Ter pelo menos 1 funcionário', atual: () => equipe().length, alvo: 1 },
    ],
    fala: 'Com equipe e clientes fiéis, o negócio já anda com as próprias pernas.',
    premio: { dinheiro: 3000, vantagem: 'Candidatos melhores: ninguém de 1 estrela' } },
  { nome: 'Empresário(a) de sucesso', icone: '💼',
    req: [
      { texto: 'Faturar US$ 15.000 num mês (somando filiais)', atual: () => faturamentoRecorde(), alvo: 15000, dinheiro: true },
      { texto: 'Patrimônio de US$ 50.000', atual: () => patrimonio(), alvo: 50000, dinheiro: true },
      { texto: 'Reputação 50', atual: () => estado.reputacao, alvo: 50 },
    ],
    fala: 'O bairro inteiro conhece a sua marca. O Tio Ernesto já não para de se gabar.',
    premio: { dinheiro: 10000, vantagem: '+5% de procura todo dia', movel: 'placa' } },
  { nome: 'Magnata da cidade', icone: '🎩',
    req: [
      { texto: 'Ter 2 filiais', atual: () => estado.filiais.length, alvo: 2 },
      { texto: 'Patrimônio de US$ 200.000', atual: () => patrimonio(), alvo: 200000, dinheiro: true },
      { texto: 'Reputação 70', atual: () => estado.reputacao, alvo: 70 },
    ],
    fala: 'Filiais pela cidade, gente trabalhando para você... Isso já é coisa de magnata.',
    premio: { dinheiro: 30000, vantagem: 'Custos fixos das filiais 10% menores', movel: 'estatua' } },
  { nome: 'Dono(a) de um império', icone: '👑',
    req: [
      { texto: 'Ter filiais nos 4 bairros', atual: () => estado.filiais.length, alvo: 4 },
      { texto: 'Matriz no Ponto comercial amplo', atual: () => PONTOS.indexOf(pontoAtual()), alvo: 2 },
      { texto: 'Patrimônio de US$ 750.000', atual: () => patrimonio(), alvo: 750000, dinheiro: true },
      { texto: 'Reputação 85', atual: () => estado.reputacao, alvo: 85 },
    ],
    fala: 'Do zero ao império.',
    premio: { dinheiro: 75000, movel: 'coroa' } },
];

const CONQUISTAS = [
  { id: 'cliente1', icone: '🤝', nome: 'Abrindo os trabalhos', desc: 'Atender o primeiro cliente', ok: () => estado.negocio.totalClientes >= 1 },
  { id: 'cliente100', icone: '💯', nome: 'Freguesia formada', desc: 'Atender 100 clientes', ok: () => estado.negocio.totalClientes >= 100 },
  { id: 'cliente1k', icone: '🎉', nome: 'Mil sorrisos', desc: 'Atender 1.000 clientes', ok: () => estado.negocio.totalClientes >= 1000 },
  { id: 'cliente10k', icone: '🏟️', nome: 'Multidão', desc: 'Atender 10.000 clientes', ok: () => estado.negocio.totalClientes >= 10000 },
  { id: 'azul', icone: '💵', nome: 'No azul', desc: 'Fechar um mês com lucro', ok: () => estado.negocio.historico.some(h => h.lucro > 0) },
  { id: 'mes10k', icone: '💰', nome: 'Cinco dígitos', desc: 'Faturar US$ 10.000 num mês', ok: () => faturamentoRecorde() >= 10000 },
  { id: 'caixa100k', icone: '🏦', nome: 'Colchão financeiro', desc: 'Ter US$ 100.000 em caixa', ok: () => st().maiorCaixa >= 100000 },
  { id: 'quitou', icone: '✅', nome: 'Nome limpo', desc: 'Quitar um empréstimo', ok: () => st().quitou },
  { id: 'sufoco', icone: '😅', nome: 'Saindo do sufoco', desc: 'Ficar com caixa negativo e se recuperar', ok: () => st().saiuVermelho },
  { id: 'rep50', icone: '⭐', nome: 'Bem falado', desc: 'Chegar a 50 de reputação', ok: () => estado.reputacao >= 50 },
  { id: 'rep95', icone: '🌟', nome: 'Referência', desc: 'Chegar a 95 de reputação', ok: () => estado.reputacao >= 95 },
  { id: 'perfeito', icone: '🎯', nome: 'Mês perfeito', desc: 'Atender 100+ clientes num mês sem perder nenhum', ok: () => st().mesPerfeito },
  { id: 'decor', icone: '🪴', nome: 'Ambiente de revista', desc: 'Deixar o ambiente no máximo (+30%)', ok: () => estado.segmento && ambiente() >= 0.3 },
  { id: 'time', icone: '👥', nome: 'Time completo', desc: 'Preencher todas as vagas do ponto', ok: () => estado.segmento && equipe().length >= maxEquipe() },
  { id: 'mestre', icone: '🎓', nome: 'Formador de talentos', desc: 'Ter um funcionário 5 estrelas', ok: () => equipe().some(f => f.hab >= 5) },
  { id: 'mkt5', icone: '📣', nome: 'Marqueteiro(a)', desc: 'Lançar 5 campanhas', ok: () => st().campanhas >= 5 },
  { id: 'imprevistos', icone: '🛡️', nome: 'Casca grossa', desc: 'Enfrentar 10 imprevistos', ok: () => st().eventos >= 10 },
  { id: 'mudanca', icone: '🚚', nome: 'Casa nova', desc: 'Mudar para um ponto maior', ok: () => estado.sala.ponto !== 'sala' },
  { id: 'filial1', icone: '🏙️', nome: 'Primeira filial', desc: 'Abrir uma filial', ok: () => estado.expansao.jaFilial },
  { id: 'semana1', icone: '🏅', nome: 'Semana perfeita', desc: 'Cumprir as 3 metas de uma semana', ok: () => (st().semanasPerfeitas || 0) >= 1 },
  { id: 'semana10', icone: '🔥', nome: 'Ritmo de campeão', desc: 'Fechar 10 semanas perfeitas', ok: () => (st().semanasPerfeitas || 0) >= 10 },
  { id: 'imperio_normal', icone: '🏅', nome: 'Do jeito certo', desc: 'Construir o império no Normal ou no Desafiador', ok: () => estado.metas.zerou && dif().ordem >= 1 },
  { id: 'imperio_desafiador', icone: '🌋', nome: 'Forjado no fogo', desc: 'Construir o império no Desafiador', ok: () => estado.metas.zerou && estado.dificuldade === 'desafiador' },
  { id: 'leao_em_dia', icone: '🦁', nome: 'Em dia com o Leão', desc: 'Pagar US$ 50.000 em impostos sem nenhum atraso', ok: () => (estado.impostos.pagos || 0) >= 50000 && !estado.impostos.divida && !st().adiouImposto },
  { id: 'ano', icone: '📅', nome: 'Primeiro aniversário', desc: 'Completar 12 meses de operação', ok: () => estado.negocio.historico.length >= 12 },
];
