// =============================================================
//  PORTE DA EMPRESA (v1.35) — empresa grande tem custo de grande
//  · Estrutura corporativa: sede, jurídico, TI e seguros crescem
//    com o tamanho das operações (unidades, grupo, filiais).
//  · Refeição da equipe de todas as unidades: a cafeteria ou a
//    marmitaria do grupo e uma cozinha própria barateiam.
//  · Eventos cobram proporcional ao lucro: R$ 400 não assusta
//    quem lucra milhões, então o conserto fica do tamanho da empresa.
//  · Eventos corporativos, só para quem já é grande.
// =============================================================

const PORTE = {
  inicio: 250000,     // abaixo disso de operações, nada muda (começo de jogo igual)
  taxa: 0.006,        // por mês, sobre o valor das operações acima do início
  refeicao: 0.3,      // parte da estrutura que é refeição da equipe
  baseEvento: 30000,  // lucro médio a partir do qual os eventos começam a pesar mais
  tetoEvento: 2000,
};

// lucro médio dos últimos 3 meses (só conta se for positivo)
function lucroMedio() {
  const h = (estado.negocio && estado.negocio.historico || []).slice(-3);
  return h.length ? Math.max(0, h.reduce((s, r) => s + (r.lucro || 0), 0) / h.length) : 0;
}
const escalaEventos = () => Math.min(PORTE.tetoEvento, Math.max(1, lucroMedio() / PORTE.baseEvento));
const E = v => Math.round(v * escalaEventos() / 10) * 10;

// valor das operações (tudo menos o dinheiro parado no caixa)
const valorOperacoes = () => Math.max(0, patrimonio() - estado.dinheiro);
const temCozinhaPropria = () => temMovel('cozinhaEquipe') || temMovel('mesaAlmoco');

function custosEstrutura() {
  const base = Math.max(0, valorOperacoes() - PORTE.inicio) * PORTE.taxa;
  if (base < 1) return { sede: 0, refeicao: 0, total: 0, economiaRef: 0 };
  const sede = base * (1 - PORTE.refeicao) * (ges() && ges().manutencao ? 0.8 : 1);
  const refCheia = base * PORTE.refeicao;
  const refeicao = refCheia * multGrupoCafe() * (temCozinhaPropria() ? 0.85 : 1);
  return { sede: Math.round(sede), refeicao: Math.round(refeicao), total: Math.round(sede) + Math.round(refeicao), economiaRef: Math.round(refCheia - refeicao) };
}

// chamado no fechamento do mês, depois do império
function fecharMesPorte(rel) {
  const c = custosEstrutura();
  // crise no setor: as unidades do império rendem menos enquanto durar
  const crise = modsDo('imperio').reduce((s, m) => s + m.valor, 0);
  if (crise && rel.imperio > 0) {
    const perda = Math.round(rel.imperio * Math.min(0.8, -crise));
    estado.dinheiro -= perda; rel.lucro -= perda; rel.imperio -= perda;
    (rel.detalheImperio = rel.detalheImperio || []).push({ icone: '📉', nome: 'Crise no setor (unidades rendendo menos)', valor: -perda });
  }
  if (!c.total) return;
  estado.dinheiro -= c.total; rel.lucro -= c.total;
  rel.estrutura = c.sede; rel.refeicao = c.refeicao; rel.economiaRef = c.economiaRef;
}

// equipe de apoio evita alguns eventos (manutenção cuida dos equipamentos, marketing da imagem)
const MITIGA = { cano: ['manutencao', 0.7], quebrou: ['manutencao', 0.7], apagao: ['manutencao', 0.5], ar_quebrou: ['manutencao', 0.7],
  concorrente: ['marketingEq', 0.6], avaliacao: ['marketingEq', 0.6], crise: ['marketingEq', 0.4], crise_setor: ['marketingEq', 0.4] };
function eventoEvitado(id) {
  const m = MITIGA[id];
  return !!(m && estado.gestao && ges()[m[0]] && Math.random() < m[1]);
}
const multProducaoLive = () => estado.gestao && ges().producaoLive ? 1 + GESTAO.producaoLive.live : 1;

