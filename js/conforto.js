// =============================================================
//  CONFORTO — a sala suja com o movimento (faxina e faxineira)
//  e benefícios que deixam a equipe feliz (ar-condicionado, café)
// =============================================================

const LIMPEZA = {
  maxSujeira: 35,            // a sujeira tira no máximo 35% da conservação
  base: 0.6,                 // pontos de sujeira por dia aberto...
  porCliente: 1 / 55,        // ...mais um pouco por cliente atendido
  aviso: 12,                 // avisa quando a sujeira passa disso
  energiaVoce: 30,           // limpar você mesmo, depois do expediente
  diarista: 120,             // + 40 por ponto maior
  faxineira: { salario: 900, nomes: ['Dona Cida', 'Dona Rosa', 'Seu Jorge', 'Dona Lurdes', 'Seu Antônio', 'Dona Neide', 'Seu Valdir', 'Dona Socorro'] },
};

const BENEFICIOS = [
  { id: 'ar', icone: '❄️', nome: 'Ar-condicionado', instalacao: 1800, mensal: 150, bonus: 0.3,
    desc: 'Equipe mais feliz todo dia e sem sofrer com o calor do verão (dezembro a março). Conta de luz mensal.' },
  { id: 'cafe', icone: '☕', nome: 'Café e lanche da equipe', instalacao: 0, porPessoa: 45, bonus: 0.25,
    desc: 'Grão de café, leite e biscoito na copa. Custo mensal por funcionário.' },
];

const conf = () => estado.equipe;
const temBeneficio = id => !!(conf().beneficios || {})[id];
const arFuncionando = () => temBeneficio('ar') && !temMod('ar_quebrado');
const verao = () => [11, 0, 1, 2].includes(mesDoAno());
const custoDiarista = () => LIMPEZA.diarista + 40 * Math.max(0, PONTOS.indexOf(pontoAtual()));

function garantirEstadoConforto() {
  const s = estado.sala;
  if (!numOk(s.sujeira)) s.sujeira = 0;
  if (!numOk(s.poeira)) s.poeira = 0;
  const e = estado.equipe;
  const b = e.beneficios;
  e.beneficios = b && typeof b === 'object' && !Array.isArray(b) ? { ar: !!b.ar, cafe: !!b.cafe } : { ar: false, cafe: false };
  const f = e.faxineira;
  if (f && (typeof f !== 'object' || !numOk(f.salario) || typeof f.nome !== 'string')) e.faxineira = null;
  if (e.faxineira === undefined) e.faxineira = null;
}

// ---------- sujeira ----------
function sujar(pontos) {
  const s = estado.sala;
  s.poeira += pontos;
  while (s.poeira >= 1 && s.sujeira < LIMPEZA.maxSujeira && s.conservacao > 0) {
    s.poeira--; s.sujeira++; s.conservacao--;
  }
  if (s.sujeira >= LIMPEZA.maxSujeira) s.poeira = 0;
}

function limparTudo() {
  const s = estado.sala;
  s.conservacao = Math.min(100, s.conservacao + s.sujeira);
  s.sujeira = 0; s.poeira = 0; s.avisouSujeira = false;
}

// chamado no fim de cada dia (aberto ou fechado)
function confortoDia(dia) {
  if (!estado.negocio.aberto) return;
  if (!dia.fechado) sujar((LIMPEZA.base + (dia.atendidos || 0) * LIMPEZA.porCliente) * dif().sujeira);
  if (conf().faxineira) limparTudo();
  const s = estado.sala;
  if (s.sujeira >= LIMPEZA.aviso && !s.avisouSujeira) {
    s.avisouSujeira = true;
    toast('A sala está ficando suja! Faça uma faxina em 🔨 Reforma.', '🧹');
    registrar(`A sala perdeu ${s.sujeira}% de conservação com a sujeira do dia a dia.`);
  }
  // primeiro dia de dezembro: aviso do verão
  const ano = Math.floor((estado.dia - 1) / 360);
  if (diaDoMes() === 1 && mesDoAno() === 11 && conf().avisoVerao !== ano && equipe().length) {
    conf().avisoVerao = ano;
    if (!arFuncionando()) {
      estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Chegou o verão! Sem ar-condicionado sua equipe vai derreter aí dentro e o humor vai junto. ☀️🥵' });
      estado.naoLidas++;
    }
  }
}

