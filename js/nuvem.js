// =============================================================
//  SALVAMENTO NA NUVEM (v1.67) — o jogo vai junto com a conta
//  · quem entrou (Google ou link no email) tem o jogo guardado em
//    saves/{uid} no Firestore, que só o próprio dono lê e escreve
//  · ao abrir o jogo (ou entrar na conta) confere a nuvem ANTES de
//    enviar qualquer coisa: se outro aparelho salvou depois, pergunta
//    qual jogo usar; nada é apagado sem perguntar
//  · o apelido do ranking volta sozinho, e o ranking não é
//    sobrescrito por um jogo mais atrasado
//  Usa o login e o Firebase do ranking (ranking.js).
// =============================================================

const NUVEM_INTERVALO = 3 * 60000;     // envia no máximo a cada 3 min (e ao sair do jogo)
const NUVEM_MAX = 900000;              // limite do texto do save (o documento do Firestore aceita 1 MB)
const nv = { conferida: '', indisponivel: false, conferindo: false, ultimoTexto: '', ultimoEnvio: 0 };
const nuvemAtiva = () => rankingAtivo() && logado();
const docSave = () => `${URL_DOCS()}/saves/${rk.uid}`;
const docRanking = () => `${URL_DOCS()}/ranking/${rk.uid}`;
const naoExiste = e => /NOT_FOUND|not found|404/i.test(String(e && e.message));
const semPermissao = e => /PERMISSION|403/i.test(String(e && e.message));
const valorCampo = f => f ? (f.stringValue ?? (f.integerValue !== undefined ? +f.integerValue : f.doubleValue ?? f.timestampValue)) : undefined;

// resumo de um save para mostrar ao jogador
function resumoSave(s) {
  if (!s || s.etapa !== 'jogo') return null;
  const seg = SEGMENTOS.find(x => x.id === ((s.grupo && s.grupo.matriz && s.grupo.matriz.segmento) || s.segmento));
  return { empresa: (s.empresa && s.empresa.nome) || (s.nome ? `Empresa de ${s.nome}` : 'Sem nome'), icone: seg ? seg.icone : '🏁',
    dia: s.dia, dinheiro: s.dinheiro, nivel: (s.metas && s.metas.nivel) || 0 };
}

// ---------- enviar ----------
async function enviarNuvem(saindo) {
  if (!nuvemAtiva() || nv.conferida !== rk.uid || nv.indisponivel || !estado || estado.etapa !== 'jogo') return false;
  const texto = JSON.stringify(estadoCompleto());
  if (texto === nv.ultimoTexto || texto.length > NUVEM_MAX) return false;
  if (!saindo && Date.now() - nv.ultimoEnvio < NUVEM_INTERVALO) return false;
  const marca = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  const r = resumoSave(estado) || {};
  const fields = {
    dados: { stringValue: texto }, dia: { integerValue: String(Math.round(estado.dia)) }, dinheiro: { doubleValue: +estado.dinheiro || 0 },
    nivel: { integerValue: String(r.nivel || 0) }, empresa: { stringValue: String(r.empresa || '').slice(0, 60) },
    seg: { stringValue: String((typeof segMatriz === 'function' ? segMatriz() : estado.segmento) || '').slice(0, 20) },
    marca: { stringValue: marca }, versao: { stringValue: String(VERSAO_APP).slice(0, 12) }, atualizado: { timestampValue: new Date().toISOString() },
  };
  nv.ultimoEnvio = Date.now();
  try {
    const token = await tokenValido();
    // ao fechar a página o navegador corta pedidos comuns; keepalive segura até 64 KB
    const corpo = JSON.stringify({ fields });
    const resp = await fetch(docSave(), { method: 'PATCH', keepalive: saindo && corpo.length < 60000, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: corpo });   // PATCH sem máscara cria ou troca o documento inteiro
    if (!resp.ok) { const d = await resp.json().catch(() => ({})); throw new Error((d.error && (d.error.message || d.error.status)) || resp.status); }
    nv.ultimoTexto = texto; rk.nuvemMarca = marca; rk.nuvemQuando = Date.now(); salvarRk();
    return true;
  } catch (e) {
    if (semPermissao(e)) nv.indisponivel = true;   // regras ainda não publicadas: para de tentar nesta sessão
    return false;
  }
}

// ---------- conferir ao abrir o jogo / ao entrar ----------
async function aoEntrarNaConta() {
  if (!nuvemAtiva() || nv.conferindo || nv.conferida === rk.uid) return;
  nv.conferindo = true;
  try {
    await lembrarRanking();
    let doc = null;
    try { doc = await chamar(docSave(), undefined, { metodo: 'GET', headers: { Authorization: `Bearer ${await tokenValido()}` } }); }
    catch (e) {
      if (naoExiste(e)) doc = null;
      else if (semPermissao(e)) { nv.indisponivel = true; return; }
      else throw e;   // sem internet etc.: tenta de novo na próxima abertura (não envia nada antes de conferir)
    }
    if (!doc || !doc.fields) { nv.conferida = rk.uid; enviarNuvem(true); return; }   // conta sem jogo salvo: guarda o deste aparelho
    const f = doc.fields, marca = valorCampo(f.marca);
    let nuvem = null;
    try { nuvem = sanearSave(JSON.parse(valorCampo(f.dados) || 'null')); } catch (e) {}
    if (!nuvem) { nv.conferida = rk.uid; enviarNuvem(true); return; }
    const local = estado && JSON.stringify(estadoCompleto());
    // o que está na nuvem foi o último envio deste aparelho (ou é igual): o daqui está em dia
    if ((marca && marca === rk.nuvemMarca) || local === JSON.stringify(nuvem)) { nv.conferida = rk.uid; nv.ultimoTexto = ''; enviarNuvem(true); return; }
    perguntarQualJogo(nuvem, valorCampo(f.atualizado));
  } catch (e) {
    // falha de rede: fica para a próxima abertura
  } finally { nv.conferindo = false; }
}

