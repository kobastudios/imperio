// =============================================================
//  v2.05 · GUIA ATÉ A INAUGURAÇÃO: sempre existe um próximo passo
//  à vista, na dica, dentro da Reforma e na Abertura. Antes a dica
//  sumia ao abrir a Reforma e quem parava no meio ficava perdido.
// =============================================================
const REPAROS_ABRIR = ['faxina', 'tralhas'];   // os dois bastam para os 30%
const limpezaPrevista = () => estado.sala.conservacao + (estado.obras || []).reduce((t, o) => t + (REPAROS.find(r => r.id === o.id) || { ganho: 0 }).ganho, 0);
const kitQueFalta = () => estado.segmento ? op().kit.filter(id => !temMovel(id) && !(estado.entregas || []).some(e => e.tipo === id)) : [];
const paraAbrir = () => !!estado.segmento && !estado.negocio.aberto;

// o que falta fazer agora; null quando a loja já abriu (ou o ramo ainda não foi escolhido)
function passoAbertura() {
  if (!paraAbrir()) return null;
  if (limpezaPrevista() < CONSERVACAO_ABRIR) {
    const r = REPAROS.find(x => REPAROS_ABRIR.includes(x.id) && !reparoFeito(x.id) && !reparoEmObra(x.id));
    return { id: 'reforma', n: 1, alvo: r && r.id, texto: `Limpe a sala até ${CONSERVACAO_ABRIR}% para poder abrir.${r ? ` Agora: <b>${r.nome}</b>.` : ''}`, botao: 'Ver' };
  }
  const falta = kitQueFalta()[0];
  if (falta) { const d = defMovel(falta); return { id: 'movel', n: 2, alvo: falta, texto: `Compre o equipamento que falta: <b>${d.nome}</b> (${fmt(precoMovel(d))}).`, botao: 'Comprar' }; }
  if (!estado.empresa.cnpj) return { id: 'empresa', n: 3, texto: 'Falta só <b>registrar a empresa</b> para inaugurar.', botao: 'Registrar' };
  if (prontoParaInaugurar()) return { id: 'abertura', n: 4, texto: '<b>Tudo pronto!</b> Já dá para inaugurar.', botao: 'Inaugurar' };
  return { id: 'espera', n: 4, texto: 'Quase lá! Assim que a limpeza e a entrega terminarem, é só inaugurar.' };
}

// faixa no topo da Reforma
function htmlGuia() {
  const p = passoAbertura();
  if (!p) return '';
  const semBotao = !p.botao || (p.id === 'reforma' && (abaObra === 'reparos' || !p.alvo));
  return `<div class="guia-abrir"><span class="guia-n">${p.n}/4</span><p>${p.texto}</p>${semBotao ? '' : `<button class="btn btn-mini btn-primario" id="guia-ir">${p.botao}</button>`}</div>`;
}
function ligarGuia() {
  const b = $('guia-ir'); if (!b) return;
  b.onclick = () => {
    const p = passoAbertura(); if (!p) return;
    if (p.id === 'reforma') { abaObra = 'reparos'; renderObra(); }
    else if (p.id === 'movel') { abaObra = 'moveis'; iniciarColocacao(p.alvo); }
    else { fecharObra(); p.id === 'empresa' ? abrirRegistro() : abrirAbertura(); }
  };
}
