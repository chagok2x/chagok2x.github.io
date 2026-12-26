// 빌드에 포함된 공개 파일만 저장한다. 계정 응답과 공유 주소는 캐시 키에도 넣지 않는다.
const prefix = 'chagok-pages-'
const version = prefix + '05b8861d4e16dde6b7f3'
const optionalVersion = prefix + 'ocr-90b7f251c4ecb0d009b0'
const root = self.registration.scope
const optional = ["pillar-worker.js","tesseract-core-lstm.js","pillar-core.bin","pillar-eng.bin"].map((p) => new URL(p, root).href)
const files = ["index.html","icon-192.png","icon-512.png","manifest.webmanifest","manifest-dark.webmanifest","privacy.html"].map((p) => new URL(p, root).href)
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(files.map((url) => new Request(url, { cache: 'reload' }))),
      )
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (
          key.startsWith(prefix) &&
          key !== version &&
          key !== optionalVersion
        )
          await caches.delete(key)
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
  if (optional.includes(url.href)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(optionalVersion)
        const cached = await cache.match(url.href)
        if (cached) return cached
        const response = await fetch(url.href, {
          cache: 'no-cache',
          redirect: 'error',
        })
        if (response.ok)
          await cache.put(url.href, response.clone()).catch(() => {})
        return response
      })(),
    )
    return
  }
  if (!files.includes(url.href)) return
  event.respondWith(
    (async () => {
      const cached = await (await caches.open(version)).match(url.href)
      if (cached) return cached
      return fetch(url.href, { cache: 'no-cache', redirect: 'error' })
    })(),
  )
})
