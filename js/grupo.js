// =============================================================
//  GRUPO DE EMPRESAS — abrir negócios de outros segmentos, dar
//  nome ao grupo, crescer a sede (sala → prédio → quarteirão →
//  bairro) e fazer as empresas trabalharem umas para as outras.
//  E, para quem quiser arriscar, negócios por baixo dos panos.
// =============================================================

const GRUPO = {
  nivel: 10,                        // nível da carreira que libera o grupo
  ilegalNivel: 12,                  // e os negócios por baixo dos panos
  // porte das empresas: custo para chegar nele (a partir do anterior) e lucro maduro por mês
  portes: [
    null,
    { nome: 'Pequena', custo: 20000, lucro: 650 },
    { nome: 'Média', custo: 80000, lucro: 2900 },
    { nome: 'Grande', custo: 400000, lucro: 14500 },
    { nome: 'Rede', custo: 2000000, lucro: 70000 },
    { nome: 'Corporação', custo: 10000000, lucro: 330000 },
  ],
  sinergiaPorte: [0, 1, 1.25, 1.5, 1.75, 2],   // a sinergia cresce com o porte de quem a oferece
  maturidade: [0.35, 0.7, 1],
  variacao: 0.2,
  treino: 4000,                      // treinar gerente: × estrelas × porte
  venda: 0.6,                        // vender devolve 60% do que foi investido
  // sede do grupo: quantas empresas cabem e bônus no lucro de todas
  sedes: [
    { id: 'salas', icone: '🏬', nome: 'Salas alugadas', vagas: 2, custo: 0, nivel: 10, bonus: 0, desc: 'Cada empresa numa sala alugada pela cidade.' },
    { id: 'predio', icone: '🏢', nome: 'Prédio do grupo', vagas: 5, custo: 250000, nivel: 14, bonus: 0.05, desc: 'Um prédio só seu: sem aluguel e com tudo perto (+5% no lucro das empresas).' },
    { id: 'quarteirao', icone: '🏙️', nome: 'Quarteirão', vagas: 8, custo: 2500000, nivel: 22, bonus: 0.1, desc: 'O quarteirão inteiro: lojas no térreo, escritórios em cima (+10%).' },
    { id: 'bairro', icone: '🌆', nome: 'Bairro do grupo', vagas: 12, custo: 25000000, nivel: 30, bonus: 0.2, procura: 0.05, desc: 'O bairro tem a sua cara: +20% no lucro das empresas e +5% de procura na loja principal.' },
  ],
};

// O que cada segmento faz pelo resto do grupo (valores no porte Pequena; crescem com o porte).
// alvo 'loja' = a sua empresa principal; 'grupo' = as outras empresas do grupo.
const SINERGIAS = {
  marketing:   { procura: 0.04, lucroGrupo: 0.06, texto: v => `Marketing especializado para todo o grupo: +${pctG(v.procura)} de procura na loja e +${pctG(v.lucroGrupo)} no lucro das outras empresas` },
  consultoria: { lucroGrupo: 0.08, texto: v => `Consultoria interna: +${pctG(v.lucroGrupo)} no lucro de todas as empresas do grupo` },
  software:    { org: 0.4, lucroGrupo: 0.04, texto: v => `Sistemas próprios: a organização da equipe cai ${pctG(v.org)} mais devagar e +${pctG(v.lucroGrupo)} no lucro do grupo` },
  ecommerce:   { procura: 0.05, texto: v => `Loja online do grupo: +${pctG(v.procura)} de procura na loja principal` },
  cafeteria:   { cafe: 0.6, texto: v => `Café e lanche da equipe ${pctG(v.cafe)} mais baratos (vem da cafeteria do grupo)` },
  marmitas:    { cafe: 0.5, humor: 0.05, texto: v => `Almoço da equipe pela cozinha do grupo: café/lanche ${pctG(v.cafe)} mais barato e equipe mais feliz` },
  lavanderia:  { limpeza: 0.4, texto: v => `Uniformes e panos lavados no grupo: limpeza ${pctG(v.limpeza)} mais barata` },
  solar:       { contas: 0.2, texto: v => `Energia solar do grupo: contas fixas ${pctG(v.contas)} mais baratas` },
  coworking:   { aluguel: 0.2, texto: v => `Espaço compartilhado: aluguel do ponto ${pctG(v.aluguel)} mais barato` },
  educacao:    { treino: 0.3, texto: v => `Escola do grupo: treinar funcionários sai ${pctG(v.treino)} mais barato` },
  estudio:     { live: 0.25, texto: v => `Estúdio do grupo: lives com ${pctG(v.live)} mais audiência` },
  academia:    { humor: 0.1, texto: () => 'Plano de academia para a equipe: todo mundo mais disposto e feliz' },
  estetica:    { humor: 0.08, texto: () => 'Dia de beleza para a equipe: autoestima lá em cima' },
  petshop:     { humor: 0.06, texto: () => 'Dia do pet no trabalho: a equipe adora' },
  assistencia: { moveis: 0.1, texto: v => `Assistência técnica do grupo: móveis e equipamentos ${pctG(v.moveis)} mais baratos` },
};
const pctG = v => Math.round(v * 100) + '%';

