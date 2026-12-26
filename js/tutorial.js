// =============================================================
//  TUTORIAL — dicas curtas que aparecem na hora certa nos
//  primeiros minutos, apontando o botão a usar
// =============================================================

const toqueNaTela = window.matchMedia('(pointer: coarse)').matches;
const tut = () => (estado.tutorial = estado.tutorial || { vistos: [], off: false });

// em ordem; cada dica aparece uma vez, quando "quando" vale, e some sozinha quando "feito" vale
const PASSOS_TUTORIAL = [
  { id: 'notebook', guia: true, icone: '💻', botao: 'Escolher o negócio', ir: () => abrirNotebook(), texto: () => 'Qual vai ser o seu negócio? As opções estão no notebook em cima da mesa.',
    quando: () => !estado.segmento, feito: () => !!estado.segmento },
  { id: 'celular', icone: '📱', texto: () => `O celular vibrou! ${toqueNaTela ? 'Toque' : 'Clique'} nele, em cima da mesa, para ler a mensagem.`,
    quando: () => estado.negocio.aberto && (estado.negocio.totalClientes || 0) >= 1 && estado.naoLidas > 0, feito: () => estado.naoLidas === 0 },
  // v2.05: passos até inaugurar (guia). Só contam como feitos quando a pessoa faz de verdade; "Entendi" só esconde por um tempo
  { id: 'reforma', guia: true, botao: 'Abrir a Reforma', ir: () => { abaObra = 'reparos'; abrirObra(); }, icone: '🔨', texto: () => { const p = passoAbertura(), r = p && REPAROS.find(x => x.id === p.alvo);
      return estado.sala.conservacao > 5 || (estado.obras || []).length ? `Boa! Falta pouco para a sala chegar a ${CONSERVACAO_ABRIR}%. Na 🔨 Reforma, faça também: ${r ? r.nome.toLowerCase() : 'mais um reparo'}.`
        : 'A sala está um caos. Abra a 🔨 Reforma: uma faxina e jogar fora as tralhas já bastam para abrir.'; },
    quando: () => (passoAbertura() || {}).id === 'reforma', feito: () => !!estado.segmento && limpezaPrevista() >= CONSERVACAO_ABRIR, alvo: '#b-reforma' },
  { id: 'movel', guia: true, botao: 'Comprar', ir: () => { const p = passoAbertura(); abaObra = 'moveis'; abrirObra(); if (p && p.alvo) iniciarColocacao(p.alvo); }, icone: '🛋️', texto: () => { const p = passoAbertura(); return `Agora o equipamento: em 🚀 Abertura, toque em ${p && p.alvo ? defMovel(p.alvo).nome : 'comprar'} e escolha o lugar na sala.`; },
    quando: () => (passoAbertura() || {}).id === 'movel', feito: () => !!estado.segmento && !kitQueFalta().length, alvo: '#b-abertura' },
  { id: 'empresa', guia: true, botao: 'Ver a papelada', ir: () => abrirAbertura(), icone: '📝', texto: () => 'Falta a papelada: em 🚀 Abertura, dê um nome à empresa e abra o CNPJ.',
    quando: () => (passoAbertura() || {}).id === 'empresa', feito: () => !!estado.empresa.cnpj, alvo: '#b-abertura' },
  { id: 'abertura', guia: true, botao: 'Ir para a inauguração', ir: () => abrirAbertura(), icone: '🚀', texto: () => 'Tudo pronto! Abra 🚀 Abertura e toque em Inaugurar.',
    quando: () => (passoAbertura() || {}).id === 'abertura', feito: () => estado.negocio.aberto, alvo: '#b-abertura' },
  { id: 'tempo', icone: '⏱️', texto: () => 'A loja abriu e o tempo está correndo! Use ⏸ ▶ ▶▶ no relógio para pausar ou acelerar os dias.',
    quando: () => estado.negocio.aberto, alvo: '.relogio-vel' },
  // v1.69: a dica da câmera vem depois da primeira venda (antes interrompia o primeiro passo)
  { id: 'camera', icone: toqueNaTela ? '👆' : '🖱️',
    texto: () => toqueNaTela
      ? 'Arraste com um dedo para girar a sala. Use dois dedos para aproximar; com zoom, um dedo move a câmera.'
      : 'Arraste para girar a sala, use a roda do mouse para aproximar (com zoom, arrastar move a câmera).',
    quando: () => estado.negocio.aberto && (estado.negocio.totalClientes || 0) >= 1, alvo: '.camera-ctl' },
  // v2.63: a ficha do personagem saiu do começo e virou este convite; "Deixar assim" fecha de vez
  { id: 'personagem', opcional: true, botao: 'Personalizar', ir: () => editarPersonagem(), icone: '🪪', texto: () => 'A primeira venda é sua! Quer escolher seu nome e seu visual?',
    quando: () => estado.inicio === 'personagem' && estado.negocio.aberto && (estado.negocio.totalClientes || 0) >= 1, feito: () => estado.inicio !== 'personagem' },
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
let passoAtual = null, chaveMostrada = '';
const adiados = {};   // v2.05: passo do guia escondido com "Entendi" volta depois de 45 s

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
    if (['reforma', 'movel', 'empresa'].includes(id)) evento('inicio_' + id);   // v2.63: passos por dia de entrada no painel
    if (PASSOS_TUTORIAL.every(x => x.opcional || tut().vistos.includes(x.id))) evento('tutorial_complete');
  }
  passoAtual = null;
  esconderTutorial();
  salvar();
}

