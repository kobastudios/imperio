// =============================================================
//  PAINEL DO DESENVOLVEDOR (v1.40)
//  Abre tocando 7 vezes na versão, na tela inicial (ou com #dev no
//  endereço). Só lê dados que já são públicos (ranking, invasões,
//  escritórios). Os números de verdade de usuários, receita, retenção
//  e falhas ficam nos consoles: aqui tem os atalhos para cada um.
// =============================================================

const DEV = {
  metas: METAS_DEV,
  links: () => {
    const p = FIREBASE.projectId;
    return [
      ['🪑', 'Vitrine dos itens (todos os móveis lado a lado, nível e peso de cada modelo)', './#vitrine'],
      ['📈', 'Painel de métricas do jogo (jogadores, funil, retenção, ramos, níveis, dinheiro, invasões, erros)', 'metricas.html'],
      ['🧾', 'Relatório antigo no Data Studio', 'https://datastudio.google.com/reporting/d690ecda-ff78-462b-9675-a690f4596b23'],
      ['📊', 'Analytics (DAU, MAU, retenção, eventos)', `https://console.firebase.google.com/project/${p}/analytics`],
      ['👥', 'Usuários cadastrados (login)', `https://console.firebase.google.com/project/${p}/authentication/users`],
      ['🗄️', 'Banco de dados (ranking, invasões, visitas)', `https://console.firebase.google.com/project/${p}/firestore`],
      ['🤖', 'Google Play Console (instalações, avaliações, falhas e ANR, receita)', 'https://play.google.com/console'],
      ['💰', 'AdSense (receita de anúncios)', 'https://www.google.com/adsense'],
      ['🎮', 'Steamworks (quando sair na Steam)', 'https://partner.steamgames.com'],
    ];
  },
};