// Negócios por baixo dos panos: dão muito dinheiro e chamam atenção (suspeita sobe todo mês)
const ILEGAIS = [
  { id: 'notas', icone: '🧾', nome: 'Notas frias', custo: 0, lucro: 0, imposto: 0.4, suspeita: 9,
    desc: 'O imposto do mês cai 40%. A Receita adora fazer cruzamento de dados...' },
  { id: 'bingo', icone: '🎰', nome: 'Bingo clandestino', custo: 30000, lucro: 3200, suspeita: 6,
    desc: 'No fundo de um bar, toda noite. Dinheiro vivo, muita gente sabendo.' },
  { id: 'pirataria', icone: '📀', nome: 'Pirataria de produtos', custo: 120000, lucro: 11000, suspeita: 8,
    desc: 'Cópias de marcas famosas num galpão. Barato de fazer, caro se pegarem.' },
  { id: 'contrabando', icone: '🚚', nome: 'Contrabando na fronteira', custo: 900000, lucro: 85000, suspeita: 12,
    desc: 'Caminhões que não passam pela alfândega. Lucro de gente grande, risco também.' },
];
const ADVOGADO = { mensal: 4000, corta: 0.4 };   // advogado "criativo": a suspeita sobe 40% mais devagar

// ---------- estado ----------
function garantirEstadoGrupo() {
  const g = estado.grupo && typeof estado.grupo === 'object' ? estado.grupo : {};
  g.nome = typeof g.nome === 'string' ? g.nome.slice(0, 24) : '';
  g.sede = GRUPO.sedes.some(s => s.id === g.sede) ? g.sede : 'salas';
  g.empresas = Array.isArray(g.empresas) ? g.empresas.filter(e => e && SINERGIAS[e.seg] && e.porte >= 1 && e.porte <= 5) : [];
  g.ilegais = g.ilegais && typeof g.ilegais === 'object' ? g.ilegais : {};
  g.suspeita = Number.isFinite(g.suspeita) ? Math.max(0, Math.min(100, g.suspeita)) : 0;
  g.advogado = !!g.advogado;
  estado.grupo = g;
  if (typeof garantirEmpresaAtiva === 'function') garantirEmpresaAtiva();   // v1.63: empresa que você está tocando
}
const grp = () => estado.grupo;
const grupoLiberado = () => temVantagem(GRUPO.nivel);
const defSeg = id => SEGMENTOS.find(s => s.id === id);
const sedeAtual = () => GRUPO.sedes.find(s => s.id === grp().sede);
const proximaSede = () => GRUPO.sedes[GRUPO.sedes.indexOf(sedeAtual()) + 1];
const nomeGrupo = () => grp().nome || `Grupo ${((typeof lojaMatriz === 'function' ? lojaMatriz() : estado).empresa.nome || 'Império').split(' ')[0]}`;   // v1.63: o nome vem da matriz

