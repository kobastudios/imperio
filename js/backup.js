// =============================================================
//  BACKUP — exporta o progresso como código/arquivo e restaura
//  (protege contra troca de celular e limpeza de dados do navegador)
// =============================================================

// Formato: DZI2.<dados em base64>.<selo>. O selo detecta código editado à mão ou cortado.
// (Num jogo que roda só no aparelho, isso dificulta trapaça casual; não é criptografia forte.)
const BACKUP_PREFIXO = 'DZI2.';
const BACKUP_TAMANHO_MAX = 2 * 1024 * 1024;

// hash de 53 bits (cyrb53) — rápido e síncrono, suficiente para detectar alteração
function seloBackup(texto) {
  const SAL = 'dzi|koba|selo|v2';
  const s = SAL + texto + SAL.length;
  let h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function codificarSave(json) {
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  const b64 = btoa(bin);
  return BACKUP_PREFIXO + b64 + '.' + seloBackup(b64);
}

// devolve { save } se o código é válido, ou { erro } explicando o problema
function decodificarSave(texto) {
  texto = String(texto || '').replace(/\s+/g, '');
  if (!texto) return { erro: 'Cole o código do backup primeiro.' };
  if (texto.length > BACKUP_TAMANHO_MAX) return { erro: 'Código grande demais para ser um backup do jogo.' };
  if (texto.startsWith('DZI1.') || texto.startsWith('{')) return { erro: 'Esse backup é de uma versão antiga e não pode mais ser usado. Gere um novo.' };
  const partes = texto.split('.');
  if (partes.length !== 3 || partes[0] + '.' !== BACKUP_PREFIXO) return { erro: 'Código inválido. Confira se copiou ele inteiro.' };
  const [, b64, selo] = partes;
  if (seloBackup(b64) !== selo) return { erro: 'Esse código foi alterado ou está incompleto.' };
  try {
    const json = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    const save = sanearSave(JSON.parse(json));
    return save ? { save } : { erro: 'Código inválido: não é um progresso do jogo.' };
  } catch (e) { return { erro: 'Código inválido. Confira se copiou ele inteiro.' }; }
}

function abrirBackup(voltar) {
  if (emJogo()) salvar();
  const bruto = (() => { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } })();
  const codigo = bruto ? codificarSave(bruto) : '';
  const s = bruto ? carregar() : null;
  const resumo = s ? `${esc(s.empresa && s.empresa.nome || s.nome || 'Jogo salvo')} · dia ${s.dia} · ${fmt(s.dinheiro)}` : '';
  const podeCompartilhar = !!navigator.share;
  abrirOverlay(`
    <div class="card card-config card-backup">
      <h2>💾 Backup do progresso</h2>
      <p class="sub-card">Guarde este código (num bloco de notas, e-mail ou mensagem para você mesmo). Com ele você recupera o jogo em outro celular ou se o navegador apagar os dados.</p>
      <h4>Exportar</h4>
      ${codigo ? `
        <p class="backup-resumo">${resumo}</p>
        <textarea id="bk-codigo" class="backup-texto" rows="3" readonly>${codigo}</textarea>
        <div class="acoes">
          <button class="btn btn-primario" id="bk-copiar">📋 Copiar código</button>
          <button class="btn" id="bk-baixar">⬇️ Baixar arquivo</button>
          ${podeCompartilhar ? '<button class="btn" id="bk-compartilhar">📤 Enviar</button>' : ''}
        </div>` : '<p class="backup-resumo">Ainda não há progresso salvo para exportar.</p>'}
      <h4>Restaurar</h4>
      <textarea id="bk-entrada" class="backup-texto" rows="3" placeholder="Cole aqui o código do backup"></textarea>
      <div class="acoes" id="bk-acoes-restaurar">
        <label class="btn" for="bk-arquivo">📂 Escolher arquivo</label>
        <input type="file" id="bk-arquivo" accept=".json,.txt,application/json,text/plain" hidden>
        <button class="btn btn-primario" id="bk-restaurar">Restaurar</button>
      </div>
      <p class="backup-msg" id="bk-msg"></p>
      <div class="acoes"><button class="btn" id="bk-voltar">← Voltar</button></div>
    </div>`, voltar ? '' : 'fechavel');

  const msg = (texto, erro) => { const el = $('bk-msg'); el.textContent = texto; el.classList.toggle('erro', !!erro); };
  $('bk-voltar').onclick = () => abrirConfiguracoes(voltar);

  if (codigo) {
    $('bk-copiar').onclick = async () => {
      try { await navigator.clipboard.writeText(codigo); }
      catch (e) { const t = $('bk-codigo'); t.select(); document.execCommand('copy'); }
      msg('Código copiado! Cole num lugar seguro.');
      som('moeda');
    };
    $('bk-baixar').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([codigo], { type: 'text/plain' }));
      a.download = `imperio-backup-dia-${s ? s.dia : 0}.txt`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      msg('Arquivo de backup baixado.');
    };
    if (podeCompartilhar) $('bk-compartilhar').onclick = () =>
      navigator.share({ title: 'Backup — Do Zero ao Império', text: codigo }).catch(() => {});
  }

  $('bk-arquivo').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > BACKUP_TAMANHO_MAX) { msg('Arquivo grande demais para ser um backup do jogo.', true); return; }
    f.text().then(t => { $('bk-entrada').value = t.trim(); msg(`Arquivo "${f.name}" carregado. Toque em Restaurar.`); });
  };

  $('bk-restaurar').onclick = () => {
    const lido = decodificarSave($('bk-entrada').value);
    if (lido.erro) { msg(lido.erro, true); som('erro'); return; }
    const novo = lido.save;   // já limpo e completo (sanearSave)
    const restaurar = () => {
      novo.ultimaVisita = Date.now();   // backup antigo não conta como "tempo fora"
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(novo)); } catch (e) { msg('Não foi possível salvar neste aparelho.', true); return; }
      estado = novo;
      garantirTudo();
      limparAndantes();
      telaTitulo();
      toast(`Progresso restaurado: dia ${novo.dia}`, '💾');
    };
    if (!bruto) return restaurar();
    $('bk-acoes-restaurar').innerHTML = `
      <p class="confirmar">Isso substitui o jogo atual (dia ${s ? s.dia : '?'}) pelo backup (dia ${novo.dia}).</p>
      <button class="btn btn-perigo" id="bk-sim">Substituir</button>
      <button class="btn" id="bk-nao">Cancelar</button>`;
    $('bk-sim').onclick = restaurar;
    $('bk-nao').onclick = () => abrirBackup(voltar);
  };
}
