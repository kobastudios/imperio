// v1.38: nota do ramo (1 a 5) → dificuldade: até 2 Tranquilo, 3 Normal, 4 ou mais Desafiador
const difDoRamo = id => { const s = SEGMENTOS.find(x => x.id === id), n = s ? s.dificuldade : 3; return n <= 2 ? 'tranquilo' : n >= 4 ? 'desafiador' : 'normal'; };
const rotuloDifRamo = id => { const d = DIFICULDADES[difDoRamo(id)]; return `${d.icone} ${d.nome}`; };
// =============================================================
//  DIFICULDADE — v1.38: vem do ramo escolhido (cada negócio tem a sua,
//  pela nota de dificuldade do ramo); dá para baixar depois, nunca subir
// =============================================================
//  procura:  multiplica quantos clientes aparecem
//  rep:      multiplica o ganho de reputação do dia
//  imposto:  multiplica os impostos  · juros: juros da dívida ao mês
//  sujeira:  velocidade com que a sala suja
//  eventos:  chance de imprevisto por dia
//  falencia: caixa mínimo antes de quebrar
//  contas:   aluguel e contas fixas do mês · filiais: rendimento das filiais

const DIFICULDADES = {
  tranquilo: { nome: 'Tranquilo', icone: '😌', ordem: 0,
    desc: 'Para relaxar, decorar e crescer sem sustos.',
    detalhes: ['Mais clientes e reputação mais rápida', 'Metade dos impostos, aluguel mais barato', 'Sala suja devagar', 'Menos imprevistos'],
    procura: 1.25, rep: 1.3, imposto: 0.5, juros: 0.03, sujeira: 0.6, eventos: 0.7, falencia: -8000, contas: 0.8, filiais: 1.2 },
  normal: { nome: 'Normal', icone: '💼', ordem: 1,
    desc: 'O jogo como ele foi pensado: exige atenção, mas é justo.',
    detalhes: ['Impostos do MEI ao Simples', 'Sala suja com o movimento', 'Imprevistos de vez em quando'],
    procura: 1, rep: 1, imposto: 1, juros: 0.04, sujeira: 1, eventos: 1, falencia: -3000, contas: 1, filiais: 1 },
  desafiador: { nome: 'Desafiador', icone: '🔥', ordem: 2,
    desc: 'Cada centavo conta. Para quem gosta de sofrer.',
    detalhes: ['Menos clientes e reputação mais lenta', 'Impostos 25% maiores, juros e aluguel altos', 'Filiais rendem menos', 'Sala suja rápido', 'Mais imprevistos e falência mais perto'],
    procura: 0.9, rep: 0.8, imposto: 1.25, juros: 0.06, sujeira: 1.4, eventos: 1.3, falencia: -2000, contas: 1.15, filiais: 0.7 },
};

const dif = () => difComLegado(DIFICULDADES[estado.dificuldade] || DIFICULDADES.normal);   // v2.55: regra e vantagens do Legado (legado.js)
const limiteFalencia = () => dif().falencia;

function garantirEstadoDificuldade() {
  if (!DIFICULDADES[estado.dificuldade]) estado.dificuldade = 'normal';   // jogos antigos = Normal (o jogo de sempre)
}

// tela de escolha no Novo jogo
function escolherDificuldade(aoEscolher, voltar) {
  let sel = 'normal';
  const desenhar = () => {
    abrirOverlay(`
      <div class="card card-dificuldade">
        <h2>Escolha a dificuldade</h2>
        <p class="sub-card">Depois dá para baixar a dificuldade em Sobre, mas não para subir.</p>
        <div class="dif-opcoes">${Object.entries(DIFICULDADES).map(([id, d]) => `
          <button type="button" class="dif-opcao ${sel === id ? 'ativo' : ''}" data-dif="${id}">
            <span class="dif-icone">${d.icone}</span>
            <span class="dif-texto"><strong>${d.nome}${id === 'normal' ? ' <em>recomendado</em>' : ''}</strong><small>${d.desc}</small>
              <span class="dif-lista">${d.detalhes.map(x => `<span>• ${x}</span>`).join('')}</span></span>
          </button>`).join('')}</div>
        <div class="acoes">
          ${voltar ? '<button class="btn" id="dif-voltar">← Voltar</button>' : ''}
          <button class="btn btn-primario" id="dif-ok">Começar ${DIFICULDADES[sel].icone}</button>
        </div>
      </div>`, '');
    ui.overlay.querySelectorAll('[data-dif]').forEach(b => b.onclick = () => { sel = b.dataset.dif; som('clique'); desenhar(); });
    $('dif-ok').onclick = () => aoEscolher(sel);
    if (voltar) $('dif-voltar').onclick = voltar;
  };
  desenhar();
}

// baixar a dificuldade no meio do jogo (só para um nível mais fácil)
function baixarDificuldade(id) {
  const nova = DIFICULDADES[id];
  if (!nova || nova.ordem >= dif().ordem) return false;
  registrar(`Dificuldade alterada para ${nova.nome}.`);
  estado.dificuldade = id;
  salvar();
  toast(`Dificuldade: ${nova.icone} ${nova.nome}`, nova.icone);
  return true;
}

// aluguel/contas já ajustados pela dificuldade (para cobrar e para mostrar na tela)
const custoDif = v => Math.round(v * dif().contas);
