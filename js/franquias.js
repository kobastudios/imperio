// =============================================================
//  FRANQUIAS (v1.70, "Franquia 2.0") — candidatos com perfil,
//  território, contrato (royalty % e fundo de marketing), padrão
//  da marca e rescisão. Antes era só um contador com royalty fixo.
// =============================================================

let confirmandoFranq = null;

// libera com a primeira filial (ou no nível 18 para quem nunca abriu filial)
const franquiasLiberadas = () => !!(estado && ((estado.expansao && estado.expansao.jaFilial) || temVantagem(FRANQUIA.nivel)));

function novoFranqueado(c, contrato) {
  return { nome: c.nome, perfil: c.perfil, terr: c.terr || null, roy: contrato.royalty, fundo: contrato.fundo, padrao: FRANQUIA.perfis[c.perfil].padrao, m: 0 };
}

function garantirFranquias(i) {
  const c = i.contrato && typeof i.contrato === 'object' ? i.contrato : {};
  c.royalty = Math.min(FRANQUIA.royaltyMax, Math.max(FRANQUIA.royaltyMin, Number.isFinite(c.royalty) ? c.royalty : FRANQUIA.royaltyPadrao));
  c.fundo = Math.min(FRANQUIA.fundoMax, Math.max(0, Number.isFinite(c.fundo) ? c.fundo : 0.01));
  i.contrato = c;
  i.candidatos = Array.isArray(i.candidatos) ? i.candidatos.filter(x => x && FRANQUIA.perfis[x.perfil]) : [];
  if (!Array.isArray(i.rede)) {
    // jogos de antes da v1.70: as franquias que já existiam viram franqueados experientes, já maduros
    i.rede = Array.from({ length: i.franquias || 0 }, () => Object.assign(novoFranqueado(sortearCandidato(null, 'experiente'), { royalty: FRANQUIA.royaltyPadrao, fundo: 0.01 }), { m: 3 }));
    if (i.rede.length) i.avisoFranq = true;
  }
  i.rede = i.rede.filter(f => f && FRANQUIA.perfis[f.perfil]);
  i.rede.forEach(f => { f.padrao = Number.isFinite(f.padrao) ? f.padrao : 70; f.m = Number.isFinite(f.m) ? f.m : 0; f.roy = Number.isFinite(f.roy) ? f.roy : FRANQUIA.royaltyPadrao; f.fundo = Number.isFinite(f.fundo) ? f.fundo : 0; });
  i.franquias = i.rede.length;   // metas e conquistas continuam lendo este número
}

// ---------- territórios ----------
// bairros da cidade (1 vaga cada, menos onde há filial sua) + cidades das camadas liberadas (várias vagas)
function territoriosFranquia() {
  const pres = !!(estado.segmento && op() && op().presencial);
  const filiais = estado.filiais || [];
  const t = BAIRROS.map(b => ({ id: 'b:' + b.id, nome: b.nome, icone: b.icone, vagas: 1, bloq: filiais.some(f => f.id === b.id), pot: pres ? b.potencial.presencial : b.potencial.distancia }));
  CAMADAS.forEach((c, ci) => {
    if (ci > 0 && !camadaLiberada(c)) return;
    c.regioes.forEach(([nome, mult], r) => t.push({ id: chaveRegiao(c, r), nome, icone: c.icone, vagas: c.unidades, pot: mult * FRANQUIA.escala[ci] }));
  });
  return t;
}
const TERR_OUTRAS = { id: 'outras', nome: 'Outras cidades', icone: '🗺️', vagas: 999, pot: 1 };
const defTerr = id => territoriosFranquia().find(t => t.id === id) || TERR_OUTRAS;
const naRede = id => impe().rede.filter(f => f.terr === id).length;
const vagasLivres = t => t.bloq ? 0 : Math.max(0, t.vagas - naRede(t.id));
const territoriosLivres = () => territoriosFranquia().filter(t => vagasLivres(t) > 0);
const totalVagasLivres = () => territoriosFranquia().reduce((s, t) => s + vagasLivres(t), 0);

