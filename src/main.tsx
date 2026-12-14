import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app.tsx';
import { installPortraitLockListeners } from './common/portrait-lock';
import './styles/global.css';

installPortraitLockListeners();

// Обновление оболочки проверяем при возврате в приложение, а не на каждом
// запуске: sw.js отдаётся с max-age=60, поэтому браузер не тянет его зря.
if ('serviceWorker' in navigator) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    navigator.serviceWorker
      .getRegistration()
      .then(registration => registration?.update())
      .catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
