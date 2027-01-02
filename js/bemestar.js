// =============================================================
//  BEM-ESTAR DA EQUIPE E FREELANCERS
//  Cada tipo de móvel cuida de uma necessidade de quem trabalha
//  na sala (descanso, copa, verde, lazer...). E, nos dias de
//  muito movimento, dá para chamar freelancers pagos por diária.
// =============================================================

// Categorias de bem-estar: os pontos somam 100. Um item por categoria basta para equipe de até 3 pessoas;
// de 4 em diante, são precisos 2 itens para valer o total.
const BEM_ESTAR = [
  { id: 'descanso', icone: '🛋️', nome: 'Canto de descanso', tipos: ['sofa', 'puff', 'poltrona', 'rede', 'sofaL', 'massagem', 'bancoJardim', 'chesterfield'], max: 20 },
  { id: 'copa', icone: '🧃', nome: 'Copa', tipos: ['frigobar', 'bebedouro', 'geladeira', 'cafeteira', 'snacks', 'mesaAlmoco', 'microondas', 'bistro', 'pia', 'fruteira', 'cozinhaEquipe', 'ilhaCozinha', 'mesaRefeitorio', 'cafeBarista', 'adega', 'microRetro', 'geladeiraRetro', 'snacksBebidas', 'espresso'], max: 20 },
  { id: 'verde', icone: '🪴', nome: 'Verde', tipos: ['planta', 'mureta', 'aquario', 'aquarioFundador', 'costela', 'jardim', 'bonsai', 'oliveira'], max: 15 },
  { id: 'lazer', icone: '🎮', nome: 'Lazer', tipos: ['videogame', 'pingpong', 'pebolim', 'dardos', 'sinuca', 'esteira', 'bicicleta', 'setupGamer', 'arcade'], max: 15 },
  { id: 'luz', icone: '💡', nome: 'Boa iluminação', tipos: ['luminaria', 'neon', 'arco', 'lareira', 'divisoria_led', 'divisoria_neon', 'posteJardim'], max: 10 },
  { id: 'arte', icone: '🖼️', nome: 'Capricho na decoração', tipos: ['tapete', 'estante', 'trofeu', 'placa', 'estatua', 'coroa', 'relogio', 'lousa', 'nichos', 'biombo', 'escultura', 'vitrola', 'piano', 'globo', 'mesaCentro', 'quadroBranco', 'telao', 'divisoria_ripado', 'divisoria_ripado_curta', 'robo', 'mesaMarmore', 'trofeuEstrela', 'notaEmoldurada', 'maqueteCidade', 'mesaPresidente', 'sinoBolsa', 'globoDourado', 'bustoFundador', 'miniaturaJato'], max: 10 },
  { id: 'armario', icone: '🗄️', nome: 'Armários da equipe', tipos: ['armario', 'cabideiro', 'arquivo'], max: 10 },
];
// v1.64 · Pack Decoração: cada item novo cuida de uma necessidade
[['verde', ['monstera', 'cactos', 'orquidea', 'cerejeira', 'gaiola', 'fonteZen']], ['luz', ['luminariaGlobos', 'aparadorAbajur', 'lanternaPedra', 'totemMarca']],
  ['arte', ['vasosCeramica', 'cavalete', 'espelhoChao', 'tapeteRedondo', 'estanteEscada', 'cristaleira', 'mastroBandeira', 'carrinhoBar', 'telescopio']], ['lazer', ['mesaXadrez']]]
  .forEach(([id, tipos]) => BEM_ESTAR.find(c => c.id === id).tipos.push(...tipos));
// v2.39: tapetes e itens de parede novos também contam como capricho na decoração
BEM_ESTAR.find(c => c.id === 'arte').tipos.push('tapeteListrado', 'tapeteGrande', 'passadeira', 'quadroAbstrato', 'prateleiraParede', 'tvParede', 'diplomaParede', 'recepcao');
// v2.65: doze itens novos
[['descanso', ['cadeiraSuspensa', 'namoradeira']], ['verde', ['jardineira', 'ficusLira', 'suportePlantas', 'carrinhoFlores', 'jardimParede']], ['luz', ['abajurLateral', 'luminariaTripe']], ['arte', ['tapetePelo', 'espelhoRedondo', 'relogioParede']]]
  .forEach(([id, tipos]) => BEM_ESTAR.find(c => c.id === id).tipos.push(...tipos));
