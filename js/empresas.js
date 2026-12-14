// =============================================================
//  GESTÃO DIRETA DAS EMPRESAS DO GRUPO (v1.63)
//  Você pode entrar em qualquer empresa do grupo e tocá-la igual à
//  matriz: sala, móveis, equipe, marketing, inauguração de filiais...
//  Só uma empresa roda "ao vivo" por vez; as outras (inclusive a
//  matriz) ficam no piloto automático, rendendo 80% da média de
//  lucro dos últimos 3 meses delas.
//  O que é de cada empresa fica guardado à parte (LOJA_CHAVES); o
//  resto (caixa, dia, nível, mensagens, grupo...) é seu e é um só.
// =============================================================

const GESTAO_GRUPO = {
  piloto: 0.8,                               // quanto rende sem você lá
  meses: 3,                                  // média dos últimos N meses
  ponto: [null, 'loja', 'loja', 'amplo', 'amplo', 'amplo'],   // tamanho do espaço pelo porte
  equipe: [0, 1, 2, 4, 6, 8],                // funcionários que já trabalham lá pelo porte
  reputacao: [0, 30, 40, 52, 64, 76],        // fama que a empresa já tem pelo porte
};
const LOJA_CHAVES = ['segmento', 'dificuldade', 'sala', 'reputacao', 'empresa', 'moveis', 'negocio', 'equipe', 'freelas',
  'gestao', 'eventos', 'marketing', 'lives', 'impostos', 'filiais', 'expansao'];

