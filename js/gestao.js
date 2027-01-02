// =============================================================
//  GESTÃO — RH, comercial, organização da equipe e processos
//  trabalhistas. Empresa que cresce sem processo vira bagunça.
// =============================================================

const GESTAO = {
  rh: { nome: 'Analista de RH', icone: '🧑‍💼', salario: 1400, minEquipe: 2,
    desc: 'Organiza a equipe todo dia, segura a insatisfação e evita processo trabalhista' },
  comercial: { nome: 'Vendedor(a) comercial', vaga: 'Vendas externas', icone: '🤝', salario: 1300, procura: 0.08, procuraB2B: 0.15,
    desc: 'Vai atrás de clientes: mais procura todo dia' },
  supervisor: { nome: 'Supervisor(a) de equipe', vaga: 'Supervisão da equipe', icone: '🧑‍🏫', salario: 1700, minEquipe: 3, capacidade: 0.1,
    desc: 'Coordena o time no salão: +10% no atendimento da equipe e a organização cai pela metade' },
  seguranca: { nome: 'Segurança', icone: '💂', salario: 1100, procura: 0.03,
    desc: 'Acaba com furtos e confusão; cliente que se sente seguro volta (+3% de procura)' },
  contador: { nome: 'Contador(a)', vaga: 'Contabilidade', icone: '🧮', salario: 1500, imposto: 0.12,
    desc: 'Planejamento tributário: −12% no imposto do Simples (no MEI a taxa já é fixa)' },
  // v1.35: equipes para empresa que cresceu
  manutencao: { nome: 'Equipe de manutenção', icone: '🛠️', salario: 2200,
    desc: 'Cuida da sala e dos equipamentos: cano estourado, quebra e apagão acontecem bem menos, e a estrutura corporativa sai 20% mais barata' },
  producaoLive: { nome: 'Produtor(a) de lives', vaga: 'Produção de lives', icone: '🎥', salario: 1900, live: 0.3,
    desc: 'Câmera, roteiro e chat moderado: +30% de público nas lives' },
  marketingEq: { nome: 'Analista de marketing', icone: '📣', salario: 2400, procura: 0.05,
    desc: '+5% de procura e cuida da imagem: concorrente, avaliação negativa e crises acontecem bem menos' },
  // v1.77: corta a complexidade de gestão das empresas grandes
  diretor: { nome: 'Diretor(a) de operações', vaga: 'Direção de operações', icone: '🧭', salario: 6000,
    desc: 'Coordena filiais, franquias e unidades: −35% na complexidade de gestão (vale a pena quando o faturamento passa de uns US$ 150 mil por mês)' },
  apoios: ['rh', 'comercial', 'supervisor', 'seguranca', 'contador', 'manutencao', 'producaoLive', 'marketingEq', 'diretor'],
  b2b: ['marketing', 'software', 'consultoria', 'solar', 'educacao', 'estudio', 'coworking'],
  nomes: ['Renata', 'Márcio', 'Patrícia', 'Fábio', 'Simone', 'Leandro', 'Vanessa', 'Otávio', 'Cristina', 'Gustavo', 'Sérgio', 'Débora', 'Wagner', 'Elaine'],
  sistema: 900,                    // sistema de gestão (compra única): bagunça cresce pela metade
  reuniao: { energia: 12, ganho: 18, intervalo: 7 },
  orgAviso: 50,                    // abaixo disso começam os erros
};

const ges = () => estado.gestao;
const ehB2B = () => GESTAO.b2b.includes(estado.segmento);

function garantirEstadoGestao() {
  const g = estado.gestao;
  if (!g || typeof g !== 'object') estado.gestao = {};
  const e = estado.gestao;
  GESTAO.apoios.forEach(t => { e[t] = e[t] || null; });
  e.org = Number.isFinite(e.org) ? Math.max(0, Math.min(100, e.org)) : 100;
  e.sistema = !!e.sistema;
  e.reuniao = Number.isFinite(e.reuniao) ? e.reuniao : -99;
  e.processos = Array.isArray(e.processos) ? e.processos : [];
  e.avisouOrg = !!e.avisouOrg;
}

