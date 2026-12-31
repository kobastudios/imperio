// =============================================================
//  TROFÉUS DA CONTA E 💎 DIAMANTES (v1.73)
//  Bronze, prata, ouro e platina, no estilo dos consoles. Ficam na
//  conta: continuam quando você começa um jogo novo (num ramo novo)
//  e vão junto para a nuvem. Cada troféu rende diamantes.
//  "Virar império" = chegar ao nível 20 com aquele ramo na matriz.
// =============================================================

const CONTA_KEY = 'dzi_conta';     // cópia à parte do save: sobrevive a "Novo jogo"
const TROFEU_TIPOS = {
  bronze: { icone: '🥉', nome: 'Bronze', pts: 15, diamantes: 5 },
  prata: { icone: '🥈', nome: 'Prata', pts: 30, diamantes: 15 },
  ouro: { icone: '🥇', nome: 'Ouro', pts: 90, diamantes: 40 },
  platina: { icone: '🏆', nome: 'Platina', pts: 300, diamantes: 200 },
};
const TROFEUS_CFG = {
  nivelImperio: 20,                       // o ramo vira império aqui
  multiImperio: 3,                        // impérios na mesma temporada (mês) para o Multi-Império
  veteranoAte: Date.UTC(2027, 1, 25, 21),   // v2.66: quem começou antes da Grande Inauguração (25/02/2027, 18h de Brasília)
  ptsPorNivel: 100,
};
// conquistas que já existiam viram troféus (o resto é prata)
const TIER_CONQUISTA = {
  bronze: ['cliente1', 'cliente100', 'azul', 'quitou', 'sufoco', 'rep50', 'mkt5', 'imprevistos', 'mudanca', 'semana1', 'mes10k'],
  ouro: ['cliente10k', 'rep95', 'rival3', 'semana10', 'imperio_normal', 'imperio_desafiador', 'franquia10', 'pais1', 'milhao100', 'mundo1', 'bilhao10'],
};
const REI_DO_RAMO = {
  marketing: 'Mestre do Marketing', ecommerce: 'Rei do E-commerce', software: 'Lenda do Software', cafeteria: 'Barão do Café',
  marmitas: 'Chef do Delivery', petshop: 'Rei dos Pets', estetica: 'Ícone da Beleza', academia: 'Titã do Fitness',
  assistencia: 'Mago dos Consertos', educacao: 'Mestre do Ensino', consultoria: 'Conselheiro-Mor', estudio: 'Magnata da Criação',
  solar: 'Senhor do Sol', coworking: 'Rei do Coworking', lavanderia: 'Barão da Lavanderia',
};

const segDaMatriz = () => (typeof segMatriz === 'function' ? segMatriz() : null) || estado.segmento;
const temporadaTrofeu = () => { const d = new Date(); return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1; };

// ---------- lista ----------
const TROFEUS = [
  { id: 'primeiro_passo', tipo: 'bronze', icone: '👣', nome: 'Primeiro Passo', desc: 'Inaugurar o primeiro negócio', ok: () => !!(estado.negocio && estado.negocio.aberto) },
  ...CONQUISTAS.map(c => ({ id: 'c_' + c.id, tipo: TIER_CONQUISTA.bronze.includes(c.id) ? 'bronze' : TIER_CONQUISTA.ouro.includes(c.id) ? 'ouro' : 'prata',
    icone: c.icone, get nome() { return c.nome; }, get desc() { return c.desc; }, ok: () => !!(estado.metas && estado.metas.conquistas.includes(c.id)) })),
  { id: 'primeiro_imperio', tipo: 'prata', icone: '🏛️', nome: 'Primeiro Império', desc: `Transformar um negócio em império (nível ${TROFEUS_CFG.nivelImperio})`, ok: () => Object.keys(conta().imperios).length >= 1 },
  ...SEGMENTOS.map(s => ({ id: 'rei_' + s.id, tipo: 'ouro', icone: s.icone, nome: REI_DO_RAMO[s.id] || `Império: ${s.nome}`, seg: s.id,
    desc: `Zerar o ramo ${s.nome}: chegar ao nível ${TROFEUS_CFG.nivelImperio} com ele`, ok: () => !!conta().imperios[s.id] })),
  { id: 'multi_imperio', tipo: 'ouro', icone: '🌟', nome: 'Multi-Império', desc: `Conquistar ${TROFEUS_CFG.multiImperio} impérios de ramos diferentes na mesma temporada`,
    ok: () => Object.values(conta().porTemporada).some(l => l.length >= TROFEUS_CFG.multiImperio) },
  { id: 'veterano', tipo: 'prata', icone: '🕰️', nome: 'Veterano', desc: 'Começar a jogar antes da Grande Inauguração', ok: () => conta().criada < TROFEUS_CFG.veteranoAte },
];
const TROFEU_PLATINA = { id: 'platina', tipo: 'platina', icone: '🏆', nome: 'Imperador Absoluto', desc: 'Conquistar todos os outros troféus',
  ok: () => TROFEUS.every(t => conta().trofeus[t.id]) };
