// =============================================================
//  RIVAIS DA CIDADE (v1.71) — três concorrentes com nome,
//  personalidade, memória e placar. Cada um aparece numa fase do
//  jogo, faz uma jogada por mês e pode ser vencido.
// =============================================================

const RIVAIS_CONFIG = {
  impacto: 0.3,          // um rival com 100% da fatia tiraria 30% da sua procura
  frente: 0.55,          // fatia mínima para contar "mês à frente"
  mesesVencer: 3,        // 3 meses seguidos à frente: o rival fecha
  intervaloChegada: 20,  // dias mínimos entre a chegada de dois rivais (jogos antigos não recebem os 3 de uma vez)
  premio: { rep: 3, procura: 0.2, dias: 30 },
};

// cada jogada: provoca = tipo de resposta que o rival "gosta" de provocar (ele insiste quando você sempre responde assim)
// resposta: { rotulo, dica, tipo, custo?, forca (efeito na força do rival), fazer() → texto }
const RIVAIS = [
  {
    id: 'rui', icone: '💸', nome: 'Rui Barateiro', curto: 'Rui', apelido: 'O rei do preço baixo',
    dica: 'Ele perde para loja caprichada: conservação, decoração e bom atendimento contam em dobro contra ele.',
    fraqueza: 'qualidade', cresce: 2, inicial: 1.15,
    chega: () => estado.negocio.totalClientes >= 80,
    chegada: () => `O Rui Barateiro abriu um negócio igual ao seu a duas quadras daqui. Faixa gigante: "AQUI É MAIS BARATO". Ele passou na sua porta, sorriu e disse: "Boa sorte, vizinho!"`,
    derrota: 'Rui Barateiro baixou as portas. A faixa "AQUI É MAIS BARATO" virou "PASSA-SE O PONTO".',
    falas: ['Preço bom é preço baixo. O resto é enfeite!', 'Vi sua vitrine. Bonita. Cara, mas bonita.', 'Meus clientes nem lembram o seu nome.', 'Liquida tudo! Até a paciência do vizinho.'],
    jogadas: [
      { id: 'promo', titulo: 'Rui: 30% OFF em tudo!', provoca: 'preco',
        texto: () => 'O Rui colou um cartaz enorme: "30% OFF EM TUDO ESTA SEMANA". Já tem fila na porta dele.',
        respostas: () => [
          { rotulo: 'Cobrir a promoção', dica: 'Lança a Promoção relâmpago · força do Rui −3', tipo: 'preco', forca: -3,
            fazer: () => { lancarCampanha('promo', true); return 'Guerra de preços! Você segurou a freguesia, mas o Rui adora esse jogo.'; } },
          { rotulo: 'Caprichar no atendimento', dica: `${fmt(E(300))} · +1 reputação · força do Rui −6`, tipo: 'qualidade', custo: E(300), forca: -6,
            fazer: () => { mudarRep(1); return 'Quem entrou na sua loja saiu falando bem. Preço baixo não compra isso.'; } },
          { rotulo: 'Ignorar', dica: 'procura −15% por 7 dias · força do Rui +4', tipo: 'ignorar', forca: 4,
            fazer: () => { addMod({ id: 'rival_rui', tipo: 'procura', valor: -0.15, dias: 7, rotulo: 'Promoção do Rui', icone: '💸' }); return 'Parte da freguesia foi conferir a promoção do Rui.'; } },
        ] },
      { id: 'placa', titulo: 'Homem-placa na sua porta', provoca: 'mkt',
        texto: () => 'O Rui contratou um homem-placa para ficar bem na frente da sua porta: "O BARATO DE VERDADE É LOGO ALI →".',
        respostas: () => [
          { rotulo: 'Reclamar na prefeitura', dica: `${fmt(E(150))} · força do Rui −4`, tipo: 'formal', custo: E(150), forca: -4,
            fazer: () => 'A fiscalização mandou o homem-placa circular. O Rui ficou uma fera.' },
          { rotulo: 'Responder com panfletos', dica: `${fmt(E(250))} · procura +10% por 5 dias · força do Rui −3`, tipo: 'mkt', custo: E(250), forca: -3,
            fazer: () => { addMod({ id: 'rival_panfleto', tipo: 'procura', valor: 0.1, dias: 5, rotulo: 'Panfletos', icone: '📄' }); return 'Seus panfletos chegaram primeiro. Um a zero.'; } },
          { rotulo: 'Ignorar', dica: 'procura −10% por 5 dias · força do Rui +3', tipo: 'ignorar', forca: 3,
            fazer: () => { addMod({ id: 'rival_rui', tipo: 'procura', valor: -0.1, dias: 5, rotulo: 'Homem-placa do Rui', icone: '💸' }); return 'Tem gente seguindo a seta do homem-placa.'; } },
        ] },
      { id: 'copia', titulo: 'Rui copiou o seu carro-chefe', provoca: 'preco',
        texto: () => 'O Rui começou a vender uma cópia do seu serviço mais pedido, pela metade do preço.',
        respostas: () => [
          { rotulo: 'Baixar o preço também', dica: 'Lança a Promoção relâmpago · força do Rui −2', tipo: 'preco', forca: -2,
            fazer: () => { lancarCampanha('promo', true); return 'Agora os dois estão vendendo barato. O Rui está em casa.'; } },
          { rotulo: 'Lançar uma versão caprichada', dica: `${fmt(E(500))} · +2 reputação · força do Rui −7`, tipo: 'qualidade', custo: E(500), forca: -7,
            fazer: () => { mudarRep(2); return 'Lado a lado, a diferença ficou óbvia. A cópia do Rui virou piada no bairro.'; } },
          { rotulo: 'Ignorar', dica: 'procura −12% por 10 dias · força do Rui +3', tipo: 'ignorar', forca: 3,
            fazer: () => { addMod({ id: 'rival_rui', tipo: 'procura', valor: -0.12, dias: 10, rotulo: 'Cópia do Rui', icone: '💸' }); return 'Quem só olha o preço foi no Rui.'; } },
        ] },
    ],
  },
  {
    id: 'vitoria', icone: '✨', nome: 'Vitória Vitrine', curto: 'Vitória', apelido: 'A rainha do marketing',
    dica: 'Ela vive de modinha. Perde para quem tem clientes fiéis: reputação alta, equipe e o programa de fidelidade.',
    fraqueza: 'fidelidade', cresce: 3, inicial: 1.25,
    chega: () => estado.sala.ponto && estado.sala.ponto !== 'sala',
    chegada: () => 'Do outro lado da avenida inaugurou a loja da Vitória Vitrine: tapete vermelho, DJ e quarenta influencers postando ao mesmo tempo. Ela mandou flores para você com um cartão: "Que vença a melhor 💅".',
    derrota: 'A Vitória Vitrine fechou a loja e anunciou nas redes: "Novos projetos em breve ✨". A avenida é sua.',
    falas: ['Se não está no feed, não existe. 💅', 'Amei sua loja! Vou fazer igual, só que melhor.', 'Meu marketing tem mais seguidores que a sua cidade.', 'Hoje tem sorteio lá na loja. De novo.'],
    jogadas: [
      { id: 'influencer', titulo: 'Vitória levou o influencer', provoca: 'mkt',
        texto: () => 'O influencer mais seguido da cidade, que estava conversando com você, fechou contrato de exclusividade com a Vitória.',
        respostas: () => [
          { rotulo: 'Contratar outro criador', dica: `${fmt(E(600))} · procura +15% por 7 dias · força dela −3`, tipo: 'mkt', custo: E(600), forca: -3,
            fazer: () => { addMod({ id: 'rival_criador', tipo: 'procura', valor: 0.15, dias: 7, rotulo: 'Criador parceiro', icone: '📱' }); return 'Seu criador é menor, mas os seguidores dele compram. Bom negócio.'; } },
          { rotulo: 'Evento para clientes fiéis', dica: `${fmt(E(350))} · +2 reputação · força dela −6`, tipo: 'fidelidade', custo: E(350), forca: -6,
            fazer: () => { mudarRep(2); return 'Seus clientes de sempre se sentiram em casa e postaram por conta própria. De graça.'; } },
          { rotulo: 'Ignorar', dica: 'procura −15% por 7 dias · força dela +4', tipo: 'ignorar', forca: 4,
            fazer: () => { addMod({ id: 'rival_vitoria', tipo: 'procura', valor: -0.15, dias: 7, rotulo: 'Influencer da Vitória', icone: '✨' }); return 'Durante uma semana, só deu Vitória Vitrine no feed da cidade.'; } },
        ] },
      { id: 'sorteio', titulo: 'Sorteio na loja da Vitória', provoca: 'preco',
        texto: () => 'A Vitória está sorteando um celular novo para quem comprar na loja dela esta semana.',
        respostas: () => [
          { rotulo: 'Fazer uma promoção', dica: 'Lança a Promoção relâmpago · força dela −2', tipo: 'preco', forca: -2,
            fazer: () => { lancarCampanha('promo', true); return 'Promoção contra sorteio. Empate técnico.'; } },
          { rotulo: 'Cartão fidelidade em dobro', dica: `${fmt(E(200))} · procura +5% por 7 dias · força dela −5`, tipo: 'fidelidade', custo: E(200), forca: -5,
            fazer: () => { addMod({ id: 'rival_fiel', tipo: 'procura', valor: 0.05, dias: 7, rotulo: 'Fidelidade em dobro', icone: '💳' }); return 'Sorteio é sorte. Ponto em dobro é certeza. Seus clientes fizeram a conta.'; } },
          { rotulo: 'Ignorar', dica: 'procura −12% por 7 dias · força dela +3', tipo: 'ignorar', forca: 3,
            fazer: () => { addMod({ id: 'rival_vitoria', tipo: 'procura', valor: -0.12, dias: 7, rotulo: 'Sorteio da Vitória', icone: '✨' }); return 'Todo mundo quer o celular. Pelo menos por uma semana.'; } },
        ] },
      { id: 'copia', titulo: 'Vitória copiou a sua vitrine', provoca: 'qualidade',
        texto: () => 'Passando pela avenida, você viu: a vitrine da Vitória está igualzinha à sua. Até a planta no canto.',
        respostas: () => [
          { rotulo: 'Renovar a decoração', dica: `${fmt(E(500))} · conservação +5% · força dela −4`, tipo: 'qualidade', custo: E(500), forca: -4,
            fazer: () => { estado.sala.conservacao = Math.min(100, estado.sala.conservacao + 5); return 'Visual novo. Ela vai levar mais um mês para copiar.'; } },
          { rotulo: 'Postar o "antes e depois"', dica: 'Arriscado: pode ganhar ou perder reputação', tipo: 'mkt', forca: 0,
            fazer: ctx => {
              if (Math.random() < 0.5) { mudarRep(2); ctx.forcaExtra = -6; return 'O post viralizou: "a original é melhor". +2 de reputação, e a Vitória apagou a vitrine.'; }
              mudarRep(-1); ctx.forcaExtra = 2; return 'Pegou mal: acharam que foi briga de vizinha. −1 de reputação.';
            } },
          { rotulo: 'Ignorar', dica: 'força dela +2 · copiar é um elogio', tipo: 'ignorar', forca: 2,
            fazer: () => 'Você deixou para lá. Copiar é um elogio... mas ela ficou mais confiante.' },
        ] },
    ],
  },
  {
    id: 'tubarao', icone: '🦈', nome: 'Grupo Tubarão', curto: 'Tubarão', apelido: 'A corporação que engole tudo',
    dica: 'Só respeita quem é grande: filiais, unidades próprias e reputação alta.',
    fraqueza: 'tamanho', cresce: 3, inicial: 1.35,
    chega: () => !!(estado.expansao && estado.expansao.jaFilial),
    chegada: () => 'Um carro preto parou na frente da sua loja. Um executivo do Grupo Tubarão deixou um cartão: "Estamos chegando na cidade. Seria uma pena se a gente fosse concorrente."',
    derrota: 'O Grupo Tubarão anunciou que "saiu da cidade para focar em outras praças". Tradução: perdeu para você.',
    falas: ['Nada pessoal. São só negócios. 🦈', 'Temos uma proposta irrecusável. Todas são.', 'Sua empresa tem potencial. Para ser nossa.', 'Abrimos 12 lojas este mês. E você?'],
    jogadas: [
      { id: 'vizinho', titulo: 'Tubarão abriu ao lado da sua filial', provoca: 'preco',
        texto: () => { const f = (estado.filiais || [])[0], b = f && defBairro(f.id); return `O Grupo Tubarão abriu uma loja colada na sua filial${b ? ` do ${b.nome}` : ''}, com preço de inauguração.`; },
        respostas: () => [
          { rotulo: 'Reforçar a filial', dica: `${fmt(E(2000))} · força do Tubarão −6`, tipo: 'tamanho', custo: E(2000), forca: -6,
            fazer: () => 'Equipe reforçada e vitrine nova. O Tubarão encontrou um osso duro.' },
          { rotulo: 'Guerra de preço', dica: 'Lança a Promoção relâmpago · força do Tubarão −2', tipo: 'preco', forca: -2,
            fazer: () => { lancarCampanha('promo', true); return 'Guerra de preço contra uma corporação... eles aguentam mais tempo que você.'; } },
          { rotulo: 'Ignorar', dica: 'procura −15% por 10 dias · força do Tubarão +4', tipo: 'ignorar', forca: 4,
            fazer: () => { addMod({ id: 'rival_tubarao', tipo: 'procura', valor: -0.15, dias: 10, rotulo: 'Loja do Tubarão', icone: '🦈' }); return 'A loja nova do Tubarão está tirando movimento de você.'; } },
        ] },
      { id: 'gerente', titulo: 'Tubarão quer a sua equipe', provoca: 'dinheiro',
        texto: () => { const f = equipe().slice().sort((a, b) => b.hab - a.hab)[0]; return `O Grupo Tubarão ofereceu o dobro do salário para ${f ? f.nome : 'o gerente da sua filial'}.`; },
        respostas: () => [
          { rotulo: 'Cobrir a oferta', dica: `${fmt(E(1500))} · força do Tubarão −3`, tipo: 'dinheiro', custo: E(1500), forca: -3,
            fazer: () => 'Ficou caro, mas ficou. E o Tubarão ficou sem a peça que queria.' },
          { rotulo: 'Oferecer plano de carreira', dica: `${fmt(E(600))} · 65% de chance de dar certo`, tipo: 'qualidade', custo: E(600), forca: 0,
            fazer: ctx => {
              if (Math.random() < 0.65) { ctx.forcaExtra = -5; return 'Ficou! "Dinheiro eles têm. Futuro aqui é melhor", disse. Força do Tubarão −5.'; }
              ctx.forcaExtra = 2; addMod({ id: 'rival_equipe', tipo: 'procura', valor: -0.1, dias: 10, rotulo: 'Equipe desfalcada', icone: '🦈' });
              return 'Não deu: aceitou a oferta do Tubarão. A equipe vai ficar desfalcada por uns dias (procura −10%).';
            } },
          { rotulo: 'Deixar ir', dica: 'procura −10% por 15 dias · força do Tubarão +4', tipo: 'ignorar', forca: 4,
            fazer: () => { addMod({ id: 'rival_equipe', tipo: 'procura', valor: -0.1, dias: 15, rotulo: 'Equipe desfalcada', icone: '🦈' }); return 'Foi para o Tubarão. Até achar alguém do mesmo nível, o atendimento vai sentir.'; } },
        ] },
      { id: 'compra', titulo: 'Proposta do Tubarão', provoca: 'dinheiro',
        texto: () => `O Grupo Tubarão quer a ${estado.empresa.nome || 'sua empresa'}. Na mesa, um contrato de fornecimento exclusivo e um cheque de ${fmt(E(3000))}... se você topar vender só os produtos deles.`,
        respostas: () => [
          { rotulo: 'Recusar com elegância', dica: '+2 reputação · força do Tubarão −4', tipo: 'tamanho', forca: -4,
            fazer: () => { mudarRep(2); return 'A notícia correu: você não se vende. Os clientes gostaram de saber.'; } },
          { rotulo: 'Aceitar o cheque', dica: `+${fmt(E(3000))} · força do Tubarão +6`, tipo: 'dinheiro', forca: 6,
            fazer: () => { ganhar(E(3000)); return 'Dinheiro no caixa... mas o Tubarão ficou mais forte na cidade.'; } },
        ] },
    ],
  },
];