const chavePasso = p => p.id + '|' + p.texto();
function mostrarPasso(p) {
  const chave = chavePasso(p), novo = passoAtual !== p || chaveMostrada !== chave;
  passoAtual = p; chaveMostrada = chave;
  if (novo) {
    elTutorial.innerHTML = `
      <span class="tut-icone">${p.icone}</span>
      <div class="tut-corpo">
        <p>${p.texto()}</p>
        <div class="tut-acoes"><button class="btn btn-mini btn-primario" id="tut-ok">${p.ir ? p.botao : 'Entendi'}</button><button class="btn-link" id="tut-pular">${p.opcional ? 'Deixar assim' : p.guia ? 'Agora não' : 'Pular dicas'}</button></div>
      </div>`;
    const adiar = () => { adiados[chave] = Date.now() + 45000; passoAtual = null; esconderTutorial(); };
    $('tut-ok').onclick = () => { if (p.ir) { esconderTutorial(); passoAtual = null; return p.ir(); } concluirPasso(p.id); };   // v2.50: o botão da dica já leva ao lugar
    $('tut-pular').onclick = () => { if (p.opcional) { delete estado.inicio; return concluirPasso(p.id); } if (p.guia) return adiar(); evento('tutorial_pular', { passo: p.id, ordem: PASSOS_TUTORIAL.indexOf(p) + 1 }); tut().off = true; passoAtual = null; esconderTutorial(); salvar(); };
    som('notificacao');
  }
  elTutorial.classList.remove('oculto');
  if (novo) elTutorial.parentElement.style.setProperty('--tut-alt', elTutorial.offsetHeight + 'px');   // v2.05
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
  // v2.05: registra cada passo até a inauguração, mesmo se a dica não estava na tela; quem já tinha a loja aberta não entra na conta
  if (!estado.negocio.aberto) t.guia = true;
  PASSOS_TUTORIAL.filter(p => p.guia && !t.vistos.includes(p.id) && p.feito()).forEach(p => { if (t.guia) concluirPasso(p.id); else t.vistos.push(p.id); });
  if (t.off) return esconderTutorial();
  // passo atual terminou sozinho (o jogador fez o que a dica pedia)
  if (passoAtual && passoAtual.feito && passoAtual.feito()) concluirPasso(passoAtual.id);
  // não atrapalha janelas, diálogos, a obra aberta ou a tela inicial
  if (!emJogo() || ocupado() || obraAberta || colocando) return esconderTutorial();
  const p = PASSOS_TUTORIAL.find(x => !t.vistos.includes(x.id) && x.quando() && !(x.feito && x.feito()) && !(x.guia && adiados[chavePasso(x)] > Date.now()));
  if (!p) { passoAtual = null; return esconderTutorial(); }
  mostrarPasso(p);
}
setInterval(() => { try { verificarTutorial(); } catch (e) {} }, 600);