const TODOS_TROFEUS = [...TROFEUS, TROFEU_PLATINA];

// ---------- dados da conta ----------
const conta = () => estado.conta;
function lerContaLocal() { try { return JSON.parse(localStorage.getItem(CONTA_KEY)) || null; } catch (e) { return null; } }
function salvarConta() { const c = conta(); c.rev = (c.rev || 0) + 1; try { localStorage.setItem(CONTA_KEY, JSON.stringify(c)); } catch (e) {} }
function normalizarConta(c) {
  c = c && typeof c === 'object' ? c : {};
  return {
    ...c,   // v1.75: guarda também liga, amigos, curtidas etc.
    trofeus: c.trofeus && typeof c.trofeus === 'object' ? c.trofeus : {},
    imperios: c.imperios && typeof c.imperios === 'object' ? c.imperios : {},
    porTemporada: c.porTemporada && typeof c.porTemporada === 'object' ? c.porTemporada : {},
    diamantes: Number.isFinite(c.diamantes) ? Math.max(0, Math.floor(c.diamantes)) : 0,
    criada: Number.isFinite(c.criada) ? c.criada : Date.now(),
    rev: Number.isFinite(c.rev) ? c.rev : 0,
    migrou: !!c.migrou,
    itens: Array.isArray(c.itens) ? c.itens.filter(x => typeof x === 'string') : [],
    eventos: c.eventos && typeof c.eventos === 'object' ? c.eventos : {},
  };
}
// junta o que está no jogo salvo (pode ter vindo da nuvem) com a cópia do aparelho: troféus e impérios somam,
// o saldo de diamantes fica com a versão mais recente
function garantirConta() {
  const a = normalizarConta(estado.conta), b = normalizarConta(lerContaLocal());
  const novo = (b.rev > a.rev) ? b : a, velho = novo === a ? b : a;
  Object.entries(velho.trofeus).forEach(([k, v]) => { if (!novo.trofeus[k]) novo.trofeus[k] = v; });
  Object.entries(velho.imperios).forEach(([k, v]) => { if (!novo.imperios[k]) novo.imperios[k] = v; });
  Object.entries(velho.porTemporada).forEach(([k, l]) => { novo.porTemporada[k] = [...new Set([...(novo.porTemporada[k] || []), ...l])]; });
  novo.criada = Math.min(a.criada, b.criada);
  novo.migrou = a.migrou || b.migrou;
  novo.itens = [...new Set([...a.itens, ...b.itens])];
  if (Array.isArray(velho.amigos)) { novo.amigos = Array.isArray(novo.amigos) ? novo.amigos : []; velho.amigos.forEach(x => { if (x && !novo.amigos.some(y => y.uid === x.uid)) novo.amigos.push(x); }); }
  if (velho.curtiu) novo.curtiu = { ...velho.curtiu, ...(novo.curtiu || {}) };
  if (velho.segredos && typeof velho.segredos === 'object') novo.segredos = { ...velho.segredos, ...(novo.segredos && typeof novo.segredos === 'object' ? novo.segredos : {}) };   // v2.51
  novo.legado = juntarLegado(a.legado, b.legado);   // v2.55
  const hs = juntarHistoria(a.historia, b.historia); if (hs) novo.historia = hs;   // v2.67
  Object.entries(velho.eventos).forEach(([k, v]) => { if (!novo.eventos[k]) novo.eventos[k] = v; });
  estado.conta = novo;
  try { localStorage.setItem(CONTA_KEY, JSON.stringify(novo)); } catch (e) {}
}

const trofeuPorId = id => TODOS_TROFEUS.find(x => x.id === id) || (typeof TROFEUS_EVENTO !== "undefined" && TROFEUS_EVENTO.find(x => x.id === id));
const pontosTrofeus = () => Object.keys(conta().trofeus).reduce((s, id) => { const t = trofeuPorId(id); return s + (t ? TROFEU_TIPOS[t.tipo].pts : 0); }, 0);
const nivelTrofeus = () => 1 + Math.floor(pontosTrofeus() / TROFEUS_CFG.ptsPorNivel);
const contagemTrofeus = tipo => TODOS_TROFEUS.filter(t => t.tipo === tipo && conta().trofeus[t.id]).length;
const totalTrofeus = () => Object.keys(conta().trofeus).filter(id => TODOS_TROFEUS.some(t => t.id === id)).length;
const trofeusDeEvento = () => typeof TROFEUS_EVENTO === "undefined" ? [] : TROFEUS_EVENTO.filter(t => conta().trofeus[t.id] || (eventoAtivo() && t.id.includes(eventoAtivo().id)));

