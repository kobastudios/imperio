// =============================================================
//  TRAÇOS DE RAMO (v1.56) — cada ramo tem um jeito próprio de funcionar
// =============================================================
//  procura: multiplicador da procura do dia
//  horario: sorteia a hora de chegada de cada cliente (0 a 1 do dia)
//  rep:     multiplicador do ganho de reputação por clientes atendidos
const diaSemana = () => (estado.dia - 1) % 7;   // 0 = segunda ... 5 = sábado, 6 = domingo (fechado)

const JEITO_RAMO = {
  cafeteria: {
    icone: '🌅', nome: 'Pico da manhã',
    desc: 'A procura é 8% maior, e a maioria dos clientes chega na primeira metade do dia.',
    procura: () => 1.08,
    horario: () => 0.04 + Math.pow(Math.random(), 1.8) * 0.9,
  },
  petshop: {
    icone: '🐾', nome: 'Clientes fiéis',
    desc: 'Dono de pet volta e indica: a reputação sobe 25% mais rápido com clientes bem atendidos.',
    rep: 1.25,
  },
  estetica: {
    icone: '💅', nome: 'Agenda de sábado',
    desc: 'Sábado tem 60% mais procura. De segunda a sexta, a procura é 10% menor.',
    procura: () => diaSemana() === 5 ? 1.6 : 0.9,
  },
  marmitas: {
    icone: '🍱', nome: 'Hora do almoço',
    desc: 'A procura é 6% maior, e os pedidos se concentram perto do meio-dia.',
    procura: () => 1.06,
    horario: () => Math.max(0.04, Math.min(0.94, 0.4 + (Math.random() + Math.random() + Math.random() - 1.5) * 0.28)),
  },
  academia: {
    icone: '🏋️', nome: 'Mensalidades',
    desc: 'Aparecem 10% menos clientes avulsos, mas no fechamento do mês entram mensalidades: mais 20% do que os alunos pagaram no mês.',
    procura: () => 0.9,
    mensalidade: 0.2,
  },
  lavanderia: {
    icone: '🌧️', nome: 'Dia de chuva',
    desc: 'Em dia de chuva ninguém seca roupa em casa: a procura sobe 35%. E o temporal, que espanta o cliente das outras lojas, aqui enche a casa.',
    procura: () => choveHoje() ? 1.35 : 1,
    rotuloDia: () => choveHoje() ? '🌧️ chuva: procura +35%' : '',
  },
  assistencia: {
    icone: '🔧', nome: 'Conserto demora',
    desc: 'Cada conserto paga 25% mais, mas o dinheiro só entra no dia seguinte, quando o cliente busca o aparelho.',
    ticket: 1.25, adiado: true,
    rotuloDia: () => estado.negocio && estado.negocio.aReceber ? `🔧 a receber amanhã: ${fmt(estado.negocio.aReceber)}` : '',
  },
  software: {
    icone: '📑', nome: 'Contrato grande',
    desc: 'De vez em quando (cerca de 1 cliente em 30) uma empresa fecha um contrato grande, que paga 4 vezes o normal.',
    sorte: () => Math.random() < 1 / 30 ? 4 : 1,
  },
  marketing: {
    icone: '🚀', nome: 'Campanha viral',
    desc: 'Agência famosa atrai cliente sozinha: com reputação acima de 60, a procura sobe até 20%, crescendo junto com a reputação.',
    procura: () => 1 + Math.max(0, Math.min(0.2, (estado.reputacao - 60) / 40 * 0.2)),
  },
  ecommerce: {
    icone: '🛍️', nome: 'Datas promocionais',
    desc: 'Black Friday, Natal, Dia das Mães, Dia das Crianças e outras datas do calendário dão o dobro do aumento de procura na loja online.',
    procura: () => modsDo('procura').filter(m => DATAS_PROMO.includes(m.id) && m.valor > 0).reduce((p, m) => p * (1 + m.valor), 1),
  },
  educacao: {
    icone: '🎒', nome: 'Matrículas',
    desc: 'Nos 5 primeiros dias de cada mês, a procura sobe 50%. No resto do mês, fica 10% menor.',
    procura: () => diaDoMes() <= 5 ? 1.5 : 0.9,
    rotuloDia: () => diaDoMes() <= 5 ? '🎒 matrículas: procura +50%' : '',
  },
  consultoria: {
    icone: '🤝', nome: 'Indicação',
    desc: 'Cliente satisfeito indica: cerca de 1 em cada 8 traz outro cliente no mesmo dia, se der tempo e houver capacidade para atender.',
    indicacao: 1 / 8,
    rotuloDia: () => diaAtual && diaAtual.indicacoes ? `🤝 ${pl(diaAtual.indicacoes, 'indicação', 'indicações')} hoje` : '',
  },
  estudio: {
    icone: '🌙', nome: 'Gravação à noite',
    desc: 'A maioria dos clientes chega no fim do dia, e quem grava depois das 16h paga 30% a mais pela sessão noturna.',
    horario: () => 0.04 + (1 - Math.pow(Math.random(), 1.8)) * 0.9,
    ticket: () => estado.negocio && estado.negocio.progressoDia >= 0.8 ? 1.3 : 1,
  },
  solar: {
    icone: '☀️', nome: 'Venda grande',
    desc: 'Aparecem 30% menos clientes, mas cada venda é um projeto maior, que paga 1,6 vez o normal (e usa 1,6 vez mais material). Os meses ficam mais irregulares.',
    procura: () => 0.7,
    ticket: 1.6, custo: 1.6,
  },
  coworking: {
    icone: '🗓️', nome: 'Plano mensal',
    desc: 'Assinantes pagam todo dia aberto uma diária fixa, igual a 1 cliente e meio, mesmo em dia fraco. A procura avulsa fica 5% menor.',
    procura: () => 0.95,
    assinantes: 1.5,
    rotuloDia: () => `🗓️ assinantes: +${fmt(Math.round(ticketAtual() * 1.5))}/dia`,
  },
};

