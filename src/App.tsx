import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastHost } from './components/Toast/Toast';
import { MatchesProvider } from './contexts/MatchesContext';
import { TopLeaguesProvider } from './contexts/TopLeaguesContext';
import { MatchDetailsPage } from './pages/MatchDetailsPage';
import { MatchesPage } from './pages/MatchesPage';
import { useThemeStore } from './stores/themeStore';
import { Colors } from './styles/tokens';

const THEME_COLOR = { dark: Colors.primary, light: Colors.gray200 } as const;

/** Mirrors the store theme onto <html>/<body> classes and the browser theme-color. */
const useApplyTheme = () => {
  const theme = useThemeStore(s => s.theme);

  useEffect(() => {
    const other = theme === 'dark' ? 'theme-light' : 'theme-dark';
    for (const el of [document.documentElement, document.body]) {
      el.classList.remove(other);
      el.classList.add(`theme-${theme}`);
    }
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLOR[theme]);
  }, [theme]);
};

const App = () => {
  useApplyTheme();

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