// ---------- números ----------
const salariosGestao = () => GESTAO.apoios.reduce((s, t) => s + (ges()[t] ? ges()[t].salario : 0), 0);
const multComercial = () => !ges() ? 1
  : (ges().comercial ? 1 + (ehB2B() ? GESTAO.comercial.procuraB2B : GESTAO.comercial.procura) : 1) * (ges().seguranca ? 1 + GESTAO.seguranca.procura : 1) * (ges().marketingEq ? 1 + GESTAO.marketingEq.procura : 1);
// supervisor só faz diferença com time de verdade no salão
const multSupervisor = () => ges() && ges().supervisor && equipe().length >= 2 ? 1 + GESTAO.supervisor.capacidade : 1;
const descontoContador = () => ges() && ges().contador ? GESTAO.contador.imposto : 0;
const organizacaoConta = () => equipe().length >= 2;
// equipe desorganizada atende menos: até −20% na capacidade da equipe
const multOrganizacao = () => ges() && organizacaoConta() ? 0.8 + 0.2 * ges().org / 100 : 1;
const quedaOrgDia = () => {
  const n = equipe().length;
  if (n < 2) return 0;
  let q = 0.14 * (n - 1);
  if (estado.sala.sujeira >= LIMPEZA.aviso) q += 0.1;
  if (ges().supervisor) q /= 2;
  q *= multGrupoOrg();   // sistemas da software house do grupo
  return ges().sistema ? q / 2 : q;
};
const reuniaoPronta = () => estado.dia - ges().reuniao >= GESTAO.reuniao.intervalo;

// ---------- todo dia ----------
function gestaoDia(d) {
  const g = ges();
  if (!organizacaoConta()) g.org = Math.min(100, g.org + 0.6);
  else if (!d.fechado) g.org = Math.max(0, Math.min(100, g.org - quedaOrgDia() + (g.rh ? 0.45 : 0)));
  if (organizacaoConta() && g.org < GESTAO.orgAviso && !g.avisouOrg) {
    g.avisouOrg = true;
    estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Passei aí e vi um bate-cabeça danado: um faz, outro desfaz, ninguém sabe quem cuida do quê. Isso tem nome: falta de organização! Faz uma reunião com o pessoal, pensa num sistema de gestão ou contrata alguém de RH. 📋' });
    estado.naoLidas++;
  }
  if (g.org > 70) g.avisouOrg = false;
}

// ---------- processo trabalhista ----------
// chamado quando alguém sai da empresa (demitido ou pedindo as contas)
function riscoProcesso(f, demitido) {
  let r = demitido ? 0.12 : 0;
  if (f.satisfacao < 30) r += 0.22;
  if (f.salario < salarioMercado(f.hab) * 0.9) r += 0.15;
  if (estado.dia - (f.desde || estado.dia) > 90) r += 0.06;
  if (ges().rh) r *= 0.3;
  return Math.min(0.6, r * dif().eventos);
}
function talvezProcesso(f, demitido) {
  if (Math.random() >= riscoProcesso(f, demitido)) return;
  const valor = arred10(f.salario * (2 + Math.random() * 2) * dif().contas);
  ges().processos.push({ nome: f.nome, valor, chega: estado.dia + 8 + Math.floor(Math.random() * 15) });
}
const processoDaVez = () => ges() && ges().processos.find(p => p.chega <= estado.dia);