// ---------- sinergias ----------
// soma de um efeito em todas as empresas do grupo (cada segmento só aparece uma vez)
function sinergia(chave) {
  if (!estado.grupo) return 0;
  return grp().empresas.reduce((s, e) => {
    const v = SINERGIAS[e.seg][chave];
    return s + (v ? v * GRUPO.sinergiaPorte[e.porte] : 0);
  }, 0);
}
const valoresSinergia = e => Object.fromEntries(Object.entries(SINERGIAS[e.seg]).filter(([k]) => k !== 'texto').map(([k, v]) => [k, v * GRUPO.sinergiaPorte[e.porte]]));
const textoSinergia = (seg, porte = 1) => SINERGIAS[seg].texto(Object.fromEntries(Object.entries(SINERGIAS[seg]).filter(([k]) => k !== 'texto').map(([k, v]) => [k, v * GRUPO.sinergiaPorte[porte]])));
// ganchos usados pelo resto do jogo (todos com teto, para nada sair do controle)
const multGrupoProcura = () => 1 + Math.min(0.25, sinergia('procura') + (estado.grupo && sedeAtual().procura || 0));
const multGrupoCafe = () => 1 - Math.min(0.9, sinergia('cafe'));
const multGrupoLimpeza = () => 1 - Math.min(0.8, sinergia('limpeza'));
const multGrupoContas = () => 1 - Math.min(0.6, sinergia('contas'));
const multGrupoAluguel = () => 1 - Math.min(0.6, sinergia('aluguel'));
const multGrupoTreino = () => 1 - Math.min(0.7, sinergia('treino'));
const multGrupoLive = () => 1 + Math.min(0.6, sinergia('live'));
const multGrupoOrg = () => 1 - Math.min(0.8, sinergia('org'));
const multGrupoMoveis = () => 1 - Math.min(0.3, sinergia('moveis'));
const humorGrupoDia = () => Math.min(0.4, sinergia('humor'));

// ---------- números das empresas ----------
const investidoAte = porte => GRUPO.portes.slice(1, porte + 1).reduce((s, p) => s + p.custo, 0);
const custoAbrir = () => Math.round(GRUPO.portes[1].custo * (1 + 0.25 * grp().empresas.length) / 1000) * 1000;   // cada empresa nova custa um pouco mais
const custoAmpliar = e => e.porte >= 5 ? 0 : GRUPO.portes[e.porte + 1].custo;
// as empresas se ajudam: o bônus de "lucroGrupo" de uma não vale para ela mesma
function multLucroEmpresa(e) {
  const outras = grp().empresas.filter(x => x !== e).reduce((s, x) => s + (SINERGIAS[x.seg].lucroGrupo || 0) * GRUPO.sinergiaPorte[x.porte], 0);
  return (1 + Math.min(0.5, outras)) * (1 + sedeAtual().bonus) * (0.75 + e.ger * 0.1) * dif().filiais;
}
function lucroEmpresa(e, meses = 9) {
  const mat = GRUPO.maturidade[Math.min(meses, GRUPO.maturidade.length - 1)];
  return GRUPO.portes[e.porte].lucro * mat * multLucroEmpresa(e) * DIFICULDADES[difDoRamo(e.seg)].filiais;   // v1.38: cada negócio com a sua dificuldade
}
const valorGrupo = () => !estado.grupo ? 0
  : grp().empresas.reduce((s, e) => s + (e.investido || investidoAte(e.porte)) * 0.8, 0)
    + GRUPO.sedes.slice(1, GRUPO.sedes.indexOf(sedeAtual()) + 1).reduce((s, x) => s + x.custo * 0.9, 0)
    + ILEGAIS.reduce((s, d) => s + (grp().ilegais[d.id] ? d.custo * 0.3 : 0), 0);
const temIlegal = () => !!estado.grupo && ILEGAIS.some(d => grp().ilegais[d.id]);
const descontoNotasFrias = () => estado.grupo && grp().ilegais.notas ? ILEGAIS[0].imposto : 0;

