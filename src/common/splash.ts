/** Hide the HTML splash (mirrors RN SplashScreen.hide()). */
export const hideSplash = () => {
  const el = document.getElementById('app-splash');
  if (!el || el.dataset.hidden === '1') return;
  el.dataset.hidden = '1';
  el.classList.add('app-splash-hide');
  window.setTimeout(() => el.remove(), 360);
};
