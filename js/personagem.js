// =============================================================
//  PERSONAGEM — criação (nome, pronome, aparência) e textos
//  flexionados conforme o jeito que a pessoa quer ser chamada
// =============================================================

const PRONOMES = [
  { id: 'ele', rotulo: 'Ele', exemplo: 'Empresário de sucesso' },
  { id: 'ela', rotulo: 'Ela', exemplo: 'Empresária de sucesso' },
];
const OPC_PELE = ['#fde3cf', '#ffdbac', '#f1c27d', '#e8b98f', '#e0ac69', '#c68642', '#a0663a', '#8d5524', '#5c3a1e', '#3b2414'];
const OPC_CABELO = ['#1c1c1c', '#3d2817', '#6b4423', '#a0522d', '#d4a017', '#f2d27a', '#e07a2f', '#b03a2e', '#9a9a9a', '#e8e1d0', '#2b5fb4', '#e86aa6', '#7b4bb7', '#2e9e6a'];
const OPC_CAMISA = ['#e8833a', '#2ea8e6', '#2fb36d', '#7b61ff', '#e84a5f', '#14b8a6', '#f472b6', '#2b2d42', '#ffd166', '#f7f4ee', '#8b5e3c', '#556b2f'];
const OPC_ESTILO = [
  { id: 'curto', rotulo: 'Curto' }, { id: 'longo', rotulo: 'Longo' }, { id: 'coque', rotulo: 'Coque' },
  { id: 'cacheado', rotulo: 'Cacheado' }, { id: 'cachosLongos', rotulo: 'Cachos longos' }, { id: 'moicano', rotulo: 'Moicano' },
  { id: 'rabo', rotulo: 'Rabo de cavalo' }, { id: 'trancas', rotulo: 'Tranças' }, { id: 'afro', rotulo: 'Black power' },
  { id: 'chanel', rotulo: 'Chanel' }, { id: 'espetado', rotulo: 'Espetado' }, { id: 'careca', rotulo: 'Raspado' },
];
const OPC_CALCA = ['#2f3b52', '#1c1c1c', '#4a6fa5', '#6b4f3a', '#8a8f98', '#e9e4d8', '#3f6b4a', '#7a2e3a', '#c2a878', '#5b3f8c'];
// v1.77: mais roupas, estampas, acessórios e cor do tênis
const OPC_ROUPA = [
  { id: 'camiseta', rotulo: '🧥 Jaqueta', cor: 'Cor da jaqueta' }, { id: 'social', rotulo: '👔 Camisa', cor: 'Cor da camisa' },
  { id: 'terno', rotulo: '🤵 Terno', cor: 'Cor do terno' }, { id: 'moletom', rotulo: '🧶 Moletom', cor: 'Cor do moletom' },
  { id: 'regata', rotulo: '🎽 Regata', cor: 'Cor da regata' }, { id: 'vestido', rotulo: '👗 Vestido', cor: 'Cor do vestido' },
];
const OPC_ESTAMPA = [{ id: 'liso', rotulo: 'Lisa' }, { id: 'listras', rotulo: 'Listras' }, { id: 'xadrez', rotulo: 'Xadrez' }, { id: 'bolinhas', rotulo: 'Bolinhas' }, { id: 'diagonal', rotulo: 'Diagonal' }];
const OPC_EXTRA = [
  { id: 'nenhum', rotulo: 'Nenhum' }, { id: 'oculos', rotulo: '👓 Óculos' }, { id: 'oculosSol', rotulo: '🕶️ Escuros' }, { id: 'bone', rotulo: '🧢 Boné' },
  { id: 'fone', rotulo: '🎧 Fone' }, { id: 'relogio', rotulo: '⌚ Relógio' }, { id: 'cachecol', rotulo: '🧣 Cachecol' }, { id: 'brincos', rotulo: '✨ Brincos' },
  // v1.86 · exclusivos da 💎 Loja (ficam na conta para sempre)
  { id: 'coroa', rotulo: '👑 Coroa', diamante: 150, retirado: true }, { id: 'cartola', rotulo: '🎩 Cartola', diamante: 100, retirado: true }, { id: 'colarOuro', rotulo: '📿 Colar de ouro', diamante: 60, retirado: true },
  // v1.87 · exclusivos novos, com cara de trabalho
  { id: 'headset', rotulo: '🎧 Headset de call', diamante: 80 }, { id: 'cracha', rotulo: '🏷️ Crachá dourado', diamante: 60 },
];
const OPC_SAPATO = ['#33302d', '#f2efe9', '#b8323f', '#2b5fb4', '#8b5e3c', '#2fb36d', '#ffd166', '#f472b6'];
const perfilPadrao = () => ({ pronome: 'ele', pele: '#f1c27d', cabelo: '#3d2817', estilo: 'curto', camisa: '#e8833a', calca: '#2f3b52', roupa: 'camiseta', estampa: 'liso', acess: 'nenhum', sapato: '#33302d' });
const perfil = () => (estado && estado.perfil) || perfilPadrao();

