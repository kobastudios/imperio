// =============================================================
//  TUTORIAL — dicas curtas que aparecem na hora certa nos
//  primeiros minutos, apontando o botão a usar
// =============================================================

const toqueNaTela = window.matchMedia('(pointer: coarse)').matches;
const tut = () => (estado.tutorial = estado.tutorial || { vistos: [], off: false });

// em ordem; cada dica aparece uma vez, quando "quando" vale, e some sozinha quando "feito" vale
const PASSOS_TUTORIAL = [
  { id: 'notebook', icone: '💻', texto: () => `${toqueNaTela ? 'Toque' : 'Clique'} no notebook brilhando em cima da mesa para pesquisar os segmentos de negócio.`,
    quando: () => !estado.segmento, feito: () => !!estado.segmento },
  { id: 'celular', icone: '📱', texto: () => `O celular vibrou! ${toqueNaTela ? 'Toque' : 'Clique'} nele, em cima da mesa, para ler a mensagem.`,
    quando: () => estado.naoLidas > 0, feito: () => estado.naoLidas === 0 },
  { id: 'reforma', icone: '🔨', texto: () => 'A sala está um caos. Abra a 🔨 Reforma: uma faxina e jogar fora as tralhas já bastam para abrir. Depois compre o equipamento em Móveis.',
    quando: () => estado.segmento && estado.sala.conservacao < CONSERVACAO_ABRIR, feito: () => obraAberta || estado.sala.conservacao >= CONSERVACAO_ABRIR, alvo: '#b-reforma' },
  { id: 'abertura', icone: '🚀', texto: () => 'Sala limpa! Em 🚀 Abertura você vê os equipamentos que faltam, abre o CNPJ e inaugura.',
    quando: () => estado.segmento && estado.sala.conservacao >= CONSERVACAO_ABRIR && !estado.negocio.aberto, feito: () => estado.negocio.aberto, alvo: '#b-abertura' },
  { id: 'tempo', icone: '⏱️', texto: () => 'A loja abriu e o tempo está correndo! Use ⏸ ▶ ▶▶ no relógio para pausar ou acelerar os dias.',
    quando: () => estado.negocio.aberto, alvo: '.relogio-vel' },
  // v1.69: a dica da câmera vem depois da primeira venda (antes interrompia o primeiro passo)
  { id: 'camera', icone: toqueNaTela ? '👆' : '🖱️',
    texto: () => toqueNaTela
      ? 'Arraste com um dedo para girar a sala. Use dois dedos para aproximar; com zoom, um dedo move a câmera.'
      : 'Arraste para girar a sala, use a roda do mouse para aproximar (com zoom, arrastar move a câmera).',
    quando: () => estado.negocio.aberto && (estado.negocio.totalClientes || 0) >= 1, alvo: '.camera-ctl' },
  { id: 'limpeza', icone: '🧹', texto: () => `O movimento está sujando a sala, e fiscal e clientes reparam! ${toqueNaTela ? 'Toque' : 'Clique'} no 🧹 Sala lá em cima para limpar ou chamar a diarista.`,
    quando: () => estado.negocio.aberto && estado.sala.sujeira >= LIMPEZA.aviso, feito: () => estado.sala.sujeira < LIMPEZA.aviso, alvo: '.bolha-sala' },
  { id: 'energia', icone: '⚡', texto: () => `Sua energia está acabando. ${toqueNaTela ? 'Toque' : 'Clique'} na ⚡ lá em cima para ver como recuperar.`,
    quando: () => estado.negocio.aberto && estado.energia < 35, feito: () => estado.energia >= 60, alvo: '.bolha-energia' },
  { id: 'equipe', icone: '👥', texto: () => 'Clientes indo embora sem atendimento? Contrate alguém em 👥 Equipe para atender mais gente.',
    quando: () => estado.negocio.aberto && estado.negocio.avisouPerdidos && !equipe().length && estado.empresa.cnpj,
    feito: () => equipe().length > 0, alvo: '#b-equipe' },
  { id: 'organizacao', icone: '📋', texto: () => 'Sua equipe está crescendo e começou o bate-cabeça. Em 👥 Equipe › Gestão faça uma reunião de alinhamento, ou contrate um RH.',
    quando: () => estado.negocio.aberto && equipe().length >= 2 && ges().org < 65, feito: () => ges().org >= 80, alvo: '#b-equipe' },
  { id: 'metas', icone: '🏆', texto: () => 'Primeiro mês fechado! Em 🏆 Metas você acompanha os níveis da carreira até o Império.',
    quando: () => estado.negocio.historico.length >= 1, alvo: '#b-metas' },
  { id: 'marketing', icone: '📣', texto: () => 'Quer mais clientes? Em 📣 Marketing dá para lançar panfletos, posts e anúncios. Escolha os que combinam com o seu público.',
    quando: () => estado.negocio.historico.length >= 1 && !mkt().ativas.length && estado.dinheiro > 1500,
    feito: () => mkt().ativas.length > 0, alvo: '#b-marketing' },
];

