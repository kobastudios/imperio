// =============================================================
//  SERVICE WORKER — deixa o jogo funcionando offline.
//  Ao mudar qualquer arquivo do jogo, suba a VERSAO para os
//  jogadores receberem a atualização (e a VERSAO_APP em js/config.js).
//  Tudo é servido pelo próprio site: nenhum arquivo de terceiros.
// =============================================================

const VERSAO = 'dzi-v2.72';
const ARQUIVOS = [
  './', 'index.html', 'politica-privacidade.html', 'termos.html', 'manifest.webmanifest', 'css/style.css', 'css/tema-imperio.css', 'fonts/lilita-one.woff2', 'fonts/nunito.woff2', 'js/icones.js', 'js/ceu.js',
  'fontes/fredoka-latin.woff2', 'fontes/fredoka-latin-ext.woff2', 'js/vendor/three.min.js',
  'js/data.js', 'js/data-reforma.js', 'js/data-negocio.js', 'js/data-equipe.js', 'js/data-marketing.js',
  'js/data-eventos.js', 'js/data-rotina.js', 'js/data-expansao.js', 'js/data-imperio.js', 'js/data-metas.js', 'js/data-clientes.js',
  'js/personagem.js', 'js/config.js', 'js/analytics.js', 'js/audio.js', 'js/festa.js', 'js/iso.js', 'js/iso3d.js', 'js/reforma.js', 'js/terreno.js',
  'js/negocio.js', 'js/caixa.js', 'js/tracos.js', 'js/painel.js', 'js/equipe.js', 'js/marketing.js', 'js/lives.js', 'js/eventos.js', 'js/impostos.js', 'js/conforto.js', 'js/dificuldade.js', 'js/monetizacao.js', 'js/expansao.js', 'js/imperio.js', 'js/franquias.js', 'js/rivais.js', 'js/metas.js', 'js/trofeus.js', 'js/sazonal.js',
  'js/legado.js', 'js/problemas.js', 'js/semanais.js', 'js/entregas.js', 'js/encomenda.js', 'js/contratos.js', 'js/historia.js', 'js/conselhos.js', 'js/segredos.js', 'js/loja.js', 'js/gestao.js', 'js/bemestar.js', 'js/rotina.js', 'js/grupo.js', 'js/empresas.js', 'js/porte.js', 'js/bolsa.js', 'js/beta.js', 'js/game.js', 'js/backup.js', 'js/ausencia.js', 'js/ranking.js', 'js/moderacao.js', 'js/nuvem.js', 'js/invasao.js', 'js/visita.js', 'js/social.js', 'js/dev.js', 'js/vitrine.js', 'js/bonus.js', 'js/guia.js', 'js/carregando.js', 'js/tutorial.js', 'js/sobre.js', 'js/pwa.js',
  'js/foto.js', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-maskable-512.png', 'icones/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSAO);
    // cache: 'reload' pula o cache HTTP do navegador (o GitHub Pages guarda arquivos por 10 min),
    // senão a versão nova poderia ser montada com arquivos antigos
    await cache.addAll(ARQUIVOS.map(url => new Request(url, { cache: 'reload' })));
    // entra sozinha assim que terminou de baixar, sem esperar o app ser fechado
    // (versões antigas do app só tinham um aviso que sumia rápido e ficavam presas)
    await self.skipWaiting();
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
  if (url.origin !== self.location.origin) return;   // nunca intercepta nem guarda nada de fora
  // a dashboard (métricas) não faz parte do jogo: sempre da rede, para nunca ficar presa numa versão velha
  if (/\/(metricas\.html|js\/ga\.js|js\/metricas\.js|css\/metricas\.css)$/.test(url.pathname)) return;
  if (url.pathname.includes('/site/')) return;   // o site de apresentação também vem sempre da rede
  // em desenvolvimento (localhost) busca sempre a versão nova e só usa o cache sem internet
  if (self.location.hostname === 'localhost') {
    e.respondWith(fetch(req).then(resp => {
      if (resp.ok && resp.type === 'basic') { const copia = resp.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
      return resp;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  // arquivos do jogo: cache primeiro (abre instantâneo e offline)
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const achou = await cache.match(req, { ignoreSearch: true });
    if (achou) return achou;
    try {
      const resp = await fetch(req);
      if (resp.ok && resp.type === 'basic') cache.put(req, resp.clone());
      return resp;
    } catch (err) {
      if (req.mode === 'navigate') return cache.match('index.html');
      throw err;
    }
  })());
});
