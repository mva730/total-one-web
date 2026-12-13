import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useApplyLocale } from './common/apply-locale';
import { useApplyTheme } from './common/apply-theme';
import { ToastHost } from './components/toast/toast';
import { MatchesProvider } from './contexts/matches-context';
import { TopLeaguesProvider } from './contexts/top-leagues-context';
import { MatchDetailsPage } from './pages/match-details-page';
import { MatchesPage } from './pages/matches-page';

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
              <Route path="/match/:id" element={<MatchDetailsPage />} />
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
