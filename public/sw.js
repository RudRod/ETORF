// =====================================================================
// ETORF — Service Worker (PWA)
// =====================================================================

const CACHE_VERSION = 'etorf-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;

// Fichiers statiques à mettre en cache
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/logo_etorf.png',
  '/logo_etorf.jpg',
  '/favicon.ico',
];

// Installation : mise en cache des statiques
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('SW: erreur cache statiques', err);
      });
    })
  );
  self.skipWaiting();
});

// Activation : nettoyage des anciens caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith('etorf-') && name !== STATIC_CACHE)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch : stratégie network-first pour les pages, cache-first pour les statiques
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Ignorer les API, les requêtes non-GET, et les domaines externes
  if (
    request.method !== 'GET' ||
    url.pathname.startsWith('/api/') ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  // Cache-first pour les assets statiques
  if (
    url.pathname.match(/\.(png|jpg|jpeg|svg|ico|css|js|woff|woff2)$/) ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        return (
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const responseClone = response.clone();
              caches.open(STATIC_CACHE).then((cache) => {
                cache.put(request, responseClone);
              });
            }
            return response;
          })
        );
      })
    );
    return;
  }

  // Network-first pour les pages HTML
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const responseClone = response.clone();
          caches.open(STATIC_CACHE).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches.match('/') || new Response('Offline', { status: 503 });
          }
          return new Response('Offline', { status: 503 });
        });
      })
  );
});

// Notifications push
self.addEventListener('push', (event) => {
  let data = { title: 'ETORF', body: 'Nouvelle notification' };
  try {
    data = event.data ? event.data.json() : data;
  } catch (e) {
    // ignore
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/logo_etorf.png',
      badge: '/logo_etorf.png',
      data: data.data || {},
    })
  );
});

// Clic sur notification → ouvrir l'URL
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/dashboard';
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});
