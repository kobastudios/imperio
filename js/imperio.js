// =============================================================
//  IMPÉRIO — regiões (cidades, capitais, exterior), franquias e
//  investimentos. É o que leva a empresa do milhão ao bilhão.
// =============================================================

let abaImperio = 'regioes';
let confirmandoImp = null;

function garantirEstadoImperio() {
  const i = estado.imperio && typeof estado.imperio === 'object' ? estado.imperio : {};
  i.unidades = i.unidades && typeof i.unidades === 'object' ? i.unidades : {};
  i.franquias = Number.isFinite(i.franquias) ? Math.max(0, Math.floor(i.franquias)) : 0;
  i.interessados = Number.isFinite(i.interessados) ? Math.max(0, Math.floor(i.interessados)) : 0;
  i.manual = Number.isFinite(i.manual) ? Math.max(0, Math.min(FRANQUIA.manual.length, Math.floor(i.manual))) : 0;
  i.invest = Object.assign({ renda: 0, imoveis: 0, bolsa: 0 }, i.invest || {});
  Object.keys(i.invest).forEach(k => { if (!Number.isFinite(i.invest[k]) || i.invest[k] < 0) i.invest[k] = 0; });
  estado.imperio = i;
}
const impe = () => estado.imperio;

// ---------- números ----------
const defCamada = id => CAMADAS.find(c => c.id === id);
const camadaLiberada = c => temVantagem(c.nivel);
const chaveRegiao = (c, i) => `${c.id}:${i}`;
const unidadesDe = (c, i) => impe().unidades[chaveRegiao(c, i)] || [];
const unidadesCamada = c => c.regioes.reduce((s, _, i) => s + unidadesDe(c, i).length, 0);
const unidadesRegionais = () => estado.imperio ? CAMADAS.reduce((s, c) => s + unidadesCamada(c), 0) : 0;
const unidadesProprias = () => (estado.filiais || []).length + unidadesRegionais();
const regioesComUnidade = c => c.regioes.filter((_, i) => unidadesDe(c, i).length).length;

const custoUnidade = (c, i) => Math.round(c.custo * (1 + IMPERIO_CONFIG.encarece * unidadesDe(c, i).length) * (temVantagem(45) ? 0.9 : 1) / 100) * 100;
const multRep = () => 0.6 + estado.reputacao / 250;
function lucroUnidade(c, i, meses) {
  const mat = IMPERIO_CONFIG.maturidade[Math.min(meses, IMPERIO_CONFIG.maturidade.length - 1)];
  return c.lucro * c.regioes[i][1] * mat * multRep() * dif().filiais * (temVantagem(33) ? 1.05 : 1);
}
const lucroMaduroRegiao = (c, i) => Math.round(lucroUnidade(c, i, 9));

function valorImperio() {
  if (!estado.imperio) return 0;
  let v = 0;
  Object.values(impe().unidades).forEach(lista => lista.forEach(u => { v += u.c * IMPERIO_CONFIG.valorPatrimonio; }));
  return v + valorInvestimentos();
}
const valorInvestimentos = () => estado.imperio ? Object.values(impe().invest).reduce((s, v) => s + v, 0) : 0;

// franquias
const franquiasLiberadas = () => temVantagem(FRANQUIA.nivel);
const maxFranquias = () => FRANQUIA.maxBase + FRANQUIA.porUnidade * unidadesProprias();
const bonusManual = () => FRANQUIA.manual.slice(0, impe().manual).reduce((s, m) => s + m.bonus, 0);
const royaltyFranquia = () => Math.round(FRANQUIA.royalty * (1 + bonusManual()) * multRep() * (temVantagem(25) ? 1.2 : 1));
const taxaFranquia = () => Math.round(FRANQUIA.taxa * (1 + impe().manual) / 100) * 100;

