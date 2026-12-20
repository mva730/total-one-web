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
      networkTimeoutSeconds: 5,
    }),
    {
      // SPA на всём origin домена PWA; API и картинки идут отдельными локациями
      allowlist: [/^\//],
      // Админка и API не должны попадать в кэш PWA.
      denylist: [/\/admin(\/|$)/, /^\/(auth|subscription|admin-ui)\//],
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

// После активации новой версии перезагружаем открытые окна PWA, чтобы они
// не остались на старом JS (например, со старыми API-путями). Повторной
// активации без нового деплоя не будет, поэтому цикла здесь нет.
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window' });
      await Promise.all(
        windows.map(client =>
          client.navigate(client.url).catch(() => undefined),
        ),
      );
    })(),
  );
});
