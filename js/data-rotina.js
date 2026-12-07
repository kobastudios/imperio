// =============================================================
//  ROTINA — temporadas do ano, decorações temáticas, sindicato,
//  vigilância sanitária e conflitos na equipe
// =============================================================

// ---------- temporadas: multiplicador da procura em cada mês (jan → dez) ----------
const SAZONALIDADE = {
  presencial: [0.88, 0.95, 1, 1, 1.06, 1.02, 0.92, 0.97, 1, 1.04, 1.08, 1.18],
  online:     [0.92, 0.95, 1, 1, 1.05, 1, 1, 1, 1, 1.03, 1.15, 1.12],
  // segmentos com ritmo próprio
  academia:   [1.22, 1.12, 1.05, 1, 0.95, 0.85, 0.85, 0.95, 1.08, 1.12, 1.1, 0.85],   // promessa de ano novo e "projeto verão"
  educacao:   [1.15, 1.18, 1.05, 1, 1, 0.95, 1.05, 1, 1, 0.95, 0.9, 0.8],              // matrículas no começo do ano
  solar:      [1.05, 1.05, 1, 0.95, 0.95, 0.9, 0.9, 0.95, 1.05, 1.1, 1.12, 1],         // conta de luz alta no calor
};
const NOMES_TEMPORADA = ['Férias de verão', 'Carnaval', 'Volta à rotina', 'Outono', 'Dia das Mães', 'Festa Junina',
  'Férias de julho', 'Inverno', 'Primavera', 'Dia das Crianças', 'Black Friday', 'Natal'];

// ---------- decorações temáticas (aparecem na sala enquanto durarem) ----------
//  Enquanto ativa: ambiente +5% (procura, qualidade e produtividade) e a equipe fica mais animada.
const TEMAS = {
  carnaval: { nome: 'Carnaval', icone: '🎭' },
  maes:     { nome: 'Dia das Mães', icone: '💐' },
  junina:   { nome: 'Festa Junina', icone: '🌽' },
  criancas: { nome: 'Dia das Crianças', icone: '🎈' },
  natal:    { nome: 'Natal', icone: '🎄' },
};
const decorarTema = (tema, dias) => addMod({ id: 'tema', tipo: 'tema', tema, dias, rotulo: `Decoração de ${TEMAS[tema].nome}`, icone: TEMAS[tema].icone });

// ---------- vigilância sanitária: segmentos fiscalizados ----------
const SANITARIA = { cafeteria: 1.5, marmitas: 1.5, petshop: 1, estetica: 1, academia: 0.6 };

// ajudantes
const doisDaEquipe = () => { const e = [...equipe()].sort(() => Math.random() - 0.5); return e.length >= 2 ? [e[0], e[1]] : null; };
const mexeSat = (f, v) => { f.satisfacao = Math.max(0, Math.min(100, f.satisfacao + v)); };
const mediaSatisfacao = () => equipe().length ? equipe().reduce((s, f) => s + f.satisfacao, 0) / equipe().length : 100;
const MOTIVOS_BRIGA = ['quem ficou com o crédito por um cliente difícil', 'a temperatura do ar-condicionado', 'a escala de folgas',
  'a música que toca no ambiente', 'a bagunça na bancada de trabalho', 'quem deveria lavar a louça da copa', 'quem atende o próximo cliente'];

