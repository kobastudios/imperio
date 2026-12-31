// =============================================================
//  METAS DE LONGO PRAZO — níveis de empresário e conquistas
// =============================================================
//  Cada requisito: { texto, atual(), alvo, fmt? }  → cumprido quando atual() >= alvo
//  Os ajudantes (patrimonio, faturamentoGrupo, st...) ficam em metas.js

// Escada sem fim: 50 níveis até o primeiro bilhão (10 títulos de 5 graus,
// patrimônio ~27% maior a cada nível) e depois níveis infinitos.
// Depois do começo: US$ 26 mil no 10, US$ 750 mil no 20, US$ 1 bilhão no 50.
// Alguns níveis também pedem tamanho de império (filiais, regiões, franquias).
const TITULOS = [
  ['Microempreendedor(a)', '🌱'], ['Pequeno(a) empresário(a)', '🏪'], ['Empresário(a) de sucesso', '💼'],
  ['Magnata da cidade', '🎩'], ['Potência regional', '🗺️'], ['Líder nacional', '🏛️'], ['Gigante do mercado', '🦁'],
  ['Conglomerado internacional', '🌎'], ['Lenda dos negócios', '🌟'], ['Império bilionário', '👑'],
];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V'];
// valores grandes por extenso: "US$ 12,5 milhões", "US$ 1 bilhão"
const moedaCurta = v => {
  const grande = (div, sing, plur) => { const x = Math.round(v / div * 10) / 10; return `US$ ${x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${x >= 2 ? plur : sing}`; };
  return v >= 1e12 ? grande(1e12, 'trilhão', 'trilhões') : v >= 1e9 ? grande(1e9, 'bilhão', 'bilhões') : v >= 1e6 ? grande(1e6, 'milhão', 'milhões') : `US$ ${Math.round(v).toLocaleString('pt-BR')}`;
};
// começo rápido: os primeiros níveis pedem ações (abrir, atender, contratar) e
// valores pequenos, para o jogador subir vários níveis na primeira hora
// v2.45: os níveis 2 a 5 cabem numa primeira partida (~15 min); antes o nível 2 levava 18 min e a partida média dura 17
const PATRIMONIO_INICIO = { 2: 0, 3: 0, 4: 0, 5: 5000, 6: 9000, 7: 14500, 8: 17500, 9: 21000, 10: 26000, 11: 45000, 12: 70000, 13: 110000 };
const patrimonioNivel = n => n < 2 ? 0 : n in PATRIMONIO_INICIO ? PATRIMONIO_INICIO[n] : n === 50 ? 1e9 : Math.round(10000 * Math.pow(1e5, (n - 2) / 48) / 1000) * 1000;

