// 빌드에 포함된 공개 파일만 저장한다. 계정 응답과 공유 주소는 캐시 키에도 넣지 않는다.
const prefix = 'chagok-pages-'
const version = prefix + 'ca58aea761ac90a2f801'
const root = self.registration.scope
const files = [
  'index.html',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'privacy.html',
].map((p) => new URL(p, root).href)
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(files.map((url) => new Request(url, { cache: 'reload' }))),
      ),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(root)) return
  const url = new URL(request.url)
  url.search = ''
  if (url.href === root) url.pathname += 'index.html'
  if (!files.includes(url.href)) return
  event.respondWith(
    (async () => {
      const cached = await (await caches.open(version)).match(url.href)
      if (request.mode !== 'navigate' && cached) return cached
      try {
        const response = await fetch(url.href, {
          cache: 'no-cache',
          redirect: 'error',
        })
        if (response.ok || !cached) return response
      } catch {
        if (!cached) throw new Error('offline')
      }
      return cached
    })(),
  )
})
