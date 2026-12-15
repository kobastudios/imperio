// =============================================================
//  LIVES — canal de vendas ao vivo
//  Você agenda uma live, ela acontece no fim da tarde (18h) e
//  vende direto para quem está assistindo. Seguidores crescem
//  a cada live; vender mais do que a equipe dá conta gera atraso.
// =============================================================

// alcance:   fração dos seguidores que aparece para assistir
// conversao: fração de quem assiste que compra
// desconto:  desconto no preço das vendas feitas na live
// ganho:     novos seguidores por espectador
const FORMATOS_LIVE = [
  { id: 'promo', icone: '⚡', nome: 'Promoção relâmpago', alcance: 0.12, conversao: 0.3, desconto: 0.2, ganho: 0.05, rep: 0,
    desc: 'Preço baixo só durante a live. Vende muito, mas com margem menor e pouca gente nova seguindo.' },
  { id: 'demo', icone: '🎬', nome: 'Demonstração ao vivo', alcance: 0.1, conversao: 0.18, desconto: 0, ganho: 0.1, rep: 0.2,
    desc: 'Mostra o produto ou serviço funcionando e tira dúvidas. Preço cheio, vendas e seguidores equilibrados.' },
  { id: 'bastidores', icone: '🎥', nome: 'Bastidores e bate-papo', alcance: 0.14, conversao: 0.06, desconto: 0, ganho: 0.2, rep: 0.4,
    desc: 'Conta a história do negócio e responde o público. Vende pouco, mas faz o canal crescer e melhora a imagem.' },
];
const LIVE = { energia: 10, inicio: 0.72, fim: 0.8, semana: 7, livresSemana: 2, cansaco: 0.12, capacidade: 0.8 };
const defFormato = id => FORMATOS_LIVE.find(f => f.id === id);
const lv = () => estado.lives;

function garantirEstadoLives() {
  estado.lives = estado.lives || { seguidores: 0, agendada: null, feitas: [], historico: [] };
}
// Por dentro, seguidores e público ficam na escala da procura do segmento (uma cafeteria
// atende dezenas por dia; uma empresa de energia solar, um cliente a cada dois dias).
// Na tela, tudo é multiplicado por escalaPublico() para virar "gente".
const escalaPublico = () => Math.max(1, 30 / op().demanda);
// v1.30: o público tem teto (antes crescia sem fim e passava da população do planeta).
// Uma loja chega a uns 5 milhões de seguidores; cada filial soma mais um pouco, até 20 milhões.
const tetoSeguidores = () => Math.min(20e6, 5e6 * (1 + 0.25 * ((estado.filiais || []).length))) / escalaPublico();
function seguidores() {
  if (!lv().seguidores) lv().seguidores = op().demanda * 6;   // começa com amigos, família e clientes antigos
  if (lv().seguidores > tetoSeguidores()) lv().seguidores = tetoSeguidores();
  return lv().seguidores;
}
// quanto mais perto do teto, mais devagar cresce
const folgaSeguidores = () => Math.max(0, 1 - seguidores() / tetoSeguidores());
const gente = v => Math.round(v * escalaPublico());

// ---------- números ----------
const temKitLive = () => temMovel('kitLive');
// presencial vende vale-presente e produtos; quem já é online está em casa
const afinidadeLive = () => estado.segmento && op().presencial ? 0.8 : 1.2;
const livesNaSemana = () => lv().feitas.filter(d => estado.dia - d < LIVE.semana).length;
const fadigaLive = () => Math.max(0.5, 1 - LIVE.cansaco * Math.max(0, livesNaSemana() - LIVE.livresSemana));
const qualidadeLive = () => 0.8 + (temKitLive() ? 0.3 : 0) + notaLoja() * 0.2;
function previsaoLive(f) {
  const espect = (seguidores() * f.alcance + 0.6 * op().demanda * dif().procura) * (0.6 + estado.reputacao / 125) * qualidadeLive() * fadigaLive() * multSazonal() * (temaAtivo() ? 1.1 : 1) * multGrupoLive() * multProducaoLive();
  const vendas = espect * f.conversao * afinidadeLive();
  return { espect, vendas, receita: vendas * op().ticket * (1 - f.desconto) };
}
const liveHoje = () => diaAtual && !diaAtual.fechado && diaAtual.live;

