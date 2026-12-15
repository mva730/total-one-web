/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
clientsClaim();

registerRoute(
  new NavigationRoute(
    new NetworkFirst({
      cacheName: 'pages',
      // 2 с, а не 5: каждый запуск начинается с перезагрузки документа, и при
      // мёртвом соединении ожидание сети — это пустой экран до отдачи оболочки
      // из кэша.
      networkTimeoutSeconds: 2,
    }),
    {
      // SPA на всём origin домена PWA; API и картинки идут отдельными локациями
      allowlist: [/^\//],
    },
  ),
);

// Do not intercept /fixtures (or any API) — always hit the network, like RN.

registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'image-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 200,
        maxAgeSeconds: 60 * 60 * 24 * 7,
      }),
    ],
  }),
);

self.skipWaiting();