// eventos que entram na fila normal de imprevistos (eventos.js)
EVENTOS.push(
  {
    id: 'processo', icone: '⚖️', titulo: 'Processo trabalhista', especial: true, chance: 1, repetirApos: 1,
    cond: () => !!processoDaVez(),
    preparar: () => {
      const p = processoDaVez();
      if (!p) return null;
      ges().processos = ges().processos.filter(x => x !== p);
      return p;
    },
    texto: p => `${p.nome}, que trabalhou com você, entrou na Justiça do Trabalho pedindo ${fmt(p.valor)} (horas extras, salário abaixo do combinado e por aí vai). ${ges().rh ? 'Seu RH guardou a papelada toda em ordem.' : 'Você não tem muita papelada guardada...'}`,
    escolhas: p => {
      const acordo = arred10(p.valor * 0.6), adv = 400, chance = ges().rh ? 0.75 : 0.45;
      return [
        { rotulo: 'Fazer um acordo', dica: `${fmt(acordo)} · encerra hoje`, custo: acordo,
          fazer: () => { pagar(acordo); return `Acordo fechado com ${p.nome}. Doeu no bolso, mas acabou a dor de cabeça.`; } },
        { rotulo: 'Contratar advogado e ir até o fim', dica: `${fmt(adv)} de honorários · ${Math.round(chance * 100)}% de chance de ganhar`, custo: adv,
          fazer: () => {
            pagar(adv);
            if (Math.random() < chance) return `O juiz deu razão para você! Só pagou os honorários do advogado (${fmt(adv)}).`;
            const total = Math.round(p.valor * 1.3);
            pagar(total); mudarRep(-2);
            return `Perdeu a causa: pagou ${fmt(total)} com as custas, e a história correu pelo bairro (−2 de reputação). Funcionário bem tratado não processa!`;
          } },
      ];
    },
  },
  {
    id: 'bagunca', icone: '📋', titulo: 'Bate-cabeça na equipe', peso: () => organizacaoConta() && ges().org < GESTAO.orgAviso ? 6 : 0,
    repetirApos: 8, cond: () => organizacaoConta() && ges().org < GESTAO.orgAviso,
    preparar: () => ({ custo: arred10(Math.max(150, ticketAtual() * 4)) }),
    texto: c => `Ninguém sabia quem fazia o quê: um pedido saiu errado, outro foi feito duas vezes e o cliente ficou esperando. Vai custar ${fmt(c.custo)} para refazer. Organização da equipe: ${Math.round(ges().org)}%.`,
    escolhas: c => [
      { rotulo: 'Refazer e pedir desculpas', dica: `${fmt(c.custo)} · o cliente sai satisfeito`, custo: c.custo,
        fazer: () => { pagar(c.custo); ges().org = Math.min(100, ges().org + 5); return 'Pedido refeito e cliente feliz. A equipe aprendeu um pouco com o erro (+5 de organização).'; } },
      { rotulo: 'Deixar para lá', dica: 'sem custo · o cliente vai reclamar',
        fazer: () => { mudarRep(-3); return 'O cliente foi embora bravo e deixou uma avaliação de uma estrela (−3 de reputação).'; } },
    ],
  },
  {
    // com segurança contratado(a), não acontece
    id: 'furto', icone: '🦹', titulo: 'Furto na empresa!', peso: () => !ges().seguranca && estado.empresa.cnpj && estado.negocio.totalClientes > 30 ? 1.5 : 0,
    repetirApos: 35, cond: () => !ges().seguranca && !!estado.empresa.cnpj && estado.dinheiro > 300,
    preparar: () => ({ valor: arred10(Math.max(150, Math.min(estado.dinheiro * 0.04, ticketAtual() * 12 + 200))) }),
    texto: c => `Na correria do fim do dia, alguém aproveitou um descuido e levou ${fmt(c.valor)} ${op().presencial ? 'do caixa' : 'em equipamento e estoque'}. Ninguém viu nada...`,
    escolhas: c => {
      const def = GESTAO.seguranca, podeContratar = !def.minEquipe || equipe().length >= def.minEquipe;
      return [
        { rotulo: 'Registrar o B.O. e seguir', dica: `−${fmt(c.valor)}`, custo: c.valor,
          fazer: () => { pagar(c.valor); return `Prejuízo de ${fmt(c.valor)}. Com segurança na equipe, isso não teria acontecido (👥 Equipe › Gestão e apoio).`; } },
        ...(podeContratar ? [{ rotulo: 'Contratar segurança agora', dica: `−${fmt(c.valor)} · ${fmt(def.salario)}/mês daqui em diante`, custo: c.valor,
          fazer: () => { pagar(c.valor); const nome = novoApoio('seguranca'); return nome ? `Prejuízo de ${fmt(c.valor)}, mas ${nome} já começa amanhã: furto aqui, nunca mais.` : `Prejuízo de ${fmt(c.valor)}.`; } }] : []),
      ];
    },
  },
);