const defRival = id => RIVAIS.find(d => d.id === id);
const rvs = () => estado.rivais;
const rivaisAtivos = () => estado.rivais ? estado.rivais.lista.filter(r => !r.fechou) : [];

function garantirEstadoRivais() {
  const r = estado.rivais && typeof estado.rivais === 'object' ? estado.rivais : {};
  r.lista = Array.isArray(r.lista) ? r.lista.filter(x => x && defRival(x.id)) : [];
  r.lista.forEach(x => {
    x.forca = Number.isFinite(x.forca) ? x.forca : 30;
    x.meses = x.meses || 0; x.frente = x.frente || 0;
    x.mem = x.mem || {}; x.log = Array.isArray(x.log) ? x.log : []; x.hist = Array.isArray(x.hist) ? x.hist : [];
  });
  r.vitorias = r.vitorias || 0;
  r.ultimaChegada = Number.isFinite(r.ultimaChegada) ? r.ultimaChegada : -999;
  estado.rivais = r;
}

// ---------- placar ----------
// a sua força contra cada rival: reputação, loja caprichada e marketing, mais o ponto fraco dele
function minhaForca(d) {
  let f = estado.reputacao * 0.7 + notaLoja() * 20 + (multMarketing() - 1) * 60;
  if (d.fraqueza === 'qualidade') f += notaLoja() * 15;
  if (d.fraqueza === 'fidelidade') f += (temMelhoria('fidelidade') ? 10 : 0) + Math.min(10, equipe().length * 2) + Math.max(0, estado.reputacao - 60) * 0.3;
  if (d.fraqueza === 'tamanho') f += Math.min(25, unidadesProprias() * 3) + (typeof franquiasLiberadas === 'function' && estado.imperio ? Math.min(10, (estado.imperio.franquias || 0)) : 0);
  return Math.max(5, f);
}
const fatiaMinha = rv => { const m = minhaForca(defRival(rv.id)); return m / (m + Math.max(1, rv.forca)); };
const multRivais = () => !estado || !estado.rivais || !estado.segmento ? 1
  : rivaisAtivos().reduce((p, rv) => p * (1 - RIVAIS_CONFIG.impacto * (1 - fatiaMinha(rv))), 1);
