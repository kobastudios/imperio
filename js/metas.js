// =============================================================
//  METAS — estatísticas, níveis, conquistas, painel e final
// =============================================================

const COR_MATRIZ = '#e8890c', COR_FILIAIS = '#2ea8e6';   // validadas (CVD ΔE 24,7)
let abaMetas = 'nivel';
let tMetas = 0;

function garantirEstadoMetas() {
  estado.metas = estado.metas || { nivel: 0, conquistas: [], zerou: false, v: 2 };
  // saves de até a v1.11 tinham 5 níveis: leva para a escada de 50 (prêmios antigos já foram pagos)
  if (estado.metas.v !== 2) {
    const m = estado.metas, novo = NIVEL_ANTIGO[Math.max(0, Math.min(5, m.nivel || 0))];
    m.nivel = novo; m.premiado = novo; m.zerou = false; m.v = 2;
  }
  estado.stats = Object.assign({
    contratados: 0, campanhas: 0, eventos: 0, maiorCaixa: estado.dinheiro || 0,
    foiNegativo: false, saiuVermelho: false, quitou: false, mesPerfeito: false, melhorGrupo: 0,
  }, estado.stats || {});
}

// ---------- números ----------
const st = () => estado.stats;
const stat = (k, v = 1) => { if (estado.stats) estado.stats[k] = typeof v === 'boolean' ? v : (estado.stats[k] || 0) + v; };
const faturamentoRecorde = () => Math.max(estado.negocio.melhorMes || 0, st().melhorGrupo || 0, estado.negocio.mes.receita || 0);
const faturamentoTotal = () => estado.negocio.historico.reduce((s, h) => s + h.receita + (h.receitaFiliais || 0), 0) + estado.negocio.mes.receita;
const reqOk = r => r.atual() >= r.alvo;

function patrimonio() {
  const moveis = estado.moveis.reduce((s, m) => s + ((defMovel(m.tipo) || {}).preco || 0) * 0.5, 0);
  const filiais = (estado.filiais || []).reduce((s, f) => s + defBairro(f.id).custo * 0.5, 0);
  const e = estado.negocio.emprestimo, divida = e ? e.parcela * e.restantes : 0;
  return Math.round(estado.dinheiro + moveis + filiais + valorImperio() - divida);
}

function nivelAlcancado() {
  let n = 0;
  while (n + 1 < NIVEIS.length && NIVEIS[n + 1].req.every(reqOk)) n++;
  return n;
}
const nivelAtual = () => NIVEIS[estado.metas ? estado.metas.nivel : 0];

// ---------- prêmios de nível ----------
// vantagens permanentes: valem a partir do nível que as dá
const temVantagem = n => !!estado && !!estado.metas && estado.metas.nivel >= n;
const precoMovel = def => temVantagem(2) ? Math.round(def.preco * 0.9 / 10) * 10 : def.preco;
const multProcuraNivel = () => temVantagem(10) ? 1.05 : 1;
const multCustoFilial = () => temVantagem(14) ? 0.9 : 1;
const movelLiberado = def => !def.nivel || temVantagem(def.nivel);

function pagarPremioNivel(i) {
  const p = NIVEIS[i] && NIVEIS[i].premio;
  estado.metas.premiado = Math.max(estado.metas.premiado || 0, i);
  if (p && p.dinheiro) estado.dinheiro += p.dinheiro;
}
// lista do que o nível dá, para as telas
function htmlPremio(i, titulo) {
  const p = NIVEIS[i] && NIVEIS[i].premio;
  if (!p) return '';
  const mv = p.movel && defMovel(p.movel);
  return `<div class="premio-nivel"><small>${titulo}</small><ul>
    ${p.dinheiro ? `<li>💰 <b>+${fmt(p.dinheiro)}</b> no caixa</li>` : ''}
    ${p.vantagem ? `<li>✨ ${p.vantagem}</li>` : ''}
    ${mv ? `<li>${mv.icone} Móvel exclusivo: ${mv.nome}</li>` : ''}
  </ul></div>`;
}
// quem já tinha passado de nível antes desta versão recebe o que ficou para trás
function premiosAtrasados() {
  const m = estado.metas;
  if ((m.premiado || 0) >= m.nivel) return;
  let total = 0;
  for (let i = (m.premiado || 0) + 1; i <= m.nivel; i++) total += (NIVEIS[i].premio || {}).dinheiro || 0;
  for (let i = (m.premiado || 0) + 1; i <= m.nivel; i++) pagarPremioNivel(i);
  registrar(`🎁 Prêmios dos níveis já conquistados: ${fmt(total)}.`);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `Agora cada nível da carreira dá prêmio! Como você já tinha subido até ${nivelAtual().nome}, mandei ${fmt(total)} pro caixa e liberei as vantagens. Dá uma olhada em 🏆 Metas. 🎁` });
  estado.naoLidas++;
  toast(`Prêmios de nível: +${fmt(total)}`, '🎁');
  salvar(); render();
}