function limparSala(modo) {
  const s = estado.sala;
  if (!s.sujeira) return;
  if (modo === 'voce') {
    if (estado.energia < LIMPEZA.energiaVoce) return;
    estado.energia -= LIMPEZA.energiaVoce;
  } else {
    const c = custoDiarista();
    if (estado.dinheiro < c) return;
    estado.dinheiro -= c;
  }
  const ganho = s.sujeira;
  limparTudo();
  som('faxina');
  stat('faxinas');
  toast(`Sala limpinha! +${ganho}% de conservação`, '🧹');
  salvar(); render();
}

// efeito dos benefícios e do calor na satisfação de cada funcionário (dias abertos)
function confortoSatisfacao() {
  let pos = 0, neg = 0;
  if (arFuncionando()) pos += BENEFICIOS[0].bonus;
  else if (verao()) neg -= 0.5;
  if (temBeneficio('cafe')) pos += BENEFICIOS[1].bonus;
  return { pos, neg };
}

// ---------- custos mensais (entram no fechamento) ----------
function custoBeneficios() {
  let v = 0;
  if (temBeneficio('ar')) v += BENEFICIOS[0].mensal;
  if (temBeneficio('cafe')) v += Math.round(BENEFICIOS[1].porPessoa * (equipe().length + (conf().faxineira ? 1 : 0)) * multGrupoCafe());
  return v;
}
const salarioFaxineira = () => conf().faxineira ? Math.round(conf().faxineira.salario * multGrupoLimpeza()) : 0;   // lavanderia do grupo barateia

// ---------- ações do painel ----------
function contratarFaxineira() {
  if (conf().faxineira || !estado.empresa.cnpj) return;
  const usados = new Set(equipe().map(f => f.nome.split(' ')[0]));
  const nome = sorteia(LIMPEZA.faxineira.nomes.filter(n => !usados.has(n)));
  conf().faxineira = { nome, salario: LIMPEZA.faxineira.salario, desde: estado.dia };
  limparTudo();
  stat('contratados');
  registrar(flexDe(nome, `${nome} foi contratado(a) para a limpeza.`));
  toast(`${nome} chegou com balde e vassoura!`, '🧹');
  salvar(); render(); abrirEquipe();
}

function dispensarFaxineira() {
  const f = conf().faxineira;
  if (!f) return;
  if (confirmando !== 'faxineira') { confirmando = 'faxineira'; abrirEquipe(true); return; }
  confirmando = null;
  estado.dinheiro -= f.salario;
  conf().faxineira = null;
  registrar(flexDe(f.nome, `${f.nome} foi dispensado(a). Rescisão: ${fmt(f.salario)}.`));
  salvar(); render(); abrirEquipe();
}

function alternarBeneficio(id) {
  const b = BENEFICIOS.find(x => x.id === id);
  if (!b) return;
  const be = conf().beneficios;
  if (be[id]) {
    if (confirmando !== 'ben:' + id) { confirmando = 'ben:' + id; abrirEquipe(true); return; }
    be[id] = false;
    equipe().forEach(f => { f.satisfacao = Math.max(0, f.satisfacao - 8); });
    registrar(`${b.nome} cancelado. A equipe não gostou nada.`);
    toast(`${b.nome} cancelado: −8 de satisfação`, '😒');
  } else {
    if (estado.dinheiro < b.instalacao) return;
    estado.dinheiro -= b.instalacao;
    be[id] = true;
    equipe().forEach(f => { f.satisfacao = Math.min(100, f.satisfacao + 5); });
    stat('beneficios');
    registrar(`Novo benefício para a equipe: ${b.nome}.`);
    toast(`${b.nome} liberado! A equipe adorou.`, b.icone);
  }
  confirmando = null;
  salvar(); render(); abrirEquipe();
}

