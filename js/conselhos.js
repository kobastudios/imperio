// =============================================================
//  v2.67 · CONVERSA COM O TIO ERNESTO: além de responder às mensagens
//  dele, agora dá para puxar assunto no celular. Ele olha os números
//  de verdade da loja, dá um conselho por vez e, uma vez por mês de
//  jogo, manda um agrado se tudo estiver indo bem. Ir mal não tira nada.
//  Carrega antes de game.js.
// =============================================================
const TIO = { diasAgrado: 30, minimo: 150, maxMensagens: 60 };
const tioConta = () => estado.tio = estado.tio && typeof estado.tio === 'object' ? estado.tio : {};
const valorAgrado = () => Math.round(Math.max(TIO.minimo, lucroDiarioEstimado()) / 10) * 10;
const semHtml = t => String(t).replace(/<[^>]*>/g, '');

// ---------- o que está pegando agora (o primeiro é o mais importante) ----------
function conselhosAgora() {
  if (!estado.segmento) return [{ id: 'ramo', texto: 'Primeiro escolhe o negócio. Abre o notebook e vê um que caiba no seu caixa e que tenha a sua cara.' }];
  const n = estado.negocio;
  if (!n.aberto) {
    const p = passoAbertura();
    return [{ id: 'abrir-' + (p ? p.id : 'nada'), texto: p ? `Uma coisa de cada vez. ${semHtml(p.texto)}` : 'Abre logo essas portas! O resto a gente melhora com a loja funcionando.' }];
  }
  const l = [], cap = capacidade(), proc = demandaEsperada(), p = previsaoCaixa(), m = n.mes, o = n.ontem || {}, time = equipe();
  const passaram = (m.clientes || 0) + (m.perdidos || 0), perdendo = o.perdidos > 0 || (passaram >= 10 && m.perdidos / passaram > 0.1);
  if (p.nivel !== 'ok') l.push({ id: 'caixa', urgente: true, texto: `Olha o caixa antes de tudo. ${fraseCaixa(p)} Segura as compras até isso melhorar.` });
  if (estado.energia < 30) l.push({ id: 'energia', urgente: true, texto: 'Você está no bagaço! Tira uma folga. Quem não descansa acaba fechando a loja por cansaço.' });
  if (perdendo && proc > cap.efetiva) {
    if (cap.parados) l.push({ id: 'operar', texto: `Tem ${pl(cap.parados, 'móvel', 'móveis')} de atendimento sem ninguém trabalhando e cliente indo embora. Contrata mais gente antes de comprar mais coisa.` });
    else if (cap.moveis <= cap.pessoas) l.push({ id: 'movel', texto: 'Tem gente para atender, mas falta lugar para trabalhar. Compra mais um móvel de atendimento na Reforma.' });
    else l.push({ id: 'contratar', texto: time.length ? 'Tem cliente indo embora sem ser atendido. Mais uma pessoa na equipe se paga rapidinho.' : 'Tem cliente indo embora porque você está sem ajuda. Contrata a primeira pessoa: olha os candidatos na Equipe.' });
  }
  const triste = time.slice().sort((a, b) => a.satisfacao - b.satisfacao)[0];
  if (triste && triste.satisfacao < 50) l.push({ id: 'humor', texto: `Repara em ${triste.nome}: a satisfação está em ${Math.round(triste.satisfacao)}%. Um bônus ou um canto de descanso custa menos do que perder gente boa.` });
  if (estado.sala.conservacao < 80) l.push({ id: 'sala', texto: `A sala está com ${Math.round(estado.sala.conservacao)}% de conservação. Termina os reparos: cliente repara em parede descascada, e isso pesa na reputação.` });
  if (proc < cap.efetiva * 0.9) l.push({ id: 'divulgar', texto: 'Sua loja aguenta mais clientes do que os que aparecem. Agora é hora de divulgar: faz uma campanha de marketing.' });
  if (ambiente() < 0.15) l.push({ id: 'decorar', texto: 'Põe umas plantas e uns quadros aí. Sala bonita traz cliente, e a equipe também trabalha melhor.' });
  if (time.length && !l.some(c => c.id === 'humor')) l.push({ id: 'treinar', texto: 'Enquanto a equipe atende, cuida do que só você pode fazer: treinar gente, divulgar e melhorar a sala. Dono não vive só no balcão.' });
  l.push({ id: 'metas', texto: 'Quando ficar na dúvida, olha as Metas: o próximo nível mostra bem para onde crescer.' });
  return l;
}
// urgente repete até resolver; o resto vai variando a cada pergunta
function conselhoDoTio() {
  const t = tioConta(), l = conselhosAgora();
  if (l[0].urgente) { t.ultimo = l[0].id; return l[0].texto; }
  const i = l.findIndex(c => c.id === t.ultimo), c = l[(i + 1) % l.length];
  t.ultimo = c.id;
  return c.texto;
}