// ---------- registro (chamado pela simulação) ----------
function registrarDiaMetas() {
  const s = st();
  s.maiorCaixa = Math.max(s.maiorCaixa, estado.dinheiro);
  if (estado.dinheiro < 0) s.foiNegativo = true;
  else if (s.foiNegativo && estado.dinheiro >= 5000) s.saiuVermelho = true;
}
function registrarMesMetas(rel) {
  rel.receitaFiliais = (estado.filiais || []).reduce((s, f) => s + (f.historico[0] && f.historico[0].mes === rel.mes ? f.historico[0].receita : 0), 0);
  st().melhorGrupo = Math.max(st().melhorGrupo, rel.receita + rel.receitaFiliais);
  if (rel.clientes >= 100 && rel.perdidos === 0) st().mesPerfeito = true;
}

// ---------- verificação ----------
// Conquistas: avisos rápidos (chamado a cada render)
function verificarConquistas() {
  if (!emJogo() || !estado.metas) return;
  CONQUISTAS.forEach(c => {
    if (estado.metas.conquistas.includes(c.id)) return;
    let ok = false; try { ok = !!c.ok(); } catch (e) {}
    if (!ok) return;
    estado.metas.conquistas.push(c.id);
    registrar(`🏆 Conquista: ${c.nome}.`);
    toast(`Conquista desbloqueada: ${c.nome}`, c.icone);
  });
}
// Níveis: só celebra quando a tela está livre (chamado pelo loop)
function verificarNivel(dt) {
  tMetas += dt;
  if (tMetas < 0.5) return;
  tMetas = 0;
  if (!emJogo() || !estado.metas || ocupado() || colocando || obraAberta) return;
  premiosAtrasados();
  if (nivelAlcancado() <= estado.metas.nivel) return;
  estado.metas.nivel++;
  pagarPremioNivel(estado.metas.nivel);
  const n = NIVEIS[estado.metas.nivel];
  registrar(`${n.icone} Novo nível: ${n.nome}!`);
  salvar(); render();
  if (estado.metas.nivel === NIVEIS.length - 1 && !estado.metas.zerou) iniciarFinal();
  else celebrarNivel(estado.metas.nivel);
}

const FALAS_TIO_NIVEL = [
  [1, 'Primeiro cliente! Seu avô ia ficar orgulhoso. Continua assim!'],
  [3, 'Primeiro mês fechado e já tem funcionário, é? Trata bem essa gente que eles cuidam do teu negócio.'],
  [11, 'Te vi no jornal do bairro! Fiz até moldura. 🖼️'],
  [16, 'Magnata! Quando eu te emprestei a salinha, sabia que tinha coisa boa vindo.'],
  [21, 'Loja em outra cidade?! Agora eu tenho que viajar pra ver o teu negócio. 🚌'],
  [26, 'Te vi no jornal da TV, em rede nacional! A vizinhança toda veio assistir aqui em casa.'],
  [36, 'Outro país! Me manda um cartão-postal. E um ímã de geladeira, por favor. ✈️'],
  [46, 'Bilionário(a)?! Eu ainda tenho aquela mesa velha da salinha. Vou mandar emoldurar. 🥹'],
].reduce((o, [n, t]) => (o[n] = t, o), {});

