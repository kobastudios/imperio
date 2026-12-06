// =============================================================
//  METAS DE LONGO PRAZO — níveis de empresário e conquistas
// =============================================================
//  Cada requisito: { texto, atual(), alvo, fmt? }  → cumprido quando atual() >= alvo
//  Os ajudantes (patrimonio, faturamentoGrupo, st...) ficam em metas.js

// 50 níveis em 10 títulos de 5 graus. O patrimônio pedido cresce ~27% por
// nível depois do começo: US$ 26 mil no 10, US$ 750 mil no 20, US$ 1 bilhão no 50.
// Alguns níveis também pedem tamanho de império (filiais, regiões, franquias).
const TITULOS = [
  ['Microempreendedor(a)', '🌱'], ['Pequeno(a) empresário(a)', '🏪'], ['Empresário(a) de sucesso', '💼'],
  ['Magnata da cidade', '🎩'], ['Potência regional', '🗺️'], ['Líder nacional', '🏛️'], ['Gigante do mercado', '🦁'],
  ['Conglomerado internacional', '🌎'], ['Lenda dos negócios', '🌟'], ['Império bilionário', '👑'],
];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V'];
// valores grandes por extenso: "US$ 12,5 milhões", "US$ 1 bilhão"
const moedaCurta = v => v >= 1e9 ? `US$ ${(v / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} bilh${v >= 2e9 ? "ões" : "ão"}` : v >= 1e6 ? `US$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} milh${v >= 2e6 ? "ões" : "ão"}` : `US$ ${Math.round(v).toLocaleString("pt-BR")}`;
// começo rápido: os primeiros níveis pedem ações (abrir, atender, contratar) e
// valores pequenos, para o jogador subir vários níveis na primeira hora
const PATRIMONIO_INICIO = { 2: 0, 3: 0, 4: 8000, 5: 10000, 6: 12000, 7: 14500, 8: 17500, 9: 21000, 10: 26000, 11: 45000, 12: 70000, 13: 110000 };
const patrimonioNivel = n => n < 2 ? 0 : n in PATRIMONIO_INICIO ? PATRIMONIO_INICIO[n] : n === 50 ? 1e9 : Math.round(10000 * Math.pow(1e5, (n - 2) / 48) / 1000) * 1000;

// requisitos extras de alguns níveis (além do patrimônio)
const unidadesNaCamada = id => estado.imperio ? unidadesCamada(defCamada(id)) : 0;
const fat = (texto, alvo) => ({ texto, atual: () => faturamentoRecorde(), alvo, dinheiro: true });
const rep = alvo => ({ texto: `Reputação ${alvo}`, atual: () => estado.reputacao, alvo });
const filiais = alvo => ({ texto: `Ter ${alvo} filia${alvo > 1 ? 'is' : 'l'} na cidade`, atual: () => estado.filiais.length, alvo });
const camada = (id, alvo, nome) => ({ texto: `${alvo} unidade(s) em ${nome}`, atual: () => unidadesNaCamada(id), alvo });
const franquias = alvo => ({ texto: `${alvo} franquias vendidas`, atual: () => estado.imperio ? estado.imperio.franquias : 0, alvo });
const clientes = alvo => ({ texto: alvo === 1 ? 'Atender o primeiro cliente' : `Atender ${alvo.toLocaleString('pt-BR')} clientes`, atual: () => estado.negocio.totalClientes, alvo });
const EXTRAS = {
  1: [{ texto: 'Inaugurar o negócio', atual: () => estado.negocio.aberto ? 1 : 0, alvo: 1 },
      clientes(1)],
  2: [clientes(50)],
  3: [{ texto: 'Ter pelo menos 1 funcionário', atual: () => equipe().length, alvo: 1 },
      { texto: 'Fechar o primeiro mês', atual: () => estado.negocio.historico.length, alvo: 1 }],
  4: [clientes(300)],
  5: [fat('Faturar US$ 8.000 num mês', 8000), rep(30)],
  8: [fat('Faturar US$ 15.000 num mês (somando filiais)', 15000), rep(50)],
  10: [filiais(1)],
  12: [{ texto: 'Mudar para a Loja de rua', atual: () => PONTOS.indexOf(pontoAtual()), alvo: 1 }],
  14: [filiais(2), rep(70)],
  17: [{ texto: 'Matriz no Ponto comercial amplo', atual: () => PONTOS.indexOf(pontoAtual()), alvo: 2 }],
  20: [filiais(4), rep(85)],
  22: [camada('interior', 1, 'cidades vizinhas')],
  24: [camada('interior', 5, 'cidades vizinhas')],
  26: [camada('capital', 1, 'capitais')],
  28: [franquias(5)],
  30: [camada('capital', 6, 'capitais')],
  32: [camada('metropole', 1, 'metrópoles')],
  34: [franquias(20)],
  36: [camada('exterior', 1, 'outro país')],
  38: [camada('metropole', 8, 'metrópoles')],
  40: [camada('exterior', 6, 'outros países')],
  42: [camada('global', 1, 'centros globais')],
  45: [franquias(50), rep(90)],
  48: [camada('global', 6, 'centros globais')],
};
// prêmios: dinheiro em todo nível; vantagens e móveis em alguns
const VANTAGENS = {
  2: 'Móveis 10% mais baratos', 5: 'Candidatos melhores: ninguém de 1 estrela', 8: 'Libera investir em renda fixa (🌎 Império)',
  10: '+5% de procura todo dia', 12: 'Libera investir em imóveis', 14: 'Custos fixos das filiais 10% menores',
  15: 'Libera o fundo de ações', 18: 'Libera vender franquias da marca', 20: 'Libera expandir para cidades vizinhas',
  24: 'Libera abrir em capitais', 25: 'Royalties das franquias +20%', 30: 'Libera as metrópoles',
  33: 'Lucro das unidades regionais +5%', 35: 'Libera abrir no exterior', 38: 'Renda fixa rende +0,2% ao mês',
  41: 'Libera os centros globais', 45: 'Unidades regionais 10% mais baratas',
};
const MOVEIS_NIVEL = { 10: 'placa', 15: 'estatua', 50: 'coroa' };
const FALAS_NIVEL = {
  1: 'Primeiro cliente atendido! Agora você é oficialmente dono(a) do próprio negócio.',
  3: 'Primeiro mês fechado e alguém trabalhando com você. Isso já é uma empresa!',
  6: 'Com equipe e clientes fiéis, o negócio já anda com as próprias pernas.',
  11: 'O bairro inteiro conhece a sua marca. O Tio Ernesto já não para de se gabar.',
  16: 'Filiais pela cidade, gente trabalhando para você... Isso já é coisa de magnata.',
  20: 'Matriz enorme e filiais em todos os bairros: a cidade é sua. Agora, o resto do mapa.',
  21: 'Sua marca saiu da cidade. As cidades vizinhas já pedem uma loja.',
  26: 'Capitais, estados, TV: a empresa virou assunto nacional.',
  31: 'Concorrente nenhum chega perto. Você é o padrão do mercado.',
  36: 'Bandeira em outro país! A empresa ficou grande demais para uma fronteira só.',
  41: 'Livros contam a sua história. Escolas de negócio estudam a sua empresa.',
  46: 'Bilionário(a) à vista. Poucas pessoas no mundo chegaram tão longe.',
  50: 'Do zero ao império bilionário.',
};

