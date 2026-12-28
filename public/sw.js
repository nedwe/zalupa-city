/* Zalupa City — service worker. */
'use strict';

const CACHE_VERSION = 'zalupa-city-pwa-v3';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './fonts/CHylV-3HFUT7aC4iv1TxGDR9Jn0Eiw.woff2',
  './fonts/CHylV-3HFUT7aC4iv1TxGDR9JnMEi1lR.woff2',
  './fonts/CHylV-3HFUT7aC4iv1TxGDR9JnkEi1lR.woff2',
  './fonts/e3t4euO8T-267oIAQAu6jDQyK3nRivN04w.woff2',
  './fonts/e3t4euO8T-267oIAQAu6jDQyK3nVivM.woff2',
  './fonts/e3t4euO8T-267oIAQAu6jDQyK3nWivN04w.woff2',
  './fonts/e3t4euO8T-267oIAQAu6jDQyK3nYivN04w.woff2',
  './fonts/e3t4euO8T-267oIAQAu6jDQyK3nbivN04w.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return cache.addAll(PRECACHE_URLS).catch(function () { return Promise.resolve(); });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_VERSION) return caches.delete(key);
        return Promise.resolve();
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isSupabaseOrAuth(url) {
  if (url.origin !== self.location.origin) return true; // never cache cross-origin (Supabase)
  const p = url.pathname.toLowerCase();
  if (p.indexOf('/rest/') !== -1) return true;
  if (p.indexOf('/auth/') !== -1) return true;
  if (p.indexOf('/rpc/') !== -1) return true;
  return false;
}

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', function (event) {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (isSupabaseOrAuth(url)) return; // network only, no cache

  // Navigation: network first, fallback to cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // Assets: cache first, then network, update cache.
  event.respondWith(
    caches.match(req).then(function (cached) {
      const network = fetch(req).then(function (res) {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return cached;
      });
      return cached || network;
    })
  );
});
