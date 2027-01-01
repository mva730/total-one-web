/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();

// Precache по умолчанию отбрасывает utm_* и отдаёт index.html из кэша.
// Тогда переход по рекламной ссылке не доходит до nginx и счётчик молчит.
registerRoute(
	({ request, url }) =>
		request.mode === 'navigate' &&
		(url.searchParams.has('utm_source') || url.searchParams.has('utm_campaign')),
	new NetworkOnly(),
);

precacheAndRoute(self.__WB_MANIFEST, {
	ignoreURLParametersMatching: [/^fbclid$/],
});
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
			// Админка, Grafana, API и правовые документы не должны попадать в кэш PWA:
			// документы всегда должны открываться с сервера, а не из оболочки SPA.
			denylist: [
				/\/admin(\/|$)/,
				/\/monitoring(\/|$)/,
				/^\/(auth|subscription|admin-ui)\//,
				/^\/(en\/)?(privacy|consent|offer|disclaimer)\/?$/,
			],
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

// Окна не трогаем: принудительный navigate на активации перезагружал
// приложение в самый неудачный момент (первый визит: SW встаёт через пару
// секунд, ровно когда пользователь открывает матч — переход срывался).
// За обновление оболочки отвечает controllerchange в main.tsx: он
// перезагружает страницу один раз и только если контроллер уже был.
