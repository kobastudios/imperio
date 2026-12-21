// =============================================================
//  PAINEL FINANCEIRO — indicadores e gráficos (aba de Relatórios)
//  Gráficos em SVG feitos à mão: um eixo só, linhas de 2px,
//  legenda + rótulo direto e dica ao passar o dedo/mouse.
// =============================================================

const COR_FATURAMENTO = '#257de0', COR_LUCRO = '#f47230', COR_GRADE = '#ebe6da';
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// valores curtos para eixos: 12,5 mil · 1,2 mi
function fmtCurto(v) {
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  if (a >= 1e6) return s + (a / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' mi';
  if (a >= 1e3) return s + (a / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace('.', ',').replace(',0', '') + ' mil';
  return s + Math.round(a);
}
// faturamento somando as filiais, quando houver
const fatTotal = x => x.faturamentoTotal ?? x.receita;
const serieMeses = () => estado.negocio.historico.slice(-12).map(x => ({ mes: x.mes, receita: fatTotal(x), lucro: x.lucro, clientes: x.clientes }));
const pct = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 100)) + '%';

// passo "bonito" para as linhas de grade
function passoEixo(max) {
  const bruto = max / 4, p = Math.pow(10, Math.floor(Math.log10(bruto || 1))), n = bruto / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function htmlPainel() {
  const n = estado.negocio, h = n.historico, ult = h[h.length - 1], ant = h[h.length - 2];
  const seis = h.slice(-6), media6 = seis.length ? seis.reduce((s, x) => s + fatTotal(x), 0) / seis.length : 0;
  const ticket = ult && ult.clientes ? (ult.receita - (ult.lives ? ult.lives.receita : 0)) / ult.clientes : 0;   // vendas das lives contam à parte
  const var1 = ult && ant && fatTotal(ant) ? fatTotal(ult) / fatTotal(ant) - 1 : null;
  const margem = ult && fatTotal(ult) ? ult.lucro / fatTotal(ult) : null;
  const m = mesDoAno(), saz = multSazonal(m) - 1;
  const seta = v => v === null ? '' : `<em class="${v >= 0 ? 'sobe' : 'desce'}">${v >= 0 ? '▲' : '▼'} ${pct(v)} vs mês anterior</em>`;
  const kpis = `
    <div class="kpis">
      <div><small>Caixa agora</small><strong>${fmt(estado.dinheiro)}</strong></div>
      <div><small>Faturamento · último mês</small><strong>${ult ? fmt(fatTotal(ult)) : '—'}</strong>${seta(var1)}</div>
      <div><small>${ult && ult.lucro < 0 ? 'Prejuízo' : 'Lucro'} · último mês</small><strong>${ult ? fmt(ult.lucro) : '—'}</strong>${margem !== null && Math.abs(margem) <= 1 ? `<em>margem de ${Math.round(margem * 100)}%</em>` : ''}</div>
      <div><small>Média de 6 meses</small><strong>${seis.length ? fmt(media6) : '—'}</strong><em>faturamento por mês</em></div>
      <div><small>Ticket médio real</small><strong>${ticket ? fmt(ticket) : '—'}</strong>${ult ? `<em>${pl(ult.clientes, 'cliente')} no mês</em>` : ''}</div>
      <div><small>Temporada · ${MESES[m]}</small><strong>${NOMES_TEMPORADA[m]}</strong><em>procura ${saz === 0 ? 'normal' : pct(saz)}${temaAtivo() ? ` · ${TEMAS[temaAtivo()].icone} decorado` : ''}</em></div>
      ${ult && ult.lives ? `<div><small>Lives · último mês</small><strong>${fmt(ult.lives.receita)}</strong><em>${pl(ult.lives.n, 'live')} · ${pl(ult.lives.vendas, 'venda')} · ${gente(seguidores()).toLocaleString('pt-BR')} seguidores</em></div>` : ''}
    </div>`;
  if (!h.length) return kpis + '<p class="sub-card">Os gráficos aparecem depois do primeiro fechamento de mês (30 dias de operação).</p>' + graficoTemporada();
  return kpis + graficoLinhas(serieMeses()) + graficoCustos(ult) + graficoTemporada();
}

// ---------- faturamento e lucro: linhas no mesmo eixo (dinheiro) ----------
const larguraGrafico = () => window.innerWidth < 700 ? 360 : 640;   // v2.25: no celular o desenho é menor, e as letras não encolhem
function graficoLinhas(meses) {
  const L = larguraGrafico(), A = 220, esq = 54, dir = 70, topo = 14, base = 28, w = L - esq - dir, hh = A - topo - base;
  const vals = meses.flatMap(x => [x.receita, x.lucro]);
  const maxV = Math.max(1, ...vals), minV = Math.min(0, ...vals), passo = passoEixo(maxV - minV);
  const y0 = Math.floor(minV / passo) * passo, y1 = Math.ceil(maxV / passo) * passo;
  const X = i => esq + (meses.length === 1 ? w / 2 : i * w / (meses.length - 1)), Y = v => topo + hh - (v - y0) / (y1 - y0) * hh;
  const grade = []; for (let v = y0; v <= y1 + 1e-6; v += passo) grade.push(v);
  const linha = (campo, cor) => `<polyline fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${meses.map((x, i) => `${X(i).toFixed(1)},${Y(x[campo]).toFixed(1)}`).join(' ')}"/>`;
  const ultI = meses.length - 1, rotulos = [['receita', 'Faturamento', COR_FATURAMENTO], ['lucro', 'Lucro', COR_LUCRO]]
    .map(([c, nome]) => ({ nome, y: Y(meses[ultI][c]) }));
  if (Math.abs(rotulos[0].y - rotulos[1].y) < 14) { const meio = (rotulos[0].y + rotulos[1].y) / 2; rotulos[0].y = meio - 8; rotulos[1].y = meio + 8; }
  const passoX = Math.ceil(meses.length / (L < 400 ? 3 : 6));
  return `
    <section class="grafico" data-grafico="linhas">
      <h4>Faturamento e lucro · ${meses.length === 1 ? 'primeiro mês' : `últimos ${meses.length} meses`}</h4>
      <div class="legenda"><span><i style="background:${COR_FATURAMENTO}"></i>Faturamento</span><span><i style="background:${COR_LUCRO}"></i>Lucro</span></div>
      <div class="grafico-area">
        <svg viewBox="0 0 ${L} ${A}" role="img" aria-label="Faturamento e lucro por mês">
          ${grade.map(v => `<line x1="${esq}" x2="${L - dir}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v === 0 ? '#c9c2b0' : COR_GRADE}" stroke-width="1"/>
            <text x="${esq - 8}" y="${Y(v) + 4}" text-anchor="end" class="eixo">${fmtCurto(v)}</text>`).join('')}
          ${meses.map((x, i) => i % passoX === 0 || i === ultI ? `<text x="${X(i)}" y="${A - 8}" text-anchor="middle" class="eixo">mês ${x.mes}</text>` : '').join('')}
          ${linha('receita', COR_FATURAMENTO)}${linha('lucro', COR_LUCRO)}
          ${meses.length === 1 ? [['receita', COR_FATURAMENTO], ['lucro', COR_LUCRO]].map(([c, cor]) => `<circle cx="${X(0)}" cy="${Y(meses[0][c])}" r="6" fill="${cor}" stroke="#fff" stroke-width="2"/>`).join('') : ''}
          ${rotulos.map(r => `<text x="${X(ultI) + 8}" y="${r.y + 4}" class="rotulo-direto">${r.nome}</text>`).join('')}
          <line class="mira" x1="0" x2="0" y1="${topo}" y2="${topo + hh}" stroke="#9b94a8" stroke-width="1" visibility="hidden"/>
          <circle class="ponto p0" r="4.5" fill="${COR_FATURAMENTO}" stroke="#fff" stroke-width="2" visibility="hidden"/>
          <circle class="ponto p1" r="4.5" fill="${COR_LUCRO}" stroke="#fff" stroke-width="2" visibility="hidden"/>
          <rect class="alvo" x="${esq - 10}" y="0" width="${w + 20}" height="${A}" fill="transparent"/>
        </svg>
        <div class="dica-grafico oculto"></div>
      </div>
    </section>`;
}

// ---------- para onde foi o dinheiro no último mês ----------
function graficoCustos(r) {
  const itens = [
    ['Insumos e produtos', r.insumos], ['Salários', r.salarios], ['Contas e aluguel', r.contas], ['Marketing', r.marketing],
    ['Impostos', r.imposto || 0], ['Benefícios', r.beneficios || 0], ['Parcela do empréstimo', r.parcela || 0], ['Sócio investidor', r.socio || 0], ['Estrutura corporativa', r.estrutura || 0], ['Complexidade de gestão', r.complexidade || 0], ['Refeição da equipe', r.refeicao || 0], ['Acionistas', r.dividendos || 0],
  ].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!r.receita || !itens.length) return '';
  const max = Math.max(...itens.map(([, v]) => v));
  // filiais, franquias e investimentos entram no lucro, mas não no faturamento desta loja
  const outros = Math.round(r.lucro - (r.receita - itens.reduce((s, [, v]) => s + v, 0)));
  return `
    <section class="grafico">
      <h4>Para onde foi o dinheiro · mês ${r.mes}</h4>
      <p class="sub-grafico">Cada custo em relação ao faturamento da loja (${fmt(r.receita)})</p>
      <div class="barras">${itens.map(([nome, v]) => `
        <div class="barra-linha" title="${nome}: ${fmt(v)} (${Math.round(v / r.receita * 100)}% do faturamento)">
          <span class="barra-nome">${nome}</span>
          <span class="barra-trilho"><span class="barra-valor" style="width:${(v / max * 100).toFixed(1)}%"></span></span>
          <span class="barra-num">${fmt(v)} <small>${Math.round(v / r.receita * 100)}%</small></span>
        </div>`).join('')}
        ${Math.abs(outros) >= 1 ? `<div class="barra-linha barra-total"><span class="barra-nome">Filiais, franquias e investimentos</span><span></span>
          <span class="barra-num ${outros >= 0 ? 'pos' : 'neg'}">${outros >= 0 ? '+ ' : '− '}${fmt(Math.abs(outros))}</span></div>` : ''}
        <div class="barra-linha barra-total"><span class="barra-nome">${r.lucro >= 0 ? 'Sobrou (lucro)' : 'Faltou (prejuízo)'}</span><span></span>
          <span class="barra-num ${r.lucro >= 0 ? 'pos' : 'neg'}">${fmt(r.lucro)} ${Math.abs(r.lucro / r.receita) <= 1 ? `<small>${Math.round(r.lucro / r.receita * 100)}%</small>` : ''}</span></div>
      </div>
    </section>`;
}

