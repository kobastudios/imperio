// =============================================================
//  GANHOS ENQUANTO VOCÊ ESTAVA FORA — ao voltar ao jogo, o negócio
//  rende um pouco pelo tempo real em que ficou fechado o app
// =============================================================

const AUSENCIA = {
  minimoMin: 15,      // menos que isso não conta
  maxHoras: 8,        // teto do que acumula
  diasPorHora: 1,     // cada hora fora rende ~1 dia de lucro bruto
  energiaPorHora: 15,
};
let ausenciaPendente = 0;   // ms fora esperando a hora certa de mostrar

function duracaoTexto(ms) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60), m = min % 60;
  if (h >= 24) { const d = Math.floor(h / 24); return d === 1 ? '1 dia' : `${d} dias`; }
  return h ? `${h}h${m ? ' ' + m + 'min' : ''}` : `${m} min`;
}

// chamado ao entrar no jogo e ao voltar para o app
function verificarAusencia() {
  if (!emJogo()) return;
  const antes = estado.ultimaVisita;
  estado.ultimaVisita = Date.now();
  if (!antes || !estado.negocio.aberto) return;
  const fora = Date.now() - antes;
  if (fora >= AUSENCIA.minimoMin * 60000) ausenciaPendente = Math.max(ausenciaPendente, fora);
  else if (typeof bonusPendente === 'function' && bonusPendente()) ausenciaPendente = Math.max(ausenciaPendente, 1);   // v1.72: o bônus vem no mesmo cartão
  mostrarAusencia();
}

// v1.72: "sessão de 1 minuto" — um cartão só na volta: vendas do período + bônus diário + até 3 atalhos do que decidir
function atalhosVolta(energiaExtra = 0) {
  const a = [], mk = estado.marketing;
  if (typeof Pwa !== 'undefined' && Pwa.temAtualizacao()) a.push({ icone: '⬆️', texto: 'Versão nova do jogo pronta', botao: 'Atualizar', fazer: () => Pwa.atualizarAgora() });
  if (estado.dinheiro < 0) a.push({ icone: '🏦', texto: `Caixa no vermelho (${fmt(estado.dinheiro)})`, botao: 'Banco', fazer: abrirBanco });
  if (typeof rivaisAtivos === 'function') {
    const rv = rivaisAtivos().find(r => r.proxJogada && r.proxJogada <= estado.dia + 7);
    if (rv) a.push({ icone: defRival(rv.id).icone, texto: `${defRival(rv.id).curto} está tramando alguma coisa`, botao: 'Ver', fazer: () => { rv.proxJogada = 0; mostrarJogada(rv); } });
  }
  if (typeof problemasAbertos === 'function' && problemasAbertos().length) a.push({ icone: '🚨', texto: `${pl(problemasAbertos().length, 'problema')} na rede`, botao: 'Ver', fazer: () => abrirImperio('problemas') });
  if (typeof franquiasLiberadas === 'function' && franquiasLiberadas() && estado.imperio && (estado.imperio.candidatos || []).length) {
    const n = estado.imperio.candidatos.length;
    a.push({ icone: '🤝', texto: `${n} candidato${n > 1 ? 's' : ''} a franquia esperando`, botao: 'Ver', fazer: () => abrirImperio('franquias') });
  }
  if (mk && !mk.ativas.length) {
    const ult = Object.entries(mk.ultimaVez || {}).sort((x, y) => y[1] - x[1])[0];
    if (ult && estado.dia - ult[1] <= 30) a.push({ icone: '📣', texto: 'Nenhuma campanha no ar', botao: 'Relançar', fazer: abrirMarketing });
  }
  if (estado.sala.conservacao < 50) a.push({ icone: '🧹', texto: `Sala com ${Math.round(estado.sala.conservacao)}% de conservação`, botao: 'Reforma', fazer: abrirObra });
  if (estado.energia + energiaExtra < 25 && !estado.negocio.folgaAmanha) a.push({ icone: '😴', texto: `Energia em ${Math.round(estado.energia + energiaExtra)}%`, botao: 'Folga amanhã', fazer: descansar });
  return a.slice(0, 3);
}

