/** Lock to portrait when the browser allows it (installed PWA / fullscreen). */
export const lockPortrait = () => {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: 'portrait' | 'portrait-primary' | 'any') => Promise<void>;
  };
  void orientation?.lock?.('portrait')?.catch(() => {
    // Denied in most mobile browsers — CSS fallback in global.css.
  });
};

export const installPortraitLockListeners = () => {
  lockPortrait();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lockPortrait();
  });
  window.addEventListener('orientationchange', lockPortrait);
  // Some browsers only allow lock after a user gesture.
  document.addEventListener('pointerdown', lockPortrait, { passive: true });
};