const elTutorial = (() => {
  const el = document.createElement('div');
  el.id = 'tutorial';
  el.className = 'tutorial oculto';
  $('palco').appendChild(el);
  return el;
})();
let passoAtual = null;

function limparAlvoTutorial() {
  document.querySelectorAll('.tut-alvo').forEach(e => e.classList.remove('tut-alvo'));
}

function esconderTutorial() {
  elTutorial.classList.add('oculto');
  limparAlvoTutorial();
}

function concluirPasso(id) {
  if (!tut().vistos.includes(id)) {
    tut().vistos.push(id);
    evento('tutorial_passo', { passo: id, ordem: PASSOS_TUTORIAL.findIndex(x => x.id === id) + 1 });   // v1.44: em que dica a pessoa para
    if (PASSOS_TUTORIAL.every(x => tut().vistos.includes(x.id))) evento('tutorial_complete');
  }
  passoAtual = null;
  esconderTutorial();
  salvar();
}

function mostrarPasso(p) {
  const novo = passoAtual !== p;
  passoAtual = p;
  if (novo) {
    elTutorial.innerHTML = `
      <span class="tut-icone">${p.icone}</span>
      <div class="tut-corpo">
        <p>${p.texto()}</p>
        <div class="tut-acoes"><button class="btn btn-mini btn-primario" id="tut-ok">Entendi</button><button class="btn-link" id="tut-pular">Pular dicas</button></div>
      </div>`;
    $('tut-ok').onclick = () => concluirPasso(p.id);
    $('tut-pular').onclick = () => { evento('tutorial_pular', { passo: p.id, ordem: PASSOS_TUTORIAL.indexOf(p) + 1 }); tut().off = true; passoAtual = null; esconderTutorial(); salvar(); };
    som('notificacao');
  }
  elTutorial.classList.remove('oculto');
  // a barra é redesenhada o tempo todo: reaplica o destaque no botão
  limparAlvoTutorial();
  const alvo = p.alvo && document.querySelector(p.alvo);
  if (alvo) {
    alvo.classList.add('tut-alvo');
    if (novo && alvo.closest('#barra')) alvo.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
}

function verificarTutorial() {
  if (!estado || estado.etapa !== 'jogo') return esconderTutorial();
  const t = tut();
  if (t.off) return esconderTutorial();
  // passo atual terminou sozinho (o jogador fez o que a dica pedia)
  if (passoAtual && passoAtual.feito && passoAtual.feito()) concluirPasso(passoAtual.id);
  // não atrapalha janelas, diálogos, a obra aberta ou a tela inicial
  if (!emJogo() || ocupado() || obraAberta || colocando) return esconderTutorial();
  const p = PASSOS_TUTORIAL.find(x => !t.vistos.includes(x.id) && x.quando() && !(x.feito && x.feito()));
  if (!p) { passoAtual = null; return esconderTutorial(); }
  mostrarPasso(p);
}
setInterval(() => { try { verificarTutorial(); } catch (e) {} }, 600);