// ---------- agendar ----------
function agendarLive(id) {
  const n = estado.negocio, f = defFormato(id);
  if (!f || !n.aberto) return;
  const hojeDa = diaAtual && !diaAtual.fechado && !diaAtual.live && !diaAtual.liveFeita && n.progressoDia < LIVE.inicio - 0.02;
  if (hojeDa) {
    diaAtual.live = { formato: id, fase: 0 };
    lv().agendada = null;
    toast(`${f.nome} marcada para hoje às 18h!`, '🔴');
  } else {
    lv().agendada = { formato: id };
    // sem dia em andamento (jogo recém-aberto), ela entra no dia que vai começar agora
    toast(`${f.nome} marcada para ${diaAtual ? 'o próximo dia aberto' : 'hoje'}, às 18h.`, '🔴');
  }
  registrar(`Live agendada: ${f.icone} ${f.nome}.`);
  salvar(); render(); abrirMarketing();
}
function cancelarLive() {
  if (diaAtual && diaAtual.live && !diaAtual.live.fase) delete diaAtual.live;
  lv().agendada = null;
  salvar(); render(); abrirMarketing();
}
// chamado quando um dia abre: a live agendada entra na agenda do dia
function liveNoInicioDoDia() {
  if (!lv() || !lv().agendada || !diaAtual || diaAtual.fechado) return;
  diaAtual.live = { formato: lv().agendada.formato, fase: 0 };
  lv().agendada = null;
}

// ---------- acontecer (chamado a cada quadro pelo loop do negócio) ----------
function liveTick() {
  const l = liveHoje(), n = estado.negocio;
  if (!l) return;
  if (l.fase === 0 && n.progressoDia >= LIVE.inicio) comecarLive(l);
  if (l.fase === 1 && n.progressoDia >= LIVE.fim) terminarLive(l);
}
function comecarLive(l) {
  const f = defFormato(l.formato);
  if (estado.energia < LIVE.energia) {
    l.fase = 3;
    toast('Sem energia para entrar ao vivo hoje. A live foi cancelada.', '😴');
    registrar('Live cancelada: energia baixa.');
    return;
  }
  l.fase = 1;
  estado.energia -= LIVE.energia;
  som('caixa');
  toast(`Você está AO VIVO: ${f.nome}!`, '🔴');
  render();
}
function terminarLive(l) {
  const f = defFormato(l.formato), o = op(), n = estado.negocio, d = diaAtual, p = previsaoLive(f);
  l.fase = 2;
  d.liveFeita = true;
  const espect = p.espect * (0.8 + Math.random() * 0.4);
  const pedidos = arredondaSorte(espect * f.conversao * afinidadeLive() * (0.85 + Math.random() * 0.3));
  // a equipe precisa separar e entregar: o que passar da capacidade vira atraso e reclamação
  const limite = Math.max(1, Math.round(capacidade().efetiva * LIVE.capacidade));
  const vendas = Math.min(pedidos, limite), atrasados = pedidos - vendas;
  const preco = Math.round(o.ticket * (1 - f.desconto) * 100) / 100, receita = Math.round(vendas * preco);
  d.receita += receita;
  d.custo += vendas * o.ticket * o.custoVar;
  estado.dinheiro += receita;
  const novos = (espect * f.ganho + vendas * 0.05) * folgaSeguidores(), pessoas = Math.max(1, gente(espect)), novosVis = gente(novos);
  lv().seguidores = Math.min(tetoSeguidores(), seguidores() + novos);
  let rep = f.rep * (1 - estado.reputacao / 110);
  if (atrasados) rep -= Math.min(2, atrasados / Math.max(1, pedidos) * 3);
  estado.reputacao = Math.max(0, Math.min(100, estado.reputacao + rep));
  lv().feitas.push(estado.dia);
  lv().feitas = lv().feitas.filter(x => estado.dia - x < 30);
  const m = n.mes;
  m.lives = m.lives || { n: 0, espect: 0, vendas: 0, receita: 0 };
  m.lives.n++; m.lives.espect += pessoas; m.lives.vendas += vendas; m.lives.receita += receita;
  const res = { dia: estado.dia, formato: f.id, espect: pessoas, vendas, atrasados, receita, novos: novosVis };
  lv().historico.unshift(res);
  lv().historico = lv().historico.slice(0, 8);
  for (let i = 0; i < Math.min(4, vendas); i++) setTimeout(() => bolhaEmMovel(`📱 ${o.venda} +${fmt(preco)}`), i * 350);
  registrar(`🔴 Live "${f.nome}": ${pessoas} pessoas assistiram, ${pl(vendas, 'venda')} (${fmt(receita)}), +${novosVis} seguidores.`);
  toast(`Live encerrada: ${pessoas} assistindo · ${pl(vendas, 'venda')} · ${fmt(receita)} · +${novosVis} seguidores`, '🔴');
  if (atrasados) toast(`${pl(atrasados, 'pedido')} da live não couberam na capacidade da equipe. Clientes reclamaram!`, '📦');
  if (lv().historico.length === 1) stat('primeiraLive', true);
  render();
}
// segurança: se o dia acabar com a live no meio, ela termina antes do fechamento
function liveNoFimDoDia() {
  const l = liveHoje();
  if (!l) return;
  if (l.fase === 0) comecarLive(l);
  if (l.fase === 1) terminarLive(l);
}
// seguidores mudam um pouco todo dia: reputação atrai, sumir por muito tempo faz perder
function livesDia() {
  if (!lv() || !estado.negocio.aberto) return;
  const ultima = lv().feitas.length ? estado.dia - lv().feitas[lv().feitas.length - 1] : 0;   // quem nunca fez live não perde ninguém
  const s = seguidores(), ganho = s * (0.002 * estado.reputacao / 50 + boostCampanhas() * 0.01) * folgaSeguidores(), perda = ultima > 14 ? s * 0.004 : 0;
  lv().seguidores = Math.min(tetoSeguidores(), Math.max(op().demanda * 2, s + ganho - perda));
}

