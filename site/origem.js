// Passa para o jogo a rede que trouxe a pessoa ao site (?de=instagram no link ou a página anterior).
// Só o nome da rede segue adiante; nada é enviado daqui.
(() => {
  const REDES = { instagram: /(^|\.)instagram\.com$/, tiktok: /(^|\.)tiktok\.com$/, youtube: /(^|\.)(youtube\.com|youtu\.be)$/, facebook: /(^|\.)facebook\.com$/, linkedin: /(^|\.)(linkedin\.com|lnkd\.in)$/, x: /^t\.co$|(^|\.)(twitter|x)\.com$/, whatsapp: /(^|\.)whatsapp\.com$/, google: /(^|\.)google\.[a-z.]+$/ };
  let de = '';
  try {
    const p = new URLSearchParams(location.search), q = (p.get('de') || '').toLowerCase();
    if (p.has('de')) { p.delete('de'); history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash); }
    if (Object.hasOwn(REDES, q)) de = q;
    else if (document.referrer) { const h = new URL(document.referrer).hostname; de = Object.keys(REDES).find(k => REDES[k].test(h)) || ''; }
    if (de) sessionStorage.setItem('krona_de', de); else de = sessionStorage.getItem('krona_de') || '';
  } catch (e) {}
  if (!Object.hasOwn(REDES, de)) de = 'site';
  document.querySelectorAll('a[href="../"]').forEach(a => { a.href = '../?de=' + de; });
})();