function ganharDiamantes(n, motivo) {
  if (!n) return;
  conta().diamantes += n;
  salvarConta();
  if (motivo) registrar(`💎 +${n} barras de ouro: ${motivo}.`);
}
function gastarDiamantes(n) {
  if (conta().diamantes < n) return false;
  conta().diamantes -= n;
  salvarConta();
  return true;
}

// ---------- verificação (a cada render, junto com as conquistas) ----------
function verificarTrofeus() {
  if (!estado || !estado.conta || estado.etapa !== 'jogo') return;
  if (!estado.segmento || (estado.inicio && !estado.negocio.aberto)) return;   // v2.63: jogador novo só recebe troféu depois de inaugurar
  // v2.25: nada de aviso de troféu por cima das primeiras falas; chega depois de escolher o ramo
  const c = conta();
  // o ramo da matriz vira império
  const seg = segDaMatriz();
  if (seg && estado.metas && estado.metas.nivel >= TROFEUS_CFG.nivelImperio && !c.imperios[seg]) {
    c.imperios[seg] = Date.now();
    const t = temporadaTrofeu();
    c.porTemporada[t] = [...new Set([...(c.porTemporada[t] || []), seg])];
    salvarConta();
  }
  const novos = [];
  TODOS_TROFEUS.forEach(t => {
    if (c.trofeus[t.id]) return;
    let ok = false; try { ok = !!t.ok(); } catch (e) {}
    if (ok) { c.trofeus[t.id] = Date.now(); novos.push(t); }
  });
  if (!novos.length) return;
  const diam = novos.reduce((s, t) => s + TROFEU_TIPOS[t.tipo].diamantes, 0);
  c.diamantes += diam;
  salvarConta();
  if (!c.migrou) {   // primeira vez com troféus: entrega tudo o que a pessoa já tinha conquistado de uma vez
    c.migrou = true; salvarConta();
    if (novos.length > 2) { mostrarChegadaTrofeus(novos, diam); return; }
  }
  novos.forEach(t => {
    const tp = TROFEU_TIPOS[t.tipo];
    registrar(`${tp.icone} Troféu de ${tp.nome.toLowerCase()}: ${t.nome} (+${tp.diamantes} 💎).`);
    toast(`${tp.icone} ${t.nome} · +${tp.diamantes} 💎`, t.icone);
    if (t.tipo === 'ouro' || t.tipo === 'platina') { som('nivel'); if (typeof confete === 'function') confete(t.tipo === 'platina' ? 160 : 70, 2200); }
  });
}

function mostrarChegadaTrofeus(novos, diam) {
  const conta3 = tipo => novos.filter(t => t.tipo === tipo).length;
  const abrir = () => {
    if (ocupado()) return setTimeout(abrir, 1500);
    abrirOverlay(`
      <div class="card card-evento">
        <div class="card-emoji evento-emoji">🏆</div>
        <h2>Seus troféus chegaram!</h2>
        <p>Agora o jogo tem troféus da conta. Eles ficam com você mesmo quando começa um jogo novo, e cada um rende barras de ouro.</p>
        <div class="tr-resumo"><span>🥉 ${conta3('bronze')}</span><span>🥈 ${conta3('prata')}</span><span>🥇 ${conta3('ouro')}</span><span>🏆 ${conta3('platina')}</span></div>
        <p class="bd-valor">+<strong class="ok">${diam} 💎</strong></p>
        <div class="acoes"><button class="btn" id="tr-ver">Ver troféus</button><button class="btn btn-primario" id="tr-ok">Continuar</button></div>
      </div>`);
    som('festa'); if (typeof confete === 'function') confete(90, 2200);
    $('tr-ok').onclick = fecharOverlay;
    $('tr-ver').onclick = () => abrirMetas('trofeus');
  };
  registrar(`🏆 ${novos.length} troféus da conta entregues (+${diam} 💎).`);
  abrir();
}