// franquias antigas (sem território) ganham um lugar no mapa quando o jogo já sabe o ramo
function atribuirTerritorios() {
  impe().rede.forEach(f => {
    if (f.terr) return;
    const l = territoriosLivres();
    f.terr = l.length ? l[0].id : 'outras';
  });
}

// ---------- números ----------
const baseFatFranquia = () => Math.max(FRANQUIA.fatMinimo, mediaFaturamento6m() * FRANQUIA.fracaoMatriz);
const bonusFundo = () => estado && estado.imperio && Array.isArray(estado.imperio.rede)
  ? Math.min(FRANQUIA.fundoTeto, estado.imperio.rede.reduce((s, f) => s + (f.fundo || 0), 0) * FRANQUIA.fundoEfeito) : 0;
function fatFranquia(f) {
  const p = FRANQUIA.perfis[f.perfil], t = defTerr(f.terr);
  const vizinhos = Math.max(0, naRede(f.terr) - 1);
  const mat = FRANQUIA.maturidade[Math.min(f.m, FRANQUIA.maturidade.length - 1)];
  return Math.round(baseFatFranquia() * t.pot * Math.max(0.4, 1 - FRANQUIA.canibal * vizinhos) * p.fat * mat
    * (0.5 + f.padrao / 100) * (1 + bonusManual() * 0.25) * multRep() * (1 + bonusFundo()));
}
const multRoyalty = () => temVantagem(25) ? 1.2 : 1;
const royaltyDe = f => Math.round(fatFranquia(f) * f.roy * multRoyalty());
const royaltyFranquia = () => { const r = impe().rede; return r.length ? Math.round(r.reduce((s, f) => s + royaltyDe(f), 0) / r.length) : 0; };
const taxaEntrada = c => Math.round(taxaFranquia() * Math.max(0.6, defTerr(c.terr).pot) / 100) * 100;
const multaRescisao = f => Math.max(2000, Math.round(royaltyDe(f) * FRANQUIA.multaMeses / 100) * 100);

// royalty alto e fundo alto espantam candidatos; reputação e tamanho da rede atraem
function atratividade() {
  const c = impe().contrato;
  return Math.max(0.3, Math.min(1.6, 1.5 - (c.royalty - FRANQUIA.royaltyMin) * 12 - c.fundo * 8));
}
const candidatosPorMes = () => atratividade() * (estado.reputacao >= 80 ? 1.4 : estado.reputacao < 40 ? 0.6 : 1) * (1 + Math.min(1, unidadesProprias() / 15));

function sortearCandidato(livres, perfilFixo) {
  let perfil = perfilFixo;
  if (!perfil) {
    const roy = impe().contrato.royalty, pExp = roy >= 0.08 ? 0.15 : roy <= 0.05 ? 0.4 : 0.3;   // royalty alto afasta os experientes
    const r = Math.random();
    perfil = r < pExp ? 'experiente' : r < pExp + (1 - pExp) / 2 ? 'apressado' : 'iniciante';
  }
  const t = livres && livres.length ? livres[Math.floor(Math.random() * livres.length)] : null;
  return { nome: `${NOMES[Math.floor(Math.random() * NOMES.length)]} ${SOBRENOMES[Math.floor(Math.random() * SOBRENOMES.length)]}`, perfil, terr: t ? t.id : null };
}
function gerarCandidatos(qtd) {
  const i = impe();
  if (!franquiasLiberadas()) return;
  for (let k = 0; k < qtd; k++) {
    const livres = territoriosLivres();
    if (!livres.length) break;
    i.candidatos.push(sortearCandidato(livres));
  }
  i.candidatos = i.candidatos.slice(-FRANQUIA.maxCandidatos);
}

// primeira vez que libera: 2 candidatos esperando e um recado
function avisarFranquias() {
  const i = impe();
  if (!i || i.avisoFranq || !franquiasLiberadas()) return;
  i.avisoFranq = true;
  if (i.interessados) i.interessados = 0;
  gerarCandidatos(2);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Tem gente me perguntando se pode abrir uma loja com o seu nome! 🤝 Dá uma olhada em 🌎 Império → Franquias.' });
  estado.naoLidas++;
  toast('Franquias liberadas! Veja em 🌎 Império', '🤝');
}