// v2.72
[['lazer', ['jukebox', 'basquete']], ['arte', ['mapaParede', 'trioQuadros']]].forEach(([id, tipos]) => BEM_ESTAR.find(c => c.id === id).tipos.push(...tipos));
// v2.73
[['descanso', ['poltronaPalhinha', 'cadeiraFio', 'diva']], ['copa', ['filtroBarro', 'sorveteira', 'barSucos', 'carrinhoPipoca']], ['verde', ['samambaia', 'bananeira']], ['lazer', ['airHockey', 'karaoke', 'garraPelucia']], ['luz', ['neonParede']], ['arte', ['ferrorama', 'discosParede', 'divisoria_cobogo', 'divisoria_estante']]].forEach(([id, tipos]) => BEM_ESTAR.find(c => c.id === id).tipos.push(...tipos));
const categoriaBem = tipo => BEM_ESTAR.find(c => c.tipos.includes(tipo));

// 0 a 100. Móvel que já é posto de atendimento do segmento (ex.: a geladeira da cafeteria) não conta:
// ele é do cliente, não da equipe.
function bemEstar() {
  const o = op(), precisa = equipe().length >= 4 ? 2 : 1;
  const itens = BEM_ESTAR.map(c => {
    const daCategoria = estado.moveis.filter(m => c.tipos.includes(m.tipo));
    const n = daCategoria.filter(m => !(o && o.servico[m.tipo])).length;
    return { ...c, n, doCliente: daCategoria.length - n, precisa, pts: Math.round(c.max * Math.min(1, n / precisa)) };
  });
  return { total: itens.reduce((s, c) => s + c.pts, 0), itens };
}

function htmlBemEstar() {
  if (!equipe().length) return '';
  const b = bemEstar(), cor = b.total >= 60 ? 'verde' : b.total >= 25 ? 'laranja' : 'vermelho';
  const linhas = b.itens.map(c => {
    const nomes = c.tipos.map(t => defMovel(t)).filter(Boolean).map(d => d.nome.toLowerCase()).join(', ');
    return `<li class="${c.pts >= c.max ? 'ok' : ''}" title="Conta: ${nomes}">${c.pts >= c.max ? '✅' : c.pts ? '🟨' : '⬜'} ${c.icone} ${c.nome} <b>${c.pts}/${c.max}</b>${c.n < c.precisa ? `<small> · falta${c.precisa - c.n > 1 ? 'm' : ''} ${c.precisa - c.n}${c.doCliente && !c.n ? ' (os do salão são dos clientes)' : ''}</small>` : ''}</li>`;
  }).join('');
  return `
    <div class="org-card bem-card">
      <div class="org-topo"><strong>💚 Bem-estar da equipe</strong><span>${b.total}/100</span></div>
      <div class="sat-trilho"><div class="sat-${cor}" style="width:${b.total}%"></div></div>
      <small>Rende <b>+${Math.round((multAmbienteEquipe() - 1) * 100)}%</b> no atendimento, libera até <b>+15</b> no teto de satisfação e anima a equipe todo dia. ${b.itens[0].precisa > 1 ? 'Com 4 ou mais pessoas, cada categoria pede 2 itens.' : 'Com 4 ou mais pessoas, cada categoria vai pedir 2 itens.'} Compre em 🔨 Obra › Móveis (itens com 💚).</small>
      <ul class="bem-lista">${linhas}</ul>
    </div>`;
}

// ---------- freelancers (diária) ----------
const FREELA = { premio: 1.8, rende: 0.75, opcoes: [1, 2, 3] };
// como os freelancers aparecem na sala: colete laranja de "plantão"
const FREELA_VISUAIS = [
  { pele: '#e0ac69', cabelo: '#1c1c1c', camisa: '#ff7a1a', satisfacao: 70 },
  { pele: '#8d5524', cabelo: '#3d2817', camisa: '#ff7a1a', satisfacao: 70 },
  { pele: '#ffdbac', cabelo: '#d4a017', camisa: '#ff7a1a', satisfacao: 70 },
];

