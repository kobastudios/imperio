// =============================================================
//  EXPANSÃO — mudança de ponto, filiais, gerentes e painel
// =============================================================

let confirmandoExp = null;   // id da ação esperando confirmação no painel

function garantirEstadoExpansao() {
  estado.sala.ponto = estado.sala.ponto || 'sala';
  estado.filiais = estado.filiais || [];
  estado.expansao = estado.expansao || { candidatos: {}, jaFilial: false };
}

// ---------- números ----------
const pontoAtual = () => PONTOS.find(p => p.id === (estado.sala.ponto || 'sala'));
const maxEquipe = () => pontoAtual().equipe + (typeof vagasLotes === "function" ? vagasLotes() : 0);   // v1.37: + 1 vaga por espaço do terreno
const aluguelPonto = () => pontoAtual().aluguel + (typeof aluguelLotes === "function" ? aluguelLotes() : 0);   // v1.37: + aluguel dos espaços
const multExpansao = () => 1 + pontoAtual().visibilidade + (estado.filiais || []).length * FILIAL_CONFIG.marcaPorFilial + (typeof bonusFundo === "function" ? bonusFundo() : 0);   // v1.70: fundo de marketing das franquias
const defBairro = id => BAIRROS.find(b => b.id === id);
const potencialBairro = b => b.potencial[op().presencial ? 'presencial' : 'distancia'];
const mesesOperando = () => estado.negocio.historico.length;

function requisitos(req) {
  if (!req) return [];
  return [
    { ok: estado.reputacao >= req.rep, texto: `Reputação ${req.rep} (agora ${Math.floor(estado.reputacao)})` },
    { ok: mesesOperando() >= req.meses, texto: `${req.meses} meses de operação (agora ${mesesOperando()})` },
  ];
}
const requisitosOk = req => requisitos(req).every(r => r.ok);

// ---------- mudança de ponto ----------
function mudarPara(id) {
  const p = PONTOS.find(x => x.id === id), atual = PONTOS.indexOf(pontoAtual());
  if (!p || PONTOS.indexOf(p) !== atual + 1 || !requisitosOk(p.req) || estado.dinheiro < p.custo) return;
  if (confirmandoExp !== 'ponto:' + id) { confirmandoExp = 'ponto:' + id; abrirExpansao(true); return; }
  confirmandoExp = null;
  estado.dinheiro -= p.custo;
  estado.sala.ponto = p.id;
  REPAROS.forEach(r => { estado.sala.reparos[r.id] = true; });   // o ponto novo já vem reformado
  estado.sala.conservacao = 100; estado.sala.sujeira = 0; estado.sala.poeira = 0;
  limparAndantes();
  if (estado.negocio.aberto && p.dias) addMod({ id: 'mudanca', tipo: 'fechado', dias: p.dias, rotulo: 'Mudança', icone: '🚚' });
  registrar(`Mudança para ${p.nome}! 🚚`);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: p.id === 'loja'
    ? 'Saindo da minha salinha, hein? Vou sentir falta do barulho! Leva a mesa velha de lembrança. Sucesso no ponto novo! 🏬'
    : 'Ponto comercial amplo?! Quando você chegou aqui tinha um notebook e um celular. Olha você agora! 🥹' });
  estado.naoLidas++;
  salvar(); fecharOverlay(); render();
  falar([
    { quem: 'Narrador', retrato: '🚚', texto: `Caminhão carregado! A ${estado.empresa.nome} agora funciona em: ${p.nome}.` },
    { quem: 'Narrador', retrato: p.icone, texto: `Mais espaço para móveis (${p.tamanho[0]}×${p.tamanho[1]}), até ${p.equipe} funcionários e +${Math.round(p.visibilidade * 100)}% de procura pela visibilidade. O aluguel de ${fmt(custoDif(p.aluguel))}/mês entra nas contas fixas.` },
    ...(p.dias ? [{ quem: 'Narrador', retrato: '📦', texto: `A loja fica fechada ${p.dias} dias para a mudança. Aproveite para reorganizar os móveis em 🔨 Reforma.` }] : []),
    ...(p === PONTOS[PONTOS.length - 1] ? [{ quem: 'Narrador', retrato: '🧱', texto: `Daqui para a frente, quem cresce é o terreno: em 🔨 Reforma › Terreno dá para comprar espaços de ${LOTE.tam}×${LOTE.tam} e montar corredores e salas novas.` }] : []),
  ]);
}

