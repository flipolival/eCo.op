// Service worker mínimo para tornar a eCo.op instalável (PWA/TWA).
// Não tenta cachear dados dinâmicos (Supabase) — só o "casco" estático
// da app, para a app abrir mais depressa e sobreviver a perdas de rede
// muito curtas. Os dados em si vêm sempre da rede.

const CACHE_NAME = 'ecoop-shell-v4'

const FICHEIROS_PARA_CACHE = [
  '/',
  '/manifest.json',
  '/logo.png',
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

// Só aceita links da própria app. Um push com um endereço externo (ou algo
// como "javascript:") abre a página inicial em vez desse endereço.
function linkSeguro(link) {
  try {
    const url = new URL(link, self.location.origin)
    if (url.origin !== self.location.origin) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}

// Recebe uma notificação push do servidor e mostra-a como notificação
// nativa do sistema (aparece no telemóvel mesmo com a app fechada).
self.addEventListener('push', (event) => {
  let dados = {}
  try {
    dados = event.data ? event.data.json() : {}
  } catch {
    dados = { titulo: 'eCo.op', mensagem: event.data ? event.data.text() : '' }
  }

  const titulo = dados.titulo || 'eCo.op'
  const link = linkSeguro(dados.link || '/')
  const opcoes = {
    body: dados.mensagem || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { link },
    tag: dados.link ? link : undefined,
  }

  event.waitUntil(self.registration.showNotification(titulo, opcoes))
})

// Ao tocar na notificação, abre (ou foca) a app na página relevante.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const link = linkSeguro((event.notification.data && event.notification.data.link) || '/')

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((listaClientes) => {
      for (const cliente of listaClientes) {
        if (cliente.url.includes(link) && 'focus' in cliente) {
          return cliente.focus()
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(link)
      }
    })
  )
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