const jeitoAtual = () => (estado && JEITO_RAMO[estado.segmento]) || null;
const multTraco = () => { const t = jeitoAtual(); return t && t.procura ? t.procura() : 1; };
const horarioCliente = () => { const t = jeitoAtual(); return t && t.horario ? t.horario() : 0.04 + Math.random() * 0.9; };
const multRepTraco = () => { const t = jeitoAtual(); return (t && t.rep) || 1; };
const htmlTraco = id => {
  const t = JEITO_RAMO[id];
  return t ? `<div class="aviso aviso-traco">${t.icone} <strong>Jeito do ramo: ${t.nome}.</strong> ${t.desc}</div>` : '';
};

// chuva do dia: sorteio fixo por dia (o mesmo valor em todas as telas), cerca de 1 dia em 6
const choveHoje = () => { const x = Math.sin(estado.dia * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x) < 0.17; };
const chuvaAjuda = () => !!estado && estado.segmento === 'lavanderia';
const rotuloDiaTraco = () => { const t = jeitoAtual(); return t && t.rotuloDia ? t.rotuloDia() : ''; };
// academia: mensalidades entram no fechamento do mês
function mensalidadesTraco(m) {
  const t = jeitoAtual();
  if (!t || !t.mensalidade || !m.receita) return 0;
  const v = Math.round(m.receita * t.mensalidade);
  estado.dinheiro += v; m.receita += v; m.mensalidades = v;
  registrar(`${t.icone} Mensalidades do mês: +${fmt(v)}.`);
  return v;
}
// v1.58: preço por cliente (assistência), contrato grande (software) e dinheiro que entra no dia seguinte
const multTicketTraco = () => { const t = jeitoAtual(); if (!t || !t.ticket) return 1; return typeof t.ticket === 'function' ? t.ticket() : t.ticket; };
const multCustoTraco = () => { const t = jeitoAtual(); return (t && t.custo) || 1; };
const sorteClienteTraco = () => { const t = jeitoAtual(); return t && t.sorte ? t.sorte() : 1; };
const pagamentoAdiado = () => { const t = jeitoAtual(); return !!(t && t.adiado); };
function receberAdiados() {   // no começo de cada dia, os clientes de ontem buscam os aparelhos
  const n = estado.negocio;
  if (!n || !n.aReceber) return;
  estado.dinheiro += n.aReceber;
  n.aReceber = 0;
  som('caixa');
}
// v1.59: datas do calendário que contam como promoção para o e-commerce
const DATAS_PROMO = ['blackfriday', 'natal', 'maes', 'criancas', 'carnaval', 'junina'];
// consultoria: cliente feliz pode indicar outro, que chega ainda hoje se couber na agenda
function indicacaoTraco(res) {
  const t = jeitoAtual(), n = estado.negocio, d = diaAtual;
  if (!t || !t.indicacao || !d || res.humor !== 'feliz' || Math.random() >= t.indicacao) return;
  if (n.progressoDia > 0.85 || d.atendidos + agenda.length >= Math.floor(capacidade().efetiva)) return;
  agenda.push(Math.min(0.94, n.progressoDia + 0.03 + Math.random() * 0.06));
  agenda.sort((a, b) => a - b);
  d.demanda++;
  d.indicacoes = (d.indicacoes || 0) + 1;
}
// v1.60: coworking recebe a diária dos assinantes em cada dia aberto
function planoMensalTraco(d) {
  const t = jeitoAtual();
  if (!t || !t.assinantes) return;
  const v = Math.round(ticketAtual() * t.assinantes);
  d.receita += v; d.assinantes = v;
  estado.dinheiro += v;
}