// ---------- ritmo do ano: procura esperada em cada mês ----------
function graficoTemporada() {
  const atual = mesDoAno(), vals = MESES_CURTOS.map((_, i) => multSazonal(i)), max = Math.max(...vals) * 1.05;
  return `
    <section class="grafico">
      <h4>Ritmo do ano · procura esperada em cada mês</h4>
      <p class="sub-grafico">100% = mês normal. Datas como Natal e Black Friday somam por cima. Hoje: <b>${MESES[atual]}</b>.</p>
      <div class="colunas">${vals.map((v, i) => `
        <div class="coluna ${i === atual ? 'atual' : ''}" title="${MESES[i]} · ${NOMES_TEMPORADA[i]} · procura ${Math.round(v * 100)}%">
          <span class="coluna-num">${Math.round(v * 100)}%</span>
          <span class="coluna-trilho"><span class="coluna-valor" style="height:${(v / max * 100).toFixed(1)}%"></span></span>
          <span class="coluna-nome">${MESES_CURTOS[i]}</span>
        </div>`).join('')}
      </div>
    </section>`;
}

// mira + dica no gráfico de linhas (mouse e toque)
function ligarPainel(raiz) {
  const sec = raiz.querySelector('[data-grafico="linhas"]');
  if (!sec) return;
  const meses = serieMeses(), svg = sec.querySelector('svg'), dica = sec.querySelector('.dica-grafico');
  const L = svg.viewBox.baseVal.width, esq = 54, w = L - esq - 70;
  const pts = [...svg.querySelectorAll('polyline')].map(p => p.getAttribute('points').split(' ').map(s => s.split(',').map(Number)));
  const mostrar = ev => {
    const r = svg.getBoundingClientRect(), px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width * L;
    const i = Math.max(0, Math.min(meses.length - 1, Math.round(meses.length === 1 ? 0 : (px - esq) / w * (meses.length - 1))));
    const x = pts[0][i][0];
    svg.querySelector('.mira').setAttribute('x1', x); svg.querySelector('.mira').setAttribute('x2', x);
    svg.querySelector('.mira').setAttribute('visibility', 'visible');
    [0, 1].forEach(k => { const c = svg.querySelector('.p' + k); c.setAttribute('cx', x); c.setAttribute('cy', pts[k][i][1]); c.setAttribute('visibility', 'visible'); });
    const h = meses[i];
    dica.innerHTML = `<b>Mês ${h.mes}</b><span><i style="background:${COR_FATURAMENTO}"></i>Faturamento <b>${fmt(h.receita)}</b></span>
      <span><i style="background:${COR_LUCRO}"></i>${h.lucro >= 0 ? 'Lucro' : 'Prejuízo'} <b>${fmt(h.lucro)}</b></span><span>${pl(h.clientes, 'cliente')}</span>`;
    dica.classList.remove('oculto');
    const fx = x / L * r.width;
    dica.style.left = Math.min(r.width - dica.offsetWidth - 4, Math.max(4, fx + 12 + dica.offsetWidth > r.width ? fx - dica.offsetWidth - 12 : fx + 12)) + 'px';
  };
  const esconder = () => { dica.classList.add('oculto'); svg.querySelectorAll('.mira, .ponto').forEach(e => e.setAttribute('visibility', 'hidden')); };
  const alvo = svg.querySelector('.alvo');
  alvo.addEventListener('mousemove', mostrar); alvo.addEventListener('mouseleave', esconder);
  alvo.addEventListener('touchstart', mostrar, { passive: true }); alvo.addEventListener('touchmove', mostrar, { passive: true });
}
