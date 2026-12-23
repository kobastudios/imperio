// =============================================================
//  MODERAÇÃO (v2.46) — filtro de palavrões nos nomes que os outros
//  jogadores veem, denúncia e bloqueio de jogadores (exigência da
//  Google Play para jogos com conteúdo de outros usuários)
// =============================================================

// raízes ofensivas (pt-BR e inglês), já sem acento; a comparação ignora acentos, espaços,
// pontos, repetições e troca de letras por números (p0rr4, c.u, viiiado)
const PALAVRAS_PROIBIDAS = [
  'porra', 'caralh', 'buceta', 'boceta', 'xoxota', 'xereca', 'piroca', 'cacete', 'punheta', 'siririca',
  'foder', 'fode', 'fodid', 'foda', 'fudid', 'fuder', 'merd', 'bosta', 'cuzao', 'cuzinho', 'arrombad', 'escrot',
  'putinha', 'putaria', 'filhadaput', 'fdput', 'vagabund', 'piranha', 'vadia', 'corno', 'babaca', 'otario', 'imbecil', 'idiota', 'retardad',
  'sapatao', 'traveco', 'crioulo', 'tiziu', 'neguinho', 'nazista', 'hitler', 'estupr', 'pedofil',
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'cock', 'whore', 'slut', 'nigg', 'porn',
];
// palavras curtas que só contam sozinhas (senão "cu" pegaria "curso", "pica" pegaria "picanha")
const PALAVRAS_INTEIRAS = ['cu', 'ku', 'pau', 'pica', 'rola', 'cacete', 'pinto', 'bicha', 'puta', 'foda', 'vsf', 'tnc', 'pqp', 'fdp', 'krl', 'crl', 'porra', 'sex', 'fag', 'rape', 'xxx', 'viado', 'veado', 'nazi'];
// (palavras que aparecem dentro de outras normais ficam só na lista de inteiras: computador, picanha, Rolando, pintor, sexta)
const TROCAS_LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i' };

const normalizarNome = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[0134578@$!]/g, c => TROCAS_LEET[c] || c);
function temPalavrao(s) {
  const n = normalizarNome(s);
  const palavras = n.split(/[^a-z]+/).filter(Boolean);
  if (palavras.some(p => PALAVRAS_INTEIRAS.includes(p.replace(/(.)\1+/g, '$1')))) return true;
  const colado = n.replace(/[^a-z]/g, ''), semRep = colado.replace(/(.)\1+/g, '$1');
  return PALAVRAS_PROIBIDAS.some(p => p.length >= 4 && (colado.includes(p) || semRep.includes(p.replace(/(.)\1+/g, '$1'))));
}
// nome de outro jogador como aparece na tela: ofensivo vira "Jogador(a)"
const nomeSeguro = (s, padrao = 'Jogador(a)') => !s || temPalavrao(s) ? padrao : String(s);

// ---------- bloqueio (fica no aparelho, junto da conta do ranking) ----------
const bloqueados = () => (rk.bloqueados = Array.isArray(rk.bloqueados) ? rk.bloqueados : []);
const estaBloqueado = uid => !!uid && bloqueados().some(b => b.uid === uid);
function bloquearJogador(uid, apelido) {
  if (!uid || uid === rk.uid || estaBloqueado(uid)) return;
  bloqueados().push({ uid, apelido: String(apelido || '').slice(0, 20), em: Date.now() });
  salvarRk();
  if (typeof rkLista !== 'undefined') rkLista = null;
  if (typeof pvpAlvos !== 'undefined') pvpAlvos = null;
  if (typeof placarCache !== 'undefined') placarCache = null;
  if (typeof evento === 'function') evento('jogador_bloqueado', {});
}
function desbloquearTodos() { rk.bloqueados = []; salvarRk(); if (typeof rkLista !== 'undefined') rkLista = null; }
// tira da lista quem foi bloqueado (campo do identificador: uid, id ou de)
const semBloqueados = (lista, campo = 'uid') => Array.isArray(lista) ? lista.filter(x => !x || !estaBloqueado(x[campo])) : lista;

