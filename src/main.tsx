import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app.tsx';
import { installPortraitLockListeners } from './common/portrait-lock';
import './styles/global.css';

installPortraitLockListeners();

// Обновление оболочки проверяем при возврате в приложение, а не на каждом
// запуске: sw.js отдаётся с max-age=60, поэтому браузер не тянет его зря.
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloadingForNewWorker = false;

  // Новый SW активировался — перезагружаем страницу один раз, чтобы она
  // получила актуальный JS. На первой установке (контроллера ещё не было)
  // перезагрузка не нужна.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadingForNewWorker) return;
    reloadingForNewWorker = true;
    window.location.reload();
  });

  const checkForUpdate = () => {
    navigator.serviceWorker
      .getRegistration()
      .then(registration => registration?.update())
      .catch(() => undefined);
  };

  checkForUpdate();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    checkForUpdate();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