// ---------- fechamento do mês ----------
function fecharMesFranquias(detalhes) {
  const i = impe();
  if (!i || !Array.isArray(i.rede)) return 0;
  atribuirTerritorios();
  avisarFranquias();
  if (i.interessados) { gerarCandidatos(Math.min(FRANQUIA.maxCandidatos, i.interessados)); i.interessados = 0; }
  let total = 0, manchas = 0;
  const alertas = [];
  i.rede.slice().forEach(f => {
    const p = FRANQUIA.perfis[f.perfil], t = defTerr(f.terr);
    const fat = Math.round(fatFranquia(f) * (0.85 + Math.random() * 0.3));
    const roy = Math.round(fat * f.roy * multRoyalty());
    f.ultFat = fat; f.ultRoy = roy; total += roy;
    // o padrão anda em direção ao que o perfil, o manual da marca e a reputação permitem
    const alvo = Math.min(98, p.padrao + (p.aprende ? Math.min(30, f.m * p.aprende) : 0) + i.manual * 5 + (estado.reputacao - 50) / 5);
    f.padrao = Math.max(5, Math.min(100, Math.round(f.padrao + (alvo - f.padrao) * 0.35 + Math.random() * 14 - 7)));
    f.m++;
    if (f.padrao < FRANQUIA.padraoRuim) { manchas++; alertas.push(`${t.nome} (${f.padrao})`); }
    if (f.padrao < FRANQUIA.padraoFecha && f.m >= 3 && Math.random() < 0.35) {
      i.rede.splice(i.rede.indexOf(f), 1);
      registrar(`🤝 ${f.nome} desistiu da franquia de ${t.nome}: a loja estava largada (padrão ${f.padrao}).`);
      toast(`Franquia de ${t.nome} fechou`, '😟');
    }
  });
  if (total) detalhes.push({ icone: '🤝', nome: `Royalties de ${pl(i.rede.length, 'franquia')}`, valor: total });
  if (manchas) {
    const perda = Math.min(3, manchas);
    mudarRep(-perda);
    registrar(`🤝 Franquias abaixo do padrão mancharam a marca (−${perda} de reputação): ${alertas.join(', ')}.`);
    toast(`Franquia com padrão baixo: −${perda} reputação`, '⚠️');
  }
  i.ultRoy = total;
  gerarCandidatos(arredondaSorte(candidatosPorMes()));
  i.franquias = i.rede.length;
  return total;
}

// ---------- ações ----------
function aprovarFranquia(idx) {
  const i = impe(), c = i.candidatos[idx];
  if (!c || !franquiasLiberadas()) return;
  let t = defTerr(c.terr);
  if (t === TERR_OUTRAS || !vagasLivres(t)) {   // o território foi ocupado: o candidato aceita outro
    const l = territoriosLivres();
    if (!l.length) return;
    t = l[0]; c.terr = t.id;
  }
  const taxa = taxaEntrada(c);
  i.candidatos.splice(idx, 1);
  i.rede.push(novoFranqueado(c, i.contrato));
  i.franquias = i.rede.length;
  estado.dinheiro += taxa;
  stat('franquias');
  registrar(`🤝 Franquia em ${t.nome} vendida para ${c.nome} (${FRANQUIA.perfis[c.perfil].nome}): taxa de ${fmt(taxa)}.`);
  toast(`Franquia em ${t.nome}! +${fmt(taxa)}`, '🤝');
  if (i.rede.length === 1) { som('nivel'); confete(60, 1600); }
  confirmandoFranq = null;
  salvar(); render(); abrirImperio();
}
function recusarCandidato(idx) {
  const i = impe();
  if (!i.candidatos[idx]) return;
  i.candidatos.splice(idx, 1);
  confirmandoFranq = null;
  salvar(); abrirImperio();
}
function rescindirFranquia(idx) {
  const i = impe(), f = i.rede[idx];
  if (!f) return;
  const multa = multaRescisao(f), t = defTerr(f.terr);
  if (estado.dinheiro < multa) return;
  if (confirmandoFranq !== 'resc:' + idx) { confirmandoFranq = 'resc:' + idx; abrirImperio(); return; }
  confirmandoFranq = null;
  estado.dinheiro -= multa;
  i.rede.splice(idx, 1);
  i.franquias = i.rede.length;
  registrar(`🤝 Contrato com ${f.nome} (${t.nome}) encerrado. Multa de ${fmt(multa)}. O território está livre.`);
  toast(`Contrato encerrado: ${t.nome} livre`, '📄');
  salvar(); render(); abrirImperio();
}
function ajustarContrato(campo, passo) {
  const c = impe().contrato;
  if (campo === 'royalty') c.royalty = Math.min(FRANQUIA.royaltyMax, Math.max(FRANQUIA.royaltyMin, Math.round((c.royalty + passo * 0.01) * 100) / 100));
  else c.fundo = Math.min(FRANQUIA.fundoMax, Math.max(0, Math.round((c.fundo + passo * 0.01) * 100) / 100));
  salvar(); abrirImperio();
}