const pctDev = v => `${v >= 0 ? '+' : ''}${(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
async function contar(consulta) {
  const r = await chamar(`${URL_DOCS()}:runAggregationQuery`, {
    structuredAggregationQuery: { structuredQuery: consulta, aggregations: [{ alias: 'n', count: {} }] },
  });
  const f = r && r[0] && r[0].result && r[0].result.aggregateFields && r[0].result.aggregateFields.n;
  return f ? +f.integerValue : 0;
}
async function dadosDev() {
  const so = id => ({ from: [{ collectionId: id }] });
  const temp = { ...so('ranking'), where: { fieldFilter: { field: { fieldPath: 'temporada' }, op: 'EQUAL', value: { integerValue: String(temporadaAtual()) } } } };
  const [ranking, temporada, pvpN, escritorios, lendas, linhas] = await Promise.all([
    contar(so('ranking')), contar(temp), contar(so('pvp')), contar(so('escritorios')),
    lerRanking(0), lerRanking(temporadaAtual()),
  ]);
  // distribuição por ramo e por nível entre os 500 maiores (o que dá para ler de graça)
  const todos = await chamar(`${URL_DOCS()}:runQuery`, { structuredQuery: {
    ...so('ranking'), orderBy: [{ field: { fieldPath: 'pontos' }, direction: 'DESCENDING' }], limit: 500 } });
  const ramos = {}, faixas = { '10–14': 0, '15–24': 0, '25–39': 0, '40–50': 0 };
  let ativos7 = 0;
  todos.filter(l => l.document).forEach(l => {
    const f = l.document.fields || {}, ic = f.icone ? f.icone.stringValue : '?', nv = f.nivel ? +f.nivel.integerValue : 0;
    const seg = SEGMENTOS.find(s => s.icone === ic), nome = seg ? `${ic} ${seg.nome.split(' ')[0]}` : ic;
    ramos[nome] = (ramos[nome] || 0) + 1;
    faixas[nv >= 40 ? '40–50' : nv >= 25 ? '25–39' : nv >= 15 ? '15–24' : '10–14']++;
    if (f.atualizado && Date.now() - Date.parse(f.atualizado.timestampValue) < 7 * 864e5) ativos7++;
  });
  return { ranking, temporada, pvpN, escritorios, lendas, temp: linhas, ramos, faixas, ativos7, amostra: todos.filter(l => l.document).length };
}

let devCache = null, devErro = '';
function abrirPainelDev(voltar) {
  const d = devCache;
  const num = n => n.toLocaleString('pt-BR');
  const top = (lista, campo) => lista.slice(0, 10).map((l, i) => `<li><span>${i + 1}. ${esc(l.icone || '')} <strong>${esc(l.apelido || '?')}</strong> <small>nv ${l.nivel || 0}</small></span><span>${campo === 'pct' ? pctDev(l.crescimento) : fmt(l.pontos || 0)}</span></li>`).join('');
  const barras = obj => {
    const max = Math.max(1, ...Object.values(obj));
    return Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
      `<div class="dev-barra"><span>${esc(k)}</span><div><i style="width:${(v / max) * 100}%"></i></div><b>${v}</b></div>`).join('');
  };
  abrirOverlay(`
    <div class="card card-largo card-dev">
      <button class="nav-fechar canto" id="dev-fechar" aria-label="Fechar">✕</button>
      <h2>🛠️ Painel do desenvolvedor</h2>
      <p class="sub-card">v${VERSAO_APP} · estatísticas ${Estatisticas.configurado() ? (Estatisticas.ligado() ? 'ligadas neste aparelho' : (Estatisticas.equipe() ? 'desligadas: aparelho da equipe' : 'configuradas, desligadas neste aparelho')) : '<b>sem ID de medição</b> (preencha FIREBASE.measurementId)'} · rodando como ${Estatisticas.plataforma}</p>
      ${devErro ? `<div class="aviso">⚠️ ${esc(devErro)}</div>` : ''}
      ${!d ? '<p class="sub-card">Carregando números do servidor…</p>' : `
      <div class="dev-kpis">
        <div><small>Jogadores no ranking</small><strong>${num(d.ranking)}</strong></div>
        <div><small>Ativos no ranking (7 dias)</small><strong>${num(d.ativos7)}</strong><em>${d.amostra >= 500 ? 'entre os 500 maiores' : ''}</em></div>
        <div><small>Na temporada de ${nomeTemporada(temporadaAtual())}</small><strong>${num(d.temporada)}</strong></div>
        <div><small>Nas invasões</small><strong>${num(d.pvpN)}</strong></div>
        <div><small>Escritórios para visita</small><strong>${num(d.escritorios)}</strong></div>
      </div>
      <p class="rk-letra">O ranking só tem quem entrou nele (a partir do nível 10). Todos os jogadores, inclusive quem nunca entrou, aparecem no Analytics.</p>
      <div class="dev-colunas">
        <div><h4>👑 Maiores patrimônios</h4><ol class="dev-top">${top(d.lendas)}</ol></div>
        <div><h4>📅 Temporada (crescimento)</h4><ol class="dev-top">${top(d.temp, 'pct') || '<li>Ninguém ainda</li>'}</ol></div>
      </div>
      <div class="dev-colunas">
        <div><h4>🏪 Ramos no ranking</h4>${barras(d.ramos)}</div>
        <div><h4>📈 Níveis no ranking</h4>${barras(d.faixas)}</div>
      </div>`}
      <h4>🎯 Metas do lançamento (${DEV.metas.lancamento})</h4>
      <div class="dev-kpis">
        <div><small>Usuários ativos por mês</small><strong>${num(DEV.metas.mau)}</strong><em>veja em Analytics › Usuários ativos</em></div>
        <div><small>Receita</small><strong>${fmt(DEV.metas.receita).replace('US$', 'R$')}</strong><em>Play Console + AdSense</em></div>
      </div>
      <h4>🔗 Onde ver o resto</h4>
      <ul class="dev-links">${DEV.links().map(([ic, t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${ic} ${t}</a></li>`).join('')}</ul>
      <label class="fb-check"><input type="checkbox" id="dev-equipe" ${Estatisticas.equipe() ? 'checked' : ''}> 👷 Este aparelho é da equipe: não conta como jogador na dashboard (nem os erros dele)</label>
      <div class="acoes"><button class="btn" id="dev-atualizar">🔄 Atualizar</button><button class="btn btn-primario" id="dev-ok">Fechar</button></div>
    </div>`, 'fechavel');
  const fechar = () => { fecharOverlay(); if (voltar) voltar(); };
  $('dev-fechar').onclick = fechar; $('dev-ok').onclick = fechar;
  $('dev-equipe').onchange = e => { Estatisticas.marcarEquipe(e.target.checked); toast(e.target.checked ? 'Este aparelho não conta mais nas estatísticas' : 'Este aparelho volta a contar nas estatísticas', '👷'); abrirPainelDev(voltar); };
  $('dev-atualizar').onclick = () => { devCache = null; devErro = ''; abrirPainelDev(voltar); };
  if (!devCache && !devErro && rankingAtivo()) {
    dadosDev().then(x => { devCache = x; }).catch(e => { devErro = erroFirebase(e); })
      .finally(() => { if ($('dev-fechar')) abrirPainelDev(voltar); });
  }
}

// 7 toques na versão da tela inicial
let toquesVersao = 0, tToque = 0;
document.addEventListener('click', e => {
  if (!e.target.closest || !e.target.closest('.home-versao')) return;
  const agora = Date.now();
  toquesVersao = agora - tToque < 800 ? toquesVersao + 1 : 1; tToque = agora;
  if (toquesVersao >= 7) { toquesVersao = 0; abrirPainelDev(telaTitulo); }
  else if (toquesVersao >= 4) toast(`Mais ${pl(7 - toquesVersao, 'toque')} para o painel do desenvolvedor`, '🛠️');
});
window.addEventListener('load', () => { if (location.hash === '#dev') setTimeout(() => abrirPainelDev(naTitulo ? telaTitulo : null), 1500); });