// ---------- fechamento do mês ----------
function fecharMesGrupo(rel) {
  if (!estado.grupo) return;
  const g = grp(), det = rel.detalheImperio = rel.detalheImperio || [];
  let total = 0;
  g.empresas.forEach(e => {
    const r = resultadoEmpresaMes(e);   // v1.63: a que você está tocando já conta na loja; as já assumidas vão no piloto automático
    e.m++;
    if (!r) return;
    total += r.valor;
    det.push({ icone: defSeg(e.seg).icone, nome: `${nomeGrupo()} · ${e.nome}${r.piloto ? ' (piloto automático)' : ''}`, valor: r.valor });
  });
  const mz = resultadoMatrizMes();
  if (mz !== null) { total += mz; const lm = lojaMatriz(); det.push({ icone: (defSeg(lm.segmento) || {}).icone || '🏢', nome: `Matriz · ${(lm.empresa && lm.empresa.nome) || 'sua loja'} (piloto automático)`, valor: mz }); }
  // por baixo dos panos
  if (temIlegal()) {
    let ganho = 0, sobe = 0;
    ILEGAIS.forEach(d => { if (g.ilegais[d.id]) { ganho += d.lucro; sobe += d.suspeita; } });
    if (ganho) { const v = Math.round(ganho * (0.8 + Math.random() * 0.4) * dif().filiais); total += v; det.push({ icone: '🕶️', nome: 'Por baixo dos panos', valor: v }); }
    if (g.advogado) { total -= ADVOGADO.mensal; det.push({ icone: '⚖️', nome: 'Advogado "criativo"', valor: -ADVOGADO.mensal }); sobe *= 1 - ADVOGADO.corta; }
    g.suspeita = Math.min(100, g.suspeita + sobe);
    const chance = Math.pow(g.suspeita / 100, 2) * 0.55;
    if (Math.random() < chance) total -= batida(det, rel);
  } else {
    if (g.advogado) { total -= ADVOGADO.mensal; det.push({ icone: '⚖️', nome: 'Advogado "criativo"', valor: -ADVOGADO.mensal }); }
    g.suspeita = Math.max(0, g.suspeita - 6);   // tudo limpo: a poeira vai baixando
  }
  estado.dinheiro += total;
  rel.imperio = (rel.imperio || 0) + total;
  rel.lucro += total;
}
// A polícia e a Receita chegam: multa pesada, tudo de ilegal fechado e o nome do grupo na boca do povo
function batida(det, rel) {
  const g = grp(), ganhoMes = ILEGAIS.reduce((s, d) => s + (g.ilegais[d.id] ? d.lucro : 0), 0);
  // 8 meses do que o esquema rende + um pedaço do caixa (proporcional ao tamanho do esquema) + o imposto sonegado com multa
  const sonegado = g.ilegais.notas ? Math.max(5000, regimeImposto(rel.receita || 0).valor * 6) : 0;
  const caixa = Math.min(Math.max(0, estado.dinheiro) * 0.1, ganhoMes * 30 + sonegado + 20000);
  const multa = Math.round((ganhoMes * 8 + caixa + sonegado) * dif().contas / 100) * 100;
  const fechados = ILEGAIS.filter(d => g.ilegais[d.id]).map(d => d.nome.toLowerCase());
  g.ilegais = {};
  g.suspeita = 35;
  mudarRep(-15);
  det.push({ icone: '🚨', nome: 'Multa da operação policial', valor: -multa });
  registrar(`🚨 Operação policial: ${pl(fechados.join(', '), 'fechado')}. Multa de ${fmt(multa)} e −15 de reputação.`);
  estado.mensagens.push({ de: 'Tio Ernesto', texto: `Vi no jornal: "Operação pega esquema ligado ao ${nomeGrupo()}". Eu avisei, viu? Dinheiro fácil sai caro. Agora é pagar a multa (${fmt(multa)}), limpar o nome e trabalhar direito. 😔` });
  estado.naoLidas++;
  toast(`🚨 Batida policial! Multa de ${fmt(multa)}`, '🚔');
  stat('batidas');
  return multa;
}

