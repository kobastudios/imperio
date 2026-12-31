// =============================================================
//  v2.67 · SETE DIAS DE HISTÓRIA: "A festa da rua". Um capítulo por
//  dia de verdade, com uma decisão e um prêmio. As escolhas voltam no
//  último capítulo. Quem falta não perde nada: o próximo capítulo
//  espera. Fica na conta (não recomeça num jogo novo).
//  Só começa no nível 3, bem depois da inauguração. Carrega antes de game.js.
// =============================================================
const HISTORIA = { nivelMin: 3, calma: 35, item: 'barracaFesta', ouroFinal: 20 };
const TEMAS_FESTA = {
  musica: { nome: 'música', atracao: 'a banda' },
  comida: { nome: 'comida', atracao: 'o forno das pizzas' },
  jogos: { nome: 'brincadeiras', atracao: 'o pula-pula' },
};
// prêmio em dias de lucro, para valer em qualquer tamanho de negócio
const valorHistoria = dias => Math.round(Math.max(250, lucroDiarioEstimado() * 1.2) * dias / 10) * 10;
const temaFesta = () => TEMAS_FESTA[escolhaHist(1)] || TEMAS_FESTA.musica;

// opção: id (guardado), rotulo, dinheiro (em dias), rep, ouro, custo (em dias), fim (o que aconteceu)
const CAPITULOS = [
  { icone: '🚩', titulo: 'Uma ideia do Tio Ernesto', amanha: 'uma vizinha vem reclamar.',
    texto: () => '“Esta rua anda quieta demais. Já teve festa aqui, com barraca, bandeirinha e a vizinhança toda. Vamos fazer outra? Em sete dias dá tempo. Só preciso que você escolha a atração.”',
    opcoes: () => [
      { id: 'musica', rotulo: 'Música ao vivo', rep: 2, fim: 'Tio Ernesto conhece uma banda. Quer dizer, conhece o baterista. “É meio caminho andado!”' },
      { id: 'comida', rotulo: 'Comida boa', dinheiro: 1, fim: 'Três vizinhos já querem alugar barraca, e o primeiro pagou adiantado.' },
      { id: 'jogos', rotulo: 'Brincadeiras para as crianças', ouro: 5, fim: 'As crianças da rua souberam antes dos adultos. Agora não dá mais para cancelar.' },
    ] },
  { icone: '👵', titulo: 'A janela do segundo andar', amanha: 'os cartazes chegam da gráfica.',
    texto: () => 'Dona Zulmira mora em cima da padaria e dorme às nove. “Festa? Aqui? Com esse barulho?” Sem ela, metade da rua não participa.',
    opcoes: () => [
      { id: 'cedo', rotulo: 'Prometer que acaba às nove', rep: 2, fim: '“Nove em ponto”, ela respondeu. E anotou o horário num papel, para cobrar depois.' },
      { id: 'juri', rotulo: 'Convidar para julgar o concurso de bolos', ouro: 5, fim: 'Não existia concurso de bolos. Agora existe, e a Dona Zulmira já escreveu o regulamento.' },
    ] },
  { icone: '🪧', titulo: 'O cartaz errado', amanha: 'o tempo vai fechar.',
    texto: () => `Chegaram os cartazes da festa. Bonitos, coloridos, com ${temaFesta().nome} em destaque. E com a data errada em todos os duzentos.`,
    opcoes: () => [
      { id: 'piada', rotulo: 'Corrigir à caneta, com um recado engraçado', rep: 3, fim: '“A gráfica errou, a festa não.” O cartaz virou foto no celular de meio bairro.' },
      { id: 'refazer', rotulo: 'Pedir para a gráfica refazer', dinheiro: 1, fim: 'A gráfica refez tudo e ainda devolveu uma parte do dinheiro, de vergonha.' },
    ] },
  { icone: '🌧️', titulo: 'A chuva da tarde', amanha: 'aparece alguém com uma proposta.',
    texto: () => 'O céu desabou com as barracas ainda na calçada. Os vizinhos correm para salvar as lonas, e Tio Ernesto segura uma mesa na cabeça como se fosse chapéu.',
    opcoes: () => [
      { id: 'abrigo', rotulo: 'Guardar tudo no seu negócio', rep: 3, fim: 'Por uma noite, a sua empresa virou depósito de bandeirinha. No dia seguinte, todo mundo passou para agradecer.' },
      { id: 'mutirao', rotulo: 'Organizar um mutirão', ouro: 5, fim: 'Em vinte minutos estava tudo seco e guardado. Nem a Dona Zulmira ficou na janela: desceu para ajudar.' },
    ] },
  { icone: '🤵', titulo: 'O patrocinador', amanha: 'é a véspera, e nada pode dar errado.',
    texto: () => 'Uma rede grande quer pagar a festa inteira. Em troca, o nome dela fica na frente de tudo, e o da rua sai do cartaz.',
    opcoes: () => [
      { id: 'recusar', rotulo: 'Agradecer e recusar', rep: 4, fim: '“A festa é da rua”, você respondeu. Tio Ernesto não disse nada, mas passou o resto do dia sorrindo.' },
      { id: 'aceitar', rotulo: 'Aceitar o dinheiro', dinheiro: 2, fim: 'O dinheiro resolve muita coisa. O cartaz ficou com o nome da rede, e Tio Ernesto leu duas vezes, em silêncio.' },
    ] },
  { icone: '🔧', titulo: 'A véspera', amanha: 'é dia de festa!',
    texto: () => ({ musica: 'A banda ligou: o vocalista perdeu a voz. A festa é amanhã.', comida: 'O forno das pizzas não acende. A festa é amanhã.', jogos: 'O pula-pula chegou com um rasgo no meio. A festa é amanhã.' })[escolhaHist(1)] || 'A banda ligou: o vocalista perdeu a voz. A festa é amanhã.',
    opcoes: () => [
      { id: 'vizinhos', rotulo: 'Pedir ajuda aos vizinhos', rep: 2, ouro: 5, fim: ({ musica: 'O padeiro canta. Ninguém sabia. Nem ele.', comida: 'A padaria emprestou o forno dela, e o padeiro veio junto.', jogos: 'A costureira da esquina fechou o rasgo em dez minutos. Ficou melhor que antes.' })[escolhaHist(1)] || 'O padeiro canta. Ninguém sabia. Nem ele.' },
      { id: 'resolver', rotulo: 'Resolver por conta própria', dinheiro: 1, fim: 'Você passou a noite nisso e resolveu. O fornecedor, sem graça, devolveu o sinal.' },
    ] },
  { icone: '🎉', titulo: 'A festa da rua', final: true,
    texto: () => [
      `A rua acordou cheia de bandeirinhas, e ${temaFesta().atracao} foi um sucesso.`,
      escolhaHist(2) === 'juri' ? 'Dona Zulmira provou catorze bolos e deu nota para todos.' : 'Às nove em ponto, Dona Zulmira abriu a janela e pediu para a festa continuar mais um pouco.',
      escolhaHist(5) === 'aceitar' ? 'Alguém virou o cartaz do patrocinador e escreveu o nome da rua atrás.' : 'No cartaz, só o nome da rua, como tinha que ser.',
      `No fim, Tio Ernesto subiu numa cadeira: “Palmas para ${estado.nome || 'quem acreditou'}, que trouxe esta festa de volta!”`,
    ].join(' ') },
];

