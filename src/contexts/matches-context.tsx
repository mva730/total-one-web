import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { FootballApiService } from '../services/football-api-service';
import { networkState } from '../services/network-state';
import { getTranslator } from '../i18n';
import type { IFixtureData } from '../types';
import {
  ErrorSource,
  MatchesErrorType,
  userFacingError,
} from './matches/errors';
import type { ContextError } from './matches/errors';
import { useFavourites } from './matches/use-favourites';
import { useLiveUpdates } from './matches/use-live-updates';
import { useBoot } from './matches/use-boot';
import { useMatchDetailsLoader } from './matches/use-match-details-loader';
import { useMatchesStorage } from './matches/use-matches-storage';
import { useWeeklyReport } from './matches/use-weekly-report';
import type { MatchesContextType } from './matches/types';

export type { ContextError } from './matches/errors';
export type { LoadMatchDetailsResult } from './matches/types';

const MatchesContext = createContext<MatchesContextType | null>(null);

export const MatchesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isInitialLoadComplete, setIsInitialLoadComplete] = useState(false);
  const [version, setVersion] = useState(0);
  const [isAppLoading, setIsAppLoading] = useState(true);
  // Стартуем как «грузим», а не как «ждём сеть»: проверка связи занимает
  // первый тик, и с initial=true первый кадр успевал показать ожидание
  // (и снять заставку раньше времени). waitForConnection сам выставит true,
  // если сети действительно нет.
  const [isWaitingForConnection, setWaitingForConnection] = useState(false);
  const [error, setError] = useState<ContextError>(null);

  const [connectionNotice, setConnectionNotice] = useState(false);
  const showConnectionNotice = useCallback(() => setConnectionNotice(true), []);
  const dismissConnectionNotice = useCallback(
    () => setConnectionNotice(false),
    [],
  );

  const clearConnectionError = useCallback(() => setError(null), []);

  /** Экран матча сообщает, что сети нет — показываем баннер на списке. */
  const reportConnectionError = useCallback((error: unknown) => {
    setError(
      userFacingError(
        MatchesErrorType.MATCH_DETAILS,
        ErrorSource.MATCH_DETAILS,
        error,
      ),
    );
  }, []);

  const bumpVersion = useCallback(() => setVersion(prev => prev + 1), []);

  // Матчи по дням + снапшот сессии (F5 показывает загруженные даты без запроса).
  const {
    matchesByDateRef,
    updateMatchesRefWithMatchesForDate,
    updateMatchesRefWithLiveMatches,
    getMatchesByDate,
    getWeeklyReportMatches,
    getLiveMatches,
    getSingleMatch,
    rememberDates,
    persistSessionMatches,
  } = useMatchesStorage({ bumpVersion });

  // Пока серверный флаг не пришёл (прямая ссылка на матч рендерится раньше
  // загрузки списка), логотипы показываем оптимистично: иначе первые сотни
  // миллисекунд видны буквы-заглушки и нет верхнего лого лиги, а потом экран
  // перестраивается под логотипы. При ошибке картинки TeamLogo покажет букву.
  const slRef = useRef<boolean>(true);


  const {
    favouritesVersion,
    toggleFavourite,
    isFavourite,
    getFavouriteMatches: getFavouriteMatchesFromHook,
    loadFavouriteIdsFromCache,
  } = useFavourites();

  const footballApi = FootballApiService.getInstance();

  // Баннер «Восстанавливаем подключение…» — производная от результата любого
  // запроса к API (axios и fetch из меню): сбой без ответа (сеть/таймаут) его
  // поднимает, любой ответ сервера снимает. Отменённые запросы не учитываются.
  useEffect(
    () =>
      networkState.subscribe(online => {
        if (online) {
          setError(null);
          return;
        }
        setError(
          prev =>
            prev ?? {
              type: MatchesErrorType.INTERNET_CONNECTION,
              message: getTranslator().t('matches.checkInternet'),
              offline: true,
            },
        );
      }),
    [],
  );

  const { loadMatchDetails } = useMatchDetailsLoader({
    api: footballApi,
    setError,
  });

  const { loadWeeklyReportData } = useWeeklyReport({
    api: footballApi,
    matchesByDateRef,
    updateMatchesRefWithMatchesForDate,
    rememberDates,
    persistSessionMatches,
    setError,
    setAppLoading: setIsAppLoading,
  });

  // Live-поллинг сегодня/вчера, watchdog и восстановление при возврате на вкладку.
  const { startLiveUpdates } = useLiveUpdates({
    api: footballApi,
    isInitialLoadComplete,
    updateMatchesRefWithLiveMatches,
    persistSessionMatches,
    setError,
    setAppLoading: setIsAppLoading,
  });

  // Старт приложения, загрузка дат и автоповторы (online + раз в 20 с).
  const { loadInitialData, loadMatchesForDate, reloadMatchesOnAppStart } = useBoot({
    api: footballApi,
    matchesByDateRef,
    updateMatchesRefWithMatchesForDate,
    rememberDates,
    persistSessionMatches,
    loadFavouriteIdsFromCache,
    startLiveUpdates,
    isInitialLoadComplete,
    setIsInitialLoadComplete,
    error,
    setError,
    setAppLoading: setIsAppLoading,
    setWaitingForConnection,
    bumpVersion,
    slRef,
  });
  void loadInitialData;


  // ✅ Функция для получения избранных матчей
  const getFavouriteMatches = (): IFixtureData[] => {
    return getFavouriteMatchesFromHook(matchesByDateRef.current);
  };

  useEffect(() => {
    setVersion(prev => prev + 1);
  }, [favouritesVersion]);

  const value: MatchesContextType = {
    sl: slRef.current,
    reportConnectionError,
    clearConnectionError,
    connectionNotice,
    showConnectionNotice,
    dismissConnectionNotice,
    loadWeeklyReportData,
    getSingleMatch,
    getWeeklyReportMatches,
    getMatchesByDate,
    getLiveMatches,
    getFavouriteMatches,
    startLiveUpdates,
    toggleFavourite,
    isFavourite,
    reloadMatchesOnAppStart,
    loadMatchesForDate,
    loadMatchDetails,
    isInitialLoadComplete,
    isAppLoading,
    isWaitingForConnection,
    version,
    error,
  };

  return (
    <MatchesContext.Provider value={value}>{children}</MatchesContext.Provider>
  );
};

export const useMatchesContext = () => {
  const context = useContext(MatchesContext);
  if (!context) {
    throw new Error('useMatchesContext must be used within MatchesProvider');
  }
  return context;
};