// ---------- ações ----------
let confirmandoGrupo = null;
function abrirEmpresa(seg) {
  const g = grp(), custo = custoAbrir();
  if (!grupoLiberado() || !SINERGIAS[seg] || seg === estado.segmento || g.empresas.some(e => e.seg === seg)) return;
  if (g.empresas.length >= sedeAtual().vagas || estado.dinheiro < custo) return;
  if (confirmandoGrupo !== 'abrir:' + seg) { confirmandoGrupo = 'abrir:' + seg; abrirImperio(); return; }
  confirmandoGrupo = null;
  estado.dinheiro -= custo;
  const s = defSeg(seg);
  g.empresas.push({ seg, nome: s.nome.split(' / ')[0].replace(/ \(.*\)/, ''), porte: 1, m: 0, ger: sorteia([2, 3, 3, 4]), investido: custo, desde: estado.dia });
  stat('empresasGrupo');
  registrar(`${s.icone} ${nomeGrupo()} abriu: ${s.nome} (${fmt(custo)}).`);
  toast(`Nova empresa no ${nomeGrupo()}: ${s.nome}!`, s.icone);
  if (g.empresas.length === 1) { som('nivel'); confete(60, 1600); }
  salvar(); render(); abrirImperio();
}
function ampliarEmpresa(i) {
  const e = grp().empresas[i], custo = e && custoAmpliar(e);
  if (!e || !custo || estado.dinheiro < custo) return;
  if (confirmandoGrupo !== 'ampliar:' + i) { confirmandoGrupo = 'ampliar:' + i; abrirImperio(); return; }
  confirmandoGrupo = null;
  estado.dinheiro -= custo;
  e.porte++; e.investido = (e.investido || investidoAte(e.porte - 1)) + custo; e.m = Math.min(e.m, 1);   // a parte nova leva um tempo para amadurecer
  registrar(`${defSeg(e.seg).icone} ${e.nome} agora é ${GRUPO.portes[e.porte].nome.toLowerCase()} (${fmt(custo)}).`);
  toast(`${e.nome}: agora ${GRUPO.portes[e.porte].nome}!`, '📈');
  salvar(); render(); abrirImperio();
}
const custoTreinoGerente = e => GRUPO.treino * e.ger * e.porte;
function treinarGerenteGrupo(i) {
  const e = grp().empresas[i];
  if (!e || e.ger >= 5 || estado.dinheiro < custoTreinoGerente(e)) return;
  estado.dinheiro -= custoTreinoGerente(e);
  e.ger++;
  toast(`Treinamento feito: gerente da ${e.nome} agora com ${e.ger}★`, '🎓');
  salvar(); render(); abrirImperio();
}
function venderEmpresa(i) {
  if (grp().empresas[i] && grp().empresas[i].id && grp().empresas[i].id === grp().ativa) return;   // v1.63: não vende a empresa em que você está
  const g = grp(), e = g.empresas[i];
  if (!e) return;
  if (confirmandoGrupo !== 'vender:' + i) { confirmandoGrupo = 'vender:' + i; abrirImperio(); return; }
  confirmandoGrupo = null;
  const valor = Math.round((e.investido || investidoAte(e.porte)) * GRUPO.venda);
  estado.dinheiro += valor;
  g.empresas.splice(i, 1);
  registrar(`${defSeg(e.seg).icone} ${e.nome} foi vendida por ${fmt(valor)}.`);
  toast(`${e.nome} vendida: +${fmt(valor)}`, '🤝');
  salvar(); render(); abrirImperio();
}
function comprarSede() {
  const s = proximaSede();
  if (!s || !temVantagem(s.nivel) || estado.dinheiro < s.custo) return;
  if (confirmandoGrupo !== 'sede') { confirmandoGrupo = 'sede'; abrirImperio(); return; }
  confirmandoGrupo = null;
  estado.dinheiro -= s.custo;
  grp().sede = s.id;
  registrar(`${s.icone} ${nomeGrupo()}: nova conquista, ${s.nome} (${fmt(s.custo)}).`);
  toast(`${nomeGrupo()} agora tem ${s.nome.toLowerCase()}!`, s.icone);
  som('nivel'); confete(80, 1800);
  salvar(); render(); abrirImperio();
}
function renomearGrupo() {
  const campo = $('grupo-nome'), nome = (campo ? campo.value : '').replace(/[<>]/g, '').trim().slice(0, 24);
  if (nome.length < 3) { toast('O nome do grupo precisa de pelo menos 3 letras', '✏️'); return; }
  grp().nome = /^grupo\b/i.test(nome) ? nome : `Grupo ${nome}`;
  toast(`Agora é ${grp().nome}!`, '🏢');
  salvar(); render(); abrirImperio();
}
function alternarIlegal(id) {
  const g = grp(), d = ILEGAIS.find(x => x.id === id);
  if (!d || !temVantagem(GRUPO.ilegalNivel)) return;
  if (g.ilegais[id]) {   // sair: o dinheiro investido fica para trás
    g.ilegais[id] = false;
    registrar(`🕶️ ${d.nome}: você saiu do esquema.`);
    toast(`Saiu do esquema: ${d.nome}`, '🧹');
  } else {
    if (estado.dinheiro < d.custo) return;
    if (confirmandoGrupo !== 'ilegal:' + id) { confirmandoGrupo = 'ilegal:' + id; abrirImperio(); return; }
    confirmandoGrupo = null;
    estado.dinheiro -= d.custo;
    g.ilegais[id] = true;
    if (!g.avisouTio) {
      g.avisouTio = true;
      estado.mensagens.push({ de: 'Tio Ernesto', texto: 'Me contaram umas histórias aí do seu grupo que eu não gostei nada. Já vi muito empresário bom perder tudo por causa de atalho. Pensa bem. 🤨' });
      estado.naoLidas++;
    }
    registrar(`🕶️ Entrou num negócio por baixo dos panos: ${d.nome}.`);
  }
  confirmandoGrupo = null;
  salvar(); render(); abrirImperio();
}
function alternarAdvogado() { grp().advogado = !grp().advogado; salvar(); abrirImperio(); }