const limitarForca = rv => { const m = minhaForca(defRival(rv.id)); rv.forca = Math.round(Math.max(5, Math.min(m * 1.8, rv.forca))); };

// ---------- fechamento do mês ----------
function fecharMesRivais(rel) {
  if (!estado.rivais) return;
  rivaisAtivos().forEach(rv => {
    const d = defRival(rv.id), fat = fatiaMinha(rv), pct = Math.round(fat * 100);
    rv.meses++;
    rv.hist = [...rv.hist, pct].slice(-12);
    if (fat >= RIVAIS_CONFIG.frente) { rv.frente++; rv.forca -= 3; }
    else { rv.frente = 0; rv.forca += d.cresce; }
    limitarForca(rv);
    if (rv.frente >= RIVAIS_CONFIG.mesesVencer) rv.vence = true;
    else rv.proxJogada = estado.dia + 3 + Math.floor(Math.random() * 15);
    registrar(`🥊 Placar com ${d.nome}: você ${pct}% × ${100 - pct}%${fat >= RIVAIS_CONFIG.frente ? ` · ${rv.frente}/${RIVAIS_CONFIG.mesesVencer} meses à frente` : ''}.`);
    rel.rivais = (rel.rivais || []).concat({ icone: d.icone, nome: d.nome, pct });
  });
}