// ---------- progresso (na conta) ----------
function hist() {
  const c = conta(); let h = c.historia;
  if (!h || typeof h !== 'object') h = c.historia = {};
  h.cap = Number.isFinite(h.cap) ? Math.max(0, Math.min(CAPITULOS.length, Math.floor(h.cap))) : 0;
  if (typeof h.dia !== 'string') h.dia = '';
  if (!h.esc || typeof h.esc !== 'object') h.esc = {};
  return h;
}
const escolhaHist = n => hist().esc[n];
// duas cópias da conta (aparelho e nuvem): vale a que está mais adiante
const juntarHistoria = (a, b) => { const n = x => x && Number.isFinite(x.cap) ? x.cap : -1; return n(b) > n(a) ? b : a; };
const historiaLiberada = () => emJogo() && !!estado.conta && !!estado.negocio.aberto && (hist().cap > 0 || temVantagem(HISTORIA.nivelMin));
const capituloPronto = () => historiaLiberada() && hist().cap < CAPITULOS.length && hist().dia !== hojeTexto();

function htmlHistoria() {
  if (!historiaLiberada() || hist().cap >= CAPITULOS.length) return '';
  const n = hist().cap, c = CAPITULOS[n];
  if (capituloPronto()) return `<li class="obj ativo historia"><span class="obj-icone">${c.icone}</span><div><strong>${c.titulo}</strong><small>A festa da rua · capítulo ${n + 1} de ${CAPITULOS.length}</small></div><button class="btn-mini" data-capitulo>Ler</button></li>`;
  return `<li class="obj amanha"><span class="obj-icone">🚩</span><div><strong>A festa da rua</strong><small>Capítulo ${n + 1} de ${CAPITULOS.length} amanhã: ${CAPITULOS[n - 1].amanha}</small></div></li>`;
}