// ---------- aba do painel Império ----------
function htmlGrupo() {
  if (!grupoLiberado()) return `<div class="aviso">🔒 Libera no nível ${GRUPO.nivel} da carreira (${NIVEIS[GRUPO.nivel].nome}). Você está no nível ${estado.metas.nivel}.</div>
    <p class="sub-card">Com o grupo você abre empresas de outros segmentos que trabalham umas para as outras: a agência faz o marketing da loja, a cafeteria cuida do lanche da equipe, a energia solar baixa as contas...</p>`;
  const g = grp(), sede = sedeAtual(), prox = proximaSede(), cheia = g.empresas.length >= sede.vagas;
  const lucroMes = g.empresas.reduce((s, e) => { if (e.id === g.ativa) return s; return s + rendaPiloto(e).valor; }, 0)
    + (naMatriz() ? 0 : (pilotoAutomatico(g.matriz) || 0));
  const c = k => confirmandoGrupo === k;
  const empresas = g.empresas.map((e, i) => {
    const s = defSeg(e.seg), amp = custoAmpliar(e), tr = custoTreinoGerente(e), venda = Math.round((e.investido || investidoAte(e.porte)) * GRUPO.venda);
    return `<div class="imp-camada grupo-emp">
      <div class="imp-topo"><span>${s.icone}</span><div><strong>${esc(e.nome)} · ${GRUPO.portes[e.porte].nome}</strong>
        <small>Gerente ${'★'.repeat(e.ger)}${'☆'.repeat(5 - e.ger)} · ${previsaoEmpresa(e)}${!e.loja && e.id !== g.ativa && e.m < 2 ? ` (${e.m ? '2º' : '1º'} mês: ${pctG(GRUPO.maturidade[e.m])})` : ''}</small>
        <small class="grupo-sin">🔗 ${textoSinergia(e.seg, e.porte)}</small></div></div>
      <div class="imp-acoes">
        ${amp ? `<button class="btn-mini ${c('ampliar:' + i) ? 'confirmar' : ''}" data-g-ampliar="${i}" ${estado.dinheiro < amp ? 'disabled' : ''}>${c('ampliar:' + i) ? `Confirmar ${fmt(amp)}?` : `📈 Virar ${GRUPO.portes[e.porte + 1].nome} · ${fmt(amp)}`}</button>` : '<span class="imp-cheia">✓ Porte máximo</span>'}
        <button class="btn-mini" data-g-treinar="${i}" ${e.ger >= 5 || estado.dinheiro < tr ? 'disabled' : ''}>🎓 ${e.ger >= 5 ? 'Gerente 5★' : 'Treinar gerente · ' + fmt(tr)}</button>
        ${e.id && e.id === g.ativa ? '<button class="btn-mini" disabled>📍 Você está aqui</button>' : `<button class="btn-mini btn-gerir" data-g-gerir="${i}">🎮 ${e.loja ? 'Ir para lá' : 'Assumir a gestão'}</button>`}
        <button class="btn-mini perigo ${c('vender:' + i) ? 'confirmar' : ''}" data-g-vender="${i}" ${e.id && e.id === g.ativa ? 'disabled title="Volte para a matriz para vender esta empresa"' : ''}>${c('vender:' + i) ? `Vender por ${fmt(venda)}?` : '🤝 Vender'}</button>
      </div></div>`;
  }).join('');
  const custo = custoAbrir();
  const opcoes = SEGMENTOS.filter(s => SINERGIAS[s.id] && s.id !== segMatriz() && !g.empresas.some(e => e.seg === s.id)).map(s => `
    <button class="grupo-opcao ${c('abrir:' + s.id) ? 'sel' : ''}" data-g-abrir="${s.id}" ${cheia || estado.dinheiro < custo ? 'disabled' : ''}>
      <span class="grupo-op-ic">${s.icone}</span><strong>${s.nome}</strong><small>${textoSinergia(s.id)}</small>
      <em>${c('abrir:' + s.id) ? `Confirmar ${fmt(custo)}?` : fmt(custo)}</em>
    </button>`).join('');
  const ativa = empresaAtiva(), lm = lojaMatriz();
  const onde = `<div class="aviso ${ativa ? 'aviso-info' : ''} grupo-onde">${ativa
    ? `<span>📍 Você está em <b>${esc(ativa.nome)}</b>. A matriz (${esc((lm.empresa && lm.empresa.nome) || 'sua loja')}) está no piloto automático, rendendo ${pctG(GESTAO_GRUPO.piloto)} da média dela.</span> <button class="btn-mini" data-g-gerir="matriz">🏠 Voltar para a matriz</button>`
    : `<span>🏠 Você está na matriz. Toque em <b>🎮 Assumir a gestão</b> numa empresa para tocá-la igual à matriz; enquanto isso, as outras rendem ${pctG(GESTAO_GRUPO.piloto)} da média delas no piloto automático.</span>`}</div>`;
  return `
    ${g.empresas.length ? onde : ''}
    <div class="grupo-cab">
      <div class="grupo-nome-linha"><input id="grupo-nome" maxlength="24" value="${esc(nomeGrupo())}" aria-label="Nome do grupo"><button class="btn-mini" id="grupo-renomear">✏️ Renomear</button></div>
      <div class="detalhe-numeros">
        <div><small>Empresas</small><strong>${g.empresas.length} / ${sede.vagas}</strong></div>
        <div><small>Lucro previsto</small><strong>${fmt(lucroMes)}/mês</strong></div>
        <div><small>Valor do grupo</small><strong>${fmt(valorGrupo())}</strong></div>
      </div>
    </div>
    <div class="imp-camada grupo-sede">
      <div class="imp-topo"><span>${sede.icone}</span><div><strong>Sede: ${sede.nome}</strong><small>${sede.desc} Cabem ${sede.vagas} empresas.</small></div></div>
      ${prox ? `<div class="imp-regiao"><div class="imp-info"><strong>${prox.icone} ${prox.nome}</strong><small>${temVantagem(prox.nivel) ? prox.desc + ` Cabem ${prox.vagas}.` : `🔒 Nível ${prox.nivel}`}</small></div>
        ${temVantagem(prox.nivel) ? `<button class="btn-mini ${c('sede') ? 'confirmar' : ''}" id="grupo-sede" ${estado.dinheiro < prox.custo ? 'disabled' : ''}>${c('sede') ? `Confirmar ${fmt(prox.custo)}?` : fmt(prox.custo)}</button>` : ''}</div>`
        : '<div class="aviso aviso-ok">🌆 O bairro inteiro é do grupo!</div>'}
    </div>
    ${empresas ? `<h4>Empresas do grupo</h4>${empresas}` : ''}
    <h4>Abrir empresa</h4>
    <p class="sub-card">${cheia ? `⚠️ A sede está cheia (${sede.vagas} empresas). Cresça a sede para abrir mais.` : 'Cada empresa dá lucro todo mês (madura em 3 meses) e ajuda o resto do grupo. Ampliar o porte aumenta o lucro e a ajuda.'}</p>
    <div class="grupo-opcoes">${opcoes}</div>
    ${htmlIlegais()}`;
}
function htmlIlegais() {
  if (!temVantagem(GRUPO.ilegalNivel)) return `<p class="sub-card grupo-sombra">🕶️ Nível ${GRUPO.ilegalNivel}: uns "negócios por baixo dos panos" vão começar a te procurar...</p>`;
  const g = grp(), sus = Math.round(g.suspeita), cor = sus >= 60 ? 'vermelho' : sus >= 30 ? 'laranja' : 'verde';
  const risco = Math.round(Math.pow(sus / 100, 2) * 55);
  const itens = ILEGAIS.map(d => {
    const ativo = !!g.ilegais[d.id], conf = confirmandoGrupo === 'ilegal:' + d.id;
    return `<div class="ben-card ${ativo ? 'ativo' : ''}"><span class="ben-icone">${d.icone}</span>
      <div class="ben-info"><strong>${d.nome}</strong><small>${d.desc} ${d.lucro ? `≈${fmt(d.lucro)}/mês · ` : ''}suspeita +${d.suspeita}/mês${d.custo ? ` · entrada ${fmt(d.custo)}` : ''}</small></div>
      <button class="btn-mini ${ativo ? 'perigo' : ''} ${conf ? 'confirmar' : ''}" data-g-ilegal="${d.id}" ${!ativo && estado.dinheiro < d.custo ? 'disabled' : ''}>${ativo ? 'Sair' : conf ? 'Tem certeza?' : 'Entrar'}</button></div>`;
  }).join('');
  return `
    <details class="grupo-ilegal" ${temIlegal() || g.suspeita > 0 ? 'open' : ''}>
      <summary>🕶️ Por baixo dos panos ${temIlegal() ? '<span class="grupo-alerta">em andamento</span>' : ''}</summary>
      <div class="org-card">
        <div class="org-topo"><strong>🚨 Suspeita</strong><span>${sus}/100</span></div>
        <div class="sat-trilho"><div class="sat-${cor}" style="width:${sus}%"></div></div>
        <small>Chance de batida policial no fechamento do mês: <b>${risco}%</b>. Se pegarem: multa pesada, tudo isso fechado e −15 de reputação. Sem nada ilegal, a suspeita baixa 6 por mês.</small>
        <label class="freela-chave"><input type="checkbox" id="grupo-advogado" ${g.advogado ? 'checked' : ''}> ⚖️ Advogado "criativo" (${fmt(ADVOGADO.mensal)}/mês): a suspeita sobe ${pctG(ADVOGADO.corta)} mais devagar</label>
      </div>
      <div class="lista-ben">${itens}</div>
    </details>`;
}
function ligarGrupo() {
  const q = (sel, fn) => ui.overlay.querySelectorAll(sel).forEach(b => b.onclick = () => fn(b));
  q('[data-g-abrir]', b => abrirEmpresa(b.dataset.gAbrir));
  q('[data-g-ampliar]', b => ampliarEmpresa(+b.dataset.gAmpliar));
  q('[data-g-treinar]', b => treinarGerenteGrupo(+b.dataset.gTreinar));
  q('[data-g-vender]', b => venderEmpresa(+b.dataset.gVender));
  q('[data-g-gerir]', b => b.dataset.gGerir === 'matriz' ? trocarEmpresa(null) : trocarEmpresa(idEmpresaGrupo(grp().empresas[+b.dataset.gGerir])));
  q('[data-g-ilegal]', b => alternarIlegal(b.dataset.gIlegal));
  const s = $('grupo-sede'), r = $('grupo-renomear'), a = $('grupo-advogado'), n = $('grupo-nome');
  if (s) s.onclick = comprarSede;
  if (r) r.onclick = renomearGrupo;
  if (n) n.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Enter') renomearGrupo(); };
  if (a) a.onchange = alternarAdvogado;
}