function celebrarNivel(i) {
  const n = NIVEIS[i], prox = NIVEIS[i + 1];
  if (FALAS_TIO_NIVEL[i]) { estado.mensagens.push({ de: 'Tio Ernesto', texto: FALAS_TIO_NIVEL[i] }); estado.naoLidas++; }
  salvar(); render();
  abrirOverlay(`
    <div class="card card-nivel">
      <div class="nivel-raios"></div>
      <div class="evento-selo selo-ouro">Novo nível · ${i} de ${NIVEIS.length - 1}</div>
      <div class="nivel-icone">${n.icone}</div>
      <h2>${n.nome}</h2>
      <p>${n.fala}</p>
      ${htmlPremio(i, 'Você ganhou')}
      ${prox ? `<div class="nivel-prox"><small>Próximo nível</small><strong>${prox.icone} ${prox.nome}</strong>
        <ul class="req-lista">${prox.req.map(r => `<li class="${reqOk(r) ? 'ok' : ''}">${reqOk(r) ? '✓' : '○'} ${r.texto}</li>`).join('')}</ul>
        ${htmlPremio(i + 1, 'Prêmio do próximo nível')}</div>` : ''}
      <div class="acoes"><button class="btn btn-primario" id="nivel-ok">Bora pro próximo!</button></div>
    </div>`);
  $('nivel-ok').onclick = fecharOverlay;
  som('nivel'); confete(140);
}

// ---------- final ----------
function iniciarFinal() {
  estado.negocio.velocidade = 0;
  salvar(); render();
  falar([
    { quem: 'Tio Ernesto', retrato: '👴', texto: `Lembra quando você chegou aqui com um notebook, um celular e uma sala cheia de teia de aranha?` },
    { quem: 'Tio Ernesto', retrato: '👴', texto: `Olha só agora: ${unidadesProprias()} unidades pelo mundo, ${estado.imperio.franquias} franquias, e a ${estado.empresa.nome} vale mais de um bilhão.` },
    { quem: estado.nome, retrato: '🥹', texto: 'Nada disso existiria sem aquela salinha, tio.' },
    { quem: 'Tio Ernesto', retrato: '👴', texto: 'A sala era só uma sala. Quem construiu o império foi você. 👑' },
  ], mostrarTelaFinal);
}

function linhasTrajetoria() {
  const n = estado.negocio, s = st();
  return [
    ['📅', 'Dias de jornada', estado.dia],
    ['🤝', 'Clientes atendidos', n.totalClientes.toLocaleString('pt-BR')],
    ['💰', 'Faturamento total', fmt(faturamentoTotal())],
    ['🏆', 'Melhor mês', fmt(faturamentoRecorde())],
    ['💎', 'Patrimônio', fmt(patrimonio())],
    ['👥', 'Pessoas contratadas', s.contratados],
    ['📣', 'Campanhas lançadas', s.campanhas],
    ['🛡️', 'Imprevistos enfrentados', s.eventos],
    ['🏙️', 'Filiais', estado.filiais.length],
    ['⭐', 'Conquistas', `${estado.metas.conquistas.length} de ${CONQUISTAS.length}`],
  ];
}

function mostrarTelaFinal() {
  setTimeout(() => { som('nivel'); confete(260, 5000); }, 300);
  abrirOverlay(`
    <div class="card card-largo card-final">
      <div class="selo-titulo">Fim de jogo</div>
      <div class="nivel-icone">👑</div>
      <h1>Do Zero ao Império</h1>
      <p>${esc(estado.nome)} transformou US$ 10.000 e uma sala abandonada na <b>${esc(estado.empresa.nome)}</b>, no modo ${dif().icone} ${dif().nome}.</p>
      ${htmlPremio(NIVEIS.length - 1, 'Prêmio do império')}
      <div class="detalhe-numeros">${linhasTrajetoria().map(([i, r, v]) => `<div><small>${i} ${r}</small><strong>${v}</strong></div>`).join('')}</div>
      <div class="acoes">
        <button class="btn btn-primario" id="final-livre">Continuar no modo livre</button>
        <button class="btn" id="final-novo">Começar nova jornada</button>
      </div>
    </div>`);
  $('final-livre').onclick = () => {
    estado.metas.zerou = true;
    registrar('👑 Império construído! Modo livre liberado.');
    salvar(); fecharOverlay(); render();
    toast('Modo livre: continue crescendo sem limites!', '👑');
  };
  $('final-novo').onclick = () => {
    estado.metas.zerou = true; salvar();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    novoJogo();
  };
}