EVENTOS.push(
  // ---------- datas com decoração temática ----------
  {
    id: 'carnaval', icone: '🎭', titulo: 'É Carnaval!', data: [1, 8], repetirApos: 300, cond: () => true,
    texto: () => op().presencial
      ? 'Bloquinhos na rua, confete por todo lado. Metade da cidade está na folia e a outra metade viajou.'
      : 'Semana de Carnaval: muita gente desligada do trabalho, mas também com tempo livre para comprar online.',
    escolhas: () => [
      { rotulo: 'Decorar a loja no clima da folia', dica: `${fmt(200)} · decoração por 10 dias · procura +10% · equipe animada`, custo: 200,
        fazer: () => { pagar(200); decorarTema('carnaval', 10); addMod({ id: 'carnaval', tipo: 'procura', valor: 0.1, dias: 10, rotulo: 'Carnaval', icone: '🎭' });
          return 'Serpentina, máscaras e marchinha baixinha. A equipe entrou no clima e os clientes param para tirar foto!'; } },
      { rotulo: 'Dar folga na terça de Carnaval', dica: 'loja fechada 1 dia · +8 de satisfação para todos',
        fazer: () => { addMod({ id: 'carnaval_folga', tipo: 'fechado', dias: 1, rotulo: 'Folga de Carnaval', icone: '🎭' }); equipe().forEach(f => { mexeSat(f, 8); f.agrado = estado.dia; });
          return 'A equipe agradeceu muito. Na quarta-feira de cinzas voltaram todos com energia (e alguns com glitter).'; } },
      { rotulo: 'Trabalhar normalmente', dica: op().presencial ? 'procura −10% por 6 dias' : 'nada muda',
        fazer: () => { if (op().presencial) addMod({ id: 'carnaval', tipo: 'procura', valor: -0.1, dias: 6, rotulo: 'Cidade na folia', icone: '🎭' });
          return 'Semana mais vazia, mas a casa seguiu de portas abertas.'; } },
    ],
  },
  {
    id: 'maes', icone: '💐', titulo: 'Dia das Mães chegando', data: [4, 4], repetirApos: 300, cond: () => true,
    texto: () => 'Segunda data mais forte do comércio: todo mundo procurando presente ou um jeito de agradar a mãe.',
    escolhas: () => [
      { rotulo: 'Decorar e montar uma ação especial', dica: `${fmt(250)} · decoração por 10 dias · procura +25%`, custo: 250,
        fazer: () => { pagar(250); decorarTema('maes', 10); addMod({ id: 'maes', tipo: 'procura', valor: 0.25, dias: 10, rotulo: 'Dia das Mães', icone: '💐' });
          return 'Flores na entrada e um cartãozinho para cada cliente. Teve gente que voltou só para agradecer!'; } },
      { rotulo: 'Só aproveitar o movimento', dica: 'procura +10% por 10 dias',
        fazer: () => { addMod({ id: 'maes', tipo: 'procura', valor: 0.1, dias: 10, rotulo: 'Dia das Mães', icone: '💐' });
          return 'O movimento subiu um pouco mesmo sem ação especial.'; } },
    ],
  },
  {
    id: 'junina', icone: '🌽', titulo: 'Arraiá da firma!', data: [5, 10], repetirApos: 300, cond: () => true,
    texto: () => 'Época de festa junina: bandeirinhas, quentão e quadrilha. A equipe está perguntando se vai ter arraiá.',
    escolhas: () => [
      { rotulo: 'Decorar e fazer um arraiá', dica: `${fmt(120 + 40 * equipe().length)} · decoração por 15 dias · +10 de satisfação · procura +8%`, custo: 120 + 40 * equipe().length,
        fazer: () => { pagar(120 + 40 * equipe().length); decorarTema('junina', 15); equipe().forEach(f => { mexeSat(f, 10); f.agrado = estado.dia; });
          addMod({ id: 'junina', tipo: 'procura', valor: 0.08, dias: 15, rotulo: 'Arraiá', icone: '🌽' });
          return 'Bandeirinha no teto, pé de moleque no balcão e quadrilha no fim do expediente. A equipe adorou!'; } },
      { rotulo: 'Deixar passar', dica: 'a equipe fica um pouco decepcionada (−3)',
        fazer: () => { equipe().forEach(f => mexeSat(f, -3)); return 'Sem arraiá este ano. Teve gente que trouxe paçoca mesmo assim.'; } },
    ],
  },
  {
    id: 'criancas', icone: '🎈', titulo: 'Dia das Crianças', data: [9, 5], repetirApos: 300, cond: () => true,
    texto: () => op().presencial ? 'As famílias estão saindo para passear e procurando programas para os pequenos.' : 'Semana de promoções de Dia das Crianças em toda a internet.',
    escolhas: () => [
      { rotulo: 'Decorar com balões e fazer uma ação', dica: `${fmt(180)} · decoração por 8 dias · procura +15%`, custo: 180,
        fazer: () => { pagar(180); decorarTema('criancas', 8); addMod({ id: 'criancas', tipo: 'procura', valor: 0.15, dias: 8, rotulo: 'Dia das Crianças', icone: '🎈' });
          return 'Balões coloridos e pirulito para a criançada. Os pais adoraram!'; } },
      { rotulo: 'Seguir normal', dica: 'nada muda', fazer: () => 'Semana normal por aqui.' },
    ],
  },

  // ---------- sindicato ----------
  {
    id: 'dissidio', icone: '✊', titulo: 'Reajuste do sindicato', data: [4, 1], repetirApos: 300, cond: () => equipe().length > 0,
    preparar: () => ({ pct: 4 + Math.floor(Math.random() * 5) }),
    texto: ({ pct }) => `1º de maio: o sindicato da categoria fechou a convenção coletiva do ano com reajuste de ${pct}% nos salários. A equipe está esperando a sua posição.`,
    escolhas: ({ pct }) => {
      const folha = equipe().reduce((s, f) => s + f.salario, 0), custo = p => fmt(Math.round(folha * p / 100));
      const reajustar = p => equipe().forEach(f => { f.salario = arred10(f.salario * (1 + p / 100)); });
      return [
        { rotulo: `Aplicar os ${pct}%`, dica: `+${custo(pct)}/mês na folha · +4 de satisfação`,
          fazer: () => { reajustar(pct); equipe().forEach(f => mexeSat(f, 4)); return 'Reajuste aplicado. Tudo dentro da lei e a equipe tranquila.'; } },
        { rotulo: `Dar ${pct + 3}% (acima da convenção)`, dica: `+${custo(pct + 3)}/mês · +10 de satisfação e conta como reconhecimento`,
          fazer: () => { reajustar(pct + 3); equipe().forEach(f => { mexeSat(f, 10); f.agrado = estado.dia; }); return 'A equipe recebeu a notícia com aplausos. Ninguém esquece um patrão justo.'; } },
        { rotulo: 'Negociar um reajuste menor', dica: 'pode sair pela metade... ou virar greve',
          fazer: () => {
            if (Math.random() < 0.45) { reajustar(Math.ceil(pct / 2)); equipe().forEach(f => mexeSat(f, -5));
              return `O sindicato aceitou ${Math.ceil(pct / 2)}%, mas a equipe ficou com um gosto amargo (−5 de satisfação).`; }
            reajustar(pct); equipe().forEach(f => mexeSat(f, -10));
            addMod({ id: 'greve', tipo: 'pessoas', valor: capacidadeEquipe(), dias: 3, rotulo: 'Greve da equipe', icone: '✊' });
            return `Não houve acordo: a equipe cruzou os braços por 3 dias e no fim o reajuste de ${pct}% saiu do mesmo jeito (−10 de satisfação).`;
          } },
      ];
    },
  },
  {
    id: 'piso', icone: '📢', titulo: 'Denúncia no sindicato', especial: true, chance: 0.12, peso: 0, repetirApos: 60,
    cond: () => equipe().some(f => f.salario < salarioMercado(f.hab) * 0.85),
    preparar: () => { const abaixo = equipe().filter(f => f.salario < salarioMercado(f.hab) * 0.85); return abaixo.length ? { abaixo } : null; },
    texto: ({ abaixo }) => `O sindicato recebeu uma denúncia: ${abaixo.length === 1 ? abaixo[0].nome + ' recebe' : abaixo.length + ' funcionários recebem'} bem abaixo do piso da categoria. Chegou uma notificação pedindo regularização.`,
    escolhas: ({ abaixo }) => [
      { rotulo: 'Corrigir os salários', dica: `+${fmt(abaixo.reduce((s, f) => s + Math.max(0, arred10(salarioMercado(f.hab) * 0.95) - f.salario), 0))}/mês · +6 de satisfação`,
        fazer: () => { abaixo.forEach(f => { f.salario = Math.max(f.salario, arred10(salarioMercado(f.hab) * 0.95)); mexeSat(f, 6); });
          return 'Salários regularizados. A notificação foi arquivada.'; } },
      { rotulo: 'Pagar a multa e manter', dica: `${fmt(300 * abaixo.length)} · a equipe fica sabendo (−8)`, custo: 300 * abaixo.length,
        fazer: () => { pagar(300 * abaixo.length); equipe().forEach(f => mexeSat(f, -8)); mudarRep(-2);
          return 'Multa paga. A notícia correu entre a equipe e o clima pesou.'; } },
      { rotulo: 'Contestar na Justiça', dica: 'pode ganhar... ou pagar o dobro',
        fazer: () => {
          if (Math.random() < 0.35) return 'O juiz entendeu que havia diferença de função. Desta vez passou, mas fique de olho nos salários.';
          pagar(600 * abaixo.length); mudarRep(-4);
          abaixo.forEach(f => { f.salario = Math.max(f.salario, arred10(salarioMercado(f.hab) * 0.95)); });
          return `Perdeu: multa de ${fmt(600 * abaixo.length)}, salários corrigidos à força e −4 de reputação.`;
        } },
    ],
  },

  // ---------- vigilância sanitária ----------
  {
    id: 'vigilancia', icone: '🧪', titulo: 'Vigilância Sanitária', peso: () => SANITARIA[estado.segmento] || 0, repetirApos: 50,
    cond: () => !!SANITARIA[estado.segmento],
    texto: () => `Dois fiscais da Vigilância Sanitária chegaram sem avisar para inspecionar a ${estado.empresa.nome || 'empresa'}: limpeza, validade dos produtos e conservação do local.`,
    escolhas: () => {
      const inspecao = (sujeira) => {
        const c = estado.sala.conservacao, rigor = SANITARIA[estado.segmento];
        if (sujeira <= 6 && c >= 75) { mudarRep(3); return 'Nota máxima! Os fiscais elogiaram a organização e o alvará sanitário foi renovado. ⭐ +3 de reputação.'; }
        if (sujeira <= 15 && c >= 55) { const multa = Math.round(250 * rigor); pagar(multa); mudarRep(-1);
          return `Algumas irregularidades leves: advertência e multa de ${fmt(multa)}. Uma faxina mais frequente evita isso.`; }
        const multa = Math.round(700 * rigor); pagar(multa); mudarRep(-5);
        addMod({ id: 'interdicao', tipo: 'fechado', dias: 2, rotulo: 'Interditado pela Vigilância', icone: '🧪' });
        return `Reprovado: multa de ${fmt(multa)}, −5 de reputação e o local ficará interditado por 2 dias para adequação.`;
      };
      const s = estado.sala.sujeira || 0, faxina = 150;
      return [
        { rotulo: 'Acompanhar a inspeção', dica: s > 6 ? `Atenção: a sala tem ${s}% de sujeira acumulada` : 'A sala está limpa',
          fazer: () => inspecao(estado.sala.sujeira || 0) },
        ...(s > 0 ? [{ rotulo: 'Pedir 1 hora e fazer uma faxina relâmpago', dica: `${fmt(faxina)} · limpa tudo antes, mas os fiscais não gostam de esperar`, custo: faxina,
          fazer: () => { pagar(faxina); limparTudo(); const r = inspecao(0); mudarRep(-1); return 'Faxina feita às pressas (−1 de reputação pela espera). ' + r; } }] : []),
      ];
    },
  },

  // ---------- conflitos na equipe (fazem parte da rotina) ----------
  {
    id: 'briga', icone: '😤', titulo: 'Clima tenso na equipe',
    peso: () => 1.5 + equipe().length * 0.4 + (mediaSatisfacao() < 60 ? 2 : 0) + (ambiente() < 0.1 ? 1 : 0), repetirApos: 25,
    cond: () => equipe().length >= 2,
    preparar: () => { const p = doisDaEquipe(); return p ? { a: p[0], b: p[1], motivo: sorteia(MOTIVOS_BRIGA) } : null; },
    texto: ({ a, b, motivo }) => `${a.nome} e ${b.nome} discutiram feio por causa de ${motivo}. O resto da equipe ficou sem saber para onde olhar.`,
    escolhas: ({ a, b }) => [
      ...(ges().rh ? [{ rotulo: 'Encaminhar para o RH', dica: 'O RH faz a mediação · quase sempre resolve',
        fazer: () => { if (Math.random() < 0.85) { mexeSat(a, 3); mexeSat(b, 3); return 'O RH conversou com os dois e combinou regras claras. Página virada.'; }
          mexeSat(a, -4); mexeSat(b, -4); return 'O RH tentou, mas os dois continuam se evitando. Vai passar com o tempo.'; } }] : []),
      { rotulo: 'Chamar os dois para conversar', dica: '−15 de energia · costuma resolver',
        fazer: () => { estado.energia = Math.max(0, estado.energia - 15);
          if (Math.random() < 0.7) { mexeSat(a, 5); mexeSat(b, 5); return 'Conversa franca, cada um falou e ouviu. Saíram de lá rindo da situação.'; }
          mexeSat(a, -3); mexeSat(b, -3); return 'Os dois baixaram o tom, mas o clima ainda está estranho.'; } },
      { rotulo: `Dar razão para ${a.nome}`, dica: `${a.nome} +8 · ${b.nome} −15`,
        fazer: () => { mexeSat(a, 8); mexeSat(b, -15); return flexDe(a.nome, `${a.nome} ficou satisfeito(a).`) + ` ${b.nome} saiu batendo a porta.`; } },
      { rotulo: 'Deixar que se resolvam', dica: 'pode passar sozinho... ou piorar',
        fazer: () => {
          if (Math.random() < 0.45) return 'No dia seguinte os dois já estavam dividindo o almoço. Ufa.';
          mexeSat(a, -10); mexeSat(b, -10);
          addMod({ id: 'clima_ruim', tipo: 'pessoas', valor: (capFuncionario(a) + capFuncionario(b)) * 0.4, dias: 5, rotulo: 'Clima pesado na equipe', icone: '😤' });
          return 'A briga virou guerra fria: os dois mal se falam e o atendimento caiu por 5 dias.';
        } },
    ],
  },
  {
    id: 'panelinha', icone: '🤫', titulo: 'Panelinha na equipe', peso: () => 1 + equipe().length * 0.3, repetirApos: 45,
    cond: () => equipe().length >= 3,
    preparar: () => ({ f: sorteia(equipe()) }),
    texto: ({ f }) => flexDe(f.nome, `${f.nome} veio contar que está se sentindo excluído(a): o resto da equipe almoça junto, tem grupo de mensagens próprio e nunca ${pronomeDe(f.nome) === 'ela' ? 'a' : 'o'} chama.`),
    escolhas: ({ f }) => [
      { rotulo: 'Pagar um happy hour para todos', dica: `${fmt(50 * equipe().length)} · +6 para todos e ${f.nome} se enturma`, custo: 50 * equipe().length,
        fazer: () => { pagar(50 * equipe().length); equipe().forEach(x => mexeSat(x, 6)); mexeSat(f, 6); return 'Petisco, risada e até karaokê. Na segunda-feira já tinha grupo novo com todo mundo.'; } },
      { rotulo: 'Conversar com a equipe', dica: '−10 de energia · pode funcionar',
        fazer: () => { estado.energia = Math.max(0, estado.energia - 10);
          if (Math.random() < 0.6) { mexeSat(f, 8); return 'O pessoal nem tinha percebido. Agora chamam para tudo.'; }
          mexeSat(f, -5); return 'A conversa ficou meio constrangedora e não mudou muita coisa.'; } },
      { rotulo: 'Não se meter', dica: `${f.nome} −12`,
        fazer: () => { mexeSat(f, -12); return flexDe(f.nome, `${f.nome} ficou ainda mais isolado(a).`); } },
    ],
  },
  {
    id: 'atrasos', icone: '⏰', titulo: 'Atrasos repetidos', peso: 1.5, repetirApos: 40,
    cond: () => equipe().some(f => f.traco !== 'pontual'),
    preparar: () => { const c = equipe().filter(f => f.traco !== 'pontual'); return c.length ? { f: sorteia(c) } : null; },
    texto: ({ f }) => flexDe(f.nome, `${f.nome} chegou atrasado(a) pela quarta vez no mês. A equipe está reparando e cobrindo o horário.`),
    escolhas: ({ f }) => [
      { rotulo: 'Conversar e entender o motivo', dica: 'pode ser um problema pessoal',
        fazer: () => { if (Math.random() < 0.6) { mexeSat(f, 6); return `${f.nome} estava com problemas de transporte. Vocês ajustaram o horário e os atrasos acabaram.`; }
          return 'Prometeu melhorar. Vamos ver...'; } },
      { rotulo: 'Dar uma advertência formal', dica: `${f.nome} −8 · o resto da equipe +2`,
        fazer: () => { mexeSat(f, -8); equipe().filter(x => x !== f).forEach(x => mexeSat(x, 2)); return 'Advertência assinada. O recado foi dado para todos.'; } },
      { rotulo: 'Descontar do salário', dica: `ganha ${fmt(Math.round(f.salario / 30))} · ${f.nome} −15`,
        fazer: () => { ganhar(Math.round(f.salario / 30)); mexeSat(f, -15); return 'O desconto veio no contracheque, e a cara feia também.'; } },
    ],
  },
);