// ---------- ações ----------
// coloca a pessoa no cargo (sem mexer na tela); devolve o nome ou null
function novoApoio(tipo) {
  const g = ges(), def = GESTAO[tipo];
  if (g[tipo] || !estado.empresa.cnpj) return null;
  if (def.minEquipe && equipe().length < def.minEquipe) return null;
  const usados = new Set([...equipe().map(f => f.nome.split(' ')[0]), ...GESTAO.apoios.map(t => g[t] && g[t].nome)]);
  const livres = GESTAO.nomes.filter(n => !usados.has(n));
  const nome = livres.length ? sorteia(livres) : `${sorteia(GESTAO.nomes)} ${String.fromCharCode(65 + GESTAO.apoios.indexOf(tipo))}.`;   // v1.35: 8 cargos, o nome não pode acabar
  g[tipo] = { nome, salario: def.salario, desde: estado.dia };
  stat('contratados');
  registrar(flexDe(nome, `${nome} foi contratado(a) como ${def.nome[0].toLowerCase() + def.nome.slice(1)}.`));
  toast(flexDe(nome, `${nome} chegou: ${def.nome}`), def.icone);
  return nome;
}
function contratarApoio(tipo) {
  const aviso = !ges()[tipo] && avisoContratacao(GESTAO[tipo].salario);   // v2.04: cargo caro com caixa curto pede confirmação
  if (aviso && confirmando !== 'novo:' + tipo) { confirmando = 'novo:' + tipo; abrirEquipe(true); return; }
  confirmando = null;
  if (!novoApoio(tipo)) return;
  salvar(); render(); abrirEquipe();
}
function dispensarApoio(tipo) {
  const g = ges(), p = g[tipo];
  if (!p) return;
  if (confirmando !== 'apoio:' + tipo) { confirmando = 'apoio:' + tipo; abrirEquipe(true); return; }
  confirmando = null;
  estado.dinheiro -= p.salario;
  g[tipo] = null;
  registrar(`Dispensa: ${p.nome} (${flexDe(p.nome, GESTAO[tipo].nome)}). Rescisão: ${fmt(p.salario)}.`);
  salvar(); render(); abrirEquipe();
}
function fazerReuniao() {
  if (!reuniaoPronta() || estado.energia < GESTAO.reuniao.energia) return;
  estado.energia -= GESTAO.reuniao.energia;
  ges().reuniao = estado.dia;
  ges().org = Math.min(100, ges().org + GESTAO.reuniao.ganho);
  equipe().forEach(f => { f.satisfacao = Math.min(100, f.satisfacao + 3); });
  registrar('📋 Reunião de alinhamento com a equipe.');
  toast(`Equipe alinhada: +${GESTAO.reuniao.ganho} de organização`, '📋');
  salvar(); render(); abrirEquipe();
}
function comprarSistema() {
  if (ges().sistema || estado.dinheiro < GESTAO.sistema) return;
  estado.dinheiro -= GESTAO.sistema;
  ges().sistema = true;
  ges().org = Math.min(100, ges().org + 10);
  registrar('💻 Sistema de gestão implantado.');
  toast('Sistema de gestão implantado!', '💻');
  salvar(); render(); abrirEquipe();
}