// ---------- painel ----------
function abrirMetas(aba) {
  if (!emJogo()) return;
  if (aba) abaMetas = aba;
  const nv = estado.metas.nivel;
  const abas = [['nivel', '🪜 Carreira'], ['conquistas', `🏆 Conquistas ${estado.metas.conquistas.length}/${CONQUISTAS.length}`], ['trajetoria', '📈 Trajetória']];
  let corpo = '';

  if (abaMetas === 'nivel') {
    const ini = Math.max(0, nv - 2), fim = Math.min(NIVEIS.length - 1, nv + 5);
    corpo = `<p class="sub-card">Nível ${nv} de ${NIVEIS.length - 1} · a meta final é um patrimônio de US$ 1 bilhão.</p>
    ${fim < NIVEIS.length - 1 ? `<div class="degrau bloqueado"><div class="degrau-icone">👑</div><div class="degrau-info"><small>Nível ${NIVEIS.length - 1}</small><strong>${NIVEIS[NIVEIS.length - 1].nome}</strong><em>… mais ${NIVEIS.length - 2 - fim} níveis até lá</em></div></div>` : ""}
    <div class="escada">${NIVEIS.map((n, i) => {
      const classe = i < nv ? 'feito' : i === nv ? 'atual' : i === nv + 1 ? 'proximo' : 'bloqueado';
      const reqs = i === nv + 1 ? `<ul class="req-progresso">${n.req.map(r => {
        const pct = Math.min(100, Math.max(0, r.atual() / r.alvo * 100));
        const val = v => r.dinheiro ? fmt(v) : Math.floor(v);
        return `<li class="${reqOk(r) ? 'ok' : ''}"><span>${reqOk(r) ? '✓' : '○'} ${r.texto}</span>
          <div class="sat-trilho"><div class="${reqOk(r) ? 'sat-verde' : 'sat-laranja'}" style="width:${pct}%"></div></div>
          <small>${val(Math.min(r.atual(), r.alvo))} / ${val(r.alvo)}</small></li>`;
      }).join('')}</ul>` : '';
      return `<div class="degrau ${classe}">
        <div class="degrau-icone">${i <= nv ? n.icone : i === nv + 1 ? n.icone : '🔒'}</div>
        <div class="degrau-info"><small>Nível ${i}</small><strong>${n.nome}</strong>${i === nv ? '<em>Você está aqui</em>' : ''}${reqs}${htmlPremio(i, i <= nv ? 'Prêmio recebido' : 'Prêmio')}</div>
      </div>`;
    }).slice(ini, fim + 1).reverse().join('')}</div>
    ${estado.metas.zerou ? '<div class="aviso aviso-ok">👑 Império construído! Você está no modo livre.</div>' : ''}`;
  } else if (abaMetas === 'conquistas') {
    corpo = `<div class="grade-conquistas">${CONQUISTAS.map(c => {
      const tem = estado.metas.conquistas.includes(c.id);
      return `<div class="conquista ${tem ? 'tem' : ''}"><span>${tem ? c.icone : '🔒'}</span><strong>${c.nome}</strong><small>${c.desc}</small></div>`;
    }).join('')}</div>`;
  } else {
    corpo = `<div class="detalhe-numeros">${linhasTrajetoria().map(([i, r, v]) => `<div><small>${i} ${r}</small><strong>${v}</strong></div>`).join('')}</div>
      ${graficoFaturamento()}`;
  }

  abrirOverlay(`
    <div class="card card-largo card-equipe card-metas">
      <button class="nav-fechar canto" id="fechar-metas" aria-label="Fechar">✕</button>
      <h2>🏆 Metas</h2>
      <p class="sub-card">${nivelAtual().icone} ${nivelAtual().nome} · patrimônio ${fmt(patrimonio())}</p>
      <div class="abas abas-metas">${abas.map(([id, rot]) => `<button class="aba ${abaMetas === id ? 'ativa' : ''}" data-aba-metas="${id}">${rot}</button>`).join('')}</div>
      ${corpo}
    </div>`, 'fechavel');
  $('fechar-metas').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-aba-metas]').forEach(b => b.onclick = () => abrirMetas(b.dataset.abaMetas));
  ligarTooltipGrafico();
}

