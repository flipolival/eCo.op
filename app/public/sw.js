// Service worker mínimo para tornar a eCo.op instalável (PWA/TWA).
// Não tenta cachear dados dinâmicos (Supabase) — só o "casco" estático
// da app, para a app abrir mais depressa e sobreviver a perdas de rede
// muito curtas. Os dados em si vêm sempre da rede.

const CACHE_NAME = 'ecoop-shell-v1'

const FICHEIROS_PARA_CACHE = [
  '/',
  '/manifest.json',
  '/logo.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FICHEIROS_PARA_CACHE)).catch(() => {})
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(chaves.filter((chave) => chave !== CACHE_NAME).map((chave) => caches.delete(chave)))
      )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Só lida com pedidos ao próprio site — nunca intercepta chamadas a
  // domínios externos (Supabase, Stripe, mapas, etc.), que devem ir
  // sempre diretas à rede.
  if (url.origin !== self.location.origin) return

  // Ficheiros estáticos do Next (JS/CSS com hash no nome): cache-first,
  // já que o nome muda sempre que o conteúdo muda.
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then(
        (respostaCache) =>
          respostaCache ||
          fetch(request).then((respostaRede) => {
            const clone = respostaRede.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
            return respostaRede
          })
      )
    )
    return
  }

  // Navegação (páginas): network-first, com o casco em cache como
  // recurso de última hora se não houver ligação.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(request).then((resp) => resp || caches.match('/')))
    )
    return
  }
})
