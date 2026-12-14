import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useApplyLocale } from './common/apply-locale';
import { useApplyTheme } from './common/apply-theme';
import { ToastHost } from './components/toast/toast';
import { MatchesProvider } from './contexts/matches-context';
import { TopLeaguesProvider } from './contexts/top-leagues-context';
import { MatchesPage } from './pages/matches-page';

/** Экран матча грузим отдельным чанком: он нужен только при открытии матча,
 *  а в первом бандле это лишние десятки килобайт. */
const MatchDetailsPage = lazy(() =>
  import('./pages/match-details-page').then(m => ({ default: m.MatchDetailsPage })),
);

const App = () => {
  useApplyTheme();
  useApplyLocale();

  return (
    <BrowserRouter basename="/web">
      <TopLeaguesProvider>
        <MatchesProvider>
          <div className="app-shell">
            <Routes>
              <Route path="/" element={<MatchesPage />} />
              <Route
                path="/match/:id"
                element={
                  <Suspense fallback={null}>
                    <MatchDetailsPage />
                  </Suspense>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <ToastHost />
          </div>
        </MatchesProvider>
      </TopLeaguesProvider>
    </BrowserRouter>
  );
};

export default App;