// Barras mensais de faturamento (matriz + filiais empilhadas)
function graficoFaturamento() {
  const hist = estado.negocio.historico.slice(-24);
  if (!hist.length) return '<p class="sub-card">O gráfico aparece depois do primeiro fechamento de mês.</p>';
  const temFiliais = hist.some(h => h.receitaFiliais);
  const W = 640, H = 200, esq = 52, base = H - 24, topo = 12;
  const max = Math.max(...hist.map(h => h.receita + (h.receitaFiliais || 0)), 1);
  const passo = [1000, 2000, 5000, 10000, 20000, 50000, 100000].find(p => max / p <= 4) || 200000;
  const teto = Math.ceil(max / passo) * passo;
  const y = v => base - v / teto * (base - topo);
  const largura = (W - esq - 8) / hist.length, bw = Math.max(4, Math.min(28, largura - 4));
  const topoArred = (x, y0, w, h, r) => h <= 0 ? '' : `M${x},${y0 + h}V${y0 + Math.min(r, h)}Q${x},${y0} ${x + Math.min(r, w / 2)},${y0}H${x + w - Math.min(r, w / 2)}Q${x + w},${y0} ${x + w},${y0 + Math.min(r, h)}V${y0 + h}Z`;
  let grade = '';
  for (let v = 0; v <= teto; v += passo) grade += `<line x1="${esq}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" stroke="#e7e2d6" stroke-width="1"/>
    <text x="${esq - 6}" y="${y(v) + 4}" text-anchor="end" class="g-eixo">${v >= 1000 ? (v / 1000) + 'k' : v}</text>`;
  const barras = hist.map((h, i) => {
    const x = esq + i * largura + (largura - bw) / 2, fil = h.receitaFiliais || 0;
    const hM = base - y(h.receita), hF = base - y(fil);
    const gap = fil && hM > 0 ? 2 : 0;
    const mat = fil ? `<rect x="${x}" y="${base - hM}" width="${bw}" height="${hM}" fill="${COR_MATRIZ}"/>` : `<path d="${topoArred(x, base - hM, bw, hM, 4)}" fill="${COR_MATRIZ}"/>`;
    const filiais = fil ? `<path d="${topoArred(x, base - hM - gap - hF, bw, hF, 4)}" fill="${COR_FILIAIS}"/>` : '';
    const rotulo = hist.length <= 12 || i % 2 === 0 ? `<text x="${x + bw / 2}" y="${base + 15}" text-anchor="middle" class="g-eixo">${h.mes}</text>` : '';
    return `${mat}${filiais}${rotulo}
      <rect class="g-alvo" x="${esq + i * largura}" y="${topo}" width="${largura}" height="${base - topo}" fill="transparent"
        data-tip="Mês ${h.mes}|Matriz: ${fmt(h.receita)}${temFiliais ? `|Filiais: ${fmt(fil)}` : ''}|Lucro: ${fmt(h.lucro)}"/>`;
  }).join('');
  return `
    <div class="grafico">
      <div class="grafico-topo"><h4>Faturamento por mês${temFiliais ? '' : ' (matriz)'}</h4>
        ${temFiliais ? `<div class="legenda"><span><i style="background:${COR_MATRIZ}"></i>Matriz</span><span><i style="background:${COR_FILIAIS}"></i>Filiais</span></div>` : ''}</div>
      <svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="Faturamento mensal">${grade}
        <line x1="${esq}" x2="${W - 4}" y1="${base}" y2="${base}" stroke="#b9b2a2" stroke-width="1"/>${barras}</svg>
      <div class="g-tip oculto" id="g-tip"></div>
      <details class="g-tabela"><summary>Ver como tabela</summary>
        <table class="tabela tabela-hist"><tr><th>Mês</th><th>Matriz</th>${temFiliais ? '<th>Filiais</th>' : ''}<th>Lucro</th></tr>
        ${hist.slice().reverse().map(h => `<tr><td>${h.mes}</td><td>${fmt(h.receita)}</td>${temFiliais ? `<td>${fmt(h.receitaFiliais || 0)}</td>` : ''}<td class="${h.lucro >= 0 ? 'pos' : 'neg'}">${fmt(h.lucro)}</td></tr>`).join('')}
        </table></details>
    </div>`;
}

function ligarTooltipGrafico() {
  const tip = $('g-tip');
  if (!tip) return;
  const caixa = tip.parentElement;
  caixa.querySelectorAll('.g-alvo').forEach(r => {
    r.addEventListener('mouseenter', () => {
      const [t, ...linhas] = r.dataset.tip.split('|');
      tip.innerHTML = `<b>${t}</b>${linhas.map(l => `<span>${l}</span>`).join('')}`;
      tip.classList.remove('oculto');
      r.classList.add('foco');
    });
    r.addEventListener('mousemove', e => {
      const b = caixa.getBoundingClientRect();
      tip.style.left = Math.min(b.width - 150, e.clientX - b.left + 12) + 'px';
      tip.style.top = (e.clientY - b.top - 10) + 'px';
    });
    r.addEventListener('mouseleave', () => { tip.classList.add('oculto'); r.classList.remove('foco'); });
  });
}