// ---------- eventos de empresa grande ----------
const empresaGrande = () => lucroMedio() >= 300000;
EVENTOS.push(
  {
    id: 'crise_setor', icone: '📉', titulo: 'Crise no setor', peso: 1.5, repetirApos: 120,
    cond: () => empresaGrande() && !!estado.imperio && unidadesProprias() > 0 && !temMod('crise_setor'),
    texto: () => 'O seu setor entrou em crise no país inteiro. As unidades vão render bem menos nos próximos meses.',
    escolhas: () => [
      { rotulo: 'Segurar as pontas', dica: 'unidades do império rendem −45% por 60 dias',
        fazer: () => { addMod({ id: 'crise_setor', tipo: 'imperio', valor: -0.45, dias: 60, rotulo: 'Crise no setor', icone: '📉' }); return 'Vai ser um período difícil. Fique de olho no caixa.'; } },
      { rotulo: 'Campanha nacional para segurar as vendas', dica: `${fmt(E(4000))} · unidades rendem só −15% por 60 dias`, custo: E(4000),
        fazer: () => { pagar(E(4000)); addMod({ id: 'crise_setor', tipo: 'imperio', valor: -0.15, dias: 60, rotulo: 'Crise no setor (com campanha)', icone: '📉' }); return 'A campanha segurou boa parte das vendas.'; } },
    ],
  },
  {
    id: 'processo', icone: '⚖️', titulo: 'Processo coletivo', peso: 1, repetirApos: 150,
    cond: () => empresaGrande(),
    texto: () => 'Um grupo de clientes entrou com um processo coletivo contra a empresa por um defeito num lote antigo.',
    escolhas: () => [
      { rotulo: 'Fazer um acordo rápido', dica: `${fmt(E(3000))} · sem barulho`, custo: E(3000),
        fazer: () => { pagar(E(3000)); return 'Acordo fechado. O caso nem chegou aos jornais.'; } },
      { rotulo: 'Brigar na Justiça', dica: `${fmt(E(800))} de advogados · 50% de chance de perder ${fmt(E(7000))} e −5 ⭐`, custo: E(800),
        fazer: () => {
          pagar(E(800));
          if (Math.random() < 0.5) return 'Você ganhou o processo! Só pagou os advogados.';
          pagar(E(7000)); mudarRep(-5); return `Perdeu o processo: ${fmt(E(7000))} de indenização e a notícia correu.`;
        } },
    ],
  },
  {
    id: 'ciberataque', icone: '💻', titulo: 'Ataque hacker', peso: 1, repetirApos: 120,
    cond: () => empresaGrande(),
    texto: () => 'Hackers invadiram o sistema e travaram as vendas online e os dados das unidades. Pedem resgate.',
    escolhas: () => [
      { rotulo: 'Contratar especialistas para recuperar tudo', dica: `${fmt(E(2500))} · volta em 2 dias`, custo: E(2500),
        fazer: () => { pagar(E(2500)); addMod({ id: 'ciberataque', tipo: 'procura', valor: -0.3, dias: 2, rotulo: 'Sistema fora do ar', icone: '💻' }); return 'Sistema restaurado e protegido.'; } },
      { rotulo: 'Esperar a TI resolver sozinha', dica: 'procura −40% por 10 dias · −3 ⭐',
        fazer: () => { mudarRep(-3); addMod({ id: 'ciberataque', tipo: 'procura', valor: -0.4, dias: 10, rotulo: 'Sistema fora do ar', icone: '💻' }); return 'Foram dias de caos até tudo voltar.'; } },
    ],
  },
);

// ---------- mercado saturado (v1.36.3) ----------
// Acima de R$ 100 milhões de patrimônio, cada real a mais rende menos: o império, o grupo, as franquias e
// os investimentos passam a render uma fração do normal (raiz quadrada: 1 bi → 32%, 10 bi → 10%).
// Sem isso o patrimônio crescia uns 3% ao mês sobre o total, para sempre, e quem jogava mais disparava.
const SATURACAO = { inicio: 1e8, expoente: 0.5 };
let freioMes = 1;   // calculado uma vez no começo do fechamento do mês
function freioMercado() {
  const p = patrimonio();
  return p <= SATURACAO.inicio ? 1 : Math.pow(SATURACAO.inicio / p, SATURACAO.expoente);
}
// chamado depois do império e do grupo: corta a parte positiva do que eles renderam no mês
function fecharMesSaturacao(rel) {
  if (freioMes >= 1 || !(rel.imperio > 0)) return;
  const perda = Math.round(rel.imperio * (1 - freioMes));
  estado.dinheiro -= perda; rel.lucro -= perda; rel.imperio -= perda;
  (rel.detalheImperio = rel.detalheImperio || []).push({ icone: '🧭', nome: `Mercado saturado (império e grupo rendem ${Math.round(freioMes * 100)}%)`, valor: -perda });
}

// ---------- complexidade de gestão (v1.77) ----------
// Quanto maior o faturamento total do mês (loja, filiais, franquias, unidades), mais custa coordenar tudo:
// gerentes regionais, auditoria, sistemas, viagens, retrabalho. Até US$ 60 mil/mês não existe; depois cresce
// devagar (5% a cada vez que o faturamento dobra) até 22%. O Diretor(a) de operações corta 35%.
// Sem isso, a partir do meio do jogo o lucro crescia ~10% ao mês sem esforço (medido com o robô).
const COMPLEXIDADE = { inicio: 60000, passo: 0.05, teto: 0.22, diretor: 0.35 };
function taxaComplexidade(fat) {
  if (!(fat > COMPLEXIDADE.inicio)) return 0;
  const t = Math.min(COMPLEXIDADE.teto, COMPLEXIDADE.passo * Math.log2(fat / COMPLEXIDADE.inicio));
  return t * (estado.gestao && ges().diretor ? 1 - COMPLEXIDADE.diretor : 1);
}
const faturamentoParaComplexidade = rel => {
  const fil = rel.receitaFiliais != null ? rel.receitaFiliais : (estado.filiais || []).reduce((s, f) => s + (f.historico && f.historico[0] && f.historico[0].mes === rel.mes ? f.historico[0].receita : 0), 0);
  return Math.max(0, (rel.receita || 0) + fil + Math.max(0, rel.imperio || 0));
};
function fecharMesComplexidade(rel) {
  const fat = faturamentoParaComplexidade(rel), taxa = taxaComplexidade(fat), custo = Math.round(fat * taxa);
  if (custo < 1) return;
  estado.dinheiro -= custo; rel.lucro -= custo;
  rel.complexidade = custo; rel.taxaComplexidade = taxa;
}