// ---------- contar como a loja está ----------
function relatoDaLoja() {
  const m = estado.negocio.mes, h = estado.negocio.historico, ult = h[h.length - 1];
  if (m.clientes >= 5 || !ult) return m.clientes ? `Este mês já ${m.clientes === 1 ? 'foi' : 'foram'} ${pl(m.clientes, 'cliente')} e ${fmt(m.receita)} em vendas, tio!` : 'Abri faz pouco, tio. Ainda estou esperando o movimento.';
  return `O mês passado fechou com ${ult.lucro >= 0 ? 'lucro' : 'prejuízo'} de ${fmt(Math.abs(ult.lucro))}, tio.`;
}
function lojaVaiBem() {
  const n = estado.negocio, m = n.mes, h = n.historico[n.historico.length - 1], p = previsaoCaixa();
  const c = (m.clientes || 0) + (h ? h.clientes || 0 : 0), f = (m.perdidos || 0) + (h ? h.perdidos || 0 : 0);
  return c >= 10 && f / (c + f) <= 0.25 && p.nivel === 'ok' && p.mensal > 0;
}
const agradoLiberado = () => { const t = tioConta(); return t.agrado === undefined || estado.dia < t.agrado || estado.dia - t.agrado >= TIO.diasAgrado; };   // dia menor: jogo novo
function reacaoDoTio() {
  const t = tioConta(), n = estado.negocio;
  if ((n.totalClientes || 0) < 10) return 'Começo é assim mesmo. No meu primeiro mês eu contava os clientes nos dedos. Continua firme!';
  if (!lojaVaiBem()) return `Mês apertado acontece, eu já passei por vários. ${conselhosAgora()[0].texto}`;
  if (!agradoLiberado()) return 'Que orgulho! Continua assim e me conta de novo no mês que vem.';
  const v = valorAgrado();
  t.agrado = estado.dia;
  estado.dinheiro += v;
  registrar(`Tio Ernesto mandou um agrado de ${fmt(v)}.`);
  toast(`Agrado do Tio Ernesto: +${fmt(v)}`, '🎁');
  return `Isso é que é notícia boa! Mandei ${fmt(v)} para você, de presente. Não discute com seu tio.`;
}

const OIS_DO_TIO = [
  'Oi! Estava aqui no dominó falando de você. Falando bem, viu?',
  'Oi, oi! Sua tia mandou um beijo e perguntou se você está almoçando direito.',
  'Que bom que apareceu! Loja se cuida todo dia, mas família também.',
  'Oi! Estou consertando o rádio desde cedo. Sobraram três parafusos, então deve estar pronto.',
];

const ASSUNTOS = [
  { id: 'conselho', rotulo: 'Me dá um conselho, tio?', eu: () => 'Me dá um conselho, tio?', tio: conselhoDoTio },
  { id: 'loja', rotulo: 'Contar como a loja está', mostra: () => estado.negocio.aberto, eu: relatoDaLoja, tio: reacaoDoTio },
  { id: 'oi', rotulo: 'Só mandar um oi', eu: () => 'Oi, tio! Só passei para dar um oi.', tio: () => { const t = tioConta(); t.oi = ((t.oi || 0) + 1) % OIS_DO_TIO.length; return OIS_DO_TIO[t.oi]; } },
];
const assuntosDoTio = () => ASSUNTOS.filter(a => !a.mostra || a.mostra());
// guarda a pergunta e a resposta juntas (fechar o jogo no meio não perde a resposta nem o agrado)
function puxarAssunto(id) {
  const a = ASSUNTOS.find(x => x.id === id), eu = a.eu(), volta = a.tio();
  const m = { de: 'Você', minha: true, texto: eu, volta };
  estado.mensagens.push(m);
  if (estado.mensagens.length > TIO.maxMensagens) estado.mensagens.splice(0, estado.mensagens.length - TIO.maxMensagens);
  salvar();
  return m;
}
