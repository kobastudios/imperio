// =============================================================
//  DADOS DE MARKETING — campanhas temporárias e melhorias fixas
// =============================================================
//  canal: 'rua' funciona melhor em negócio presencial,
//         'digital' em negócio que vende/atende à distância.
//  procura: aumento da procura enquanto a campanha estiver no ar
//  repDia: reputação ganha por dia de campanha; repInicio: no lançamento
//  desconto: reduz o preço cobrado enquanto durar
const CAMPANHAS = [
  { id: 'panfletos', icone: '📰', nome: 'Panfletagem no bairro', canal: 'rua', custo: 150, dias: 7, procura: 0.22,
    desc: 'Barato e rápido. Funciona bem para quem depende de clientes da vizinhança.' },
  { id: 'redes', icone: '📱', nome: 'Posts patrocinados nas redes', canal: 'digital', custo: 300, dias: 14, procura: 0.25, repDia: 0.05,
    desc: 'Alcance constante por duas semanas e um pouco de reputação.' },
  { id: 'busca', icone: '🔎', nome: 'Anúncios em buscadores', canal: 'digital', custo: 500, dias: 14, procura: 0.35,
    desc: 'Aparece para quem já está procurando o seu serviço. Ótimo para negócios online.' },
  { id: 'influencer', icone: '🤳', nome: 'Parceria com influenciador local', canal: 'neutro', custo: 900, dias: 10, procura: 0.5, repInicio: 3,
    desc: 'Caro, mas dá um salto de procura e de reputação. Cuidado para não faltar capacidade!' },
  { id: 'promo', icone: '🏷️', nome: 'Promoção relâmpago (−20%)', canal: 'neutro', custo: 0, dias: 7, procura: 0.5, desconto: 0.2, repDia: 0.08,
    desc: 'Não custa nada para lançar, mas você cobra 20% menos de cada cliente durante a semana.' },
];

// Compradas uma vez, valem para sempre
const MELHORIAS_MKT = [
  { id: 'letreiro', icone: '🪧', nome: 'Letreiro na fachada', canal: 'rua', custo: 600, procura: 0.08,
    desc: 'Quem passa na rua finalmente descobre que você existe. Aparece na sala!' },
  { id: 'site', icone: '🌐', nome: 'Site profissional', canal: 'digital', custo: 800, procura: 0.1,
    desc: 'Passa confiança e traz clientes que pesquisam antes de comprar.' },
  { id: 'fidelidade', icone: '💳', nome: 'Programa de fidelidade', canal: 'neutro', custo: 500, procura: 0.05,
    desc: 'Clientes voltam mais e reclamam menos: a reputação cai pela metade quando alguém fica sem atendimento.' },
];

const MKT_CONFIG = {
  tetoCampanhas: 1.0,     // somadas, as campanhas aumentam a procura em no máximo +100%
  cansaco: 21,            // repetir a mesma campanha antes de X dias rende menos...
  fatorCansaco: 0.6,      // ...só 60% do efeito
  afinidade: {            // multiplicador do efeito por canal
    presencial: { rua: 1, digital: 0.8, neutro: 1 },
    distancia:  { rua: 0.4, digital: 1.25, neutro: 1 },
  },
};