// ---------- pedaço do painel da equipe ----------
function htmlGestaoEquipe() {
  if (!estado.empresa.cnpj) return '';
  const g = ges(), n = equipe().length;
  const card = tipo => {
    const def = GESTAO[tipo], p = g[tipo], conf = confirmando === 'apoio:' + tipo;
    const extra = tipo === 'comercial' ? ` (+${Math.round((ehB2B() ? def.procuraB2B : def.procura) * 100)}% de procura)` : '';
    const trava = def.minEquipe && n < def.minEquipe ? `a partir de ${def.minEquipe} funcionários` : '';
    if (p) return `<div class="ben-card ativo">
        <span class="ben-icone">${def.icone}</span>
        <div class="ben-info"><strong>${esc(p.nome)} · ${flexDe(p.nome, def.nome)}</strong><small>${def.desc}${extra} · ${fmt(p.salario)}/mês</small></div>
        <button class="btn-mini perigo ${conf ? 'confirmar' : ''}" data-dispensar-apoio="${tipo}">${conf ? `Confirmar? −${fmt(p.salario)}` : 'Dispensar'}</button>
      </div>`;
    const risco = confirmando === 'novo:' + tipo;
    return `<div class="ben-card ${risco ? 'cand-risco' : ''}">
        <span class="ben-icone">${def.icone}</span>
        <div class="ben-info"><strong>${def.vaga || def.nome}</strong><small>${def.desc}${extra} · ${fmt(def.salario)}/mês${trava ? ' · ' + trava : ''}</small>${risco ? `<div class="aviso aviso-risco">${avisoContratacao(def.salario)}</div>` : ''}</div>
        <button class="btn-mini ${risco ? 'confirmar' : ''}" data-contratar-apoio="${tipo}" ${trava ? 'disabled' : ''}>${risco ? 'Contratar mesmo assim' : 'Contratar'}</button>
      </div>`;
  };
  const org = Math.round(g.org), cor = org >= 70 ? 'verde' : org >= GESTAO.orgAviso ? 'laranja' : 'vermelho';
  const bloco = organizacaoConta() ? `
    <div class="org-card">
      <div class="org-topo"><strong>📋 Organização da equipe</strong><span>${org}%</span></div>
      <div class="sat-trilho"><div class="sat-${cor}" style="width:${org}%"></div></div>
      <small>${org < GESTAO.orgAviso ? '⚠️ Bagunça: pedidos errados e a equipe rende menos.' : 'Equipe maior bagunça mais rápido.'} Rendimento da equipe: ${Math.round(multOrganizacao() * 100)}%.${g.rh ? ' O RH arruma um pouco todo dia.' : ''}</small>
      <div class="org-acoes">
        <button class="btn-mini" id="org-reuniao" ${!reuniaoPronta() || estado.energia < GESTAO.reuniao.energia ? 'disabled' : ''}>🗣️ ${reuniaoPronta() ? `Reunião de alinhamento · ⚡${GESTAO.reuniao.energia}` : `Próxima reunião em ${pl(GESTAO.reuniao.intervalo - (estado.dia - g.reuniao), 'dia')}`}</button>
        ${g.sistema ? '<span class="org-ok">💻 Sistema de gestão ativo</span>'
          : `<button class="btn-mini" id="org-sistema" ${estado.dinheiro < GESTAO.sistema ? 'disabled' : ''} title="A bagunça cresce pela metade">💻 Sistema de gestão · ${fmt(GESTAO.sistema)}</button>`}
      </div>
    </div>` : '';
  return `<h4>Gestão e apoio</h4>${bloco}<div class="lista-ben">${GESTAO.apoios.map(card).join('')}</div>`;
}
function ligarGestaoEquipe() {
  ui.overlay.querySelectorAll('[data-contratar-apoio]').forEach(b => b.onclick = () => contratarApoio(b.dataset.contratarApoio));
  ui.overlay.querySelectorAll('[data-dispensar-apoio]').forEach(b => b.onclick = () => dispensarApoio(b.dataset.dispensarApoio));
  const r = $('org-reuniao'), s = $('org-sistema');
  if (r) r.onclick = fazerReuniao;
  if (s) s.onclick = comprarSistema;
}
