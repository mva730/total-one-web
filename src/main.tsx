import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './app.tsx';

/** Lock to portrait when the browser allows it (installed PWA / fullscreen). */
const lockPortrait = () => {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: OrientationLockType) => Promise<void>;
  };
  void orientation?.lock?.('portrait')?.catch(() => {
    // Denied in most mobile browsers — CSS fallback in global.css.
  });
};

lockPortrait();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') lockPortrait();
});
window.addEventListener('orientationchange', lockPortrait);
// Some browsers only allow lock after a user gesture.
document.addEventListener('pointerdown', lockPortrait, { passive: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