// requisitos extras de alguns níveis (além do patrimônio)
const unidadesNaCamada = id => estado.imperio ? unidadesCamada(defCamada(id)) : 0;
const fat = (texto, alvo) => ({ texto, atual: () => faturamentoRecorde(), alvo, dinheiro: true });
const rep = alvo => ({ texto: `Reputação ${alvo}`, atual: () => estado.reputacao, alvo });
const filiais = alvo => ({ texto: `Ter ${alvo} filia${alvo > 1 ? 'is' : 'l'} na cidade`, atual: () => estado.filiais.length, alvo });
const camada = (id, alvo, nome) => ({ texto: `${pl(alvo, 'unidade')} em ${nome}`, atual: () => unidadesNaCamada(id), alvo });
const franquias = alvo => ({ texto: `${alvo} franquias vendidas`, atual: () => estado.imperio ? estado.imperio.franquias : 0, alvo });
// v1.78: ramos de pouca procura e ticket alto (energia solar, software, consultoria) atendem poucos clientes por mês;
// a meta de clientes encolhe junto com a procura do ramo (fator mínimo 10%), em números redondos
const fatorClientesRamo = () => { const o = typeof OPERACAO !== 'undefined' && estado && estado.segmento ? OPERACAO[estado.segmento] : null; return o ? Math.max(0.1, Math.min(1, o.demanda / 8)) : 1; };
const alvoClientes = base => base <= 1 ? 1 : Math.max(5, Math.round(base * fatorClientesRamo() / 5) * 5);
const clientes = base => ({ get texto() { const alvo = alvoClientes(base); return alvo === 1 ? 'Atender o primeiro cliente' : `Atender ${alvo.toLocaleString('pt-BR')} clientes`; }, atual: () => estado.negocio.totalClientes, get alvo() { return alvoClientes(base); } });
const campanhas = alvo => ({ texto: alvo === 1 ? 'Lançar uma campanha de marketing' : `Lançar ${alvo} campanhas de marketing`, atual: () => st().campanhas || 0, alvo, acao: 'campanha' });
const equipeMin = alvo => ({ texto: `Ter ${alvo} pessoas na equipe`, atual: () => equipe().length, alvo });
const talento = alvo => ({ texto: `Ter um funcionário ${alvo} estrelas`, atual: () => Math.max(0, ...equipe().map(f => f.hab)), alvo });
const meses = alvo => ({ texto: alvo % 12 === 0 ? `Completar ${alvo / 12 === 1 ? '1 ano' : `${alvo / 12} anos`} de operação` : `Completar ${alvo} meses de operação`, atual: () => estado.negocio.historico.length, alvo });
const investido = alvo => ({ texto: `Ter ${moedaCurta(alvo)} investidos`, atual: () => estado.imperio ? valorInvestimentos() : 0, alvo, dinheiro: true, acao: 'investir' });
const padrao = alvo => ({ texto: `Padrão da marca: ${FRANQUIA.manual[alvo - 1].nome}`, atual: () => estado.imperio ? estado.imperio.manual : 0, alvo, acao: 'manual' });
const lugares = (id, alvo, nome) => ({ texto: alvo === 1 ? `Abrir a primeira unidade em ${nome}` : `Estar em ${alvo} ${nome} diferentes`, atual: () => estado.imperio ? regioesComUnidade(defCamada(id)) : 0, alvo });
const colecao = alvo => ({ texto: `Desbloquear ${alvo} conquistas`, atual: () => estado.metas.conquistas.length, alvo });
// todo nível pede algo além do patrimônio: o jogador precisa fazer a empresa crescer de verdade
const EXTRAS = {
  1: [{ texto: 'Inaugurar o negócio', atual: () => estado.negocio.aberto ? 1 : 0, alvo: 1 }, clientes(1)],
  2: [clientes(20)],
  3: [{ texto: 'Ter pelo menos 1 funcionário', atual: () => equipe().length, alvo: 1 }, clientes(60)],   // v2.25: antes pedia fechar o mês, e o jogador ficava do dia 20 ao 47 sem subir
  4: [clientes(120), rep(10)],
  5: [{ texto: 'Fechar o primeiro mês', atual: () => estado.negocio.historico.length, alvo: 1 }, rep(15)],
  6: [campanhas(1), fat('Faturar US$ 6.500 num mês', 6500)],
  7: [equipeMin(3)],
  8: [fat('Faturar US$ 11.000 num mês (somando filiais)', 11000), rep(40)],   // v2.67: 15 mil e reputação 50 foram para o nível 9 (antes o 8 demorava e o 9 e o 10 vinham juntos)
  9: [clientes(1000), fat('Faturar US$ 15.000 num mês (somando filiais)', 15000), rep(50)],
  10: [filiais(1)],
  11: [campanhas(3)],
  12: [{ texto: 'Mudar para a Loja de rua', atual: () => PONTOS.indexOf(pontoAtual()), alvo: 1 }],
  13: [meses(6)],
  14: [filiais(2), rep(70)],
  15: [talento(3)],
  16: [filiais(3)],
  17: [{ texto: 'Matriz no Ponto comercial amplo', atual: () => PONTOS.indexOf(pontoAtual()), alvo: 2 }],
  18: [investido(20000)],
  19: [fat('Faturar US$ 40.000 num mês (somando filiais)', 40000)],
  20: [filiais(4), rep(85)],
  21: [meses(12)],
  22: [camada('interior', 1, 'cidades vizinhas')],
  23: [franquias(3)],
  24: [camada('interior', 5, 'cidades vizinhas')],
  25: [lugares('interior', 3, 'cidades vizinhas')],
  26: [camada('capital', 1, 'capitais')],
  27: [investido(200000)],
  28: [franquias(5)],
  29: [padrao(1)],
  30: [camada('capital', 6, 'capitais')],
  31: [colecao(15)],
  32: [camada('metropole', 1, 'metrópoles')],
  33: [investido(1e6)],
  34: [franquias(20)],
  35: [meses(24)],
  36: [camada('exterior', 1, 'outro país')],
  37: [padrao(2)],
  38: [camada('metropole', 8, 'metrópoles')],
  39: [franquias(30)],
  40: [camada('exterior', 6, 'outros países')],
  41: [lugares('exterior', 3, 'países')],
  42: [camada('global', 1, 'centros globais')],
  43: [padrao(3)],
  44: [investido(1e7)],
  45: [franquias(50), rep(90)],
  46: [meses(36)],
  47: [lugares('global', 2, 'centros globais')],
  48: [camada('global', 6, 'centros globais')],
  49: [padrao(4)],
  50: [meses(48)],
};
// prêmios: dinheiro em todo nível; vantagens e móveis em alguns
const VANTAGENS = {
  2: 'Móveis 10% mais baratos', 5: 'Candidatos melhores: ninguém de 1 estrela · libera os contratos com empresas', 8: 'Libera investir em renda fixa (🌎 Império)',
  10: '+5% de procura todo dia · libera o 🏆 Ranking e as invasões', 12: 'Libera investir em imóveis', 14: 'Custos fixos das filiais 10% menores',
  15: 'Libera o fundo de ações', 18: 'Libera franquias (ou antes, ao abrir a 1ª filial)', 20: 'Libera expandir para cidades vizinhas',
  24: 'Libera abrir em capitais', 25: 'Royalties das franquias +20%', 30: 'Libera as metrópoles',
  33: 'Lucro das unidades regionais +5%', 35: 'Libera abrir no exterior', 38: 'Renda fixa rende +0,2% ao mês',
  41: 'Libera os centros globais', 45: 'Unidades regionais 10% mais baratas', 50: 'Libera os mercados do mundo',
};
const MOVEIS_NIVEL = { 5: 'notaEmoldurada', 10: 'placa', 15: 'estatua', 20: 'maqueteCidade', 25: 'mesaPresidente', 30: 'sinoBolsa', 35: 'globoDourado', 40: 'bustoFundador', 45: 'miniaturaJato', 50: 'coroa' };
const FALAS_NIVEL = {
  1: 'Primeiro cliente atendido! Agora você é oficialmente dono(a) do próprio negócio.',
  3: 'A freguesia cresceu e já tem alguém trabalhando com você. Isso já é uma empresa!',
  4: 'Os clientes já voltam e indicam a sua empresa. A reputação começou a aparecer!',
  5: 'Primeiro mês fechado! Você já sabe o que entra, o que sai e o que sobra.',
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

// Depois do 50 a escada não acaba: cada nível pede ~18% a mais de patrimônio
// e, de tempos em tempos, mais mercados do mundo e mais franquias.
const TITULOS_ALEM = [
  ['Multibilionário(a)', '💎'], ['Titã da economia', '🗿'], ['Lenda mundial', '🌠'],
  ['Ícone da história', '🏛️'], ['Dinastia dos negócios', '🦅'],
];
const romano = n => [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((s, [v, l]) => { while (n >= v) { s += l; n -= v; } return s; }, '');
const tresDigitos = v => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(v)) - 2)); return Math.round(v / p) * p; };
const patrimonioAlem = n => tresDigitos(1e9 * Math.pow(1.18, n - 50));
// depois do 50, cada nível pede uma coisa diferente, em rodízio (com teto, para
// nunca pedir mais do que o mapa permite)
function extrasAlem(n) {
  const k = n - 50;
  switch (n % 5) {
    case 1: return [investido(tresDigitos(patrimonioAlem(n) * 0.05))];
    case 2: return [lugares('mundo', Math.min(12, 1 + Math.floor(k / 5)), 'mercados do mundo')];
    case 3: return [meses(48 + k * 2)];
    case 4: return [franquias(Math.min(200, 50 + k * 3))];
    default: return [camada('mundo', Math.min(120, Math.ceil(k / 2) + 2), 'mercados do mundo'), rep(90)];
  }
}