// ---------- pedaços de tela ----------
function htmlLimpeza() {
  if (!estado.negocio.aberto) return '';
  const s = estado.sala, fx = conf().faxineira, c = custoDiarista();
  if (fx) return `<div class="limpeza-card"><div class="limpeza-topo"><span>🧹</span><div><strong>Limpeza em dia</strong><small>${esc(fx.nome)} cuida da sala todos os dias.</small></div></div></div>`;
  return `
    <div class="limpeza-card ${s.sujeira >= LIMPEZA.aviso ? 'suja' : ''}">
      <div class="limpeza-topo"><span>🧹</span><div>
        <strong>Limpeza do dia a dia</strong>
        <small>${s.sujeira ? `A sujeira já tirou <b>${s.sujeira}%</b> da conservação.` : 'Sala limpinha. Ela suja um pouco a cada dia aberto, mais ainda com movimento.'}</small>
      </div></div>
      ${s.sujeira ? `<div class="limpeza-acoes">
        <button class="btn-mini" id="limpar-voce" ${estado.energia < LIMPEZA.energiaVoce ? 'disabled' : ''}>🧽 Limpar você mesmo · ⚡${LIMPEZA.energiaVoce}</button>
        <button class="btn-mini" id="limpar-diarista" ${estado.dinheiro < c ? 'disabled' : ''}>🧑‍🔧 Diarista · ${fmt(c)}</button>
      </div>` : ''}
      <small class="limpeza-dica">Cansou de limpar? Contrate uma faxineira em 👥 Equipe.</small>
    </div>`;
}
function ligarLimpeza(depois) {
  const v = $('limpar-voce'), d = $('limpar-diarista');
  if (v) v.onclick = () => { limparSala('voce'); depois(); };
  if (d) d.onclick = () => { limparSala('diarista'); depois(); };
}

function htmlConfortoEquipe() {
  if (!estado.empresa.cnpj) return '';
  const fx = conf().faxineira, confFx = confirmando === 'faxineira';
  const faxCard = fx
    ? `<div class="ben-card ativo">
        <span class="ben-icone">🧹</span>
        <div class="ben-info"><strong>${esc(fx.nome)} · limpeza</strong><small>Mantém a sala limpa todos os dias · ${fmt(fx.salario)}/mês</small></div>
        <button class="btn-mini perigo ${confFx ? 'confirmar' : ''}" id="fx-dispensar">${confFx ? `Confirmar? −${fmt(fx.salario)}` : 'Dispensar'}</button>
      </div>`
    : `<div class="ben-card">
        <span class="ben-icone">🧹</span>
        <div class="ben-info"><strong>Faxineira</strong><small>A sala fica limpa todo dia, sem gastar sua energia · ${fmt(LIMPEZA.faxineira.salario)}/mês</small></div>
        <button class="btn-mini" id="fx-contratar">Contratar</button>
      </div>`;
  const ben = BENEFICIOS.map(b => {
    const on = temBeneficio(b.id), confB = confirmando === 'ben:' + b.id;
    const custo = b.mensal ? `${fmt(b.mensal)}/mês` : `${fmt(b.porPessoa)}/pessoa/mês`;
    const quebrado = b.id === 'ar' && on && !arFuncionando();
    return `<div class="ben-card ${on ? 'ativo' : ''}">
      <span class="ben-icone">${b.icone}</span>
      <div class="ben-info"><strong>${b.nome}${quebrado ? ' · 🔧 quebrado' : ''}</strong><small>${b.desc} · ${custo}</small></div>
      ${on ? `<button class="btn-mini perigo ${confB ? 'confirmar' : ''}" data-ben="${b.id}">${confB ? 'Confirmar? −8 satisfação' : 'Cancelar'}</button>`
        : `<button class="btn-mini" data-ben="${b.id}" ${estado.dinheiro < b.instalacao ? 'disabled' : ''}>${b.instalacao ? `Instalar · ${fmt(b.instalacao)}` : 'Liberar'}</button>`}
    </div>`;
  }).join('');
  const calor = verao() && !arFuncionando() && equipe().length ? '<div class="aviso">🥵 É verão e a sala está um forno: sem ar-condicionado a satisfação da equipe cai todo dia.</div>' : '';
  return `<h4>Apoio e benefícios</h4>${calor}<div class="lista-ben">${faxCard}${ben}</div>`;
}
function ligarConfortoEquipe() {
  const c = $('fx-contratar'), d = $('fx-dispensar');
  if (c) c.onclick = contratarFaxineira;
  if (d) d.onclick = dispensarFaxineira;
  ui.overlay.querySelectorAll('[data-ben]').forEach(b => b.onclick = () => alternarBeneficio(b.dataset.ben));
}