// ---------- a cada dia (chamado pelos imprevistos) ----------
function rivaisDia() {
  if (!estado.rivais || !estado.segmento || !estado.negocio.aberto) return false;
  const r = rvs();
  const v = rivaisAtivos().find(rv => rv.vence);
  if (v) { mostrarVitoriaRival(v); return true; }
  if (estado.dia - r.ultimaChegada >= RIVAIS_CONFIG.intervaloChegada) {
    const d = RIVAIS.find(x => !r.lista.some(y => y.id === x.id) && x.chega());
    if (d) { chegadaRival(d); return true; }
  }
  const j = rivaisAtivos().find(rv => rv.proxJogada && estado.dia >= rv.proxJogada);
  if (j) { j.proxJogada = 0; mostrarJogada(j); return true; }
  return false;
}

function chegadaRival(d) {
  const r = rvs();
  const rv = { id: d.id, desde: estado.dia, forca: 0, meses: 0, frente: 0, mem: {}, log: [], hist: [] };
  rv.forca = minhaForca(d) * d.inicial;
  limitarForca(rv);
  r.lista.push(rv);
  r.ultimaChegada = estado.dia;
  rv.proxJogada = estado.dia + 10 + Math.floor(Math.random() * 10);
  mostrarEvento({
    id: 'rival_chegou_' + d.id, icone: d.icone, selo: 'Novo rival', titulo: `${d.nome}: ${d.apelido.toLowerCase()}`,
    // v2.67: diz na hora o que muda para a loja, com o número de verdade
    texto: () => `${d.chegada()} Enquanto durar a disputa, parte dos clientes vai para a concorrência: hoje, cerca de ${Math.max(1, Math.round(RIVAIS_CONFIG.impacto * (1 - fatiaMinha(rv)) * 100))}% da sua procura.`,
    escolhas: () => [{ rotulo: 'Aceito o desafio 🥊', dica: `Veja o placar em 🥊 Rivais. ${d.dica}`,
      fazer: () => { render(); return `${d.curto} vai disputar a sua freguesia. Fique 3 meses seguidos com ${Math.round(RIVAIS_CONFIG.frente * 100)}% ou mais da cidade e ${d.curto === 'Tubarão' ? 'o Tubarão vai embora' : `${d.curto} fecha as portas`}.`; } }],
  });
}