function criarNivel(n) {
  if (n > 50) {
    const k = n - 51, t = TITULOS_ALEM[Math.min(TITULOS_ALEM.length - 1, Math.floor(k / 5))];
    const grau = k < TITULOS_ALEM.length * 5 ? k % 5 + 1 : k - (TITULOS_ALEM.length - 1) * 5 + 1;
    const alvo = patrimonioAlem(n), nome = `${t[0]} ${romano(grau)}`;
    return {
      nome, icone: t[1],
      req: [...extrasAlem(n), { texto: `Patrimônio de ${moedaCurta(alvo)}`, atual: () => patrimonio(), alvo, dinheiro: true }],
      fala: FALAS_NIVEL[n] || `${nome}! A escada não tem fim, e a sua empresa continua subindo.`,
      premio: { dinheiro: tresDigitos(alvo * 0.01), vantagem: VANTAGENS[n] },
    };
  }
  const [titulo, icone] = TITULOS[Math.ceil(n / 5) - 1];
  const alvo = patrimonioNivel(n);
  const req = [...(EXTRAS[n] || [])];
  if (alvo) req.push({ texto: `Patrimônio de ${moedaCurta(alvo)}`, atual: () => patrimonio(), alvo, dinheiro: true });
  return {
    nome: n === 50 ? 'Dono(a) de um império bilionário' : `${titulo} ${ROMANOS[(n - 1) % 5]}`,
    icone, req,
    fala: FALAS_NIVEL[n] || `Mais um degrau: ${titulo} ${ROMANOS[(n - 1) % 5]}. A empresa não para de crescer!`,
    premio: { dinheiro: n === 1 ? 500 : Math.round(Math.max(500, alvo * 0.01) / 100) * 100, vantagem: VANTAGENS[n], movel: MOVEIS_NIVEL[n] },
  };
}
const NIVEIS = [{ nome: 'Sonhador(a)', icone: '💭', req: [], fala: 'Todo império começou com alguém sonhando numa sala vazia.' }];
// a escada é criada sob demanda, sempre alguns degraus à frente do jogador
function estenderNiveis(ate) { while (NIVEIS.length <= ate) NIVEIS.push(criarNivel(NIVEIS.length)); }
estenderNiveis(60);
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
  { id: 'rival1', icone: '🥊', nome: 'Freguesia conquistada', desc: 'Vencer um rival da cidade', ok: () => !!estado.rivais && estado.rivais.vitorias >= 1 },
  { id: 'rival3', icone: '👑', nome: 'Dono da cidade', desc: 'Vencer os três rivais da cidade', ok: () => !!estado.rivais && estado.rivais.vitorias >= 3 },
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
  { id: 'mundo1', icone: '🛰️', nome: 'O mundo é o limite', desc: 'Abrir uma unidade nos mercados do mundo', ok: () => unidadesNaCamada('mundo') >= 1 },
  { id: 'bilhao10', icone: '🪐', nome: 'Dez bilhões', desc: 'Patrimônio de US$ 10 bilhões', ok: () => patrimonio() >= 1e10 },
];
