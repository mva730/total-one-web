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
import { ToastHost } from './components/toast/toast';
import { Tour } from './components/tour/tour';
import { MatchesProvider, useMatchesContext } from './contexts/matches-context';
import { TopLeaguesProvider } from './contexts/top-leagues-context';
import { MatchesPage } from './pages/matches-page';
import { MatchDetailsPage } from './pages/match-details-page';
import { useAccountStatus } from './hooks/use-account-status';
import { UnifiedMatchesCache } from './services/unified-cache';
import { useTourStore } from './stores/tour';


const MATCH_ROUTE = '/match/:id';

/** '/' для totalone.pro, '/web' для превью (см. VITE_BASE_PATH). */
const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

/** Disclaimer — модалка уровня приложения: она не должна попадать под inert
 *  списка, когда экран матча открыт слоем. Онбординг отключён: компонент и
 *  тексты лежат в репозитории, но к приложению не подключены — его заменит
 *  интерактивный тур (см. components/onboarding). */
const DisclaimerGate = () => {
  const { isInitialLoadComplete } = useMatchesContext();
  const startTour = useTourStore(s => s.start);
  const [visible, setVisible] = useState(false);

  /** Сценарный онбординг — только на самом первом запуске приложения.
   *  Дальше его можно открыть из меню «Запустить онбординг». */
  const startTourOnce = useCallback(async () => {
    const cache = UnifiedMatchesCache.getInstance();
    const hasSeen = await cache.getHasSeenOnboarding().catch(() => false);
    if (hasSeen) return;

    void cache.setHasSeenOnboarding(true).catch(() => {
      /* ignore storage errors */
    });
    startTour();
  }, [startTour]);

  useEffect(() => {
    if (!isInitialLoadComplete) return;
    let cancelled = false;
    void UnifiedMatchesCache.getInstance()
      .getHasSeenDisclaimer()
      .then(hasSeen => {
        if (cancelled) return;
        if (hasSeen) void startTourOnce();
        else setVisible(true);
      })
      .catch(() => {
        /* ignore storage errors */
      });
    return () => {
      cancelled = true;
    };
  }, [isInitialLoadComplete, startTourOnce]);

  const handleClose = useCallback(() => {
    setVisible(false);
    void UnifiedMatchesCache.getInstance()
      .setHasSeenDisclaimer(true)
      .catch(() => {
        /* ignore storage errors */
      });
    void startTourOnce();
  }, [startTourOnce]);

  return visible ? <DisclaimerPopup onClose={handleClose} /> : null;
};

const AppShell = () => {
  const { isInitialLoadComplete, error } = useMatchesContext();
  const location = useLocation();
  const isMatchOpen = !!matchPath(MATCH_ROUTE, location.pathname);
  const isKnownRoute = isMatchOpen || location.pathname === '/';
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
        inert={isMatchOpen ? true : undefined}
        aria-hidden={isMatchOpen ? true : undefined}
      >
        <MatchesPage />
      </div>

      {isMatchOpen && (
        <div className="app-overlay">
          <Routes>
            <Route path={MATCH_ROUTE} element={<MatchDetailsPage />} />
          </Routes>
        </div>
      )}

      {!isKnownRoute && <Navigate to="/" replace />}

      <ToastHost />
      <Tour />
      <DisclaimerGate />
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