function mostrarJogada(rv) {
  const d = defRival(rv.id);
  // o rival insiste no que funciona: jogadas que provocam o tipo de resposta que você mais usa pesam mais
  const ops = d.jogadas.filter(j => j.id !== rv.ultima);
  const peso = j => 1 + (rv.mem[j.provoca] || 0) * 0.7;
  let x = Math.random() * ops.reduce((s, j) => s + peso(j), 0), jog = ops[0];
  for (const j of ops) { x -= peso(j); if (x <= 0) { jog = j; break; } }
  rv.ultima = jog.id;
  const ctx = {};
  const respostas = jog.respostas();
  mostrarEvento({
    id: `rival_${d.id}_${jog.id}`, icone: d.icone, selo: `Rival · ${d.nome}`, titulo: jog.titulo,
    texto: jog.texto,
    escolhas: () => respostas.map(c => Object.assign({}, c, {
      fazer: () => {
        if (c.custo) pagar(c.custo);
        const texto = c.fazer(ctx);
        const delta = (c.forca || 0) + (ctx.forcaExtra || 0);
        rv.forca += delta; limitarForca(rv);
        rv.mem[c.tipo] = (rv.mem[c.tipo] || 0) + 1;
        rv.log = [...rv.log, { dia: estado.dia, j: jog.titulo, r: c.rotulo, f: delta }].slice(-6);
        const insiste = jog.provoca === c.tipo && rv.mem[c.tipo] >= 3 ? ` ${d.curto} percebeu que você sempre responde assim...` : '';
        return `${texto}${insiste}`;
      },
    })),
  });
}

