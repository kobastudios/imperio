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
      { rotulo: 'Chamar um encanador de confiança', dica: `${fmt(E(400))} · resolve de vez`, custo: E(400),
        fazer: () => { pagar(E(400)); return 'O encanador trocou o trecho inteiro do cano. Problema resolvido!'; } },
      { rotulo: 'Fazer uma gambiarra', dica: `${fmt(E(80))} · pode voltar a vazar...`, custo: E(80),
        fazer: () => {
          pagar(E(80));
          if (Math.random() < 0.45) {
            pagar(E(500));
            estado.sala.conservacao = Math.max(0, estado.sala.conservacao - 8);
            addMod({ id: 'cano', tipo: 'fechado', dias: 2, rotulo: 'Obra no encanamento', icone: '🚿' });
            return `A gambiarra não durou nem uma hora... Agora vai ter que quebrar a parede: mais ${fmt(E(500))}, 2 dias fechado e a sala ficou mais feia (−8%).`;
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
          const ext = temMovel('extintor'), minimo = ext ? 75 : 85;   // v1.34: com extintor na sala o fiscal é mais tolerante
          if (estado.sala.conservacao >= minimo) { mudarRep(2); return `Tudo em ordem! O fiscal até elogiou o capricho${ext ? ' e o extintor no lugar' : ''}. ⭐ +2 de reputação.`; }
          pagar(E(300));
          return `O fiscal encontrou problemas (sala com ${estado.sala.conservacao}%). Multa de ${fmt(E(300))}. Manter a sala acima de ${minimo}% evita isso${ext ? '' : ' (com um 🧯 extintor, basta 75%)'}.`;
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
    cond: () => false,   // v1.71: substituído pelo Rui Barateiro (rivais.js)
    texto: () => `Abriu um concorrente de ${segAtual().nome} a duas quadras daqui, com inauguração cheia de balões e preço baixo.`,
    escolhas: () => [
      { rotulo: 'Investir em diferenciais', dica: `${fmt(E(400))} · procura só −8% por 20 dias`, custo: E(400),
        fazer: () => { pagar(E(400)); addMod({ id: 'concorrente', tipo: 'procura', valor: -0.08, dias: 20, rotulo: 'Concorrente', icone: '🏪' });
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
      { rotulo: 'Alugar um gerador', dica: `${fmt(E(180))} · abre normalmente`, custo: E(180),
        fazer: () => { pagar(E(180)); return 'Gerador alugado. Você vai ser o único lugar aberto da rua!'; } },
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
    texto: ({ qtd, valor }) => `Uma empresa da região quer fechar um pacote de ${qtd} atendimentos para um evento e paga ${fmt(valor)} à vista. Mas vai dar trabalho dobrado.`,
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
        fazer: () => { pagar(reparo); return `${def.nome}: conserto feito na hora.`; } },
      { rotulo: 'Esperar a assistência da garantia', dica: 'Grátis · fica 4 dias sem uso',
        fazer: () => { addMod({ id: 'quebrou', tipo: 'moveis', valor: cap, dias: 4, rotulo: `${def.nome} em conserto`, icone: '🔧', alvo: i });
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
    texto: () => chuvaAjuda() ? "A previsão é de temporal pelos próximos 3 dias. Ninguém vai conseguir secar roupa em casa!" : op().presencial
      ? 'A previsão é de temporal pelos próximos 3 dias. Pouca gente vai sair de casa.'
      : 'Temporal pelos próximos 3 dias: todo mundo em casa, grudado no celular e no computador.',
    escolhas: () => [
      { rotulo: 'Fazer o quê, né?', dica: chuvaAjuda() ? 'procura +40% por 3 dias' : op().presencial ? 'procura −30% por 3 dias' : 'procura +20% por 3 dias',
        fazer: () => { addMod({ id: 'clima', tipo: 'procura', valor: chuvaAjuda() ? 0.4 : op().presencial ? -0.3 : 0.2, dias: 3, rotulo: 'Chuva forte', icone: '☔' });
          return chuvaAjuda() ? 'Fila de cesto na porta: a lavanderia vai trabalhar sem parar!' : op().presencial ? 'Dias mais calmos. Bom momento para organizar a casa.' : 'Ótimo para quem atende à distância!'; } },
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
      { rotulo: 'Trocar de fornecedor', dica: `${fmt(E(250))} de cadastro · insumos +5% por 30 dias`, custo: E(250),
        fazer: () => { pagar(E(250)); addMod({ id: 'fornecedor', tipo: 'insumos', valor: 0.05, dias: 30, rotulo: 'Fornecedor novo', icone: '📈' });
          return 'Novo fornecedor, um pouco mais caro que o antigo era, mas bem melhor que o aumento.'; } },
      { rotulo: 'Aceitar o aumento', dica: 'insumos +15% por 30 dias',
        fazer: () => { addMod({ id: 'fornecedor', tipo: 'insumos', valor: 0.15, dias: 30, rotulo: 'Insumos mais caros', icone: '📈' });
          return 'Margens mais apertadas este mês.'; } },
    ],
  },

  // ---------- datas do calendário (acontecem sempre no dia marcado; data: [mês 0-11, dia]) ----------
  {
    id: 'natal', icone: '🎄', titulo: 'Chegou dezembro!', data: [11, 8], repetirApos: 300, cond: () => true,
    texto: () => op().presencial
      ? 'A cidade inteira já está enfeitada e as pessoas saem para comprar presentes e confraternizar. É a época mais movimentada do ano!'
      : 'Fim de ano: empresas querem fechar contratos antes do recesso e todo mundo está comprando presentes online.',
    escolhas: () => [
      { rotulo: 'Caprichar na decoração e no clima natalino', dica: `${fmt(E(350))} · árvore e pisca-pisca por 20 dias · procura +45% por 15 dias · +1 ⭐`, custo: E(350),
        fazer: () => { pagar(E(350)); mudarRep(1); decorarTema('natal', 20); addMod({ id: 'natal', tipo: 'procura', valor: 0.45, dias: 15, rotulo: 'Clima de Natal', icone: '🎄' });
          return 'Pisca-pisca, música e um cheirinho de canela. Os clientes estão adorando!'; } },
      { rotulo: 'Só aproveitar o movimento', dica: 'procura +25% por 15 dias',
        fazer: () => { addMod({ id: 'natal', tipo: 'procura', valor: 0.25, dias: 15, rotulo: 'Movimento de fim de ano', icone: '🎄' });
          return 'Mesmo sem enfeite, dezembro traz gente. Prepare a equipe!'; } },
    ],
  },
  {
    id: 'blackfriday', icone: '🏷️', titulo: 'Black Friday', data: [10, 24], repetirApos: 300, cond: () => true,
    texto: () => 'É semana de Black Friday. Todo mundo está atrás de desconto, e os concorrentes já colaram cartazes de "até 70% OFF".',
    escolhas: () => [
      { rotulo: 'Entrar na onda com desconto', dica: 'Lança a Promoção relâmpago (−20% no preço) · procura +50% por 4 dias',
        fazer: () => { lancarCampanha('promo', true); addMod({ id: 'blackfriday', tipo: 'procura', valor: 0.5, dias: 4, rotulo: 'Black Friday', icone: '🏷️' });
          return 'Fila na porta! Margem menor, mas muita gente nova conhecendo a empresa.'; } },
      { rotulo: 'Brinde em vez de desconto', dica: `${fmt(E(300))} · procura +30% por 4 dias, sem baixar preço`, custo: E(300),
        fazer: () => { pagar(E(300)); addMod({ id: 'blackfriday', tipo: 'procura', valor: 0.3, dias: 4, rotulo: 'Black Friday com brinde', icone: '🏷️' });
          return 'O brinde chamou atenção e você manteve o preço. Jogada esperta!'; } },
      { rotulo: 'Ficar de fora', dica: 'procura −10% por 4 dias (todo mundo foi ao concorrente)',
        fazer: () => { addMod({ id: 'blackfriday', tipo: 'procura', valor: -0.1, dias: 4, rotulo: 'Black Friday dos outros', icone: '🏷️' });
          return 'Semana mais fraca, mas sem queimar a margem.'; } },
    ],
  },
  {
    id: 'ferias', icone: '🏖️', titulo: 'Férias de julho', data: [6, 2], repetirApos: 300, cond: () => true,
    texto: () => op().presencial
      ? 'Começaram as férias: muita gente viajou e o bairro ficou mais vazio.'
      : 'Começaram as férias: as empresas desaceleram, mas o pessoal em casa passa mais tempo online.',
    escolhas: () => [
      { rotulo: 'Promoção de férias', dica: `${fmt(E(250))} · compensa: procura +5% por 20 dias`, custo: E(250),
        fazer: () => { pagar(E(250)); addMod({ id: 'ferias', tipo: 'procura', valor: 0.05, dias: 20, rotulo: 'Promoção de férias', icone: '🏖️' });
          return 'A promoção segurou o movimento mesmo com a cidade mais vazia.'; } },
      { rotulo: 'Aproveitar para respirar', dica: op().presencial ? 'procura −15% por 20 dias · +20 de energia' : 'procura −5% por 20 dias · +20 de energia',
        fazer: () => { estado.energia = Math.min(100, estado.energia + 20);
          addMod({ id: 'ferias', tipo: 'procura', valor: op().presencial ? -0.15 : -0.05, dias: 20, rotulo: 'Férias de julho', icone: '🏖️' });
          return 'Ritmo mais tranquilo. Bom momento para recarregar as energias.'; } },
    ],
  },
  {
    id: 'aniversario', icone: '🎂', titulo: 'Um ano de empresa!', peso: 8, unico: true,
    cond: () => estado.negocio.historico.length >= 12,
    texto: () => `A ${estado.empresa.nome} completou 12 meses de portas abertas. Os clientes fiéis perguntam se vai ter festa!`,
    escolhas: () => [
      { rotulo: 'Fazer uma festa para os clientes', dica: `${fmt(E(600))} · +4 ⭐ · procura +30% por 5 dias`, custo: E(600),
        fazer: () => { pagar(E(600)); mudarRep(4); addMod({ id: 'aniversario', tipo: 'procura', valor: 0.3, dias: 5, rotulo: 'Festa de 1 ano', icone: '🎂' });
          return 'Bolo, balões e muita gente. A festa virou assunto no bairro inteiro!'; } },
      { rotulo: 'Postar um agradecimento', dica: '+1 ⭐',
        fazer: () => { mudarRep(1); return 'O post emocionou: "obrigado por fazer parte da nossa história". Curtidas não faltaram.'; } },
    ],
  },

  // ---------- meio e fim de jogo ----------
  {
    id: 'crise', icone: '📉', titulo: 'Crise na economia', peso: 1, repetirApos: 150,
    cond: () => estado.negocio.historico.length >= 4 && !temMod('crise'),
    texto: () => 'O jornal só fala de crise: juros altos, gente cortando gastos. O movimento vai cair por um tempo.',
    escolhas: () => [
      { rotulo: 'Cortar custos', dica: `insumos −12% por 30 dias · procura −18%${equipe().length ? ' · equipe −10 de satisfação' : ''}`,
        fazer: () => { addMod({ id: 'crise', tipo: 'procura', valor: -0.18, dias: 30, rotulo: 'Crise', icone: '📉' });
          addMod({ id: 'crise_corte', tipo: 'insumos', valor: -0.12, dias: 30, rotulo: 'Corte de custos', icone: '✂️' });
          equipe().forEach(f => f.satisfacao = Math.max(0, f.satisfacao - 10));
          return 'Você renegociou tudo e apertou o cinto. A equipe sentiu, mas o caixa agradece.'; } },
      { rotulo: 'Investir enquanto os outros recuam', dica: `${fmt(E(800))} · procura só −6% por 30 dias · +2 ⭐`, custo: E(800),
        fazer: () => { pagar(E(800)); mudarRep(2); addMod({ id: 'crise', tipo: 'procura', valor: -0.06, dias: 30, rotulo: 'Crise (com investimento)', icone: '📉' });
          return 'Enquanto os concorrentes sumiam, você apareceu. Quem é visto na crise é lembrado depois dela.'; } },
      { rotulo: 'Aguentar firme', dica: 'procura −18% por 30 dias',
        fazer: () => { addMod({ id: 'crise', tipo: 'procura', valor: -0.18, dias: 30, rotulo: 'Crise', icone: '📉' });
          return 'Vai ser um mês difícil. Ficar de olho no caixa é essencial.'; } },
    ],
  },
  {
    id: 'premio', icone: '🏆', titulo: 'Prêmio da cidade', peso: 2, repetirApos: 120,
    cond: () => estado.reputacao >= 45,
    preparar: () => ({ chance: Math.min(0.85, 0.2 + estado.reputacao / 120) }),
    texto: ({ chance }) => `Abriram as inscrições para o prêmio "Melhores do Bairro". Pela sua reputação, suas chances são de uns ${Math.round(chance * 100)}%.`,
    escolhas: ({ chance }) => [
      { rotulo: 'Inscrever a empresa', dica: `${fmt(E(500))} de inscrição · se ganhar: +5 ⭐ e procura +25% por 14 dias`, custo: E(500),
        fazer: () => {
          pagar(E(500));
          if (Math.random() < chance) {
            mudarRep(5); addMod({ id: 'premio', tipo: 'procura', valor: 0.25, dias: 14, rotulo: 'Vencedor do prêmio', icone: '🏆' });
            return 'VOCÊ GANHOU! 🏆 O troféu já está na vitrine e a notícia correu a cidade.';
          }
          mudarRep(1);
          return 'Não foi desta vez: ficou em segundo lugar. Mas a menção honrosa rendeu +1 ⭐.';
        } },
      { rotulo: 'Deixar para o ano que vem', dica: 'Nada muda', fazer: () => 'Fica para a próxima edição.' },
    ],
  },
  {
    id: 'headhunter', icone: '🕵️', titulo: 'Querem roubar seu funcionário', peso: 2, repetirApos: 45,
    cond: () => equipe().some(f => f.hab >= 3),
    preparar: () => { const bons = equipe().filter(f => f.hab >= 3); return bons.length ? { f: sorteia(bons) } : null; },
    texto: ({ f }) => `Um concorrente ofereceu um salário maior para ${f.nome}, um dos seus melhores funcionários. ${pronomeDe(f.nome) === 'ela' ? 'Ela' : 'Ele'} veio conversar com você antes de decidir.`,
    escolhas: ({ f }) => [
      { rotulo: 'Cobrir a proposta', dica: `salário +20% (${fmt(Math.round(f.salario * 0.2))}/mês) · +15 de satisfação`,
        fazer: () => { f.salario = Math.round(f.salario * 1.2); f.satisfacao = Math.min(100, f.satisfacao + 15);
          return flexDe(f.nome, `${f.nome} ficou! E saiu da conversa motivado(a) como nunca.`); } },
      { rotulo: 'Conversar e mostrar o futuro aqui', dica: 'Grátis · depende da satisfação atual',
        fazer: () => {
          if (Math.random() < 0.25 + f.satisfacao / 125) { f.satisfacao = Math.min(100, f.satisfacao + 5);
            return flexDe(f.nome, `${f.nome} decidiu ficar: "Aqui eu cresço. Lá eu seria só mais um(a)."`); }
          removerFuncionario(f);
          return `${f.nome} agradeceu, mas aceitou a proposta. Hora de abrir vaga em 👥 Equipe.`;
        } },
      { rotulo: 'Desejar boa sorte', dica: `${f.nome} vai embora`,
        fazer: () => { removerFuncionario(f); return `${f.nome} se despediu de todo mundo. A vaga está aberta em 👥 Equipe.`; } },
    ],
  },
  {
    id: 'investidor', icone: '🤵', titulo: 'Proposta de investidor', peso: 2, repetirApos: 200,
    cond: () => estado.metas.nivel >= 5 && estado.negocio.historico.length >= 3 && !(evs().obrigacoes || []).length,
    preparar: () => {
      const ult = estado.negocio.historico.slice(-3), media = ult.reduce((s, h) => s + h.lucro, 0) / (ult.length || 1);
      return { valor: Math.max(6000, Math.round(media * 2.5 / 500) * 500) };
    },
    texto: ({ valor }) => `Uma investidora quer entrar como sócia: oferece ${fmt(valor)} agora em troca de 20% do lucro dos próximos 6 fechamentos.`,
    escolhas: ({ valor }) => [
      { rotulo: 'Aceitar a sociedade', dica: `+${fmt(valor)} agora · 20% do lucro por 6 meses`,
        fazer: () => { ganhar(valor);
          evs().obrigacoes = [{ tipo: 'socio', pct: 0.2, meses: 6, rotulo: 'Sócia investidora (20% do lucro)', icone: '🤵' }];
          return `Contrato assinado! ${fmt(valor)} no caixa para acelerar a expansão.`; } },
      { rotulo: 'Negociar 12%', dica: `50% de chance · +${fmt(Math.round(valor * 0.65))} por 12% do lucro (6 meses)`,
        fazer: () => {
          if (Math.random() < 0.5) { const v = Math.round(valor * 0.65); ganhar(v);
            evs().obrigacoes = [{ tipo: 'socio', pct: 0.12, meses: 6, rotulo: 'Sócia investidora (12% do lucro)', icone: '🤵' }];
            return `Ela topou! ${fmt(v)} no caixa por 12% do lucro.`; }
          return 'Ela não gostou da contraproposta e desistiu do negócio.';
        } },
      { rotulo: 'Recusar: o negócio é só meu', dica: 'Nada muda', fazer: () => 'Você prefere crescer no seu ritmo, sem dividir o lucro.' },
    ],
  },
  {
    id: 'obra', icone: '🚧', titulo: 'Obra na rua', peso: 2, repetirApos: 60,
    cond: () => op().presencial && !temMod('obra'),
    texto: () => 'A prefeitura começou a refazer a calçada bem na frente da loja. Barulho, poeira e tapume por 10 dias.',
    escolhas: () => [
      { rotulo: 'Reclamar na prefeitura', dica: '50% de chance de a obra durar só 4 dias',
        fazer: () => { const rapida = Math.random() < 0.5;
          addMod({ id: 'obra', tipo: 'procura', valor: -0.15, dias: rapida ? 4 : 10, rotulo: 'Obra na calçada', icone: '🚧' });
          return rapida ? 'Funcionou! Mandaram uma equipe extra e a obra acaba em 4 dias.' : 'Protocolo aberto... e nada mudou. São 10 dias de obra mesmo.'; } },
      { rotulo: 'Faixa "Estamos abertos!"', dica: `${fmt(E(120))} · procura só −5% por 10 dias`, custo: E(120),
        fazer: () => { pagar(E(120)); addMod({ id: 'obra', tipo: 'procura', valor: -0.05, dias: 10, rotulo: 'Obra na calçada', icone: '🚧' });
          return 'A faixa colorida chamou atenção e até os operários viraram clientes!'; } },
    ],
  },
  {
    id: 'contrato', icone: '🤝', titulo: 'Contrato com empresa', peso: 2, repetirApos: 90,
    cond: () => estado.reputacao >= 35 && estado.negocio.historico.length >= 2 && !temMod('contrato'),
    preparar: () => ({ adiant: Math.round(op().ticket * 12 / 10) * 10 }),
    texto: ({ adiant }) => `Uma empresa grande da região quer um contrato de um mês: manda gente todo dia e paga ${fmt(adiant)} adiantado. Mas exige que ninguém fique sem atendimento.`,
    escolhas: ({ adiant }) => [
      { rotulo: 'Fechar o contrato', dica: `+${fmt(adiant)} agora · procura +30% por 30 dias · prepare a capacidade!`,
        fazer: () => { ganhar(adiant); estado.negocio.mes.receita += adiant;
          addMod({ id: 'contrato', tipo: 'procura', valor: 0.3, dias: 30, rotulo: 'Contrato empresarial', icone: '🤝' });
          return 'Contrato assinado! Vem muito movimento por aí. Se faltar gente para atender, contrate.'; } },
      { rotulo: 'Recusar por enquanto', dica: 'Nada muda', fazer: () => 'Melhor não prometer o que talvez não dê para cumprir.' },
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
  {
    // especial: não entra no sorteio comum; aparece quando há imposto atrasado há meses
    id: 'receita', icone: '🦁', titulo: 'Carta da Receita Federal', especial: true, chance: 0.2, peso: 0, repetirApos: 25,
    cond: () => estado.impostos.divida > 0 && estado.impostos.atraso >= IMPOSTO.avisoMeses,
    preparar: () => ({ d: Math.round(estado.impostos.divida), m: estado.impostos.atraso }),
    texto: ({ d, m }) => `O Leão mandou carta: são ${fmt(d)} em impostos atrasados há ${m} meses. Se não regularizar, vem multa pesada e o nome da empresa fica sujo na praça.`,
    escolhas: ({ d }) => [
      { rotulo: 'Pagar tudo agora', dica: fmt(d), custo: d,
        fazer: () => { pagar(d); estado.impostos.divida = 0; estado.impostos.atraso = 0;
          return 'Dívida quitada! O contador respirou aliviado e a empresa está em dia com a Receita.'; } },
      { rotulo: 'Parcelar em 6 vezes', dica: `+20% de encargos · 6x de ${fmt(Math.round(d * 1.2 / 6))} no fechamento`,
        fazer: () => {
          const valor = Math.round(d * 1.2 / 6);
          evs().obrigacoes = (evs().obrigacoes || []).concat({ tipo: 'imposto', meses: 6, valor, icone: '🦁', rotulo: 'Parcelamento de impostos' });
          estado.impostos.divida = 0; estado.impostos.atraso = 0;
          return `Parcelamento aprovado: 6 parcelas de ${fmt(valor)}, cobradas no fechamento de cada mês.`;
        } },
      { rotulo: 'Ignorar a carta', dica: 'multa de 20% na dívida e −8 de reputação',
        fazer: () => { estado.impostos.divida = Math.round(estado.impostos.divida * 1.2); mudarRep(-8);
          return 'A carta foi para a gaveta... e a notícia de que a empresa deve na praça se espalhou. Multa de 20% e −8 de reputação.'; } },
    ],
  },
  {
    id: 'ar_quebrou', icone: '🥵', titulo: 'O ar-condicionado pifou!', peso: () => verao() ? 4 : 1.5, repetirApos: 60,
    cond: () => arFuncionando(),
    texto: () => `O ar-condicionado fez um barulho estranho e parou de gelar${verao() ? ', bem no meio do verão' : ''}. A equipe já está se abanando com o que tiver na mão.`,
    escolhas: () => [
      { rotulo: 'Chamar o técnico hoje', dica: `${fmt(E(350))} · volta a funcionar na hora`, custo: E(350),
        fazer: () => { pagar(E(350)); return 'O técnico trocou o capacitor e o ar voltou a gelar. Ufa!'; } },
      { rotulo: 'Esperar a peça da garantia', dica: 'Grátis · 8 dias sem ar',
        fazer: () => { addMod({ id: 'ar_quebrado', tipo: 'conforto', dias: 8, rotulo: 'Ar-condicionado quebrado', icone: '🥵' });
          return 'A peça chega em 8 dias. Até lá, ventilador e paciência...'; } },
    ],
  },
];
