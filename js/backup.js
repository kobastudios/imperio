// =============================================================
//  BACKUP — exporta o progresso como código/arquivo e restaura
//  (protege contra troca de celular e limpeza de dados do navegador)
// =============================================================

const BACKUP_PREFIXO = 'DZI1.';

function codificarSave(json) {
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return BACKUP_PREFIXO + btoa(bin);
}

// aceita o código "DZI1.xxxx" ou o JSON puro do arquivo; devolve o objeto ou null
function decodificarSave(texto) {
  try {
    texto = String(texto || '').trim();
    let json = texto;
    if (!texto.startsWith('{')) {
      const b64 = texto.replace(BACKUP_PREFIXO, '').replace(/\s+/g, '');
      json = new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
    }
    const s = JSON.parse(json);
    const ok = s && typeof s === 'object' && typeof s.dinheiro === 'number' && typeof s.dia === 'number' && typeof s.etapa === 'string';
    return ok ? s : null;
  } catch (e) { return null; }
}

function abrirBackup(voltar) {
  if (emJogo()) salvar();
  const bruto = (() => { try { return localStorage.getItem(SAVE_KEY); } catch (e) { return null; } })();
  const codigo = bruto ? codificarSave(bruto) : '';
  const s = bruto ? decodificarSave(bruto) : null;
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
      a.href = URL.createObjectURL(new Blob([bruto], { type: 'application/json' }));
      a.download = `imperio-backup-dia-${s ? s.dia : 0}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      msg('Arquivo de backup baixado.');
    };
    if (podeCompartilhar) $('bk-compartilhar').onclick = () =>
      navigator.share({ title: 'Backup — Do Zero ao Império', text: codigo }).catch(() => {});
  }

  $('bk-arquivo').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => { $('bk-entrada').value = t.trim(); msg(`Arquivo "${f.name}" carregado. Toque em Restaurar.`); });
  };

  $('bk-restaurar').onclick = () => {
    const lido = decodificarSave($('bk-entrada').value);
    const novo = lido && { ...estadoInicial(), ...lido };   // completa campos que faltarem
    if (!lido) { msg('Código inválido. Confira se copiou ele inteiro.', true); som('erro'); return; }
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
