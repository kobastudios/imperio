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
};

const jeitoAtual = () => (estado && JEITO_RAMO[estado.segmento]) || null;
const multTraco = () => { const t = jeitoAtual(); return t && t.procura ? t.procura() : 1; };
const horarioCliente = () => { const t = jeitoAtual(); return t && t.horario ? t.horario() : 0.04 + Math.random() * 0.9; };
const multRepTraco = () => { const t = jeitoAtual(); return (t && t.rep) || 1; };
const htmlTraco = id => {
  const t = JEITO_RAMO[id];
  return t ? `<div class="aviso aviso-traco">${t.icone} <strong>Jeito do ramo: ${t.nome}.</strong> ${t.desc}</div>` : '';
};