function garantirEstadoFreelas() {
  const f = estado.freelas;
  estado.freelas = f && typeof f === 'object' ? f : {};
  estado.freelas.auto = !!estado.freelas.auto;
  estado.freelas.max = FREELA.opcoes.includes(estado.freelas.max) ? estado.freelas.max : 2;
  if (estado.negocio) estado.negocio.freelasHoje = estado.negocio.freelasHoje || 0;
}
const custoFreela = () => estado.segmento ? arred10(cargo().salario / 22 * FREELA.premio) : 0;
const capFreela = () => estado.segmento ? cargo().capacidade * FREELA.rende * multAmbienteEquipe() : 0;
const freelasHoje = () => (estado.negocio && estado.negocio.freelasHoje) || 0;
const lugaresFreela = () => Math.max(0, vagasNaSala() - equipe().length);

// No começo do dia, com a procura sorteada: chama gente só se falta pessoa (não móvel) para atender
function chamarFreelas(demanda) {
  const n = estado.negocio;
  n.freelasHoje = 0;
  if (!estado.freelas.auto || !estado.empresa.cnpj || !estado.segmento) return;
  const cap = capacidade(), falta = demanda - cap.efetiva, folgaMoveis = cap.moveisTotal - cap.pessoas;   // freelancer também opera móvel parado
  if (falta <= 0.5 || folgaMoveis <= 0.5) return;
  const k = Math.min(estado.freelas.max, lugaresFreela(), Math.ceil(Math.min(falta, folgaMoveis) / Math.max(0.1, capFreela())));
  if (k <= 0) return;
  n.freelasHoje = k;
  if (!estado.freelas.avisou) {
    estado.freelas.avisou = true;
    toast(`Dia cheio: ${pl(k, 'freelancer')} vieram ajudar hoje (${fmt(custoFreela())} cada)`, '🧑‍💻');
  }
}
// No fim do dia: a diária entra na folha do mês
function pagarFreelas() {
  const n = estado.negocio, k = freelasHoje();
  if (!k) return;
  const custo = k * custoFreela();
  n.mes.salarios = (n.mes.salarios || 0) + custo;
  n.mes.freelas = (n.mes.freelas || 0) + custo;
  n.mes.freelaDias = (n.mes.freelaDias || 0) + k;
  n.freelasHoje = 0;
}

function htmlFreelas() {
  if (!estado.empresa.cnpj) return '';
  const f = estado.freelas, mes = estado.negocio.mes;
  return `
    <div class="org-card freela-card">
      <div class="org-topo"><strong>🧑‍💻 Freelancers por diária</strong>
        <label class="freela-chave"><input type="checkbox" id="freela-auto" ${f.auto ? 'checked' : ''}> chamar quando faltar gente</label></div>
      <small>Nos dias em que a procura passa do que a equipe dá conta, chegam freelancers para ajudar: ${fmt(custoFreela())} por pessoa por dia (mais caro que um salário, mas só nos dias cheios). Rendem ${Math.round(FREELA.rende * 100)}% de um funcionário, não cansam a equipe e precisam de lugar livre na sala (${lugaresFreela()} agora).</small>
      <div class="org-acoes">
        <span>Até</span>${FREELA.opcoes.map(k => `<button class="btn-mini ${f.max === k ? 'ativo' : ''}" data-freela-max="${k}">${k}</button>`).join('')}<span>por dia</span>
        ${mes.freelaDias ? `<span class="org-ok">Este mês: ${pl(mes.freelaDias, 'diária')} · ${fmt(mes.freelas)}</span>` : ''}
      </div>
    </div>`;
}
function ligarFreelas() {
  const a = $('freela-auto');
  if (a) a.onchange = () => { estado.freelas.auto = a.checked; salvar(); abrirEquipe(); };
  ui.overlay.querySelectorAll('[data-freela-max]').forEach(b => b.onclick = () => { estado.freelas.max = +b.dataset.freelaMax; salvar(); abrirEquipe(); });
}