const idEmpresaGrupo = e => (e.id = e.id || 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
const empresaAtiva = () => estado.grupo && estado.grupo.ativa ? (estado.grupo.empresas || []).find(e => e.id === estado.grupo.ativa) || null : null;
const naMatriz = () => !empresaAtiva();
// a loja da matriz (mesmo quando você está em outra empresa)
const lojaMatriz = () => naMatriz() ? estado : (grp().matriz || estado);
const segMatriz = () => lojaMatriz().segmento;

// ---------- guardar e carregar ----------
function recortarLoja() {
  const o = {};
  LOJA_CHAVES.forEach(k => { if (estado[k] !== undefined) o[k] = estado[k]; });
  return JSON.parse(JSON.stringify(o));
}
function aplicarLoja(o) {
  const base = estadoInicial();
  LOJA_CHAVES.forEach(k => {
    if (o && o[k] !== undefined) estado[k] = o[k];
    else if (k in base) estado[k] = JSON.parse(JSON.stringify(base[k]));
    else delete estado[k];   // os módulos recriam o que falta (freelas, gestão, lives...)
  });
  garantirEstadoReforma(); garantirEstadoNegocio(); garantirEstadoEquipe(); garantirEstadoDificuldade(); garantirEstadoImpostos();
  garantirEstadoConforto(); garantirEstadoGestao(); garantirEstadoMarketing(); garantirEstadoLives(); garantirEstadoFreelas();
  estado.filiais = Array.isArray(estado.filiais) ? estado.filiais : [];
  estado.expansao = estado.expansao || { candidatos: {}, jaFilial: false };
  estado.eventos = estado.eventos || { mods: [], ultimo: 0, vistos: {} };
}

// ---------- a primeira vez que você entra: a empresa já está funcionando ----------
function montarLojaGrupo(e) {
  const s = defSeg(e.seg), porte = e.porte;
  estado.segmento = e.seg;
  estado.dificuldade = difDoRamo(e.seg);
  estado.sala = { conservacao: 85, reparos: Object.fromEntries(REPAROS.map(r => [r.id, true])), parede: null, piso: null,
    ponto: GESTAO_GRUPO.ponto[porte] || 'loja', semEstanteVelha: true };
  estado.reputacao = GESTAO_GRUPO.reputacao[porte] || 30;
  estado.empresa = { nome: e.nome, cnpj: true };
  estado.moveis = [{ ...MESA_TIO_INICIAL }];
  estado.negocio = novoNegocio();
  estado.negocio.aberto = true;
  estado.negocio.mes.repInicio = estado.reputacao;
  estado.equipe = { funcionarios: [], candidatos: [], semana: -1, avisouTio: true, jaContratou: true };
  aplicarLoja(recortarLoja());   // completa o que os módulos esperam

  // móveis: o kit do ramo e mais um posto de trabalho para cada funcionário
  const kit = (op().kit || []).slice();
  const posto = kit.find(precisaOperador) || (OPERADOS[e.seg] || [])[0];
  const pessoas = GESTAO_GRUPO.equipe[porte] || 0;
  const lista = kit.concat(posto ? Array(pessoas).fill(posto) : []);
  lista.forEach(tipo => colocarSozinho(tipo));
  // equipe: gente que já trabalhava lá (o gerente antigo conta como o melhor deles)
  for (let i = 0; i < pessoas; i++) {
    const c = gerarCandidato();
    if (i === 0) c.hab = Math.max(c.hab, Math.min(5, e.ger || 1));
    equipe().push({ ...c, satisfacao: EQUIPE_CONFIG.satisfacaoInicial, desde: estado.dia, avisado: false });
  }
  renovarCandidatos();
  registrar(`Você assumiu a gestão de ${s.icone} ${e.nome}.`);
}
// acha o primeiro lugar livre (de trás para a frente, longe da porta) para um móvel
function colocarSozinho(tipo) {
  const def = defMovel(tipo);
  if (!def) return false;
  const antes = typeof colocando !== 'undefined' ? colocando : null;
  try {
    for (const rot of [0, 1]) {
      colocando = { tipo, rot };
      const [w, d] = tamanhoMovel(def, rot);
      for (let y = 0; y + d <= TD(); y++) for (let x = 0; x + w <= TW(); x++) {
        if (!podeColocar(x, y, w, d)) continue;
        estado.moveis.push({ tipo, x, y, rot });
        if (estado.moveis.some(m => op().servico[m.tipo] && movelBloqueado(m))) { estado.moveis.pop(); continue; }   // não fecha a passagem de ninguém
        return true;
      }
    }
  } finally { colocando = antes; }
  return false;
}

// ---------- trocar ----------
function motivoNaoTrocar() {
  if (!estado.grupo) return 'O grupo ainda não existe';
  if (!ui.dialogo.classList.contains('oculto') || (typeof obraAberta !== 'undefined' && obraAberta) || (typeof colocando !== 'undefined' && colocando)) return 'Termine o que está fazendo antes';
  if (!estado.negocio.aberto && naMatriz()) return 'Inaugure a matriz antes de cuidar das outras empresas';
  return null;
}
function trocarEmpresa(id) {
  const motivo = motivoNaoTrocar();
  if (motivo) { toast(motivo, '⚠️'); return; }
  const g = grp(), destino = id ? g.empresas.find(e => e.id === id) : null;
  if (id && !destino) return;
  if ((destino || null) === empresaAtiva()) return;
  // sai de onde está: o resto do dia de hoje fica para trás
  estado.negocio.progressoDia = 0;
  const saindo = empresaAtiva(), recorte = recortarLoja();
  if (saindo) saindo.loja = recorte; else g.matriz = recorte;
  limparAndantes();
  // entra
  if (!destino) { aplicarLoja(g.matriz); delete g.matriz; g.ativa = null; }
  else {
    g.ativa = idEmpresaGrupo(destino);
    if (destino.loja) { aplicarLoja(destino.loja); delete destino.loja; }
    else montarLojaGrupo(destino);
  }
  estado.negocio.progressoDia = 0;
  const s = segAtual();
  evento('trocar_empresa', { ramo: estado.segmento, matriz: naMatriz() ? 1 : 0 });
  salvar(); fecharOverlay(); render();
  toast(naMatriz() ? `De volta à matriz: ${estado.empresa.nome || s.nome}` : `Agora você está em ${estado.empresa.nome}`, s.icone);
}

// ---------- piloto automático ----------
// lucro da operação de um mês (sem o que vem do grupo, franquias e investimentos, que são contados à parte)
const lucroOperacao = r => (r.receita || 0) - (r.insumos || 0) - (r.salarios || 0) - (r.marketing || 0) - (r.contas || 0)
  - (r.parcela || 0) - (r.beneficios || 0) + (r.filiais || 0) + (r.mensalidades || 0);
function pilotoAutomatico(loja) {
  const h = loja && loja.negocio && Array.isArray(loja.negocio.historico) ? loja.negocio.historico.slice(-GESTAO_GRUPO.meses) : [];
  if (!h.length) return null;
  return h.reduce((s, r) => s + lucroOperacao(r), 0) / h.length * GESTAO_GRUPO.piloto;
}
// usado no fechamento do mês do grupo: quanto a empresa rende neste mês e como aparece no relatório
// sem você lá, o gerente volta a tocar: rende pelo menos o que rendia antes (pelo porte), ou 80% do que você fez dela
function rendaPiloto(e) {
  const p = e.loja ? pilotoAutomatico(e.loja) : null, base = lucroEmpresa(e, e.m);
  return p === null ? { valor: base, piloto: false } : { valor: Math.max(p, base), piloto: true };
}
function resultadoEmpresaMes(e) {
  if (e.id && e.id === grp().ativa) return null;   // é a que você está tocando: o resultado já é o da loja
  const r = rendaPiloto(e);
  return { valor: Math.round(r.valor * (1 - GRUPO.variacao + Math.random() * GRUPO.variacao * 2)), piloto: r.piloto };
}
function resultadoMatrizMes() {
  if (naMatriz() || !grp().matriz) return null;
  const p = pilotoAutomatico(grp().matriz);
  return p === null ? 0 : Math.round(p * (0.9 + Math.random() * 0.2));
}
// texto de previsão mostrado na tela do grupo
function previsaoEmpresa(e) {
  if (e.id && e.id === grp().ativa) return 'você está aqui agora';
  return e.loja ? `piloto automático ≈${fmt(rendaPiloto(e).valor)}/mês` : `≈${fmt(lucroEmpresa(e))}/mês madura`;
}
// na volta do save: se a empresa em que você estava sumiu, volta para a matriz
function garantirEmpresaAtiva() {
  const g = estado.grupo;
  if (!g) return;
  g.empresas.forEach(idEmpresaGrupo);
  if (g.ativa && !empresaAtiva()) {
    if (g.matriz) aplicarLoja(g.matriz);
    delete g.matriz; g.ativa = null;
  }
  if (!g.ativa) delete g.matriz;
}
