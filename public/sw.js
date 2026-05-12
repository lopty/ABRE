// Service Worker for ABRE PWA
const CACHE_NAME = 'abre-v1.0.1';
const STATIC_CACHE_NAME = 'abre-static-v1.0.1';
const DYNAMIC_CACHE_NAME = 'abre-dynamic-v1.0.1';

// Static resources to cache
const STATIC_ASSETS = [
  '/',
  '/login',
  '/dashboard',
  '/download-app',
  '/team-it-icon.png',
  '/manifest.json'
];

// API endpoints to cache with different strategies
const API_CACHE_PATTERNS = [
  '/api/auth/user',
  '/api/tasks',
  '/api/departments',
  '/api/branches',
  '/api/users'
];

// Install event - cache static assets
self.addEventListener('install', event => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then(cache => {
        console.log('Service Worker: Caching static assets');
        // Cache assets one by one to avoid failures
        return Promise.allSettled(
          STATIC_ASSETS.map(asset => 
            cache.add(asset).catch(err => {
              console.warn(`Failed to cache ${asset}:`, err);
              return null;
            })
          )
        );
      })
      .then(() => {
        console.log('Service Worker: Static assets cached successfully');
        return self.skipWaiting();
      })
      .catch(error => {
        console.error('Service Worker: Failed to cache static assets:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  console.log('Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            if (cacheName !== STATIC_CACHE_NAME && cacheName !== DYNAMIC_CACHE_NAME) {
              console.log('Service Worker: Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Activated successfully');
        return self.clients.claim();
      })
  );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Handle API requests with network-first strategy
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          // Only cache successful responses for specific API patterns
          if (response.ok && API_CACHE_PATTERNS.some(pattern => url.pathname.startsWith(pattern))) {
            const responseClone = response.clone();
            caches.open(DYNAMIC_CACHE_NAME)
              .then(cache => cache.put(request, responseClone))
              .catch(error => console.error('Service Worker: Failed to cache API response:', error));
          }
          return response;
        })
        .catch(error => {
          console.log('Service Worker: Network failed, trying cache for:', request.url);
          return caches.match(request)
            .then(cachedResponse => {
              if (cachedResponse) {
                return cachedResponse;
              }
              // Return offline fallback for critical API endpoints
              if (url.pathname === '/api/auth/user') {
                return new Response(JSON.stringify({ offline: true, message: 'Currently offline' }), {
                  headers: { 'Content-Type': 'application/json' }
                });
              }
              throw error;
            });
        })
    );
    return;
  }
  
  // Handle static assets with cache-first strategy
  if (STATIC_ASSETS.includes(url.pathname) || request.destination === 'script' || request.destination === 'style') {
    event.respondWith(
      caches.match(request)
        .then(cachedResponse => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(request)
            .then(response => {
              if (response.ok) {
                const responseClone = response.clone();
                caches.open(STATIC_CACHE_NAME)
                  .then(cache => cache.put(request, responseClone))
                  .catch(error => console.error('Service Worker: Failed to cache static asset:', error));
              }
              return response;
            });
        })
        .catch(error => {
          console.error('Service Worker: Failed to serve static asset:', error);
          throw error;
        })
    );
    return;
  }
  
  // Handle navigation requests with network-first, fallback to cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(DYNAMIC_CACHE_NAME)
              .then(cache => cache.put(request, responseClone))
              .catch(error => console.error('Service Worker: Failed to cache navigation:', error));
          }
          return response;
        })
        .catch(error => {
          console.log('Service Worker: Network navigation failed, trying cache');
          return caches.match(request)
            .then(cachedResponse => {
              if (cachedResponse) {
                return cachedResponse;
              }
              // Fallback to main page for SPA routing
              return caches.match('/');
            });
        })
    );
    return;
  }
  
  // Default: network-first for other requests
  event.respondWith(
    fetch(request)
      .catch(error => {
        console.log('Service Worker: Network failed for:', request.url);
        return caches.match(request);
      })
  );
});

// Background sync for offline actions
self.addEventListener('sync', event => {
  console.log('Service Worker: Background sync triggered:', event.tag);
  
  if (event.tag === 'background-sync-tasks') {
    event.waitUntil(
      // Handle offline task submissions
      handleOfflineTaskSync()
    );
  }
});

// Push notifications
self.addEventListener('push', event => {
  console.log('Service Worker: Push notification received');
  
  const options = {
    body: event.data ? event.data.text() : 'New notification from ABRE',
    icon: '/pwa-icon-192x192.png',
    badge: '/pwa-icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'view',
        title: 'View',
        icon: '/pwa-icon-96x96.png'
      },
      {
        action: 'dismiss',
        title: 'Dismiss'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification('ABRE Notification', options)
  );
});

// Notification click handling
self.addEventListener('notificationclick', event => {
  console.log('Service Worker: Notification clicked');
  
  event.notification.close();
  
  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

// Helper function for offline task sync
async function handleOfflineTaskSync() {
  try {
    // Get offline tasks from IndexedDB or localStorage
    const offlineTasks = await getOfflineTasks();
    
    for (const task of offlineTasks) {
      try {
        const response = await fetch('/api/tasks', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(task)
        });
        
        if (response.ok) {
          await removeOfflineTask(task.id);
          console.log('Service Worker: Offline task synced successfully');
        }
      } catch (error) {
        console.error('Service Worker: Failed to sync offline task:', error);
      }
    }
  } catch (error) {
    console.error('Service Worker: Background sync failed:', error);
  }
}

// Placeholder functions for offline storage
async function getOfflineTasks() {
  // Implementation would use IndexedDB
  return [];
}

async function removeOfflineTask(taskId) {
  // Implementation would remove from IndexedDB
  console.log('Removing offline task:', taskId);
}

console.log('Service Worker: Script loaded successfully');