// "Sonhador(a)" → Sonhador / Sonhadora / Sonhadore · "Dono(a)" → Dono / Dona / Done
function flex(texto, pronome) {
  const p = pronome || perfil().pronome;
  return String(texto).replace(/(\p{L}+)\(a\)/gu, (_, palavra) => {
    if (p === 'ele') return palavra;
    const terminaO = /o$/.test(palavra);
    if (p === 'ela') return terminaO ? palavra.slice(0, -1) + 'a' : palavra + 'a';
    return terminaO ? palavra.slice(0, -1) + 'e' : palavra + 'e';
  });
}
// Pronome de funcionários e gerentes, pelo primeiro nome
const NOMES_FEMININOS = new Set(['Ana', 'Carla', 'Elisa', 'Gabi', 'Isabela', 'Kátia', 'Marina', 'Olívia', 'Rafaela', 'Tainá', 'Yasmin', 'Bia', 'Lara', 'Júlia', 'Luana', 'Camila', 'Paula', 'Sofia']);
const pronomeDe = nome => NOMES_FEMININOS.has(String(nome).split(' ')[0]) ? 'ela' : 'ele';
const flexDe = (nome, texto) => flex(texto, pronomeDe(nome));

// Torna um campo de texto de um objeto "vivo": sempre devolve a forma flexionada
function flexionarCampos(lista, campos) {
  lista.forEach(item => campos.forEach(c => {
    if (typeof item[c] !== 'string') return;
    const base = item[c];
    Object.defineProperty(item, c, { get: () => flex(base), configurable: true });
  }));
}

function garantirEstadoPersonagem() {
  if (!estado.perfil) estado.perfil = perfilPadrao();
}