// investimentos
const defInvest = id => INVESTIMENTOS.find(x => x.id === id);
const taxaInvest = d => d.taxa + (d.id === 'renda' && temVantagem(38) ? 0.002 : 0);
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// ---------- fechamento do mês ----------
function fecharMesImperio(rel) {
  if (!estado.imperio) return;
  const i = impe(), detalhes = [];
  let total = 0;
  // regiões
  CAMADAS.forEach(c => {
    let soma = 0, n = 0;
    c.regioes.forEach((_, r) => unidadesDe(c, r).forEach(u => {
      soma += lucroUnidade(c, r, u.m) * (1 - IMPERIO_CONFIG.variacao + Math.random() * IMPERIO_CONFIG.variacao * 2);
      u.m++; n++;
    }));
    if (n) { soma = Math.round(soma); total += soma; detalhes.push({ icone: c.icone, nome: `${c.nome} (${n} un.)`, valor: soma }); }
  });
  // franquias
  if (i.franquias) {
    const v = royaltyFranquia() * i.franquias;
    total += v; detalhes.push({ icone: '🤝', nome: `Royalties de ${i.franquias} franquia(s)`, valor: v });
    if (estado.reputacao < FRANQUIA.repMinima && Math.random() < 0.4) {
      i.franquias--;
      registrar('🤝 Um franqueado fechou a loja: a reputação da marca está baixa.');
      toast('Uma franquia fechou: reputação baixa', '😟');
    }
  }
  if (franquiasLiberadas()) i.interessados = Math.min(6, i.interessados + FRANQUIA.interessadosMes + (estado.reputacao >= 80 ? 1 : 0) + Math.floor(unidadesProprias() / 15));
  // investimentos
  const inv = i.invest;
  if (inv.renda) { const v = Math.round(inv.renda * taxaInvest(defInvest('renda')) * freioMes); inv.renda += v;   /* v1.36.3: freio do mercado saturado */ detalhes.push({ icone: '🏦', nome: 'Renda fixa (reinvestido)', valor: v, reinvestido: true }); }
  if (inv.imoveis) {
    const d = defInvest('imoveis'), aluguel = Math.round(inv.imoveis * d.taxa);
    inv.imoveis = Math.round(inv.imoveis * (1 + d.valoriza * freioMes + d.risco * gauss()));
    total += aluguel; detalhes.push({ icone: '🏠', nome: 'Aluguéis recebidos', valor: aluguel });
  }
  if (inv.bolsa) {
    const d = defInvest('bolsa'), r = Math.max(-0.25, d.taxa * freioMes + d.risco * gauss()), v = Math.round(inv.bolsa * r);
    inv.bolsa = Math.max(0, inv.bolsa + v);
    detalhes.push({ icone: '📈', nome: `Fundo de ações (${r >= 0 ? '+' : ''}${(r * 100).toFixed(1).replace('.', ',')}%)`, valor: v, reinvestido: true });
  }
  estado.dinheiro += total;
  rel.imperio = total;
  rel.detalheImperio = detalhes;
  rel.lucro += total;
}

// ---------- ações ----------
function comprarUnidade(cid, r) {
  const c = defCamada(cid);
  if (!c || !camadaLiberada(c) || unidadesDe(c, r).length >= c.unidades) return;
  const custo = custoUnidade(c, r);
  if (estado.dinheiro < custo) return;
  if (confirmandoImp !== `un:${cid}:${r}`) { confirmandoImp = `un:${cid}:${r}`; abrirImperio(); return; }
  confirmandoImp = null;
  estado.dinheiro -= custo;
  const k = chaveRegiao(c, r), nova = !unidadesDe(c, r).length;
  impe().unidades[k] = [...unidadesDe(c, r), { m: 0, c: custo }];
  stat('unidades');
  registrar(`${c.icone} Nova unidade em ${c.regioes[r][0]} (${fmt(custo)}).`);
  toast(nova ? `Chegamos a ${c.regioes[r][0]}!` : `Mais uma unidade em ${c.regioes[r][0]}`, c.icone);
  if (nova) { som('nivel'); confete(60, 1600); }
  salvar(); render(); abrirImperio();
}

function aprovarFranquia() {
  const i = impe();
  if (!franquiasLiberadas() || !i.interessados || i.franquias >= maxFranquias()) return;
  const taxa = taxaFranquia();
  i.interessados--; i.franquias++;
  estado.dinheiro += taxa;
  stat('franquias');
  registrar(`🤝 Franquia nº ${i.franquias} vendida: taxa de ${fmt(taxa)}.`);
  toast(`Franquia vendida! +${fmt(taxa)}`, '🤝');
  salvar(); render(); abrirImperio();
}
function comprarManual() {
  const i = impe(), m = FRANQUIA.manual[i.manual];
  if (!m || estado.dinheiro < m.custo) return;
  estado.dinheiro -= m.custo;
  i.manual++;
  registrar(`🤝 Padrão da marca: ${m.nome}.`);
  toast(`${m.nome}: royalties maiores!`, '📘');
  salvar(); render(); abrirImperio();
}