// ---------- filiais ----------
function candidatosGerente(bairroId) {
  const cand = estado.expansao.candidatos;
  if (!cand[bairroId]) {
    cand[bairroId] = [0, 1].map(() => {
      const hab = sorteia([2, 3, 3, 4, 5]);
      const nomes = new Set([...equipe(), ...estado.filiais.map(f => f.gerente)].map(p => p.nome));
      let nome; do nome = `${sorteia(NOMES)} ${sorteia(SOBRENOMES)}`; while (nomes.has(nome));
      return { nome, hab, salario: arred10(cargo().salario * FILIAL_CONFIG.salarioGerente * (0.7 + hab * 0.15)), camisa: sorteia(CAMISAS) };
    });
  }
  return cand[bairroId];
}

function motivoNaoAbrirFilial(b) {
  if (!estado.negocio.aberto) return 'Inaugure a matriz primeiro.';
  if (!requisitosOk(FILIAL_CONFIG.req)) return 'Requisitos ainda não cumpridos.';
  if (estado.dinheiro < b.custo) return 'Caixa insuficiente.';
  return null;
}

function abrirFilial(bairroId, idx) {
  const b = defBairro(bairroId), g = candidatosGerente(bairroId)[idx];
  if (!b || !g || motivoNaoAbrirFilial(b) || estado.filiais.some(f => f.id === bairroId)) return;
  if (confirmandoExp !== `filial:${bairroId}:${idx}`) { confirmandoExp = `filial:${bairroId}:${idx}`; abrirExpansao(true); return; }
  confirmandoExp = null;
  estado.dinheiro -= b.custo;
  const n = estado.negocio;
  estado.filiais.push({ id: bairroId, gerente: g, desde: estado.dia, meses: 0, fracao: Math.max(0.1, (30 - n.diasNoMes) / 30), historico: [] });
  delete estado.expansao.candidatos[bairroId];
  const primeira = !estado.expansao.jaFilial;
  estado.expansao.jaFilial = true;
  registrar(`Filial ${b.nome} inaugurada, com ${g.nome} na gerência.`);
  toast(`Filial ${b.nome} aberta!`, b.icone);
  if (primeira) {
    estado.mensagens.push({ de: 'Tio Ernesto', texto: `FILIAL?! Já contei pra todo mundo do dominó que meu sobrinho é empresário! 🏙️` });
    estado.naoLidas++;
    if (typeof avisarFranquias === 'function') avisarFranquias();   // v1.70: a primeira filial libera as franquias
  }
  salvar(); render(); abrirExpansao();
}

function fecharFilial(id) {
  const f = estado.filiais.find(x => x.id === id), b = defBairro(id);
  if (!f) return;
  if (confirmandoExp !== 'fechar:' + id) { confirmandoExp = 'fechar:' + id; abrirExpansao(true); return; }
  confirmandoExp = null;
  const volta = Math.round(b.custo * FILIAL_CONFIG.devolucao);
  estado.dinheiro += volta;
  estado.filiais = estado.filiais.filter(x => x !== f);
  registrar(`Filial ${b.nome} fechada. Recuperados ${fmt(volta)} com a venda dos equipamentos.`);
  toast(`Filial ${b.nome} fechada`, '📦');
  salvar(); render(); abrirExpansao();
}