// apelido e dia que estão no ranking (a linha do ranking é pública)
async function lembrarRanking() {
  try {
    const d = await chamar(docRanking(), undefined, { metodo: 'GET' });
    const f = d.fields || {};
    if (!rk.apelido && valorCampo(f.apelido)) { rk.apelido = valorCampo(f.apelido); toast(`Bem-vindo de volta, ${rk.apelido}!`, '🏆'); }
    if (valorCampo(f.dia)) rk.rkDia = +valorCampo(f.dia);
    salvarRk();
  } catch (e) { /* ainda não está no ranking */ }
}

// O ranking só recebe pontuação depois de conferir a nuvem nesta sessão (ou se a nuvem estiver fora),
// e nunca de um jogo mais atrasado que o que já está lá (a não ser que o jogador tenha escolhido ficar com ele).
function rankingPodeEnviar() {
  if (!nv.indisponivel && nv.conferida !== rk.uid) return false;
  if (rk.rkDia && estado && estado.dia < rk.rkDia && rk.rankingEscolhido !== rk.uid) return false;
  return true;
}

// ---------- pergunta: qual jogo usar ----------
function perguntarQualJogo(nuvem, quando) {
  const a = resumoSave(nuvem), b = resumoSave(estado);
  const data = quando ? new Date(quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const caixa = (titulo, r, extra) => `<div class="nuvem-caixa"><strong>${titulo}</strong>${r
    ? `<span>${r.icone} ${esc(r.empresa)}</span><span>Dia ${r.dia} · ${fmt(r.dinheiro)} · nível ${r.nivel}</span>${extra ? `<small>${extra}</small>` : ''}`
    : '<span>Nenhum jogo começado</span>'}</div>`;
  document.querySelectorAll('.overlay-nuvem').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = 'overlay overlay-estat overlay-nuvem';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  const tela = () => {
    el.innerHTML = `<div class="card card-estat">
        <div class="card-emoji">☁️</div>
        <h2>Encontramos seu jogo na conta</h2>
        <div class="nuvem-comparar">${caixa('Na sua conta', a, data ? `salvo em ${data}` : '')}${caixa('Neste aparelho', b)}</div>
        <button class="btn btn-primario btn-grande" id="nuvem-usar">☁️ Usar o jogo da conta</button>
        <button class="btn btn-link" id="nuvem-manter">Ficar com o deste aparelho</button>
      </div>`;
    $('nuvem-usar').onclick = () => { usarJogoDaNuvem(nuvem); el.remove(); };
    $('nuvem-manter').onclick = () => {
      if (!b) { usarJogoDaNuvem(nuvem); el.remove(); return; }   // aqui não tem jogo: não há o que manter
      el.querySelector('.card').innerHTML = `<div class="card-emoji">⚠️</div><h2>Substituir o jogo da conta?</h2>
        <p>O jogo da conta (${esc(a.empresa)}, dia ${a.dia}) será trocado pelo deste aparelho (dia ${b.dia}). Isso não dá para desfazer.</p>
        <button class="btn btn-perigo btn-grande" id="nuvem-sim">Sim, ficar com o deste aparelho</button>
        <button class="btn btn-link" id="nuvem-voltar">Voltar</button>`;
      $('nuvem-voltar').onclick = tela;
      $('nuvem-sim').onclick = () => {
        nv.conferida = rk.uid; nv.ultimoTexto = ''; rk.rankingEscolhido = rk.uid; salvarRk();
        enviarNuvem(true); el.remove(); toast('Pronto! A conta agora guarda o jogo deste aparelho.', '☁️');
        evento('nuvem_escolha', { escolha: 'aparelho' });
      };
    };
  };
  document.body.appendChild(el);   // primeiro entra na página, depois liga os botões
  tela();
}
function usarJogoDaNuvem(novo) {
  try { const antes = localStorage.getItem(SAVE_KEY); if (antes) localStorage.setItem('dzi_save_antes_nuvem', antes); } catch (e) {}   // cópia de segurança
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(novo)); } catch (e) { toast('Não foi possível salvar neste aparelho.', '⚠️'); return; }
  estado = novo;
  garantirTudo();
  if (typeof limparAndantes === 'function') limparAndantes();
  nv.conferida = rk.uid; nv.ultimoTexto = JSON.stringify(estado);
  telaTitulo();
  toast(`Jogo da conta carregado: dia ${novo.dia}`, '☁️');
  evento('nuvem_escolha', { escolha: 'conta' });
}

// ---------- quando enviar ----------
setInterval(() => { if (!document.hidden) enviarNuvem(false); }, 30000);   // confere a cada 30 s; só envia se passou do intervalo e mudou
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (emJogo()) salvar(); enviarNuvem(true); } });   // v2.07: na tela inicial não grava (criava um jogo vazio e aparecia "Continuar" para quem nunca jogou)
window.addEventListener('pagehide', () => { enviarNuvem(true); });
// ao abrir o jogo já logado (depois da volta do Google/link, que chamam aoEntrarNaConta por conta própria)
window.addEventListener('load', () => setTimeout(aoEntrarNaConta, 2500), { once: true });