function aplicar(id, frac) {
  const d = defInvest(id);
  if (!d || !temVantagem(d.nivel)) return;
  const v = Math.floor(Math.max(0, estado.dinheiro) * frac / 100) * 100;
  if (v <= 0) return;
  estado.dinheiro -= v;
  impe().invest[id] += v;
  registrar(`${d.icone} Aplicou ${fmt(v)} em ${d.nome}.`);
  toast(`${fmt(v)} aplicados em ${d.nome}`, d.icone);
  salvar(); render(); abrirImperio();
}
function resgatar(id, frac) {
  const d = defInvest(id), saldo = impe().invest[id];
  if (!d || !saldo) return;
  const v = frac >= 1 ? saldo : Math.floor(saldo * frac / 100) * 100;
  const liquido = Math.round(v * (id === 'imoveis' ? 1 - CORRETAGEM_IMOVEL : 1));
  impe().invest[id] -= v;
  estado.dinheiro += liquido;
  registrar(`${d.icone} Resgatou ${fmt(liquido)} de ${d.nome}.`);
  toast(`${fmt(liquido)} de volta ao caixa`, d.icone);
  salvar(); render(); abrirImperio();
}

// ---------- painel ----------
function abrirImperio(aba) {
  if (!emJogo()) return;
  if (aba) { abaImperio = aba; confirmandoImp = null; confirmandoGrupo = null; if (typeof confirmandoBolsa !== 'undefined') confirmandoBolsa = null; }
  const abas = [['regioes', '🗺️ Regiões'], ['grupo', '🏢 Grupo'], ['pvp', '🦹 Invasões'], ['franquias', '🤝 Franquias'], ['invest', '💰 Investimentos'], ['bolsa', '📈 Bolsa e vendas']];
  const trava = n => `<div class="aviso">🔒 Libera no nível ${n} da carreira (${NIVEIS[n].nome}). Você está no nível ${estado.metas.nivel}.</div>`;
  let corpo = '';

  if (abaImperio === 'regioes') {
    corpo = CAMADAS.map(c => {
      if (!camadaLiberada(c)) return `<div class="imp-camada bloqueada"><div class="imp-topo"><span>${c.icone}</span><div><strong>${c.nome}</strong><small>🔒 Nível ${c.nivel} · ${c.desc}</small></div></div></div>`;
      const regs = c.regioes.map(([nome, mult], r) => {
        const n = unidadesDe(c, r).length, cheia = n >= c.unidades, custo = custoUnidade(c, r), conf = confirmandoImp === `un:${c.id}:${r}`;
        return `<div class="imp-regiao">
          <div class="imp-info"><strong>${nome}</strong><small>${n}/${c.unidades} un. · ≈${fmt(lucroMaduroRegiao(c, r))}/mês cada${mult > 1 ? ' · 🔥 mercado quente' : mult < 1 ? ' · mercado fraco' : ''}</small></div>
          <span class="imp-botoes">${n ? (() => { const cv = typeof confirmandoBolsa !== 'undefined' && confirmandoBolsa === `vun:${c.id}:${r}`, u = unidadesDe(c, r)[n - 1];
            return `<button class="btn-mini perigo ${cv ? 'confirmar' : ''}" data-vender-un="${c.id}:${r}" title="Vender uma unidade (devolve ${Math.round(VENDA.unidade * 100)}% do que custou)">${cv ? `Vender por ${fmt(valorVendaUnidade(u))}?` : '➖'}</button>`; })() : ''}
          ${cheia ? '<span class="imp-cheia">✓ Completa</span>'
            : `<button class="btn-mini ${conf ? 'confirmar' : ''}" data-unidade="${c.id}:${r}" ${estado.dinheiro < custo ? 'disabled' : ''}>${conf ? `Confirmar ${fmt(custo)}?` : `➕ ${fmt(custo)}`}</button>`}</span>
        </div>`;
      }).join('');
      return `<div class="imp-camada"><div class="imp-topo"><span>${c.icone}</span><div><strong>${c.nome}</strong><small>${c.desc} Unidade madura em 3 meses.</small></div></div>${regs}</div>`;
    }).join('');
    corpo = `<p class="sub-card">Unidades próprias: <b>${unidadesProprias()}</b> · lucro regional cai com reputação baixa.</p>${corpo}`;
  } else if (abaImperio === 'pvp') {
    corpo = htmlInvasoes();
  } else if (abaImperio === 'bolsa') {
    corpo = htmlBolsa();
  } else if (abaImperio === 'grupo') {
    corpo = htmlGrupo();
  } else if (abaImperio === 'franquias') {
    if (!franquiasLiberadas()) corpo = trava(FRANQUIA.nivel);
    else {
      const i = impe(), prox = FRANQUIA.manual[i.manual], cheio = i.franquias >= maxFranquias();
      corpo = `
        <div class="detalhe-numeros">
          <div><small>Franquias</small><strong>${i.franquias} / ${maxFranquias()}</strong></div>
          <div><small>Royalty por franquia</small><strong>${fmt(royaltyFranquia())}/mês</strong></div>
          <div><small>Interessados</small><strong>${i.interessados}</strong></div>
          <div><small>Taxa de entrada</small><strong>${fmt(taxaFranquia())}</strong></div>
        </div>
        <div class="acoes"><button class="btn btn-primario" id="imp-franquia" ${!i.interessados || cheio ? 'disabled' : ''}>🤝 Vender franquia · +${fmt(taxaFranquia())}</button></div>
        ${cheio ? '<div class="aviso">Limite de franquias: abra mais unidades próprias (cada uma libera 1 vaga).</div>' : ''}
        ${!i.interessados ? '<p class="sub-card">Novos interessados aparecem a cada fechamento de mês.</p>' : ''}
        ${estado.reputacao < FRANQUIA.repMinima ? `<div class="aviso">😟 Reputação abaixo de ${FRANQUIA.repMinima}: franqueados insatisfeitos podem fechar.</div>` : ''}
        <h4>Padrão da marca</h4>
        ${prox ? `<div class="ben-card"><span class="ben-icone">📘</span><div class="ben-info"><strong>${prox.nome}</strong><small>Royalties de todas as franquias +${Math.round(prox.bonus * 100)}% e taxa de entrada maior</small></div>
          <button class="btn-mini" id="imp-manual" ${estado.dinheiro < prox.custo ? 'disabled' : ''}>${fmt(prox.custo)}</button></div>`
          : '<div class="aviso aviso-ok">📘 Padrão da marca no máximo!</div>'}`;
    }
  } else {
    corpo = INVESTIMENTOS.map(d => {
      if (!temVantagem(d.nivel)) return `<div class="imp-camada bloqueada"><div class="imp-topo"><span>${d.icone}</span><div><strong>${d.nome}</strong><small>🔒 Nível ${d.nivel} · ${d.desc}</small></div></div></div>`;
      const saldo = impe().invest[d.id];
      return `<div class="imp-camada">
        <div class="imp-topo"><span>${d.icone}</span><div><strong>${d.nome} · ${fmt(saldo)}</strong><small>${d.desc} Rende ≈${(taxaInvest(d) * 100).toFixed(1).replace('.', ',')}% ao mês.</small></div></div>
        <div class="imp-acoes">
          ${[10, 25, 50].map(p => `<button class="btn-mini" data-aplicar="${d.id}:${p / 100}" ${estado.dinheiro < 1000 ? 'disabled' : ''}>Aplicar ${p}% do caixa</button>`).join('')}
          <button class="btn-mini" data-resgatar="${d.id}:0.5" ${!saldo ? 'disabled' : ''}>Resgatar metade</button>
          <button class="btn-mini" data-resgatar="${d.id}:1" ${!saldo ? 'disabled' : ''}>Resgatar tudo</button>
        </div>
      </div>`;
    }).join('');
    corpo = `<p class="sub-card">Investimentos rendem no fechamento de cada mês e contam no patrimônio.</p>${corpo}`;
  }

  abrirOverlay(`
    <div class="card card-largo card-equipe card-imperio">
      <button class="nav-fechar canto" id="fechar-imp" aria-label="Fechar">✕</button>
      <h2>🌎 Império</h2>
      <p class="sub-card">Patrimônio ${fmt(patrimonio())} · caixa ${fmt(estado.dinheiro)}</p>
      <div class="abas abas-metas">${abas.map(([id, rot]) => `<button class="aba ${abaImperio === id ? 'ativa' : ''}" data-aba-imp="${id}">${rot}</button>`).join('')}</div>
      ${corpo}
    </div>`, 'fechavel');
  $('fechar-imp').onclick = fecharOverlay;
  ui.overlay.querySelectorAll('[data-aba-imp]').forEach(b => b.onclick = () => abrirImperio(b.dataset.abaImp));
  ui.overlay.querySelectorAll('[data-unidade]').forEach(b => b.onclick = () => { const [c, r] = b.dataset.unidade.split(':'); comprarUnidade(c, +r); });
  ui.overlay.querySelectorAll('[data-vender-un]').forEach(b => b.onclick = () => { const [c, r] = b.dataset.venderUn.split(':'); venderUnidade(c, +r); });
  ui.overlay.querySelectorAll('[data-aplicar]').forEach(b => b.onclick = () => { const [id, f] = b.dataset.aplicar.split(':'); aplicar(id, +f); });
  ui.overlay.querySelectorAll('[data-resgatar]').forEach(b => b.onclick = () => { const [id, f] = b.dataset.resgatar.split(':'); resgatar(id, +f); });
  const f = $('imp-franquia'), m = $('imp-manual');
  if (f) f.onclick = aprovarFranquia;
  if (m) m.onclick = comprarManual;
  if (abaImperio === 'grupo') ligarGrupo();
  if (abaImperio === 'pvp') ligarInvasoes();
  if (abaImperio === 'bolsa') ligarBolsa();
}
