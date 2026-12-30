/* Monitor de Saúde — service worker
   Cache do shell (versão monitor-saude-v2). A API (POST) nunca é
   cacheada; o index é network-first para publicar sem travar. */
const CACHE = "monitor-saude-v2";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./foto-reilly.jpg",
  "./boneco.png",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  // API e qualquer escrita: direto na rede, nunca cache
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Apps Script etc.: rede
  const ehIndex = url.pathname.endsWith("/") || url.pathname.endsWith("/index.html");
  if (ehIndex) {
    // network-first para o index (com ?mock=1 também)
    event.respondWith(
      fetch(req)
        .then(res => {
          const copia = res.clone();
          caches.open(CACHE).then(cache => cache.put("./index.html", copia));
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }
  // demais arquivos do shell: cache-first, atualizando em segundo plano
  event.respondWith(
    caches.match(req).then(cached => {
      const rede = fetch(req).then(res => {
        if (res && res.ok) {
          const copia = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copia));
        }
        return res;
      }).catch(() => cached);
      return cached || rede;
    })
  );
});
