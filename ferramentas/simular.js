// =============================================================
//  SIMULAÇÃO (ferramenta de desenvolvimento, não é carregada pelo jogo)
//  Um "jogador robô" sensato joga a partida inteira em segundos para
//  medir o ritmo até o Império. Uso no console:  simularPartida('cafeteria')
// =============================================================

function simularPartida(segmento, maxDias = 2200, dificuldade = 'normal', continuar = false) {
  const saveAntes = localStorage.getItem(SAVE_KEY);
  if (!continuar) { estado = estadoInicial(); estado.dificuldade = dificuldade; garantirTudo(); limparAndantes(); }
  naTitulo = false; estado.etapa = 'jogo'; estado.nome = 'Robô'; fecharOverlay();
  const log = { segmento: segmento || estado.segmento, dificuldade, niveis: {}, meses: [], falencia: false, eventos: 0 };
  const fechaUI = () => {
    for (let k = 0; k < 6; k++) {
      const esc = ui.overlay.querySelector('[data-escolha]:not([disabled])');
      if (esc) { log.eventos++; esc.click(); }
      const ok = $('evento-ok'); if (ok) ok.click();
      if ($('falencia-ok')) { log.falencia = true; return; }
      if (!ui.overlay.classList.contains('oculto')) fecharOverlay();
      let guarda = 0;
      while (!ui.dialogo.classList.contains('oculto') && guarda++ < 50) { fila = []; proximaFala(); }
    }
  };
  const vagaPara = (tipo) => {
    const def = defMovel(tipo);
    for (const rot of [0, 1]) {
      const [w, d] = tamanhoMovel(def, rot);
      for (let y = 1; y < Iso.D - d; y++) for (let x = 1; x < Iso.W - w; x++)
        if (podeColocar(x, y, w, d)) return { x, y, rot };
    }
    return null;
  };
  const comprarMovel = (tipo, folga = 0) => {
    const def = defMovel(tipo), lugar = vagaPara(tipo);
    if (!def || !lugar || estado.dinheiro < def.preco + folga) return false;
    estado.dinheiro -= def.preco;
    estado.moveis.push({ tipo, ...lugar });
    return true;
  };

  // ---------- preparação: segmento, reforma, kit, CNPJ, inauguração ----------
  if (!continuar) {
  estado.segmento = segmento;
  for (let volta = 0; volta < 4; volta++) REPAROS.forEach(r => {
    if (reparoFeito(r.id)) return;
    const i = r.opcoes.reduce((m, o, k) => o.custo < r.opcoes[m].custo ? k : m, 0);
    if (r.variantes) escolhaVariante[r.id] = escolhaVariante[r.id] || (r.variantes === 'parede' ? CORES_PAREDE[0].id : PISOS[0].id);
    executarReparo(r.id, i);
    obras().forEach(o => { o.fim = 0; }); tickEntregas(true);   // v1.86: a obra leva tempo de relógio; o robô não espera
    if (estado.energia < 30) passarDias(2);
  });
  fechaUI(); if (obraAberta) fecharObra();
  op().kit.forEach(t => comprarMovel(t));
  estado.empresa.nome = 'Robô & Cia'; estado.dinheiro -= CNPJ.custo; passarDias(CNPJ.dias); estado.empresa.cnpj = true;
  log.preparo = { dia: estado.dia, caixa: estado.dinheiro, reforma: reformaCompleta(), kit: kitCompleto() };
  inaugurar(); fechaUI();
  estado.negocio.velocidade = 0;
  }

  // ---------- dia a dia ----------
  const servicoPorCap = () => Object.entries(op().servico).sort((a, b) => b[1] - a[1]).map(([t]) => t);
  while (estado.dia < maxDias && !log.falencia) {
    if (!diaAtual) iniciarDia();
    while (agenda.length) { agenda.shift(); chegadaCliente(); }
    estado.negocio.progressoDia = 1;
    encerrarDia();
    andantes.length = 0; bolhas.length = 0;
    fechaUI(); if (log.falencia) break;

    const nv = nivelAlcancado();
    while (estado.metas.nivel < nv) { estado.metas.nivel++; pagarPremioNivel(estado.metas.nivel); log.niveis[estado.metas.nivel] = estado.dia; }

    const n = estado.negocio, ontem = n.ontem || {};
    log.sujeiraMax = Math.max(log.sujeiraMax || 0, estado.sala.sujeira);
    // folga quando a energia acaba
    if (estado.energia < 25) n.folgaAmanha = true;
    // equipe: contrata quando perde cliente e há caixa; sem lugar, compra móvel de atendimento
    const motivo = motivoNaoContratar();
    const cap = capacidade();
    if (ontem.perdidos > 0 && cap.moveis < cap.pessoas * 0.95) {
      servicoPorCap().some(t => comprarMovel(t, 3000));          // gargalo nos móveis: compra antes de contratar
    } else if ((ontem.perdidos > 0 || (NIVEIS[estado.metas.nivel + 1].req || []).some(q => /funcionário|pessoas na equipe/.test(q.texto) && q.atual() < q.alvo)) && estado.dinheiro > 2500) {   // contrata também quando a meta do nível pede equipe
      if (!motivo) {
        if (!estado.equipe.candidatos.length) renovarCandidatos();
        const c = [...estado.equipe.candidatos].sort((a, b) => b.hab / b.salario - a.hab / a.salario)[0];
        if (c) { contratar(c.id); if (confirmando === 'cand:' + c.id) { log.alertas = (log.alertas || 0) + 1; if (!window.simObedece) contratar(c.id); } fechaUI(); }   // v2.04: contratação arriscada pede 2º toque
      } else if (equipe().length < maxEquipe()) {
        servicoPorCap().some(t => comprarMovel(t, 3000));
      }
    }
    equipe().forEach(f => { if (f.satisfacao < 35 && estado.dinheiro > f.salario * 2) { acaoFuncionario(f.id, 'bonus'); fechaUI(); } });
    // limpeza: faxineira quando a equipe cresce; antes disso, faxina quando a sala suja
    if (!estado.equipe.faxineira && equipe().length >= 2 && estado.dinheiro > 6000) { contratarFaxineira(); fechaUI(); }
    else if (estado.sala.sujeira >= 10) { if (estado.energia >= 60) limparSala('voce'); else if (estado.dinheiro > 2000) limparSala('diarista'); }
    // benefícios da equipe
    if (!temBeneficio('ar') && equipe().length >= 2 && estado.dinheiro > 6000) { alternarBeneficio('ar'); fechaUI(); }
    if (!temBeneficio('cafe') && equipe().length >= 3 && estado.dinheiro > 5000) { alternarBeneficio('cafe'); fechaUI(); }
    // decoração barata quando sobra dinheiro (sobe o ambiente)
    if (estado.dinheiro > 15000 && ambiente() < 0.25) ['planta', 'luminaria', 'tapete', 'estante'].some(t => comprarMovel(t, 12000));
    // marketing: uma campanha por vez, com boa afinidade e custando pouco do caixa
    if (n.aberto && !mkt().ativas.length && estado.dinheiro > 3000) {
      const c = CAMPANHAS.filter(c => c.custo <= estado.dinheiro * 0.15 && !estaCansada(c.id))
        .sort((a, b) => afinidade(b.canal) - afinidade(a.canal))[0];
      if (c) lancarCampanha(c.id, true);
    }
    MELHORIAS_MKT.forEach(m => { if (!temMelhoria(m.id) && m.custo < estado.dinheiro * 0.12) { comprarMelhoria(m.id); fechaUI(); } });
    // mudança de ponto
    const prox = PONTOS[PONTOS.indexOf(pontoAtual()) + 1];
    if (prox && requisitosOk(prox.req) && estado.dinheiro > prox.custo + 8000) { mudarPara(prox.id); mudarPara(prox.id); fechaUI(); }
    // filiais: abre quando a previsão é positiva e sobra caixa
    if (requisitosOk(FILIAL_CONFIG.req)) {
      const receita = (n.historico[n.historico.length - 1] || {}).receita || 0;
      BAIRROS.filter(b => !estado.filiais.some(f => f.id === b.id)).sort((a, b) => a.custo - b.custo).some(b => {
        const cands = candidatosGerente(b.id), idx = cands[0].hab >= cands[1].hab ? 0 : 1;
        if (estado.dinheiro < b.custo + 10000 || previsaoFilial(b, cands[idx].hab, receita) <= 0) return false;
        abrirFilial(b.id, idx); abrirFilial(b.id, idx); fechaUI();
        return true;
      });
    }
    // império: vende toda franquia possível, compra a unidade regional de melhor retorno
    // e guarda o que sobra na renda fixa (resgata quando der para comprar)
    if (estado.imperio) {
      const im = estado.imperio;
      for (let k = 0; franquiasLiberadas() && im.candidatos && im.candidatos.length && k < 4; k++) { const n0 = im.candidatos.length; aprovarFranquia(0); fechaUI(); if (im.candidatos.length >= n0) break; }   // v1.70: Franquia 2.0 (sem laço infinito)
      // pré-requisitos do próximo nível que pedem ação: investir e padrão da marca
      const prox = NIVEIS[estado.metas.nivel + 1];
      let segura = false;
      (prox ? prox.req : []).filter(r => !reqOk(r)).forEach(r => {
        if (r.acao === 'investir' && temVantagem(8)) {
          segura = true;
          const sobra = estado.dinheiro - 15000;
          if (sobra > 1000) { aplicar('renda', Math.min(1, sobra / estado.dinheiro)); fechaUI(); }
        } else if (r.acao === 'manual' && FRANQUIA.manual[im.manual]) {
          segura = true;
          const custo = FRANQUIA.manual[im.manual].custo;
          if (estado.dinheiro + im.invest.renda >= custo + 15000) {
            if (estado.dinheiro < custo + 15000) { resgatar('renda', 1); fechaUI(); }
            comprarManual(); fechaUI();
          }
        }
      });
      const pm = FRANQUIA.manual[im.manual];
      if (pm && estado.dinheiro > pm.custo * 2) { comprarManual(); fechaUI(); }
      const opcoes = [];
      // camada recém-liberada e ainda vazia: junta dinheiro para a primeira unidade dela
      const liberadas = CAMADAS.filter(camadaLiberada);
      const nova = liberadas.find(c => c.regioes.every((_, r) => !unidadesDe(c, r).length));
      (nova ? [nova] : liberadas).forEach(c => c.regioes.forEach((_, r) => {
        if (unidadesDe(c, r).length < c.unidades) opcoes.push({ c, r, custo: custoUnidade(c, r), ret: lucroMaduroRegiao(c, r) / custoUnidade(c, r) });
      }));
      opcoes.sort((a, b) => b.ret - a.ret);
      const reserva = 15000, alvo = opcoes.find(o => estado.dinheiro + im.invest.renda >= o.custo + reserva);
      if (alvo && !segura) {
        if (estado.dinheiro < alvo.custo + reserva) { resgatar('renda', 1); fechaUI(); }
        confirmandoImp = `un:${alvo.c.id}:${alvo.r}`; comprarUnidade(alvo.c.id, alvo.r); fechaUI();
      } else if (!segura && temVantagem(8) && estado.dinheiro > 60000) { aplicar('renda', 0.6); fechaUI(); }
    }
    if (estado.dia % 30 === 0) log.meses.push({
      dia: estado.dia, caixa: Math.round(estado.dinheiro), rep: Math.round(estado.reputacao), patrimonio: Math.round(patrimonio()),
      receitaMes: (n.historico[n.historico.length - 1] || {}).receita || 0, lucroMes: (n.historico[n.historico.length - 1] || {}).lucro || 0,
      equipe: equipe().length, ponto: estado.sala.ponto, filiais: estado.filiais.length, nivel: estado.metas.nivel, unidades: unidadesRegionais(), franquias: estado.imperio.franquias, invest: Math.round(valorInvestimentos()),
    });
  }
  log.fim = { impostos: Math.round(estado.impostos.pagos || 0), sujeiraMax: log.sujeiraMax || 0, dia: estado.dia, meses: estado.negocio.historico.length, caixa: Math.round(estado.dinheiro), rep: Math.round(estado.reputacao), nivel: estado.metas.nivel, filiais: estado.filiais.length, ponto: estado.sala.ponto };
  // devolve o jogo como estava
  if (saveAntes) localStorage.setItem(SAVE_KEY, saveAntes); else localStorage.removeItem(SAVE_KEY);
  return log;
}