// ---------- painel (aba dentro do Marketing) ----------
function htmlLives() {
  const n = estado.negocio, l = liveHoje(), ag = lv().agendada, num = v => Math.round(v).toLocaleString('pt-BR');
  const marcada = (l && l.fase < 2) || ag;
  // a previsão já respeita o que a equipe consegue entregar (o resto vira atraso, como na live de verdade)
  const limiteLive = Math.max(1, Math.round(capacidade().efetiva * LIVE.capacidade));
  const fmtPrev = f => {
    const p = previsaoLive(f), v = Math.min(p.vendas, limiteLive), sobra = p.vendas - v;
    return `👀 ≈${num(gente(p.espect))} assistindo · 🛒 ≈${pl(num(v), 'venda')} · ${fmt(p.vendas ? p.receita * v / p.vendas : 0)}${sobra >= 1 ? ` · 📦 ≈${pl(num(sobra), 'pedido')} a mais que a equipe aguenta` : ''}`;
  };
  const estadoAtual = l && l.fase === 1 ? '<div class="aviso aviso-live">🔴 AO VIVO agora! As vendas entram quando a live terminar.</div>'
    : l && l.fase === 0 ? `<div class="aviso aviso-info">🔴 ${defFormato(l.formato).icone} ${defFormato(l.formato).nome} marcada para hoje às 18h. <button class="btn-mini" id="live-cancelar">Desmarcar</button></div>`
    : ag ? `<div class="aviso aviso-info">🔴 ${defFormato(ag.formato).icone} ${defFormato(ag.formato).nome} marcada para o próximo dia aberto, às 18h. <button class="btn-mini" id="live-cancelar">Desmarcar</button></div>`
    : diaAtual && diaAtual.liveFeita ? '<div class="aviso aviso-info">✅ Você já fez live hoje. Dá para marcar a próxima para amanhã.</div>' : '';
  const cards = FORMATOS_LIVE.map(f => `
    <div class="mkt-card">
      <div class="mkt-icone">${f.icone}</div>
      <div class="func-info">
        <strong>${f.nome}</strong>
        <small>${f.desc}</small>
        <div class="mkt-tags">
          <span class="chip-traco">${fmtPrev(f)}</span>
          ${f.desconto ? `<span class="chip-traco">🏷️ −${Math.round(f.desconto * 100)}% no preço</span>` : ''}
          <span class="chip-traco">👥 ≈+${num(gente(previsaoLive(f).espect * f.ganho * folgaSeguidores()))} seguidores</span>
        </div>
      </div>
      <button class="btn btn-primario btn-contratar" data-live="${f.id}" ${!n.aberto || marcada || estado.energia < LIVE.energia ? 'disabled' : ''}>Marcar live</button>
    </div>`).join('');
  const hist = lv().historico.slice(0, 5);
  const fad = fadigaLive();
  return `
    <p class="sub-card">Venda ao vivo para quem segue o negócio. A live acontece às 18h, gasta ${LIVE.energia}% da sua energia e os pedidos saem da capacidade da equipe.</p>
    <div class="detalhe-numeros">
      <div><small>Seguidores</small><strong>${num(gente(seguidores()))}</strong></div>
      <div><small>Lives nos últimos 7 dias</small><strong>${livesNaSemana()}</strong></div>
      <div><small>Qualidade da transmissão</small><strong>${Math.round(qualidadeLive() * 100)}%</strong></div>
      <div><small>Pedidos que a equipe aguenta</small><strong>${num(capacidade().efetiva * LIVE.capacidade)}</strong></div>
    </div>
    ${!n.aberto ? '<div class="aviso aviso-info">🚀 As lives começam depois da inauguração.</div>' : ''}
    ${!temKitLive() ? `<div class="aviso aviso-info">📱 Você está fazendo live só com o celular. O <strong>Kit de live</strong> (🛠️ Reforma › Móveis) melhora a transmissão e atrai mais gente. <button class="btn-mini" id="comprar-kit-live" ${estado.dinheiro < precoMovel(defMovel('kitLive')) ? 'disabled' : ''}>🛒 Comprar e posicionar · ${fmt(precoMovel(defMovel('kitLive')))}</button></div>` : ''}
    ${fad < 1 ? `<div class="aviso">😴 Muitas lives seguidas: o público está cansado (audiência −${Math.round((1 - fad) * 100)}%). Até ${LIVE.livresSemana} por semana não cansa.</div>` : ''}
    ${estado.energia < LIVE.energia ? '<div class="aviso">😴 Você está sem energia para entrar ao vivo.</div>' : ''}
    ${estadoAtual}
    <div class="lista-func">${cards}</div>
    ${hist.length ? `<h4>Últimas lives</h4>
      <table class="tabela tabela-hist">
        <tr><th>Live</th><th>Assistiram</th><th>Vendas</th><th>Faturou</th><th>Seguidores</th></tr>
        ${hist.map(h => `<tr><td>${defFormato(h.formato).icone} Dia ${h.dia}</td><td>${num(h.espect)}</td><td>${h.vendas}${h.atrasados ? ` <span class="neg">(+${h.atrasados} atrasados)</span>` : ''}</td><td class="pos">${fmt(h.receita)}</td><td>+${h.novos}</td></tr>`).join('')}
      </table>` : ''}`;
}
function ligarLives(raiz) {
  raiz.querySelectorAll('[data-live]').forEach(b => b.onclick = () => agendarLive(b.dataset.live));
  const c = raiz.querySelector('#live-cancelar');
  if (c) c.onclick = cancelarLive;
  const k = raiz.querySelector('#comprar-kit-live');
  // vai direto para a Reforma com o kit na mão, pronto para tocar no chão
  if (k) k.onclick = () => { fecharOverlay(); abaObra = 'moveis'; abrirObra(); if (obraAberta) iniciarColocacao('kitLive'); };
}
