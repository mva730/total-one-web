import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * База сборки: '/' для totalone.pro, '/web/' для превью на mva730.
 * Задаётся через VITE_BASE_PATH, чтобы один и тот же код собирался под оба URL.
 */
const normalizeBase = (value?: string): string => {
	const raw = (value ?? '/').trim() || '/';
	const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
	return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
};

const BASE = normalizeBase(process.env.VITE_BASE_PATH);

const LEGAL_PAGE = /^\/(?:en\/)?(?:privacy|consent|offer|disclaimer|about)\/?$/;

/** Как nginx: /privacy и /privacy/ отдают public/privacy/index.html, а не SPA. */
const legalPages = (base: string): Plugin => {
	const basePrefix = base === '/' ? '' : base.replace(/\/$/, '');

	const rewrite = (url?: string): string | null => {
		if (!url) {
			return null;
		}
		const queryAt = url.indexOf('?');
		const pathname = queryAt === -1 ? url : url.slice(0, queryAt);
		const search = queryAt === -1 ? '' : url.slice(queryAt);
		const prefixes = basePrefix ? ['', basePrefix] : [''];

		for (const prefix of prefixes) {
			if (prefix && !pathname.startsWith(prefix)) {
				continue;
			}
			const rest = prefix ? pathname.slice(prefix.length) || '/' : pathname;
			if (!LEGAL_PAGE.test(rest)) {
				continue;
			}
			const page = rest.endsWith('/') ? rest : `${rest}/`;
			return `${prefix}${page}index.html${search}`;
		}
		return null;
	};

	const attach = (middlewares: {
		use: (
			fn: (req: { url?: string }, res: unknown, next: () => void) => void,
		) => void;
	}) => {
		middlewares.use((req, _res, next) => {
			const nextUrl = rewrite(req.url);
			if (nextUrl) {
				req.url = nextUrl;
			}
			next();
		});
	};

	return {
		name: 'legal-pages',
		configureServer(server) {
			attach(server.middlewares);
		},
		configurePreviewServer(server) {
			attach(server.middlewares);
		},
	};
};

export default defineConfig({
	base: BASE,
	plugins: [
		legalPages(BASE),
		react(),
		VitePWA({
			strategies: 'injectManifest',
			srcDir: 'src',
			filename: 'sw.ts',
			registerType: 'autoUpdate',
			injectRegister: 'auto',
			minify: true,
			includeAssets: [
				'favicon-32.png',
				'favicon-192.png',
				'apple-touch-icon.png',
				'pwa-512.png',
				'splash.jpg',
			],
			manifest: {
				name: 'TotalOne',
				short_name: 'TotalOne',
				description: 'Football totals predictions',
				theme_color: '#013b57',
				background_color: '#013b57',
				display: 'standalone',
				start_url: BASE,
				scope: BASE,
				icons: [
					{
						src: 'pwa-512.png',
						sizes: '512x512',
						type: 'image/png',
					},
					{
						src: 'pwa-512.png',
						sizes: '512x512',
						type: 'image/png',
						purpose: 'maskable',
					},
				],
			},
			injectManifest: {
				minify: true,
				// jpg — скриншоты онбординга: без них офлайн-первый запуск показывал бы
				// пустые карточки.
				globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,webmanifest}'],
			},
			devOptions: {
				enabled: false,
			},
		}),
	],
	server: {
		port: 5173,
		host: true,
		// В проде /health, /fixtures, /logos и /flags проксирует nginx на API.
		// Здесь то же самое, чтобы дев-режим был same-origin и без CORS.
		// totalone.pro — актуальный вход (mva730.fvds.ru остался для iOS-клиента,
		// но его DNS периодически отдаёт SERVFAIL и дев-прокси падает с ENOTFOUND).
		proxy: {
			'/health': 'https://totalone.pro',
			'/fixtures': 'https://totalone.pro',
			'/logos': 'https://totalone.pro',
			'/flags': 'https://totalone.pro',
			'/api': 'https://totalone.pro',
			'/auth': 'https://totalone.pro',
			'/subscription': 'https://totalone.pro',
			'/support': 'https://totalone.pro',
		},
	},
});
