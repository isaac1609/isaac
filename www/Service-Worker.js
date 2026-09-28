const CACHE_NAME = 'peluditos-spa-v3-red-estable';
const urlsToCache = [
  './',
  './manifest.json',
  'https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;600;700&display=swap',
  'https://cdn.tailwindcss.com',
  'https://files.manuscdn.com/user_upload_by_module/session_file/310519663322729359/SFmoeKzwtQAmVUqg.jpeg'
];

// Instalar el Service Worker
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        // Intentar cachear todos los archivos, pero no fallar si alguno no está disponible
        return Promise.allSettled(
          urlsToCache.map(url => cache.add(url).catch(err => console.log('No se pudo cachear:', url)))
        );
      })
      .then(() => self.skipWaiting())
  );
});

// Activar el Service Worker
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Interceptar solicitudes
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // HTML siempre desde red para recibir correcciones de acceso y rendimiento.
  if (request.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .catch(() => caches.match(request).then(response => response || new Response('Página no disponible sin conexión', { status: 503 })))
    );
    return;
  }

  // No cachear solicitudes a la API de SheetDB
  if (url.hostname.includes('sheetdb.io') || url.hostname.includes('api.whatsapp.com')) {
    event.respondWith(
      fetch(request)
        .catch(() => {
          return new Response('Sin conexión a internet', { status: 503 });
        })
    );
    return;
  }

  // Estrategia: cache first, fallback to network
  event.respondWith(
    caches.match(request)
      .then(response => {
        if (response) {
          return response;
        }
        return fetch(request)
          .then(response => {
            // No cachear respuestas inválidas
            if (!response || response.status !== 200 || response.type === 'error') {
              return response;
            }
            
            // Clonar la respuesta
            const responseToCache = response.clone();
            
            // Cachear la respuesta
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(request, responseToCache);
              });
            
            return response;
          })
          .catch(() => {
            // Intentar servir desde cache si hay error de red
            return caches.match(request)
              .then(cachedResponse => {
                if (cachedResponse) {
                  return cachedResponse;
                }
                return new Response('Página no disponible sin conexión', { status: 503 });
              });
          });
      })
  );
});
