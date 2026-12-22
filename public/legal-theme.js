/*
 * Тема для статических страниц документов (/privacy, /offer, /about).
 *
 * Приложение хранит настройки в localStorage['settings-storage'] (zustand
 * persist). Читаем тему оттуда, чтобы документ открывался сразу в теме
 * приложения, без мигания светлым.
 */
(function () {
  var theme = null;

  try {
    var saved = JSON.parse(
      window.localStorage.getItem('settings-storage') || 'null',
    );
    theme = saved && saved.state && saved.state.theme;
  } catch (error) {
    theme = null;
  }

  if (theme !== 'dark' && theme !== 'light') {
    theme =
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  }

  document.documentElement.classList.add('theme-' + theme);
  document.documentElement.dataset.theme = theme;
})();