function mostrarVitoriaRival(rv) {
  const d = defRival(rv.id), r = rvs(), p = RIVAIS_CONFIG.premio;
  rv.vence = false; rv.fechou = estado.dia;
  r.vitorias++;
  mudarRep(p.rep);
  addMod({ id: 'rival_premio_' + d.id, tipo: 'procura', valor: p.procura, dias: p.dias, rotulo: `Clientes d${d.id === 'vitoria' ? 'a' : 'o'} ${d.curto}`, icone: '🏆' });
  registrar(`🏆 Você venceu ${d.nome} em ${rv.meses} meses! +${p.rep} de reputação e os clientes dele (+${Math.round(p.procura * 100)}% de procura por ${p.dias} dias).`);
  stat('eventos');
  som('nivel'); confete(120, 2400);
  salvar(); render();
  const texto = `Venci ${d.nome} em ${rv.meses} meses no Do Zero ao Império! 🏆`;
  abrirOverlay(`
    <div class="card card-evento rv-vitoria">
      <div class="evento-selo">Rival vencido · Dia ${estado.dia}</div>
      <div class="card-emoji evento-emoji">🏆</div>
      <h2>Você venceu ${esc(d.nome)}!</h2>
      <div class="rv-placa"><span>${d.icone}</span><strong>${rv.meses} ${rv.meses === 1 ? 'mês' : 'meses'} de duelo</strong><small>${esc(estado.empresa.nome || '')}</small></div>
      <p>${esc(d.derrota)}</p>
      <p class="sub-card">+${p.rep} de reputação · os clientes dele vêm para você (+${Math.round(p.procura * 100)}% de procura por ${p.dias} dias)</p>
      <div class="acoes">
        ${navigator.share ? '<button class="btn" id="rv-share">📤 Compartilhar</button>' : ''}
        <button class="btn btn-primario" id="rv-ok">Continuar</button>
      </div>
    </div>`);
  $('rv-ok').onclick = fecharOverlay;
  if ($('rv-share')) $('rv-share').onclick = () => navigator.share({ title: 'Do Zero ao Império', text: texto, url: location.origin + location.pathname + '?de=convite' }).catch(() => {});
}

