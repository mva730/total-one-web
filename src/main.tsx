import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app.tsx';
import { installPortraitLockListeners } from './common/portrait-lock';
import './styles/global.css';

// iOS держит сокеты закрытого/замороженного PWA в общем сетевом процессе. Если
// соединение умерло посреди запроса (фильтр на пути, потеря сети, засыпание
// радио), слот не освобождается: следующие fetch встают в очередь за мёртвым
// сокетом и наружу не уходят вообще. Приложение замолкает навсегда — ни
// таймауты, ни abort() этого не лечат, помогает только новый документ.
// Поэтому каждый запуск перезагружает себя ровно один раз: маркер в
// sessionStorage гасит повторную перезагрузку уже после неё самой.
const LAUNCH_RELOAD_KEY = 'totalone:launch-reload-at';
const LAUNCH_RELOAD_WINDOW_MS = 5000;

function reloadOncePerLaunch(): boolean {
  try {
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(LAUNCH_RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && now - last < LAUNCH_RELOAD_WINDOW_MS) {
      return false;
    }

    window.sessionStorage.setItem(LAUNCH_RELOAD_KEY, String(now));
    window.location.reload();
    return true;
  } catch {
    // sessionStorage недоступен — работаем без перезагрузки, как раньше.
    return false;
  }
}

function boot() {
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
}

if (!reloadOncePerLaunch()) {
  boot();
}
