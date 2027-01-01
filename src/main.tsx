import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app.tsx';
import { captureUtmFromLocation } from './common/utm';
import './styles/global.css';

// Метки рекламной ссылки нужно снять до роутера: иначе query может потеряться.
captureUtmFromLocation();

// Обновление оболочки проверяем при возврате в приложение, а не на каждом
// запуске: sw.js отдаётся с max-age=60, поэтому браузер не тянет его зря.
if ('serviceWorker' in navigator) {
	const hadController = !!navigator.serviceWorker.controller;
	let reloadingForNewWorker = false;

	// Новый SW активировался — странице нужен актуальный JS. Перезагружаем не
	// сразу: обновление не должно рвать активную сессию (нажатие по матчу,
	// шаг онбординга, запрос в полёте). Перезагружаемся, когда приложение уйдёт
	// в фон, — при следующем открытии пользователь получит свежую версию.
	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (!hadController || reloadingForNewWorker) {
			return;
		}
		reloadingForNewWorker = true;

		if (document.visibilityState === 'hidden') {
			window.location.reload();
			return;
		}

		const reloadOnHidden = () => {
			if (document.visibilityState !== 'hidden') {
				return;
			}
			document.removeEventListener('visibilitychange', reloadOnHidden);
			window.location.reload();
		};
		document.addEventListener('visibilitychange', reloadOnHidden);
	});

	const checkForUpdate = () => {
		navigator.serviceWorker
			.getRegistration()
			.then((registration) => registration?.update())
			.catch(() => undefined);
	};

	checkForUpdate();

	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState !== 'visible') {
			return;
		}
		checkForUpdate();
	});
}

// iOS Safari/PWA не рисует :active без обработчика touchstart на документе,
// поэтому нажатия в меню выглядели «мёртвыми». Пустой passive-обработчик
// включает системный press feedback, сами :active-стили заданы в CSS.
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