function mostrarAusencia() {
  if (!ausenciaPendente || !emJogo() || ocupado()) return;
  const fora = ausenciaPendente; ausenciaPendente = 0;
  const horas = Math.min(AUSENCIA.maxHoras, fora / 3600000);
  const ganho = Math.round(lucroDiarioEstimado() * AUSENCIA.diasPorHora * horas);
  const energia = Math.min(100 - Math.round(estado.energia), Math.round(AUSENCIA.energiaPorHora * horas));
  const temBonus = typeof bonusPendente === 'function' && bonusPendente();
  const diaB = temBonus ? diaDaSequencia() : 0, bonus = temBonus ? valorBonus(diaB) : 0, seteDias = diaB === 7;
  const atalhos = atalhosVolta(Math.max(0, energia));
  if (ganho <= 0 && energia < 5 && !bonus && (!atalhos.length || fora < AUSENCIA.minimoMin * 60000)) return;
  const curta = fora < AUSENCIA.minimoMin * 60000;
  const quem = equipe().length ? (equipe().length === 1 ? `${equipe()[0].nome} cuidou` : 'Sua equipe cuidou') : 'Seus clientes fiéis mantiveram o movimento';
  const total = ganho + bonus;
  abrirOverlay(`
    <div class="card card-ausencia">
      <div class="card-emoji">${curta ? '☀️' : '🌙'}</div>
      <h2>${flex('Bem-vindo(a)')} de volta!</h2>
      ${curta ? '' : `<p>Você ficou fora por <strong>${duracaoTexto(fora)}</strong>. ${ganho > 0 ? `${quem} da loja enquanto isso.` : 'Deu para descansar bastante.'}</p>`}
      <div class="ausencia-ganhos">
        ${ganho > 0 ? `<div><small>Vendas no período</small><strong class="ok" style="--n:${fmt(ganho).length + 1}">+${fmt(ganho)}</strong></div>` : ''}
        ${bonus ? `<div><small>☀️ Bônus diário · dia ${diaB}/7</small><strong class="ok" style="--n:${fmt(bonus).length + 1}">+${fmt(bonus)}</strong></div>` : ''}
        ${bonus && ouroBonus(diaB) ? `<div><small>Barras de ouro</small><strong class="ok">+${ouroBonus(diaB)}</strong></div>` : ''}
        ${energia >= 5 ? `<div><small>Energia recuperada</small><strong class="roxo">+${energia}%</strong></div>` : ''}
        <div><small>Caixa agora</small><strong style="--n:${fmt(estado.dinheiro + total).length}">${fmt(estado.dinheiro + total)}</strong></div>
      </div>
      ${bonus ? `<p class="sub-card">${seteDias ? '🎁 7 dias seguidos: energia cheia e ⭐ +3!' : diaB > 1 ? `${diaB} dias seguidos! Volte amanhã para o bônus crescer.` : 'Volte amanhã: o bônus cresce a cada dia seguido.'}</p>` : ''}
      ${typeof encomendaPronta === 'function' && encomendaPronta() ? '<p class="sub-card">📦 E a sua encomenda ficou pronta: entregue a seguir.</p>' : ''}
      ${fora / 3600000 > AUSENCIA.maxHoras && !(typeof encomendaPronta === 'function' && encomendaPronta()) ? `<p class="sub-card">O acúmulo vai até ${AUSENCIA.maxHoras} horas. Volte antes para não deixar dinheiro na mesa!</p>` : ''}
      ${atalhos.length ? `<h4 class="volta-titulo">Para decidir agora</h4><div class="volta-atalhos">${atalhos.map((x, i) => `
        <div class="volta-atalho"><span>${x.icone}</span><small>${esc(x.texto)}</small><button class="btn-mini" data-atalho="${i}">${x.botao} ›</button></div>`).join('')}</div>` : ''}
      ${total > 0 ? '<div class="premio-caixa" id="aus-premio"></div>' : ''}
      <div class="acoes"><button class="btn btn-primario" id="aus-ok">${total > 0 ? (bonus && ganho > 0 ? '💰 Coletar tudo' : '💰 Coletar') : 'Continuar'}</button></div>
    </div>`, '');
  let coletou = false;
  const coletar = (mult = 1) => {
    if (coletou) return; coletou = true;
    estado.energia = Math.min(100, estado.energia + Math.max(0, energia));
    if (ganho > 0) {
      const v = ganho * mult;
      estado.dinheiro += v;
      estado.negocio.mes.receita += v;
      estado.negocio.mes.ausencia = (estado.negocio.mes.ausencia || 0) + v;   // v1.36.1: não entra na base do próximo cálculo
      registrar(`Enquanto você esteve fora (${duracaoTexto(fora)}), a loja rendeu ${fmt(v)}${mult > 1 ? ' (dobrado)' : ''}.`);
    }
    if (bonus && estado.bonusDiario.ultimo !== hojeTexto()) {
      const v = bonus * mult;
      estado.bonusDiario = { ultimo: hojeTexto(), seq: diaB };
      estado.dinheiro += v;
      if (ouroBonus(diaB) && typeof ganharDiamantes === 'function') ganharDiamantes(ouroBonus(diaB), `bônus diário (dia ${diaB})`);   // v2.50: o ouro prometido não vinha por este cartão
      if (typeof evento === 'function') evento(`bonus_dia_${diaB}`, mult > 1 ? { premio: 'dobro' } : {});
      if (seteDias) { estado.energia = 100; estado.reputacao = Math.min(100, estado.reputacao + 3); if (typeof confete === 'function') confete(90, 2600); }
      registrar(`🎁 Bônus diário (dia ${diaB} da sequência): ${fmt(v)}${mult > 1 ? ' (dobrado)' : ''}.`);
    }
    if (total > 0) som(seteDias ? 'festa' : 'moeda');
    salvar(); fecharOverlay(); render();
  };
  $('aus-ok').onclick = () => coletar(1);
  // atalho: coleta primeiro (nada fica para trás) e abre a tela certa
  ui.overlay.querySelectorAll('[data-atalho]').forEach(b => b.onclick = () => { coletar(1); atalhos[+b.dataset.atalho].fazer(); });
  if (total > 0) botaoPremio('aus-premio', ganho > 0 ? 'ganhos_offline' : 'bonus_diario', `Dobrar para ${fmt(total * 2)}`, () => coletar(2));
}

// grava a hora em que o app foi para o fundo e confere a volta
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (emJogo()) salvar(); }
  else verificarAusencia();
});
window.addEventListener('pagehide', () => { if (emJogo()) salvar(); });
setInterval(mostrarAusencia, 1000);   // se havia outra janela aberta, mostra assim que fechar