// ---------- tela de criação ----------
function abrirCriacao(aoConcluir, editando = false) {
  const p = { ...perfilPadrao(), ...perfil() };
  let nome = editando ? estado.nome : '';
  const swatches = (lista, campo) => lista.map(c =>
    `<button type="button" class="swatch ${p[campo] === c ? 'ativo' : ''}" data-campo="${campo}" data-valor="${c}" style="--cor:${c}" aria-label="${c}"></button>`).join('');
  // Uma coluna só, centralizada: o boneco fica fixo em cima e as escolhas vêm em páginas
  // que se trocam para o lado (Você · Cabelo · Roupa), sem precisar rolar a tela.
  const PAGINAS = ['🪪 Você', '💇 Cabelo', '👕 Roupa', '✨ Estilo'];
  let pagina = 0;
  abrirOverlay(`
    <div class="card card-criacao">
      <h2>${editando ? '✏️ Editar personagem' : '🪪 Quem é você?'}</h2>
      <div class="criacao-previa">
        <canvas id="previa-personagem"></canvas>
        <button type="button" class="btn-mini" id="cri-aleatorio">🎲 Aleatório</button>
      </div>
      <div class="cri-passos" role="tablist">${PAGINAS.map((t, i) => `<button type="button" class="cri-passo" data-pagina="${i}">${t}</button>`).join('')}</div>
      <form class="criacao-form" id="form-criacao" novalidate>
        <div class="cri-paginas"><div class="cri-trilho" id="cri-trilho">
          <section class="cri-pagina">
            <label class="cri-rotulo" for="cri-nome">Nome</label>
            <input id="cri-nome" maxlength="20" placeholder="${editando ? 'Seu nome' : 'Seu nome (ou Alex)'}" autocomplete="off" value="${esc(nome)}" aria-describedby="cri-erro">
            <p class="cri-erro" id="cri-erro" role="alert" hidden>Escreva seu nome para começar.</p>
            <label class="cri-rotulo">Como o jogo fala de você</label>
            <div class="cri-opcoes" id="cri-pronome">${PRONOMES.map(o => `
              <button type="button" class="cri-opcao ${p.pronome === o.id ? 'ativo' : ''}" data-campo="pronome" data-valor="${o.id}">
                <strong>${o.rotulo}</strong><small>${o.exemplo}</small></button>`).join('')}</div>
            <label class="cri-rotulo">Tom de pele</label>
            <div class="cri-swatches">${swatches(OPC_PELE, 'pele')}</div>
          </section>
          <section class="cri-pagina">
            <label class="cri-rotulo">Estilo</label>
            <div class="cri-opcoes cri-opcoes-mini">${OPC_ESTILO.map(o => `
              <button type="button" class="cri-opcao ${p.estilo === o.id ? 'ativo' : ''}" data-campo="estilo" data-valor="${o.id}">${o.rotulo}</button>`).join('')}</div>
            <label class="cri-rotulo">Cor do cabelo</label>
            <div class="cri-swatches">${swatches(OPC_CABELO, 'cabelo')}</div>
          </section>
          <section class="cri-pagina">
            <div class="cri-opcoes">${OPC_ROUPA.map(o => `
              <button type="button" class="cri-opcao ${p.roupa === o.id ? 'ativo' : ''}" data-campo="roupa" data-valor="${o.id}">${o.rotulo}</button>`).join('')}</div>
            <label class="cri-rotulo" id="cri-rot-camisa">Cor da camiseta</label>
            <div class="cri-swatches">${swatches(OPC_CAMISA, 'camisa')}</div>
            <div id="cri-bloco-calca">
              <label class="cri-rotulo">Cor da calça</label>
              <div class="cri-swatches">${swatches(OPC_CALCA, 'calca')}</div>
            </div>
          </section>
          <section class="cri-pagina">
            <label class="cri-rotulo">Estampa da roupa</label>
            <div class="cri-opcoes cri-opcoes-mini">${OPC_ESTAMPA.map(o => `
              <button type="button" class="cri-opcao ${p.estampa === o.id ? 'ativo' : ''}" data-campo="estampa" data-valor="${o.id}">${o.rotulo}</button>`).join('')}</div>
            <label class="cri-rotulo">Acessório</label>
            <div class="cri-opcoes cri-opcoes-mini">${OPC_EXTRA.filter(o => !(o.retirado && acessTravado(o))).map(o => `
              <button type="button" class="cri-opcao ${p.acess === o.id ? 'ativo' : ''}" data-campo="acess" data-valor="${o.id}" ${acessTravado(o) ? 'data-travado="1"' : ''}>${acessTravado(o) ? `🔒 ${o.rotulo} · ${o.diamante} 💎` : o.rotulo}</button>`).join('')}</div>
            <label class="cri-rotulo">Cor do tênis</label>
            <div class="cri-swatches">${swatches(OPC_SAPATO, 'sapato')}</div>
          </section>
        </div></div>
        <div class="acoes">
          <button type="button" class="btn" id="cri-voltar">${editando ? 'Cancelar' : '‹ Voltar'}</button>
          <button type="button" class="btn btn-primario" id="cri-proximo">Próximo ›</button>
          <button class="btn btn-primario" type="submit" id="cri-fim">${editando ? 'Salvar' : 'Começar a jornada'}</button>
        </div>
      </form>
    </div>`);

  const canvas = $('previa-personagem');
  const previa = Iso.retrato ? Iso.retrato(canvas) : null;
  if (!previa) canvas.parentElement.classList.add('sem-previa');
  const irPara = i => {
    pagina = Math.max(0, Math.min(PAGINAS.length - 1, i));
    $('cri-trilho').style.transform = `translateX(${-pagina * 100}%)`;
    ui.overlay.querySelectorAll('.cri-pagina').forEach((s, k) => s.inert = k !== pagina);
    ui.overlay.querySelectorAll('.cri-passo').forEach((b, k) => b.classList.toggle('ativo', k === pagina));
    const ultima = pagina === PAGINAS.length - 1;
    // v1.69: "Começar a jornada" já aparece na primeira página (cabelo e roupa são opcionais)
    $('cri-proximo').hidden = ultima && !editando;
    $('cri-proximo').className = 'btn'; $('cri-proximo').textContent = pagina === 0 ? 'Personalizar ›' : 'Próximo ›';
    $('cri-fim').hidden = false;
    $('cri-voltar').hidden = pagina === 0 && !editando;
    $('cri-voltar').textContent = editando ? 'Cancelar' : '‹ Voltar';
    if (editando) $('cri-proximo').hidden = true;
  };
  ui.overlay.querySelectorAll('.cri-passo').forEach(b => b.onclick = () => irPara(+b.dataset.pagina));
  $('cri-proximo').onclick = () => irPara(pagina + 1);
  $('cri-voltar').onclick = () => { if (editando) { fechar(); fecharOverlay(); } else irPara(pagina - 1); };
  irPara(0);
  const atualizar = () => {
    ui.overlay.querySelectorAll('[data-campo]').forEach(b => b.classList.toggle('ativo', p[b.dataset.campo] === b.dataset.valor));
    const vestido = p.roupa === 'vestido';
    $('cri-bloco-calca').hidden = vestido;
    $('cri-rot-camisa').textContent = (OPC_ROUPA.find(r => r.id === p.roupa) || OPC_ROUPA[0]).cor;
    if (previa) previa.atualizar(p);
  };
  atualizar();
  ui.overlay.querySelectorAll('[data-campo]').forEach(b => b.onclick = () => { if (b.dataset.travado) { toast('Exclusivo: desbloqueie na 💎 Loja (toque no 💎 no topo da tela).', '💎'); return; } p[b.dataset.campo] = b.dataset.valor; if (typeof som === 'function') som('clique'); atualizar(); });
  $('cri-aleatorio').onclick = () => {
    p.pele = sorteia(OPC_PELE); p.cabelo = sorteia(OPC_CABELO); p.camisa = sorteia(OPC_CAMISA); p.estilo = sorteia(OPC_ESTILO).id; p.calca = sorteia(OPC_CALCA);
    p.roupa = sorteia(OPC_ROUPA.filter(r => r.id !== 'vestido' || p.pronome === 'ela')).id; p.sapato = sorteia(OPC_SAPATO);
    p.estampa = Math.random() < 0.5 ? 'liso' : sorteia(OPC_ESTAMPA).id; p.acess = Math.random() < 0.4 ? 'nenhum' : sorteia(OPC_EXTRA.filter(o => !o.diamante)).id;
    if (typeof som === 'function') som('clique'); atualizar();
  };
  function fechar() { if (previa) previa.parar(); }
  const input = $('cri-nome');
  if (!editando && !matchMedia('(pointer: coarse)').matches) input.focus();   // v2.50: no celular o teclado cobria o botão de começar
  input.oninput = () => { $('cri-erro').hidden = true; input.classList.remove('falta'); };
  // v2.25: o aviso aparece logo abaixo do campo e a ficha rola até ele (antes ficava escondido no fim)
  const faltaNome = () => {
    irPara(0); $('cri-erro').hidden = false;
    input.classList.remove('falta'); void input.offsetWidth; input.classList.add('falta');
    input.focus({ preventScroll: true });
    const ficha = input.closest('.card'), r = input.getBoundingClientRect(), c = ficha.getBoundingClientRect();
    ficha.scrollTop += r.top - c.top - c.height * 0.35;
  };
  $('form-criacao').onsubmit = e => {
    e.preventDefault();
    const n = input.value.trim() || (editando ? '' : 'Alex');   // v2.50: sem nome também começa (dá para mudar depois)
    // Enter no nome (ou em qualquer página antes da última) só avança
    // Enter no nome também começa (antes avançava página por página)
    if (!editando && pagina < PAGINAS.length - 1 && e.submitter && e.submitter !== $('cri-fim')) { if (n) irPara(pagina + 1); else faltaNome(); return; }
    if (!n) { faltaNome(); return; }
    estado.nome = n;
    estado.perfil = p;
    fechar();
    salvar();
    aoConcluir();
  };
}

// Níveis e conquistas do jogador acompanham o pronome escolhido
flexionarCampos(NIVEIS, ['nome', 'fala']);
flexionarCampos(CONQUISTAS, ['nome']);

// v1.86: acessório exclusivo ainda não desbloqueado na 💎 Loja
function acessTravado(o) { return !!o.diamante && !(typeof temItemConta === 'function' && temItemConta('roupa_' + o.id)); }
