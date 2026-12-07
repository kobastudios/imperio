// =============================================================
//  PERSONAGEM — criação (nome, pronome, aparência) e textos
//  flexionados conforme o jeito que a pessoa quer ser chamada
// =============================================================

const PRONOMES = [
  { id: 'ele', rotulo: 'Ele', exemplo: 'Empresário de sucesso' },
  { id: 'ela', rotulo: 'Ela', exemplo: 'Empresária de sucesso' },
  { id: 'elu', rotulo: 'Elu (neutro)', exemplo: 'Empresárie de sucesso' },
];
const OPC_PELE = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e'];
const OPC_CABELO = ['#1c1c1c', '#3d2817', '#6b4423', '#a0522d', '#d4a017', '#b03a2e', '#9a9a9a', '#e8e1d0'];
const OPC_CAMISA = ['#e8833a', '#2ea8e6', '#2fb36d', '#7b61ff', '#e84a5f', '#14b8a6', '#f472b6', '#2b2d42'];
const OPC_ESTILO = [
  { id: 'curto', rotulo: 'Curto' }, { id: 'longo', rotulo: 'Longo' }, { id: 'coque', rotulo: 'Coque' },
  { id: 'cacheado', rotulo: 'Cacheado' }, { id: 'cachosLongos', rotulo: 'Cachos longos' }, { id: 'moicano', rotulo: 'Moicano' },
  { id: 'careca', rotulo: 'Raspado' },
];
const OPC_CALCA = ['#2f3b52', '#1c1c1c', '#4a6fa5', '#6b4f3a', '#8a8f98', '#e9e4d8', '#3f6b4a', '#7a2e3a'];
const OPC_ROUPA = [{ id: 'camiseta', rotulo: '👕 Camiseta e calça' }, { id: 'vestido', rotulo: '👗 Vestido' }];
const perfilPadrao = () => ({ pronome: 'ele', pele: '#f1c27d', cabelo: '#3d2817', estilo: 'curto', camisa: '#e8833a', calca: '#2f3b52', roupa: 'camiseta' });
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
  abrirOverlay(`
    <div class="card card-criacao">
      <div class="criacao-previa">
        <canvas id="previa-personagem"></canvas>
        <button type="button" class="btn-mini" id="cri-aleatorio">🎲 Aleatório</button>
      </div>
      <form class="criacao-form" id="form-criacao">
        <h2>${editando ? '✏️ Editar personagem' : '🪪 Quem é você?'}</h2>
        <label class="cri-rotulo">Nome</label>
        <input id="cri-nome" maxlength="20" placeholder="Seu nome" autocomplete="off" required value="${esc(nome)}">
        <label class="cri-rotulo">Como quer ser chamado(a)?</label>
        <div class="cri-opcoes" id="cri-pronome">${PRONOMES.map(o => `
          <button type="button" class="cri-opcao ${p.pronome === o.id ? 'ativo' : ''}" data-campo="pronome" data-valor="${o.id}">
            <strong>${o.rotulo}</strong><small>${o.exemplo}</small></button>`).join('')}</div>
        <label class="cri-rotulo">Tom de pele</label>
        <div class="cri-swatches">${swatches(OPC_PELE, 'pele')}</div>
        <label class="cri-rotulo">Cabelo</label>
        <div class="cri-opcoes cri-opcoes-mini">${OPC_ESTILO.map(o => `
          <button type="button" class="cri-opcao ${p.estilo === o.id ? 'ativo' : ''}" data-campo="estilo" data-valor="${o.id}">${o.rotulo}</button>`).join('')}</div>
        <div class="cri-swatches">${swatches(OPC_CABELO, 'cabelo')}</div>
        <label class="cri-rotulo">Roupa</label>
        <div class="cri-opcoes cri-opcoes-mini">${OPC_ROUPA.map(o => `
          <button type="button" class="cri-opcao ${p.roupa === o.id ? 'ativo' : ''}" data-campo="roupa" data-valor="${o.id}">${o.rotulo}</button>`).join('')}</div>
        <label class="cri-rotulo" id="cri-rot-camisa">Cor da camiseta</label>
        <div class="cri-swatches">${swatches(OPC_CAMISA, 'camisa')}</div>
        <div id="cri-bloco-calca">
          <label class="cri-rotulo">Cor da calça</label>
          <div class="cri-swatches">${swatches(OPC_CALCA, 'calca')}</div>
        </div>
        <div class="acoes">
          ${editando ? '<button type="button" class="btn" id="cri-cancelar">Cancelar</button>' : ''}
          <button class="btn btn-primario" type="submit">${editando ? 'Salvar' : 'Começar a jornada'}</button>
        </div>
      </form>
    </div>`);

  const canvas = $('previa-personagem');
  const previa = Iso.retrato ? Iso.retrato(canvas) : null;
  if (!previa) canvas.parentElement.classList.add('sem-previa');
  const atualizar = () => {
    ui.overlay.querySelectorAll('[data-campo]').forEach(b => b.classList.toggle('ativo', p[b.dataset.campo] === b.dataset.valor));
    const vestido = p.roupa === 'vestido';
    $('cri-bloco-calca').hidden = vestido;
    $('cri-rot-camisa').textContent = vestido ? 'Cor do vestido' : 'Cor da camiseta';
    if (previa) previa.atualizar(p);
  };
  atualizar();
  ui.overlay.querySelectorAll('[data-campo]').forEach(b => b.onclick = () => { p[b.dataset.campo] = b.dataset.valor; if (typeof som === 'function') som('clique'); atualizar(); });
  $('cri-aleatorio').onclick = () => {
    p.pele = sorteia(OPC_PELE); p.cabelo = sorteia(OPC_CABELO); p.camisa = sorteia(OPC_CAMISA); p.estilo = sorteia(OPC_ESTILO).id; p.calca = sorteia(OPC_CALCA);
    if (typeof som === 'function') som('clique'); atualizar();
  };
  const fechar = () => { if (previa) previa.parar(); };
  const c = $('cri-cancelar');
  if (c) c.onclick = () => { fechar(); fecharOverlay(); };
  const input = $('cri-nome');
  if (!editando) input.focus();
  $('form-criacao').onsubmit = e => {
    e.preventDefault();
    const n = input.value.trim();
    if (!n) return;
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
