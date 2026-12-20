const CACHE_NAME = 'peluditos-spa-v7-rol-propietario';
const urlsToCache = [
  './',
  './index.html',
  './access-levels.js',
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

self.addEventListener('push', event => {
  let datos = { title: 'Peluditos Spa', body: 'Hay una nueva solicitud para revisar.', url: './index.html' };
  try { if (event.data) datos = { ...datos, ...event.data.json() }; } catch (error) { /* Usa el aviso genérico si el payload no es JSON. */ }
  const ruta = datos.route || datos.url || datos.data?.route || datos.data?.url || './index.html';
  event.waitUntil(self.registration.showNotification(datos.title, {
    body: datos.body,
    icon: './c0c670c4-646d-432f-9e59-f24d10d22d10.jpeg',
    badge: './c0c670c4-646d-432f-9e59-f24d10d22d10.jpeg',
    tag: datos.tag || `peluditos-${datos.data?.event_type || 'aviso'}`,
    renotify: false,
    data: { route: ruta, url: ruta, event_type: datos.event_type || datos.data?.event_type || '' }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ventanas => {
    let ruta = event.notification.data?.route || event.notification.data?.url || './index.html';
    if (ruta.startsWith('/agenda/cita/')) {
      const id = ruta.split('/').filter(Boolean).pop();
      ruta = `./index.html?open_cita=${encodeURIComponent(id || '')}`;
    }
    const existente = ventanas.find(ventana => 'focus' in ventana);
    if (existente) {
      return existente.focus().then(() => existente.navigate(ruta));
    }
    return clients.openWindow(ruta);
  }));
});

// Interceptar solicitudes
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // HTML siempre desde red para recibir correcciones de acceso y rendimiento.
  if (request.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .catch(async () => {
          const rutaIndex = new URL('./index.html', self.registration.scope).toString();
          return await caches.match(request)
            || await caches.match(rutaIndex)
            || await caches.match(self.registration.scope)
            || new Response('Página no disponible sin conexión', { status: 503 });
        })
    );
    return;
  }

  // Los datos de APIs nunca deben salir de Cache Storage ni del cache HTTP del navegador.
  const esApiSupabase = url.hostname.endsWith('.supabase.co') &&
    (url.pathname.startsWith('/rest/v1/') || url.pathname.startsWith('/functions/v1/'));
  const esApiAppsScript = url.hostname === 'script.google.com' && url.pathname.startsWith('/macros/');
  const esSolicitudDinamica = request.method !== 'GET' || esApiSupabase || esApiAppsScript ||
    url.hostname.includes('sheetdb.io') || url.hostname.includes('api.whatsapp.com');
  if (esSolicitudDinamica) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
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
