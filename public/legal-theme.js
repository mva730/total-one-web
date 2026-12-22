/*
 * Тема для статических страниц документов (/privacy, /offer, /about).
 *
 * Источники по приоритету:
 *   1. ?theme=dark|light — приложение передаёт свою тему в ссылке;
 *   2. localStorage['totalone:settings-storage'] — настройки приложения;
 *   3. sessionStorage — тема из ссылки, чтобы жить при переходах между
 *      документами (актуально, когда у установленного PWA своё хранилище);
 *   4. light — тема приложения по умолчанию.
 */
(function () {
  var SETTINGS_KEY = 'totalone:settings-storage';
  var LEGACY_KEY = 'settings-storage';
  var SESSION_KEY = 'totalone:doc-theme';

  function asTheme(value) {
    return value === 'dark' || value === 'light' ? value : null;
  }

  var fromQuery = null;
  try {
    fromQuery = asTheme(
      new URLSearchParams(window.location.search).get('theme'),
    );
  } catch (error) {
    fromQuery = null;
  }

  if (fromQuery) {
    try {
      window.sessionStorage.setItem(SESSION_KEY, fromQuery);
    } catch (error) {
      /* приватный режим */
    }
  }

  var theme = fromQuery;

  if (!theme) {
    try {
      var raw =
        window.localStorage.getItem(SETTINGS_KEY) ||
        window.localStorage.getItem(LEGACY_KEY);
      var saved = raw ? JSON.parse(raw) : null;
      theme = asTheme(saved && saved.state && saved.state.theme);
    } catch (error) {
      theme = null;
    }
  }

  if (!theme) {
    try {
      theme = asTheme(window.sessionStorage.getItem(SESSION_KEY));
    } catch (error) {
      theme = null;
    }
  }

  if (!theme) theme = 'light';

  document.documentElement.classList.add('theme-' + theme);
  document.documentElement.dataset.theme = theme;

  // ?embed=1 — страница открыта оверлеем внутри приложения: своя кнопка
  // «назад» и ссылка на главную не нужны, закрывает оверлей.
  try {
    if (new URLSearchParams(window.location.search).get('embed') === '1') {
      document.documentElement.classList.add('embed');
    }
  } catch (error) {
    /* ignore */
  }
})();
