// =============================================================
//  EVENTOS ALEATÓRIOS — imprevistos e oportunidades do dia a dia
// =============================================================
//  peso:      chance relativa de ser sorteado (número ou função)
//  cond():    só entra no sorteio se for verdadeiro
//  preparar(): monta o contexto (ex.: qual funcionário); null cancela
//  escolhas(ctx): [{ rotulo, dica, custo?, fazer(ctx) → texto do resultado }]
//  Ajudantes (definidos em eventos.js): pagar, ganhar, mudarRep, addMod, temMod

const EVENTOS_CONFIG = {
  chanceDia: 0.1,        // chance de acontecer algo ao fim de cada dia
  intervaloMin: 4,       // dias mínimos entre dois eventos
  repetirApos: 20,       // o mesmo evento só se repete depois de X dias
  clientesMin: 15,       // só começa depois que o negócio pegou ritmo
};

const EVENTOS = [
  {
    id: 'cano', icone: '🚿', titulo: 'Cano estourado!', peso: 3, cond: () => true,
    texto: () => 'Um cano estourou atrás da parede e tem água por todo lado. Os clientes estão desviando das poças.',
    escolhas: () => [
      { rotulo: 'Chamar um encanador de confiança', dica: `${fmt(400)} · resolve de vez`, custo: 400,
        fazer: () => { pagar(400); return 'O encanador trocou o trecho inteiro do cano. Problema resolvido!'; } },
      { rotulo: 'Fazer uma gambiarra', dica: `${fmt(80)} · pode voltar a vazar...`, custo: 80,
        fazer: () => {
          pagar(80);
          if (Math.random() < 0.45) {
            pagar(500);
            estado.sala.conservacao = Math.max(0, estado.sala.conservacao - 8);
            addMod({ id: 'cano', tipo: 'fechado', dias: 2, rotulo: 'Obra no encanamento', icone: '🚿' });
            return `A gambiarra não durou nem uma hora... Agora vai ter que quebrar a parede: mais ${fmt(500)}, 2 dias fechado e a sala ficou mais feia (−8%).`;
          }
          return 'Fita, cola e fé. Deu certo... por enquanto. 🤞';
        } },
    ],
  },
  {
    id: 'fiscal', icone: '🧾', titulo: 'Visita da fiscalização', peso: 2, cond: () => true,
    texto: () => 'Um fiscal da prefeitura apareceu sem avisar para conferir alvará, limpeza e segurança do local.',
    escolhas: () => [
      { rotulo: 'Receber o fiscal', dica: 'O resultado depende do estado da sala',
        fazer: () => {
          if (estado.sala.conservacao >= 85) { mudarRep(2); return 'Tudo em ordem! O fiscal até elogiou o capricho. ⭐ +2 de reputação.'; }
          pagar(300);
          return `O fiscal encontrou problemas (sala com ${estado.sala.conservacao}%). Multa de ${fmt(300)}. Manter a sala acima de 85% evita isso.`;
        } },
    ],
  },
  {
    id: 'famoso', icone: '🌟', titulo: 'Cliente famoso!', peso: 2,
    cond: () => op().presencial && estado.reputacao >= 10,
    texto: () => 'Uma criadora de conteúdo bem conhecida na cidade entrou e começou a gravar stories aqui dentro!',
    escolhas: () => [
      { rotulo: 'Oferecer uma cortesia caprichada', dica: '+5 de reputação · procura +35% por 7 dias',
        fazer: () => { mudarRep(5); addMod({ id: 'famoso', tipo: 'procura', valor: 0.35, dias: 7, rotulo: 'Indicação famosa', icone: '🌟' });
          return 'Ela amou e marcou a empresa em tudo. O celular não para de apitar!'; } },
      { rotulo: 'Atender normalmente', dica: '+2 de reputação · procura +15% por 5 dias',
        fazer: () => { mudarRep(2); addMod({ id: 'famoso', tipo: 'procura', valor: 0.15, dias: 5, rotulo: 'Indicação famosa', icone: '🌟' });
          return 'Ela gostou e fez uma menção rápida. Já ajuda!'; } },
    ],
  },
  {
    id: 'concorrente', icone: '🏪', titulo: 'Concorrente na rua', peso: 2,
    cond: () => estado.negocio.totalClientes >= 80 && !temMod('concorrente'),
    texto: () => `Abriu um concorrente de ${segAtual().nome} a duas quadras daqui, com inauguração cheia de balões e preço baixo.`,
    escolhas: () => [
      { rotulo: 'Investir em diferenciais', dica: `${fmt(400)} · procura só −8% por 20 dias`, custo: 400,
        fazer: () => { pagar(400); addMod({ id: 'concorrente', tipo: 'procura', valor: -0.08, dias: 20, rotulo: 'Concorrente', icone: '🏪' });
          return 'Você melhorou o atendimento e os detalhes. A maioria dos clientes continua fiel.'; } },
      { rotulo: 'Responder com promoção', dica: 'Lança a Promoção relâmpago (−20% no preço) · procura −20% por 20 dias',
        fazer: () => { addMod({ id: 'concorrente', tipo: 'procura', valor: -0.2, dias: 20, rotulo: 'Concorrente', icone: '🏪' });
          lancarCampanha('promo', true);
          return 'Guerra de preços declarada! A promoção segura o movimento nos primeiros dias.'; } },
      { rotulo: 'Ignorar', dica: 'procura −20% por 20 dias',
        fazer: () => { addMod({ id: 'concorrente', tipo: 'procura', valor: -0.2, dias: 20, rotulo: 'Concorrente', icone: '🏪' });
          return 'A novidade vai atrair parte dos seus clientes por um tempo.'; } },
    ],
  },
  {
    id: 'apagao', icone: '⚡', titulo: 'Apagão no bairro', peso: 2, cond: () => !temMod('apagao'),
    texto: () => 'A companhia de energia avisou: amanhã o bairro inteiro fica sem luz o dia todo para manutenção.',
    escolhas: () => [
      { rotulo: 'Alugar um gerador', dica: `${fmt(180)} · abre normalmente`, custo: 180,
        fazer: () => { pagar(180); return 'Gerador alugado. Você vai ser o único lugar aberto da rua!'; } },
      { rotulo: 'Fechar amanhã', dica: 'Perde um dia de vendas, mas descansa',
        fazer: () => { addMod({ id: 'apagao', tipo: 'fechado', dias: 1, rotulo: 'Apagão', icone: '⚡' }); return 'Amanhã é dia de descanso forçado.'; } },
    ],
  },
  {
    id: 'doente', icone: '🤒', titulo: 'Funcionário doente', peso: 2,
    cond: () => equipe().length > 0 && !temMod('doente'),
    preparar: () => ({ f: sorteia(equipe()) }),
    texto: ({ f }) => `${f.nome} mandou mensagem cedo: está com febre e vai precisar de 3 dias de atestado.`,
    escolhas: ({ f }) => [
      { rotulo: 'Desejar melhoras e pagar normalmente', dica: '+10 de satisfação',
        fazer: () => { f.satisfacao = Math.min(100, f.satisfacao + 10);
          addMod({ id: 'doente', tipo: 'pessoas', valor: capFuncionario(f), dias: 3, rotulo: `${f.nome} de atestado`, icone: '🤒' });
          return `${f.nome} agradeceu muito o apoio. A equipe vai ficar mais apertada por 3 dias.`; } },
      { rotulo: 'Descontar os dias do salário', dica: `economiza ${fmt(f.salario / 10)} · −15 de satisfação`,
        fazer: () => { ganhar(Math.round(f.salario / 10)); f.satisfacao = Math.max(0, f.satisfacao - 15);
          addMod({ id: 'doente', tipo: 'pessoas', valor: capFuncionario(f), dias: 3, rotulo: `${f.nome} de atestado`, icone: '🤒' });
          return `${f.nome} não gostou nada, e o resto da equipe percebeu.`; } },
    ],
  },
  {
    id: 'encomenda', icone: '📦', titulo: 'Encomenda grande', peso: 2,
    cond: () => estado.reputacao >= 15,
    preparar: () => {
      const o = op(), qtd = Math.max(4, Math.round(o.demanda * 0.6)), valor = Math.round(qtd * o.ticket);
      return { qtd, valor, custo: Math.round(valor * o.custoVar) };
    },
    texto: ({ qtd, valor }) => `Uma empresa da região quer fechar um pacote de ${qtd} ${op().venda} para um evento e paga ${fmt(valor)} à vista. Mas vai dar trabalho dobrado.`,
    escolhas: ({ valor, custo }) => [
      { rotulo: 'Aceitar o pedido', dica: `+${fmt(valor - custo)} de lucro · −20 de energia${equipe().length ? ' · equipe −10 de satisfação' : ''}`,
        fazer: () => {
          const n = estado.negocio;
          ganhar(valor - custo);
          n.mes.receita += valor; n.mes.insumos += custo;
          estado.energia = Math.max(0, estado.energia - 20);
          equipe().forEach(f => f.satisfacao = Math.max(0, f.satisfacao - 10));
          mudarRep(1);
          return 'Noite em claro, mas entregue no prazo! O cliente prometeu voltar.';
        } },
      { rotulo: 'Recusar educadamente', dica: 'Nada muda', fazer: () => 'Melhor não dar um passo maior que a perna.' },
    ],
  },
  {
    id: 'quebrou', icone: '🔧', titulo: 'Equipamento quebrou!', peso: 3,
    cond: () => estado.moveis.some(m => op().servico[m.tipo]) && !temMod('quebrou'),
    preparar: () => {
      const idx = estado.moveis.map((m, i) => i).filter(i => op().servico[estado.moveis[i].tipo]);
      const i = sorteia(idx), m = estado.moveis[i], def = defMovel(m.tipo);
      return { i, def, cap: op().servico[m.tipo], reparo: Math.max(60, Math.round(def.preco * 0.25)) };
    },
    texto: ({ def }) => `${def.icone} ${def.nome} parou de funcionar no meio do expediente.`,
    escolhas: ({ i, def, cap, reparo }) => [
      { rotulo: 'Chamar o técnico com urgência', dica: `${fmt(reparo)} · volta a funcionar hoje`, custo: reparo,
        fazer: () => { pagar(reparo); return `${def.nome} consertado(a) na hora.`; } },
      { rotulo: 'Esperar a assistência da garantia', dica: 'Grátis · fica 4 dias parado(a)',
        fazer: () => { addMod({ id: 'quebrou', tipo: 'moveis', valor: cap, dias: 4, rotulo: `${def.nome} parado(a)`, icone: '🔧', alvo: i });
          return `O técnico da garantia só vem em 4 dias. Até lá, ${def.nome.toLowerCase()} fica fora de uso.`; } },
    ],
  },
  {
    id: 'viral', icone: '📱', titulo: 'Viralizou!', peso: 1, cond: () => estado.reputacao >= 20,
    texto: () => `Um vídeo de um cliente falando da ${estado.empresa.nome} passou de 200 mil visualizações!`,
    escolhas: () => [
      { rotulo: 'Aproveitar a onda!', dica: '+3 de reputação · procura +60% por 7 dias (prepare a capacidade!)',
        fazer: () => { mudarRep(3); addMod({ id: 'viral', tipo: 'procura', valor: 0.6, dias: 7, rotulo: 'Viralizou', icone: '📱' });
          return 'Prepare-se: vem muita gente nos próximos dias!'; } },
    ],
  },
  {
    id: 'avaliacao', icone: '😡', titulo: 'Avaliação negativa',
    peso: () => 1 + (estado.negocio.mes.perdidos > 0 ? 3 : 0), cond: () => true,
    texto: () => 'Um cliente deixou 1 estrela na internet: "Demorou demais e ninguém me deu atenção!"',
    escolhas: () => [
      { rotulo: 'Responder com educação', dica: 'reputação −1',
        fazer: () => { mudarRep(-1); return 'Sua resposta educada mostrou que você se importa. O estrago foi pequeno.'; } },
      { rotulo: 'Ligar, pedir desculpas e oferecer cortesia', dica: `${fmt(op().ticket * 3)} · sem perder reputação`, custo: op().ticket * 3,
        fazer: () => { pagar(op().ticket * 3); return 'O cliente ficou surpreso e trocou a nota para 4 estrelas!'; } },
      { rotulo: 'Ignorar', dica: 'reputação −3',
        fazer: () => { mudarRep(-3); return 'A avaliação ficou lá, no topo, para todo mundo ver.'; } },
    ],
  },
  {
    id: 'tio', icone: '👴', titulo: 'Visita do Tio Ernesto', peso: 2, unico: true,
    cond: () => estado.negocio.totalClientes >= 150,
    texto: () => 'O Tio Ernesto apareceu com um bolo de fubá e trouxe a turma inteira do dominó para conhecer o negócio!',
    escolhas: () => [
      { rotulo: 'Valeu, tio! ❤️', dica: 'A turma consome · +2 de reputação',
        fazer: () => { const v = Math.round(op().ticket * 10); ganhar(v); estado.negocio.mes.receita += v; mudarRep(2);
          return `A turma gastou ${fmt(v)} e saiu espalhando para o bairro inteiro. "Eu sabia que você ia conseguir!", disse o tio.`; } },
    ],
  },
  {
    id: 'clima', icone: '☔', titulo: 'Previsão de chuva forte', peso: 2, cond: () => !temMod('clima'),
    texto: () => op().presencial
      ? 'A previsão é de temporal pelos próximos 3 dias. Pouca gente vai sair de casa.'
      : 'Temporal pelos próximos 3 dias: todo mundo em casa, grudado no celular e no computador.',
    escolhas: () => [
      { rotulo: 'Fazer o quê, né?', dica: op().presencial ? 'procura −30% por 3 dias' : 'procura +20% por 3 dias',
        fazer: () => { addMod({ id: 'clima', tipo: 'procura', valor: op().presencial ? -0.3 : 0.2, dias: 3, rotulo: 'Chuva forte', icone: '☔' });
          return op().presencial ? 'Dias mais calmos. Bom momento para organizar a casa.' : 'Ótimo para quem atende à distância!'; } },
    ],
  },
  {
    id: 'fornecedor', icone: '📈', titulo: 'Fornecedor aumentou os preços', peso: 2,
    cond: () => op().custoVar >= 0.2 && !temMod('fornecedor'),
    texto: () => 'Seu principal fornecedor avisou que os preços sobem 15% a partir de hoje.',
    escolhas: () => [
      { rotulo: 'Tentar negociar', dica: '50% de chance de manter o preço; se falhar, +15% por 30 dias',
        fazer: () => {
          if (Math.random() < 0.5) return 'Você mostrou que é cliente fiel e pagador em dia. Preço mantido!';
          addMod({ id: 'fornecedor', tipo: 'insumos', valor: 0.15, dias: 30, rotulo: 'Insumos mais caros', icone: '📈' });
          return 'Não teve conversa. Os insumos ficam 15% mais caros por um mês.';
        } },
      { rotulo: 'Trocar de fornecedor', dica: `${fmt(250)} de cadastro · insumos +5% por 30 dias`, custo: 250,
        fazer: () => { pagar(250); addMod({ id: 'fornecedor', tipo: 'insumos', valor: 0.05, dias: 30, rotulo: 'Fornecedor novo', icone: '📈' });
          return 'Novo fornecedor, um pouco mais caro que o antigo era, mas bem melhor que o aumento.'; } },
      { rotulo: 'Aceitar o aumento', dica: 'insumos +15% por 30 dias',
        fazer: () => { addMod({ id: 'fornecedor', tipo: 'insumos', valor: 0.15, dias: 30, rotulo: 'Insumos mais caros', icone: '📈' });
          return 'Margens mais apertadas este mês.'; } },
    ],
  },
  {
    id: 'feriado', icone: '🎉', titulo: 'Feriado prolongado', peso: 2, cond: () => !temMod('feriado'),
    texto: () => op().presencial
      ? 'Vem aí um feriadão! A cidade fica cheia de gente passeando.'
      : 'Vem aí um feriadão... e as empresas param. Ninguém quer contratar nada.',
    escolhas: () => [
      { rotulo: 'Bora!', dica: op().presencial ? 'procura +40% por 3 dias' : 'procura −25% por 3 dias',
        fazer: () => { addMod({ id: 'feriado', tipo: 'procura', valor: op().presencial ? 0.4 : -0.25, dias: 3, rotulo: 'Feriadão', icone: '🎉' });
          return op().presencial ? 'Prepare o estoque e a equipe!' : 'Aproveite para descansar e planejar.'; } },
    ],
  },
];
