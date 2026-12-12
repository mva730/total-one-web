import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App.tsx';

/** Lock to portrait when the browser allows it (installed PWA / fullscreen). */
const lockPortrait = () => {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (type: OrientationLockType) => Promise<void>;
  };
  void orientation?.lock?.('portrait')?.catch(() => {
    // Browsers often deny lock outside fullscreen / installed PWA.
  });
};

lockPortrait();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') lockPortrait();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