// ---------- aba do Império ----------
function htmlFranquias() {
  if (!franquiasLiberadas()) return `<div class="aviso">🔒 As franquias liberam quando você abrir a primeira filial (🏙️ Expansão), ou no nível ${FRANQUIA.nivel} da carreira.</div>`;
  const i = impe();
  atribuirTerritorios();
  avisarFranquias();
  if (i.interessados) { gerarCandidatos(Math.min(FRANQUIA.maxCandidatos, i.interessados)); i.interessados = 0; }
  const c = i.contrato, pct = v => `${Math.round(v * 100)}%`, vagas = totalVagasLivres(), prox = FRANQUIA.manual[i.manual];
  const bola = p => p >= 70 ? '🟢' : p >= FRANQUIA.padraoRuim ? '🟡' : '🔴';
  const media = i.rede.length ? Math.round(i.rede.reduce((s, f) => s + f.padrao, 0) / i.rede.length) : null;
  const royMes = i.rede.reduce((s, f) => s + royaltyDe(f), 0);

  // quem queria um território que já foi ocupado escolhe outro livre
  i.candidatos.forEach(cd => { const t = defTerr(cd.terr); if (t === TERR_OUTRAS || !vagasLivres(t)) { const l = territoriosLivres(); if (l.length) cd.terr = l[Math.floor(Math.random() * l.length)].id; } });
  const candidatos = i.candidatos.map((cd, k) => {
    const p = FRANQUIA.perfis[cd.perfil], t = defTerr(cd.terr);
    return `<div class="ben-card"><span class="ben-icone">${p.icone}</span>
      <div class="ben-info"><strong>${cd.nome} · ${p.nome}</strong><small>${p.desc} Quer abrir em ${t.icone} ${t.nome}. Paga ${fmt(taxaEntrada(cd))} de entrada.</small></div>
      <span class="imp-botoes"><button class="btn-mini" data-fr-aprovar="${k}" ${vagas ? '' : 'disabled'}>✓ Aprovar</button><button class="btn-mini perigo" data-fr-recusar="${k}" title="Recusar">✕</button></span></div>`;
  }).join('');

  const ordem = i.rede.map((f, k) => [f, k]).sort((a, b) => a[0].padrao - b[0].padrao);
  const rede = ordem.slice(0, 12).map(([f, k]) => {
    const p = FRANQUIA.perfis[f.perfil], t = defTerr(f.terr), multa = multaRescisao(f), conf = confirmandoFranq === 'resc:' + k;
    return `<div class="ben-card"><span class="ben-icone">${t.icone}</span>
      <div class="ben-info"><strong>${t.nome} · ${f.nome} ${p.icone}</strong><small>${bola(f.padrao)} Padrão ${f.padrao} · fatura ≈${fmt(fatFranquia(f))}/mês · royalty ${pct(f.roy)} ≈${fmt(royaltyDe(f))}/mês${f.m < 2 ? ' · amadurecendo' : ''}</small></div>
      <button class="btn-mini perigo ${conf ? 'confirmar' : ''}" data-fr-rescindir="${k}" ${estado.dinheiro < multa ? 'disabled' : ''} title="Encerrar o contrato (multa de ${FRANQUIA.multaMeses} meses de royalty)">${conf ? `Pagar multa de ${fmt(multa)}?` : 'Rescindir'}</button></div>`;
  }).join('');

  return `
    <div class="detalhe-numeros">
      <div><small>Franquias</small><strong>${i.rede.length}</strong></div>
      <div><small>Royalties por mês</small><strong>≈${fmt(royMes)}</strong></div>
      <div><small>Padrão médio</small><strong>${media === null ? '–' : `${bola(media)} ${media}`}</strong></div>
      <div><small>Vagas livres</small><strong>${vagas}</strong></div>
    </div>
    <h4>📝 Contrato para novos franqueados</h4>
    <div class="ben-card"><span class="ben-icone">💵</span>
      <div class="ben-info"><strong>Royalty: ${pct(c.royalty)} do faturamento</strong><small>Mais alto rende mais por loja, mas atrai menos candidatos e afasta os experientes.</small></div>
      <span class="imp-botoes"><button class="btn-mini" data-contrato="royalty:-1" ${c.royalty <= FRANQUIA.royaltyMin ? 'disabled' : ''}>−</button><button class="btn-mini" data-contrato="royalty:1" ${c.royalty >= FRANQUIA.royaltyMax ? 'disabled' : ''}>+</button></span></div>
    <div class="ben-card"><span class="ben-icone">📣</span>
      <div class="ben-info"><strong>Fundo de marketing: ${pct(c.fundo)}</strong><small>Propaganda conjunta paga pelos franqueados: mais procura para toda a rede, inclusive a sua loja. Hoje: +${Math.round(bonusFundo() * 100)}% de procura.</small></div>
      <span class="imp-botoes"><button class="btn-mini" data-contrato="fundo:-1" ${c.fundo <= 0 ? 'disabled' : ''}>−</button><button class="btn-mini" data-contrato="fundo:1" ${c.fundo >= FRANQUIA.fundoMax ? 'disabled' : ''}>+</button></span></div>
    <p class="sub-card">Com esse contrato chegam ≈${pl(candidatosPorMes().toFixed(1).replace('.', ','), 'candidato')} por mês. Quem já assinou mantém o contrato que assinou.</p>
    <h4>🙋 Candidatos</h4>
    ${candidatos || '<p class="sub-card">Novos candidatos chegam a cada fechamento de mês.</p>'}
    ${vagas ? '' : '<div class="aviso">Sem vaga livre: libere novas cidades em 🗺️ Regiões para receber mais franqueados.</div>'}
    ${i.rede.length ? `<h4>🏪 Sua rede</h4>${rede}${i.rede.length > 12 ? `<p class="sub-card">+${i.rede.length - 12} franquias com padrão bom.</p>` : ''}
      <p class="sub-card">Franquia com padrão abaixo de ${FRANQUIA.padraoRuim} mancha a sua reputação; abaixo de ${FRANQUIA.padraoFecha}, o franqueado pode desistir.</p>` : ''}
    <h4>📘 Padrão da marca</h4>
    ${prox ? `<div class="ben-card"><span class="ben-icone">📘</span><div class="ben-info"><strong>${prox.nome}</strong><small>Padrão de todas as franquias +5, faturamento delas +${Math.round(prox.bonus * 25)}% e taxa de entrada maior</small></div>
      <button class="btn-mini" id="imp-manual" ${estado.dinheiro < prox.custo ? 'disabled' : ''}>${fmt(prox.custo)}</button></div>`
      : '<div class="aviso aviso-ok">📘 Padrão da marca no máximo!</div>'}`;
}

function ligarFranquias() {
  const q = (sel, fn) => ui.overlay.querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
  q('[data-fr-aprovar]', b => aprovarFranquia(+b.dataset.frAprovar));
  q('[data-fr-recusar]', b => recusarCandidato(+b.dataset.frRecusar));
  q('[data-fr-rescindir]', b => rescindirFranquia(+b.dataset.frRescindir));
  q('[data-contrato]', b => { const [campo, passo] = b.dataset.contrato.split(':'); ajustarContrato(campo, +passo); });
}