// ---------- painel ----------
function abrirRivais() {
  if (!estado.rivais || !rvs().lista.length) return;
  const cards = rvs().lista.map(rv => {
    const d = defRival(rv.id);
    if (rv.fechou) return `<div class="rv-card rv-fechado"><div class="rv-topo"><span class="rv-icone">${d.icone}</span><div><strong>${d.nome}</strong><small>🏆 Vencido no dia ${rv.fechou}, depois de ${rv.meses} ${rv.meses === 1 ? 'mês' : 'meses'}</small></div></div></div>`;
    const pct = Math.round(fatiaMinha(rv) * 100), fala = d.falas[(rv.meses + rv.log.length) % d.falas.length];
    const log = rv.log.slice(-3).reverse().map(l => `<li>Dia ${l.dia} · ${esc(l.j)} → ${esc(l.r)} <em>${l.f < 0 ? `força −${-l.f}` : l.f > 0 ? `força +${l.f}` : ''}</em></li>`).join('');
    return `<div class="rv-card">
      <div class="rv-topo"><span class="rv-icone">${d.icone}</span><div><strong>${d.nome}</strong><small>${d.apelido}</small></div></div>
      <p class="rv-fala">“${esc(fala)}”</p>
      <div class="rv-barra" title="Fatia da cidade"><span class="rv-eu" style="width:${pct}%">Você ${pct}%</span><span class="rv-ele">${100 - pct}%</span></div>
      <small class="rv-meta">${rv.frente ? `✅ À frente há ${rv.frente} de ${RIVAIS_CONFIG.mesesVencer} meses` : `Fique com ${Math.round(RIVAIS_CONFIG.frente * 100)}% ou mais por ${RIVAIS_CONFIG.mesesVencer} meses seguidos para vencer`} · tira ≈${Math.round(RIVAIS_CONFIG.impacto * (100 - pct))}% da sua procura</small>
      <small class="rv-dica">💡 ${d.dica}</small>
      ${log ? `<ul class="rv-log">${log}</ul>` : ''}
    </div>`;
  }).join('');
  abrirOverlay(`
    <div class="card card-largo card-equipe">
      <button class="nav-fechar canto" id="fechar-rv" aria-label="Fechar">✕</button>
      <h2>🥊 Rivais da cidade</h2>
      <p class="sub-card">O placar fecha todo fim de mês. Cada rival faz uma jogada por mês, e você decide como responder.</p>
      ${cards}
    </div>`, 'fechavel');
  $('fechar-rv').onclick = fecharOverlay;
}