const NIVEIS = [{ nome: 'Sonhador(a)', icone: '💭', req: [], fala: 'Todo império começou com alguém sonhando numa sala vazia.' }];
for (let n = 1; n <= 50; n++) {
  const [titulo, icone] = TITULOS[Math.ceil(n / 5) - 1];
  const alvo = patrimonioNivel(n);
  const req = [...(EXTRAS[n] || [])];
  if (alvo) req.push({ texto: `Patrimônio de ${moedaCurta(alvo)}`, atual: () => patrimonio(), alvo, dinheiro: true });
  NIVEIS.push({
    nome: n === 50 ? 'Dono(a) de um império bilionário' : `${titulo} ${ROMANOS[(n - 1) % 5]}`,
    icone, req,
    fala: FALAS_NIVEL[n] || `Mais um degrau: ${titulo} ${ROMANOS[(n - 1) % 5]}. A empresa não para de crescer!`,
    premio: { dinheiro: n === 1 ? 500 : Math.round(Math.max(500, alvo * 0.01) / 100) * 100, vantagem: VANTAGENS[n], movel: MOVEIS_NIVEL[n] },
  });
}
// níveis antigos (até a v1.11 eram 5) → posição na escada nova
const NIVEL_ANTIGO = [0, 1, 3, 8, 14, 20];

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
  { id: 'imperio_normal', icone: '🏅', nome: 'Do jeito certo', desc: 'Chegar ao império bilionário no Normal ou no Desafiador', ok: () => estado.metas.zerou && dif().ordem >= 1 },
  { id: 'imperio_desafiador', icone: '🌋', nome: 'Forjado no fogo', desc: 'Chegar ao império bilionário no Desafiador', ok: () => estado.metas.zerou && estado.dificuldade === 'desafiador' },
  { id: 'leao_em_dia', icone: '🦁', nome: 'Em dia com o Leão', desc: 'Pagar US$ 50.000 em impostos sem nenhum atraso', ok: () => (estado.impostos.pagos || 0) >= 50000 && !estado.impostos.divida && !st().adiouImposto },
  { id: 'ano', icone: '📅', nome: 'Primeiro aniversário', desc: 'Completar 12 meses de operação', ok: () => estado.negocio.historico.length >= 12 },
  { id: 'milhao', icone: '💎', nome: 'Primeiro milhão', desc: 'Patrimônio de US$ 1 milhão', ok: () => patrimonio() >= 1e6 },
  { id: 'cidade1', icone: '🏘️', nome: 'Pé na estrada', desc: 'Abrir uma unidade em outra cidade', ok: () => unidadesRegionais() >= 1 },
  { id: 'franquia10', icone: '🤝', nome: 'Marca que vende', desc: 'Ter 10 franquias', ok: () => estado.imperio && estado.imperio.franquias >= 10 },
  { id: 'pais1', icone: '✈️', nome: 'Passaporte carimbado', desc: 'Abrir uma unidade no exterior', ok: () => unidadesNaCamada('exterior') >= 1 },
  { id: 'milhao100', icone: '🏦', nome: 'Cem milhões', desc: 'Patrimônio de US$ 100 milhões', ok: () => patrimonio() >= 1e8 },
  { id: 'investidor', icone: '📈', nome: 'Dinheiro trabalhando', desc: 'Ter US$ 1 milhão investido', ok: () => valorInvestimentos() >= 1e6 },
];