const dicaCapitulo = o => [o.dinheiro ? `recebe ${fmt(valorHistoria(o.dinheiro))}` : '', o.rep ? `+${o.rep} de reputação` : '', o.ouro ? `+${o.ouro} barras de ouro` : ''].filter(Boolean).join(' · ');
function premiarCapitulo(o, motivo) {
  if (o.dinheiro) ganhar(valorHistoria(o.dinheiro));
  if (o.rep) mudarRep(o.rep);
  if (o.ouro) ganharDiamantes(o.ouro, motivo);
}

function abrirCapitulo() {
  if (!capituloPronto()) return;
  const n = hist().cap, c = CAPITULOS[n], num = n + 1, dia = hojeTexto();
  const selo = `<div class="evento-selo">A festa da rua · ${num} de ${CAPITULOS.length}</div>`;
  const concluir = (id, premio) => {
    const h = hist();
    if (h.cap !== n) return false;   // dois toques seguidos não avançam dois capítulos
    h.cap = num; h.dia = dia; if (id) h.esc[num] = id;
    premiarCapitulo(premio, `a festa da rua, capítulo ${num}`);
    if (c.final) darItemConta(HISTORIA.item);
    salvarConta();
    registrar(`🚩 A festa da rua, capítulo ${num}: ${c.titulo}.`);
    if (typeof evento === 'function') evento(`historia_cap_${num}`, id ? { tipo: id } : {});
    salvar(); render();
    return true;
  };
  som('evento');
  if (c.final) {
    const mv = defMovel(HISTORIA.item), premio = { ouro: HISTORIA.ouroFinal, rep: 3 };
    abrirOverlay(`
      <div class="card card-evento card-historia">
        ${selo}
        <div class="card-emoji evento-emoji">${c.icone}</div>
        <h2>${c.titulo}</h2>
        <p class="evento-texto">${esc(c.texto())}</p>
        <div class="premio-nivel"><small>Você ganhou</small><ul><li>${mv.icone} ${mv.nome}, só para quem fez a festa</li><li>💎 +${premio.ouro} barras de ouro</li><li>⭐ +${premio.rep} de reputação</li></ul></div>
        <div class="acoes"><button class="btn btn-primario" id="hist-fim">Guardar os prêmios</button></div>
      </div>`);
    $('hist-fim').onclick = () => {
      if (!concluir('', premio)) return;
      fecharOverlay(); som('festa'); confete(140, 3000);
      toast(`${mv.nome}: já está em Reforma › Móveis`, mv.icone);
    };
    return;
  }
  const ops = c.opcoes();
  abrirOverlay(`
    <div class="card card-evento card-historia">
      ${selo}
      <div class="card-emoji evento-emoji">${c.icone}</div>
      <h2>${c.titulo}</h2>
      <p class="evento-texto">${esc(c.texto())}</p>
      <div class="evento-pergunta">O que você faz?</div>
      <div class="evento-escolhas">${ops.map((o, i) => `
        <button class="evento-escolha" data-cap="${i}"><span class="ev-num">${i + 1}</span>
          <span class="ev-txt"><strong>${esc(o.rotulo)}</strong><span class="ev-chips">${chipsDica(dicaCapitulo(o))}</span></span></button>`).join('')}</div>
    </div>`);
  ui.overlay.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => {
    const o = ops[+b.dataset.cap], ganhou = dicaCapitulo(o);
    if (!concluir(o.id, o)) return;
    som('moeda');
    abrirOverlay(`
      <div class="card card-evento card-historia">
        ${selo}
        <div class="card-emoji evento-emoji">${c.icone}</div>
        <h2>${c.titulo}</h2>
        <p class="evento-resultado">${esc(o.fim)}</p>
        <div class="ev-chips hist-ganho">${chipsDica(ganhou)}</div>
        <p class="sub-card">Amanhã, ${c.amanha} Se não der para vir, o capítulo espera por você.</p>
        <div class="acoes"><button class="btn btn-primario" id="hist-ok">Continuar</button></div>
      </div>`);
    $('hist-ok').onclick = fecharOverlay;
  });
}

// abre sozinho só depois de um tempo sem janela nenhuma, para não empilhar com bônus, encomenda e nível
let calmaHistoria = 0;
function verificarHistoria(dt) {
  const livre = capituloPronto() && !ocupado() && !colocando && !obraAberta && !document.hidden
    && !(typeof ausenciaPendente !== 'undefined' && ausenciaPendente) && !bonusPendente() && !encomendaPronta();
  calmaHistoria = livre ? calmaHistoria + dt : 0;
  if (calmaHistoria >= HISTORIA.calma) { calmaHistoria = 0; abrirCapitulo(); }
}
setInterval(() => { try { verificarHistoria(1); } catch (e) {} }, 1000);
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-capitulo]') && !ocupado()) abrirCapitulo(); });