// ---------- denúncia ----------
const MOTIVOS_DENUNCIA = [
  ['apelido', 'Apelido ofensivo'],
  ['empresa', 'Nome da empresa ofensivo'],
  ['escritorio', 'Escritório com conteúdo impróprio'],
  ['trapaca', 'Trapaça (números impossíveis no ranking)'],
  ['assedio', 'Assédio ou perseguição'],
];
async function enviarDenuncia(uid, apelido, motivo) {
  if (!logado()) throw new Error('Entre com sua conta para denunciar.');
  await commitar([{
    update: { name: nomeDoc(`denuncias/${rk.uid}_${uid}`), fields: {
      de: { stringValue: rk.uid }, para: { stringValue: uid }, apelido: { stringValue: String(apelido || '').slice(0, 20) },
      motivo: { stringValue: motivo } } },
    updateTransforms: agoraServidor(['criado']),
  }]);
  if (typeof evento === 'function') evento('jogador_denunciado', { motivo });
}
// janela de denúncia: escolhe o motivo e, de quebra, bloqueia
function abrirDenuncia(uid, apelido, depois) {
  if (!uid || uid === rk.uid) return;
  const nome = nomeSeguro(apelido);
  abrirOverlay(`
    <div class="card card-denuncia">
      <div class="card-emoji">🚩</div>
      <h2>Denunciar ${esc(nome)}</h2>
      <p class="sub-card">A denúncia é anônima: a pessoa não fica sabendo quem denunciou. A equipe do jogo analisa e pode tirar o jogador do ranking.</p>
      <div class="den-motivos">${MOTIVOS_DENUNCIA.map(([id, txt], i) => `<label class="den-motivo"><input type="radio" name="den-motivo" value="${id}" ${i ? '' : 'checked'}> ${txt}</label>`).join('')}</div>
      <label class="den-bloq"><input type="checkbox" id="den-bloquear" checked> Bloquear também (some do seu ranking, das visitas e das invasões)</label>
      <p class="den-erro" id="den-erro"></p>
      <div class="acoes coluna">
        <button class="btn btn-primario" id="den-enviar">Enviar denúncia</button>
        <button class="btn" id="den-so-bloquear">Só bloquear</button>
        <button class="btn" id="den-cancelar">Cancelar</button>
      </div>
    </div>`, '');
  const fim = msg => { fecharOverlay(); if (msg) toast(msg, '🚩'); if (typeof depois === 'function') depois(); };
  $('den-cancelar').onclick = () => { fecharOverlay(); if (typeof depois === 'function') depois(true); };
  $('den-so-bloquear').onclick = () => { bloquearJogador(uid, apelido); fim(`${nome} foi bloqueado(a).`); };
  $('den-enviar').onclick = async () => {
    const b = $('den-enviar'); b.disabled = true;
    const motivo = (ui.overlay.querySelector('input[name="den-motivo"]:checked') || {}).value || 'apelido';
    try {
      await enviarDenuncia(uid, apelido, motivo);
      if ($('den-bloquear').checked) bloquearJogador(uid, apelido);
      fim($('den-bloquear') && $('den-bloquear').checked ? 'Denúncia enviada e jogador bloqueado. Obrigado!' : 'Denúncia enviada. Obrigado!');
    } catch (e) {
      // já denunciou essa pessoa antes: a regra não deixa repetir, mas o bloqueio vale
      if (/PERMISSION|ALREADY|403|409/i.test(String(e && e.message))) {
        if ($('den-bloquear').checked) bloquearJogador(uid, apelido);
        fim('Você já tinha denunciado esse jogador. A denúncia continua valendo.');
        return;
      }
      b.disabled = false;
      $('den-erro').textContent = typeof erroFirebase === 'function' ? erroFirebase(e) : 'Não deu para enviar agora. Tente de novo.';
    }
  };
}
// linha de "bloqueados" para a tela do ranking
function htmlBloqueados() {
  const n = bloqueados().length;
  return n ? `<p class="rk-bloqueados">🚫 ${n === 1 ? '1 jogador bloqueado' : `${n} jogadores bloqueados`} · <button class="btn-link" id="rk-desbloquear">Desbloquear todos</button></p>` : '';
}
