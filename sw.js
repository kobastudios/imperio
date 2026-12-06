// =============================================================
//  SERVICE WORKER — deixa o jogo funcionando offline.
//  Ao mudar qualquer arquivo do jogo, suba a VERSAO para os
//  jogadores receberem a atualização.
// =============================================================

const VERSAO = 'dzi-v1.2.1';
const ARQUIVOS = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/data.js', 'js/data-reforma.js', 'js/data-negocio.js', 'js/data-equipe.js', 'js/data-marketing.js',
  'js/data-eventos.js', 'js/data-expansao.js', 'js/data-metas.js', 'js/data-clientes.js',
  'js/personagem.js', 'js/config.js', 'js/audio.js', 'js/iso.js', 'js/iso3d.js', 'js/reforma.js',
  'js/negocio.js', 'js/equipe.js', 'js/marketing.js', 'js/eventos.js', 'js/expansao.js', 'js/metas.js',
  'js/game.js', 'js/backup.js', 'js/ausencia.js', 'js/tutorial.js', 'js/sobre.js', 'js/pwa.js',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-512.png', 'icones/apple-touch-icon.png',
];
// bibliotecas e fontes de fora: guardadas na instalação quando possível
const EXTERNOS = ['https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSAO);
    // cache: 'reload' pula o cache HTTP do navegador (o GitHub Pages guarda arquivos por 10 min),
    // senão a versão nova poderia ser montada com arquivos antigos
    await cache.addAll(ARQUIVOS.map(url => new Request(url, { cache: 'reload' })));
    await Promise.all(EXTERNOS.map(url => cache.add(new Request(url, { mode: 'cors' })).catch(() => {})));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSAO) await caches.delete(k);
    await self.clients.claim();
  })());
});

// a página pede para trocar pela versão nova
self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const proprio = url.origin === self.location.origin;
  // em desenvolvimento (localhost) busca sempre a versão nova e só usa o cache sem internet
  if (proprio && self.location.hostname === 'localhost') {
    e.respondWith(fetch(req).then(resp => { if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); } return resp; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  // arquivos do jogo e a biblioteca 3D: cache primeiro (abre instantâneo e offline)
  if (proprio || EXTERNOS.includes(req.url)) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSAO);
      const achou = await cache.match(req, { ignoreSearch: proprio });
      if (achou) return achou;
      try {
        const resp = await fetch(req);
        if (resp.ok && proprio) cache.put(req, resp.clone());
        return resp;
      } catch (err) {
        if (req.mode === 'navigate') return cache.match('index.html');
        throw err;
      }
    })());
    return;
  }
  // fontes (Google Fonts): usa a guardada e atualiza em segundo plano
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSAO);
      const achou = await cache.match(req);
      const rede = fetch(req).then(resp => { if (resp.ok || resp.type === 'opaque') cache.put(req, resp.clone()); return resp; }).catch(() => achou);
      return achou || rede;
    })());
  }
});