function treinarGerente(id) {
  const f = estado.filiais.find(x => x.id === id);
  if (!f || f.gerente.hab >= 5) return;
  const custo = FILIAL_CONFIG.custoTreinoGerente * f.gerente.hab;
  if (estado.dinheiro < custo) return;
  estado.dinheiro -= custo;
  f.gerente.hab++;
  f.gerente.salario = arred10(f.gerente.salario * 1.1);
  toast(`${f.gerente.nome} concluiu o curso de gestão!`, '🎓');
  salvar(); render(); abrirExpansao();
}

// Previsão do resultado mensal de uma filial madura (sem sorte nem azar)
function previsaoFilial(b, hab, receitaMatriz) {
  const o = op();
  const receita = receitaMatriz * FILIAL_CONFIG.fatorReceita * potencialBairro(b) * (0.6 + estado.reputacao / 250) * (0.7 + hab * 0.1) * dif().filiais;
  const salario = arred10(cargo().salario * FILIAL_CONFIG.salarioGerente * (0.7 + hab * 0.15));
  return Math.round(receita * (1 - o.custoVar) - custoDif(b.aluguel + o.fixo * FILIAL_CONFIG.fixoFilial) * multCustoFilial() - salario);
}

// Chamado no fechamento do mês: calcula e paga/cobra o resultado de cada filial
function fecharMesFiliais(receitaMatriz, mes) {
  const o = op(), detalhes = [];
  estado.filiais.forEach(f => {
    const b = defBairro(f.id);
    const mat = FILIAL_CONFIG.maturidade[Math.min(f.meses, FILIAL_CONFIG.maturidade.length - 1)];
    const receita = receitaMatriz * FILIAL_CONFIG.fatorReceita * potencialBairro(b) * (0.6 + estado.reputacao / 250)
      * (0.7 + f.gerente.hab * 0.1) * mat * (0.85 + Math.random() * 0.3) * f.fracao * dif().filiais;
    const custos = receita * o.custoVar + ((b.aluguel + o.fixo * FILIAL_CONFIG.fixoFilial) * dif().contas * multCustoFilial() + f.gerente.salario) * f.fracao;
    const lucro = Math.round(receita - custos);
    f.meses++; f.fracao = 1;
    f.historico.unshift({ mes, receita: Math.round(receita), lucro });
    f.historico = f.historico.slice(0, 6);
    detalhes.push({ nome: b.nome, icone: b.icone, lucro, receita: Math.round(receita) });
  });
  const total = detalhes.reduce((s, d) => s + d.lucro, 0);
  estado.dinheiro += total;
  return { total, detalhes, receita: detalhes.reduce((s, d) => s + d.receita, 0) };
}