// ---------- usar diamantes ----------
// por enquanto: conveniência. Itens exclusivos chegam com os eventos (Natal na v1.74). Nada que dê vantagem no ranking.
function usosDiamantes() {
  const u = [];
  u.push({ id: 'energia', icone: '⚡', nome: 'Energia cheia', desc: 'Recupera toda a energia agora', custo: 10, pode: () => estado.energia < 100,
    fazer: () => { estado.energia = 100; return 'Energia cheia!'; } });
  const b = estado.bonusDiario;
  const quebrou = b && b.seq >= 2 && b.ultimo && b.ultimo !== hojeTexto() && b.ultimo !== ontemTexto();
  u.push({ id: 'sequencia', icone: '🔥', nome: 'Salvar a sequência do bônus', desc: quebrou ? `Você perdeu a sequência de ${b.seq} dias. Recupere e continue de onde parou` : 'Aparece quando você perde a sequência do bônus diário',
    custo: 20, pode: () => quebrou, fazer: () => { b.ultimo = ontemTexto(); return `Sequência de ${b.seq} dias salva!`; } });
  return u;
}
function usarDiamantes(id) {
  const u = usosDiamantes().find(x => x.id === id);
  if (!u || !u.pode() || !gastarDiamantes(u.custo)) return;
  const txt = u.fazer();
  registrar(`💎 ${u.nome} (−${u.custo} barras de ouro).`);
  toast(txt, u.icone);
  som('moeda');
  salvar(); render(); abrirMetas('trofeus');
}

// ---------- aba Troféus (no painel de Metas) ----------
function htmlTrofeus() {
  const c = conta(), pts = pontosTrofeus(), nv = nivelTrofeus(), pctNv = (pts % TROFEUS_CFG.ptsPorNivel) / TROFEUS_CFG.ptsPorNivel * 100;
  const total = totalTrofeus(), pct = Math.round(total / TODOS_TROFEUS.length * 100);
  const cartao = t => {
    const tem = !!c.trofeus[t.id], tp = TROFEU_TIPOS[t.tipo];
    return `<div class="conquista trofeu tr-${t.tipo} ${tem ? 'tem' : ''}" title="${esc(t.desc)}">
      <span>${tem ? t.icone : '🔒'}</span><strong>${tp.icone} ${esc(t.nome)}</strong><small>${esc(t.desc)}</small>
      ${tem ? `<em>${new Date(c.trofeus[t.id]).toLocaleDateString('pt-BR')}</em>` : `<em>+${tp.diamantes} 💎</em>`}</div>`;
  };
  const grupo = (titulo, lista) => `<h4>${titulo}</h4><div class="grade-conquistas">${lista.map(cartao).join('')}</div>`;
  const reis = TROFEUS.filter(t => t.seg), resto = TROFEUS.filter(t => !t.seg);
  const ordem = { platina: 0, ouro: 1, prata: 2, bronze: 3 };
  const usos = usosDiamantes().map(u => `<div class="ben-card"><span class="ben-icone">${u.icone}</span>
    <div class="ben-info"><strong>${u.nome}</strong><small>${u.desc}</small></div>
    <button class="btn-mini" data-diamante="${u.id}" ${u.pode() && c.diamantes >= u.custo ? '' : 'disabled'}>${u.custo} 💎</button></div>`).join('');
  return `
    <div class="tr-topo">
      <div class="tr-nivel"><small>Nível de troféus</small><strong>${nv}</strong><div class="sat-trilho"><div class="sat-verde" style="width:${pctNv}%"></div></div><small>${pts} pts · ${pct}% dos troféus</small></div>
      <div class="tr-resumo"><span>🏆 ${contagemTrofeus('platina')}</span><span>🥇 ${contagemTrofeus('ouro')}</span><span>🥈 ${contagemTrofeus('prata')}</span><span>🥉 ${contagemTrofeus('bronze')}</span></div>
      <div class="tr-diamantes"><small>Suas barras de ouro</small><strong>💎 ${c.diamantes}</strong></div>
    </div>
    <p class="sub-card">Os troféus são da sua conta: ficam com você quando começa um jogo novo. Zere um ramo (nível ${TROFEUS_CFG.nivelImperio}), comece outro e colecione impérios.</p>
    ${grupo('🏆 Platina', [TROFEU_PLATINA])}
    ${grupo(`🏛️ Impérios · ${Object.keys(c.imperios).length} de ${reis.length} ramos`, reis)}
    ${grupo('🎖️ Carreira', resto.slice().sort((a, b) => ordem[a.tipo] - ordem[b.tipo]))}
    ${trofeusDeEvento().length ? grupo('📅 Eventos · só durante a temporada', trofeusDeEvento()) : ''}
    <h4>💎 Usar barras de ouro</h4>
    ${usos}
    <button class="btn btn-primario" id="tr-loja">💎 Abrir a Loja de ouro</button>
    <p class="sub-card">Na loja: móveis, paredes, pisos e acessórios exclusivos, e ofertas que trocam toda semana.</p>`;
}
function ligarTrofeus() {
  const bl = document.getElementById('tr-loja'); if (bl) bl.onclick = () => abrirLojaDiamantes('ofertas');   // v1.86
  ui.overlay.querySelectorAll('[data-diamante]').forEach(b => b.onclick = () => usarDiamantes(b.dataset.diamante));
}
