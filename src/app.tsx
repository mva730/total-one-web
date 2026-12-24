import { useCallback, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  matchPath,
  useLocation,
} from 'react-router-dom';
import { useApplyLocale } from './common/apply-locale';
import { useApplyTheme } from './common/apply-theme';
import { markMatchLoadingShown, resetMatchLoadingAnchor } from './common/match-loading-anchor';
import { hideSplashWhenReady } from './common/splash';
import { DisclaimerPopup } from './components/disclaimer-popup/disclaimer-popup';
import { OnboardingHost } from './components/onboarding/onboarding';
import { ToastHost } from './components/toast/toast';
import { MatchesProvider, useMatchesContext } from './contexts/matches-context';
import { TopLeaguesProvider } from './contexts/top-leagues-context';
import { MatchesPage } from './pages/matches-page';
import { MatchDetailsPage } from './pages/match-details-page';
import { useAccountStatus } from './hooks/use-account-status';
import { UnifiedMatchesCache } from './services/unified-cache';
import { useOnboardingStore } from './stores/onboarding';


const MATCH_ROUTE = '/match/:id';

/** '/' для totalone.pro, '/web' для превью (см. VITE_BASE_PATH). */
const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

/** Первый запуск: сначала дисклеймер, сразу после него — онбординг. Каждый
 *  экран показывается один раз, факт показа хранится в UnifiedMatchesCache.
 *  Disclaimer — модалка уровня приложения: она не должна попадать под inert
 *  списка, когда экран матча открыт слоем. */
const FirstRunGate = () => {
  const { isInitialLoadComplete } = useMatchesContext();
  const openOnboarding = useOnboardingStore(s => s.open);
  const [visible, setVisible] = useState(false);

  /** Онбординг — только один раз: флаг ставим в момент показа. */
  const showOnboardingOnce = useCallback(async () => {
    const cache = UnifiedMatchesCache.getInstance();
    const hasSeen = await cache.getHasSeenOnboarding().catch(() => false);
    if (hasSeen) return;

    openOnboarding();
    void cache.setHasSeenOnboarding(true).catch(() => {
      /* ignore storage errors */
    });
  }, [openOnboarding]);

  useEffect(() => {
    if (!isInitialLoadComplete) return;
    let cancelled = false;

    void (async () => {
      const hasSeenDisclaimer = await UnifiedMatchesCache.getInstance()
        .getHasSeenDisclaimer()
        .catch(() => false);
      if (cancelled) return;

      // Дисклеймер первый: онбординг ждёт, пока его закроют.
      if (!hasSeenDisclaimer) {
        setVisible(true);
        return;
      }

      await showOnboardingOnce();
    })();

    return () => {
      cancelled = true;
    };
  }, [isInitialLoadComplete, showOnboardingOnce]);

  const handleClose = useCallback(() => {
    setVisible(false);
    void UnifiedMatchesCache.getInstance()
      .setHasSeenDisclaimer(true)
      .catch(() => {
        /* ignore storage errors */
      });
    void showOnboardingOnce();
  }, [showOnboardingOnce]);

  return visible ? <DisclaimerPopup onClose={handleClose} /> : null;
};

const AppShell = () => {
  const { isInitialLoadComplete, error } = useMatchesContext();
  const location = useLocation();
  const isMatchOpen = !!matchPath(MATCH_ROUTE, location.pathname);
  const isKnownRoute = isMatchOpen || location.pathname === '/';
  const isOnboardingOpen = useOnboardingStore(s => s.isOpen);
  // Отсчёт минимального времени спиннера начинается с первого показа слоя.
  if (isMatchOpen) markMatchLoadingShown();

  useEffect(() => {
    if (!isMatchOpen) resetMatchLoadingAnchor();
  }, [isMatchOpen]);

  // Заставку снимает первый готовый экран. Пока открыт матч, решает он сам —
  // иначе готовность списка убирала заставку раньше, чем приходили данные
  // матча, и под её затуханием мелькала карточка «Обработка данных…».
  useEffect(() => {
    if (isMatchOpen) return;

    // Нет сети с самого старта или загрузка упала — заставке держаться незачем:
    // после своего минимума сразу показываем экран ожидания/ошибки.
    const listReady =
      isInitialLoadComplete ||
      !!error ||
      (typeof navigator !== 'undefined' && !navigator.onLine);

    if (listReady) hideSplashWhenReady();
  }, [isMatchOpen, isInitialLoadComplete, error]);

  // Прямая ссылка без сети: не ждём секунду, показываем сообщение после минимума.
  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      hideSplashWhenReady();
    }
  }, []);

  return (
    <div className="app-shell">
      {/* Список живёт постоянно: «назад» с экрана матча просто убирает слой,
       *  поэтому режим, дата, прокрутка и раскрытые лиги не теряются. */}
      <div
        className="app-screen"
        inert={isMatchOpen || isOnboardingOpen ? true : undefined}
        aria-hidden={isMatchOpen || isOnboardingOpen ? true : undefined}
      >
        <MatchesPage />
      </div>

      {isMatchOpen && (
        <div
          className="app-overlay"
          inert={isOnboardingOpen ? true : undefined}
        >
          <Routes>
            <Route path={MATCH_ROUTE} element={<MatchDetailsPage />} />
          </Routes>
        </div>
      )}

      {!isKnownRoute && <Navigate to="/" replace />}

      <ToastHost />
      <FirstRunGate />
      <OnboardingHost />
    </div>
  );
};

const App = () => {
  useApplyTheme();
  useApplyLocale();
  useAccountStatus();

  return (
    <BrowserRouter basename={BASENAME}>
      <TopLeaguesProvider>
        <MatchesProvider>
          <AppShell />
        </MatchesProvider>
      </TopLeaguesProvider>
    </BrowserRouter>
  );
};

export default App;