// ---------- painel ----------
function abrirExpansao(manterConfirmacao = false) {
  if (!emJogo() || !estado.segmento) return;
  if (!manterConfirmacao) confirmandoExp = null;
  const atualIdx = PONTOS.indexOf(pontoAtual());
  const n = estado.negocio;
  const receitaRef = Math.max((n.historico.at(-1) || {}).receita || 0, n.mes.receita);
  const lista = reqs => reqs.map(r => `<li class="${r.ok ? 'ok' : ''}">${r.ok ? '✓' : '○'} ${r.texto}</li>`).join('');

  const pontos = PONTOS.map((p, i) => {
    let acao;
    if (i < atualIdx) acao = '<span class="kit-item ok">Já passou por aqui</span>';
    else if (i === atualIdx) acao = '<span class="kit-item ok">📍 Você está aqui</span>';
    else if (i > atualIdx + 1) acao = '<span class="chip-ef ef-ruim">🔒 Depois do anterior</span>';
    else {
      const conf = confirmandoExp === 'ponto:' + p.id, pode = requisitosOk(p.req) && estado.dinheiro >= p.custo && n.aberto;
      acao = `<button class="btn btn-primario btn-contratar ${conf ? 'confirmar' : ''}" data-ponto="${p.id}" ${pode ? '' : 'disabled'}>${conf ? `Confirmar mudança? −${fmt(p.custo)}` : `Mudar · ${fmt(p.custo)}`}</button>`;
    }
    return `
      <div class="mkt-card ${i === atualIdx ? 'no-ar' : ''} ${i < atualIdx ? 'ponto-passado' : ''}">
        <div class="mkt-icone">${p.icone}</div>
        <div class="func-info">
          <strong>${p.nome}</strong>
          <small>${p.desc}</small>
          <div class="mkt-tags">
            <span class="chip-traco">📐 ${p.tamanho[0]}×${p.tamanho[1]}</span>
            <span class="chip-traco">👥 até ${p.equipe}</span>
            <span class="chip-traco">🏠 aluguel ${p.aluguel ? fmt(custoDif(p.aluguel)) + '/mês' : 'grátis'}</span>
            ${p.visibilidade ? `<span class="chip-ef ef-ok">📈 procura +${Math.round(p.visibilidade * 100)}%</span>` : ''}
          </div>
          ${i === atualIdx + 1 ? `<ul class="req-lista">${lista(requisitos(p.req))}</ul>` : ''}
        </div>
        ${acao}
      </div>`;
  }).join('');

  const reqFilial = requisitos(FILIAL_CONFIG.req);
  const bairros = BAIRROS.map(b => {
    const f = estado.filiais.find(x => x.id === b.id);
    const pot = potencialBairro(b), estrelasPot = Math.max(1, Math.min(5, Math.round(pot * 3.2)));
    if (f) {
      const ult = f.historico[0], g = f.gerente, custoT = FILIAL_CONFIG.custoTreinoGerente * g.hab, conf = confirmandoExp === 'fechar:' + b.id;
      return `
        <div class="filial-card aberta">
          <div class="filial-topo"><span class="filial-icone">${b.icone}</span><div><strong>${b.nome}</strong><small>Aberta no dia ${f.desde} · ${pl(f.meses, 'fechamento')}</small></div></div>
          <div class="filial-gerente"><span class="func-avatar mini" style="background:${g.camisa}">👔</span>
            <div><b>${esc(g.nome)}</b><small>Gerente · <span class="estrelas">${estrelas(g.hab)}</span> · ${fmt(g.salario)}/mês</small></div></div>
          <div class="filial-resultado ${ult ? (ult.lucro >= 0 ? 'pos' : 'neg') : ''}">${ult ? `Último mês: ${ult.lucro >= 0 ? '+' : '−'}${fmt(Math.abs(ult.lucro))}` : 'Primeiro resultado no próximo fechamento'}</div>
          ${f.meses < FILIAL_CONFIG.maturidade.length - 1 ? `<small class="filial-nota">🌱 Ainda conquistando clientela (${Math.round(FILIAL_CONFIG.maturidade[f.meses] * 100)}% do potencial)</small>` : ''}
          <div class="func-acoes">
            <button class="btn-mini" data-treinar-g="${b.id}" ${g.hab >= 5 || estado.dinheiro < custoT ? 'disabled' : ''}>🎓 ${g.hab >= 5 ? 'Gerente no máximo' : 'Curso de gestão ' + fmt(custoT)}</button>
            <button class="btn-mini perigo ${conf ? 'confirmar' : ''}" data-fechar="${b.id}">${conf ? `Confirmar? volta ${fmt(b.custo * FILIAL_CONFIG.devolucao)}` : '📦 Fechar filial'}</button>
          </div>
        </div>`;
    }
    const motivo = motivoNaoAbrirFilial(b);
    const cands = requisitosOk(FILIAL_CONFIG.req) && n.aberto ? candidatosGerente(b.id) : [];
    return `
      <div class="filial-card">
        <div class="filial-topo"><span class="filial-icone">${b.icone}</span><div><strong>${b.nome}</strong><small>${b.desc}</small></div></div>
        <div class="mkt-tags">
          <span class="chip-traco">💰 abertura ${fmt(b.custo)}</span>
          <span class="chip-traco">🏠 ${fmt(custoDif(b.aluguel))}/mês</span>
          <span class="chip-ef ${pot >= 1.2 ? 'ef-ok' : pot >= 0.85 ? 'ef-medio' : 'ef-ruim'}">potencial ${'★'.repeat(estrelasPot)}</span>
        </div>
        ${cands.length ? `<small class="filial-nota">Escolha quem vai gerenciar:</small>
          <div class="gerentes">${cands.map((g, i) => {
            const conf = confirmandoExp === `filial:${b.id}:${i}`, prev = previsaoFilial(b, g.hab, receitaRef);
            return `<button class="gerente-op ${conf ? 'confirmar' : ''}" data-filial="${b.id}" data-g="${i}" ${motivo ? 'disabled' : ''}>
              <b>${esc(g.nome)}</b><span class="estrelas">${estrelas(g.hab)}</span><small>${fmt(g.salario)}/mês</small>
              <small class="${prev >= 0 ? 'pos' : 'neg'}">${prev >= 0 ? '+' : '−'}${fmt(Math.abs(prev))}/mês quando madura</small>
              ${conf ? `<em>Confirmar? −${fmt(b.custo)}</em>` : ''}
            </button>`;
          }).join('')}</div>` : ''}
        ${motivo && cands.length ? `<small class="filial-nota neg">${motivo}</small>` : ''}
      </div>`;
  }).join('');

  const totalFiliais = estado.filiais.reduce((s, f) => s + (f.historico[0] ? f.historico[0].lucro : 0), 0);

  abrirOverlay(`
    <div class="card card-largo card-equipe card-expansao">
      <button class="nav-fechar canto" id="fechar-exp" aria-label="Fechar">✕</button>
      <h2>🏙️ Expansão</h2>
      <p class="sub-card">${pontoAtual().icone} Matriz em: ${pontoAtual().nome} · ${estado.filiais.length === 1 ? '1 filial' : estado.filiais.length + ' filiais'}${estado.filiais.length ? ` · último mês das filiais: ${totalFiliais >= 0 ? '+' : '−'}${fmt(Math.abs(totalFiliais))}` : ''}</p>
      <h4>📍 Ponto da matriz</h4>
      <div class="lista-func">${pontos}</div>
      <h4>🗺️ Filiais pela cidade</h4>
      ${requisitosOk(FILIAL_CONFIG.req) ? '' : `<div class="aviso aviso-info">Para abrir a primeira filial você precisa provar que o negócio funciona:<ul class="req-lista">${lista(reqFilial)}</ul></div>`}
      <div class="grade-filiais">${bairros}</div>
      <p class="sub-card rodape-eq">Cada filial é tocada por um(a) gerente: o resultado depende do faturamento da matriz, da reputação da marca, do bairro e da habilidade de quem gerencia. Leva uns 3 meses para conquistar a clientela. O lucro (ou prejuízo) entra no fechamento do mês. Cada filial também deixa a marca mais conhecida: +${Math.round(FILIAL_CONFIG.marcaPorFilial * 100)}% de procura na matriz.</p>
    </div>`, 'fechavel');

  $('fechar-exp').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-ponto]').forEach(b => b.onclick = () => mudarPara(b.dataset.ponto));
  ui.overlay.querySelectorAll('[data-filial]').forEach(b => b.onclick = () => abrirFilial(b.dataset.filial, +b.dataset.g));
  ui.overlay.querySelectorAll('[data-fechar]').forEach(b => b.onclick = () => fecharFilial(b.dataset.fechar));
  ui.overlay.querySelectorAll('[data-treinar-g]').forEach(b => b.onclick = () => treinarGerente(b.dataset.treinarG));
}
