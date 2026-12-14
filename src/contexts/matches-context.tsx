import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { toastBus } from '../components/toast/toast-bus';
import { getTranslator } from '../i18n';
import { getAvailableDates } from '../hooks/use-date-management';
import { dateService } from '../services/date-service';
import { FootballApiService } from '../services/football-api-service';
import { UnifiedMatchesCache } from '../services/unified-cache';
import { hideSplash } from '../common/splash';
import type { IFixtureData, IInternalEnrichedFixture } from '../types';
import { TOTAL_ITEMS } from '../shared/constants';

const MatchesErrorType = {
  INTERNET_CONNECTION: 'internet-connection',
  INITIAL_LOAD: 'initial-load',
  LIVE_UPDATE: 'live-update',
  RELOAD_ALL: 'reload-all',
  RELOAD_DATE: 'reload-date',
  MATCH_DETAILS: 'match-details',
  WEEKLY_REPORT: 'weekly-report',
} as const;

type MatchesErrorType =
  (typeof MatchesErrorType)[keyof typeof MatchesErrorType];

/** Live poll cadence for today/yesterday fixtures. */
const LIVE_UPDATE_INTERVAL_MS = 20000;
/** Watchdog cadence: how often a visible page checks that polling is alive. */
const WATCHDOG_INTERVAL_MS = 10000;
/** Visible but no poll for this long means polling is stuck — kick it. */
const WATCHDOG_STALE_MS = 45000;
/** Boot retry cadence after a failed start (no network at launch, …). */
const BOOT_RETRY_MS = 15000;
/** /health attempts during boot before showing the error screen. */
const BOOT_HEALTH_ATTEMPTS = 4;

/** Reason-line prefixes — what failed (API / stage). */
const ErrorSource = {
  HEALTHCHECK: 'Healthcheck',
  FIXTURES: 'Fixtures',
  LIVE_UPDATE: 'Live update',
  MATCH_DETAILS: 'Match details',
  WEEKLY_REPORT: 'Weekly report',
  BOOT: 'Boot',
} as const;

type ErrorSource = (typeof ErrorSource)[keyof typeof ErrorSource];

export type ContextError = {
  type: MatchesErrorType;
  /** Short user-facing copy (RN-style). */
  message: string;
  /** Technical detail under the message. */
  reason?: string;
} | null;

const isTimeoutError = (error: unknown): boolean => {
  const code = (error as { code?: string })?.code;
  const msg = error instanceof Error ? error.message : String(error);
  // Axios may surface timeouts as ECONNABORTED or as ERR_CANCELED + "timeout".
  return code === 'ECONNABORTED' || /timeout/i.test(msg);
};

const isRequestCanceled = (error: unknown): boolean => {
  if (isTimeoutError(error)) return false;
  return (
    (error instanceof Error && error.name === 'AbortError') ||
    (error as { code?: string })?.code === 'ERR_CANCELED'
  );
};

/** Bottom line — raw Error.message, prefixed with where it failed. */
const rawErrorMessage = (error: unknown): string | undefined => {
  if (error instanceof Error) return error.message;
  if (error === undefined || error === null) return undefined;
  return String(error);
};

const userFacingError = (
  type: MatchesErrorType,
  source: ErrorSource,
  error?: unknown,
  fallbackReason?: string,
): NonNullable<ContextError> => {
  const detail = rawErrorMessage(error) ?? fallbackReason ?? 'unknown error';
  return {
    type,
    message: getTranslator().t('matches.checkInternet'),
    reason: `${source}: ${detail}`,
  };
};

interface MatchesContextType {
  isInitialLoadComplete: boolean;
  startLiveUpdates: () => void;
  getMatchesByDate: (date: string) => IFixtureData[];
  getWeeklyReportMatches: () => IFixtureData[];
  loadWeeklyReportData: () => Promise<{ success: boolean }>;
  getLiveMatches: () => IFixtureData[];
  getSingleMatch: (fixtureId: number) => IFixtureData | undefined;
  getFavouriteMatches: () => IFixtureData[];
  getLeagueMatches: (leagueId: number, selectedDate: string) => IFixtureData[];
  getLeagueMatchesLive: (leagueId: number) => IFixtureData[];
  /** `label` — e.g. "Arsenal – Bournemouth" for the toast title. */
  toggleFavourite: (matchId: number, label?: string) => void;
  isFavourite: (matchId: number) => boolean;
  loadMatchesForDate: (date: string) => Promise<{ success: boolean }>;
  refreshLiveMatches: () => Promise<void>;
  reloadMatchesOnAppStart: () => Promise<void>;
  loadMatchDetails: (fixtureId: number) => Promise<LoadMatchDetailsResult>;
  isAppLoading: boolean;
  isWaitingForConnection: boolean;
  version: number;
  error: ContextError;
  clearError: () => void;
  sl: boolean;
}

const MatchesContext = createContext<MatchesContextType | null>(null);

const LIVE_STATUS_SET = new Set(['1H', '2H', 'HT', 'ET', 'BT', 'LIVE']);

export interface LoadMatchDetailsResult {
  success: boolean;
  details?: IInternalEnrichedFixture;
  isFromCache?: boolean;
}

// ✅ Новый интерфейс для хранения матчей по дням
interface MatchesByDate {
  [date: string]: {
    matches: Map<number, IFixtureData>; // матчи этой даты
  };
}

const useFavourites = () => {
  const favouriteMatchIdsRef = useRef<Set<number>>(new Set());
  const [favouritesVersion, setFavouritesVersion] = useState(0);
  const cache = UnifiedMatchesCache.getInstance();

  const saveFavouriteIdsToCache = useCallback(async () => {
    try {
      await cache.setFavouriteMatchIds([...favouriteMatchIdsRef.current]);
    } catch (error) {
      console.error('Failed to save favourites to cache:', error);
    }
  }, [cache]);

  const loadFavouriteIdsFromCache = useCallback(async () => {
    try {
      const favouriteIds = await cache.getFavouriteMatchIds();
      favouriteMatchIdsRef.current = new Set(favouriteIds);
    } catch (error) {
      console.error('Failed to load favourites from cache:', error);
    }
  }, [cache]);

  const toggleFavourite = useCallback(
    (matchId: number, label?: string) => {
      const { t } = getTranslator();
      const title = label?.trim() || `Match #${matchId}`;
      if (favouriteMatchIdsRef.current.has(matchId)) {
        favouriteMatchIdsRef.current.delete(matchId);
        toastBus.show({ title, detail: t('toast.removedFav') });
      } else {
        favouriteMatchIdsRef.current.add(matchId);
        toastBus.show({ title, detail: t('toast.addedFav') });
      }
      saveFavouriteIdsToCache();
      setFavouritesVersion(prev => prev + 1);
    },
    [saveFavouriteIdsToCache],
  );

  const isFavourite = useCallback((matchId: number): boolean => {
    return favouriteMatchIdsRef.current.has(matchId);
  }, []);

  const getFavouriteMatches = useCallback(
    (matchesByDate: MatchesByDate): IFixtureData[] => {
      const matches: IFixtureData[] = [];

      favouriteMatchIdsRef.current.forEach(matchId => {
        // Ищем матч по всем датам
        for (const date in matchesByDate) {
          const dateData = matchesByDate[date];
          const match = dateData.matches.get(matchId);
          if (match) {
            matches.push(match);
            break;
          }
        }
      });

      return matches;
    },
    [],
  );

  return {
    favouritesVersion,
    toggleFavourite,
    isFavourite,
    getFavouriteMatches,
    loadFavouriteIdsFromCache,
  };
};

export const MatchesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const slRef = useRef<boolean>(false);

  // ✅ Храним матчи по дням в ref
  const matchesByDateRef = useRef<MatchesByDate>({});
  const liveUpdateIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastLiveUpdateAtRef = useRef(0);
  const lastResumeRefreshAtRef = useRef(0);
  const liveUpdateInFlightRef = useRef(false);
  const liveUpdateStartedAtRef = useRef(0);
  const liveUpdateTokenRef = useRef<object | null>(null);

  const {
    favouritesVersion,
    toggleFavourite,
    isFavourite,
    getFavouriteMatches: getFavouriteMatchesFromHook,
    loadFavouriteIdsFromCache,
  } = useFavourites();

  const [isInitialLoadComplete, setIsInitialLoadComplete] = useState(false);
  const [version, setVersion] = useState(0);
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isWaitingForConnection, setWaitingForConnection] = useState(true);
  const [error, setError] = useState<ContextError>(null);
  const alertShownRef = useRef(false);

  const footballApi = FootballApiService.getInstance();

  const clearError = useCallback(() => setError(null), []);

  // ✅ Функция обновления матчей для конкретной даты
  const updateMatchesRefWithMatchesForDate = useCallback(
    (date: string, matches: IFixtureData[]) => {
      if (!matchesByDateRef.current[date]) {
        matchesByDateRef.current[date] = {
          matches: new Map(),
        };
      }

      const dateData = matchesByDateRef.current[date];

      // Очищаем старые матчи этой даты
      dateData.matches.clear();

      // Добавляем новые матчи
      matches.forEach(match => {
        dateData.matches.set(match.fixture.id, {
          ...match,
          localDate: date,
        });
      });
    },
    [],
  );

  // ✅ Функция обновления live матчей
  const updateMatchesRefWithLiveMatches = useCallback(
    (fixturesByDate: Record<string, IFixtureData[]>) => {
      Object.entries(fixturesByDate).forEach(([date, matches]) => {
        updateMatchesRefWithMatchesForDate(date, matches);
      });

      setVersion(prev => prev + 1);
    },
    [updateMatchesRefWithMatchesForDate],
  );

  // ✅ Функция для получения матчей по дате
  const getMatchesByDate = (date: string): IFixtureData[] => {
    const dateData = matchesByDateRef.current[date];
    if (!dateData) return [];
    return Array.from(dateData.matches.values());
  };

  // ✅ Функция для получения матчей по дате
  const getWeeklyReportMatches = (): IFixtureData[] => {
    const availableDates = getAvailableDates(dateService.getToday()).slice(
      0,
      TOTAL_ITEMS,
    );

    const result = availableDates.flatMap(d => {
      const dateData = matchesByDateRef.current[d];
      if (dateData?.matches) {
        const matches = Array.from(dateData.matches.values());
        return matches;
      }
      return [];
    });

    return result;
  };

  const loadWeeklyReportData = useCallback(async (): Promise<{
    success: boolean;
  }> => {
    const allAvailableDates = getAvailableDates(
      dateService.getToday(),
      TOTAL_ITEMS,
    ).slice(0, TOTAL_ITEMS);

    // Фильтруем даты, для которых еще нет загруженных матчей
    const availableDates = allAvailableDates.filter(date => {
      // Безопасно получаем данные по дате
      const dateData = matchesByDateRef.current[date];

      // Если данных нет вообще - дата подходит для загрузки
      if (!dateData) {

        return true;
      }

      // Если есть данные, но нет matches
      if (!dateData.matches) {
        return true;
      }

      // Проверяем количество матчей
      const hasMatches = dateData.matches.size > 0;

      // Возвращаем true если матчей нет (нужно загрузить)
      return !hasMatches;
    });

    if (!availableDates.length) {
      return { success: true };
    }

    setIsAppLoading(true);
    try {
      const result = await footballApi.getFixturesByDates(
        availableDates,
        20000,
      );
      setError(null);

      Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
        updateMatchesRefWithMatchesForDate(date, matches);
      });

      return { success: true };
    } catch (error) {
      if (isRequestCanceled(error)) return { success: false };
      setError(userFacingError(MatchesErrorType.WEEKLY_REPORT, ErrorSource.WEEKLY_REPORT, error));
      return { success: false };
    } finally {
      setIsAppLoading(false);
    }
  }, [footballApi, updateMatchesRefWithMatchesForDate]);

  const getLiveMatches = (): IFixtureData[] => {
    const datesToCheck = [dateService.getToday(), dateService.getYesterday()];

    return datesToCheck.flatMap(date => {
      const dateData = matchesByDateRef.current[date];
      if (!dateData) return [];

      return Array.from(dateData.matches.values()).filter(match =>
        LIVE_STATUS_SET.has(match.fixture.status.short),
      );
    });
  };

  const getSingleMatch = (fixtureId: number): IFixtureData | undefined => {
    return [dateService.getToday(), dateService.getYesterday()]
      .map(date => matchesByDateRef.current[date]?.matches.get(fixtureId))
      .find(Boolean);
  };

  // ✅ Функция для получения избранных матчей
  const getFavouriteMatches = (): IFixtureData[] => {
    return getFavouriteMatchesFromHook(matchesByDateRef.current);
  };

  // ✅ Функция для получения матчей лиги
  const getLeagueMatchesLive = (leagueId: number): IFixtureData[] => {
    const matches: IFixtureData[] = [];

    const dates = [dateService.getToday(), dateService.getYesterday()];

    for (const date of dates) {
      const dateData = matchesByDateRef.current[date];
      if (dateData) {
        dateData.matches.forEach(match => {
          if (
            match.league.id === leagueId &&
            LIVE_STATUS_SET.has(match.fixture.status.short)
          ) {
            matches.push(match);
          }
        });
      }
    }

    return matches;
  };

  const getLeagueMatches = (
    leagueId: number,
    selectedDate: string,
  ): IFixtureData[] => {
    const matches: IFixtureData[] = [];

    const dateData = matchesByDateRef.current[selectedDate];
    if (dateData) {
      dateData.matches.forEach(match => {
        if (match.league.id === leagueId) {
          matches.push(match);
        }
      });
    }
    return matches;
  };

  const updateLiveData = useCallback(async () => {
    // Hidden page sends nothing. The timer itself stays alive (ensureLiveUpdates)
    // and only skips ticks here: tearing it down relied on a "visible" event that
    // iOS often never delivers when restoring a standalone PWA, and the app then
    // stayed silent forever.
    if (document.visibilityState === 'hidden') return false;

    // One poll at a time: overlapping timers/resume events should not pile up.
    // A request stuck longer than the hard deadline is dropped (its bookkeeping
    // is cleared) so a fresh attempt can go out instead of hanging forever.
    const now = Date.now();
    const stale = now - liveUpdateStartedAtRef.current > 15000;
    if (liveUpdateInFlightRef.current && !stale) return false;
    if (liveUpdateInFlightRef.current) {
      // Drop only the stuck live poll: cancelAllRequests() would also abort
      // match details / date loads the user is waiting for.
      footballApi.cancelFixturesByDates();
    }

    lastLiveUpdateAtRef.current = now;
    const token = {};
    liveUpdateTokenRef.current = token;
    liveUpdateInFlightRef.current = true;
    liveUpdateStartedAtRef.current = now;

    try {
      // ✅ Live-обновления только для сегодня и вчера
      const yesterday = dateService.getYesterday();
      const today = dateService.getToday();
      const result = await footballApi.getFixturesByDates(
        [yesterday, today],
        7000,
      );

      if (result === undefined) {
        return false;
      }

      setError(null);
      updateMatchesRefWithLiveMatches(result.fixturesByDate);

      return true;
    } catch (error) {
      if (isRequestCanceled(error)) return false;
      setError(userFacingError(MatchesErrorType.LIVE_UPDATE, ErrorSource.LIVE_UPDATE, error));
      return false;
    } finally {
      // A newer attempt may have replaced this one; only the owner clears it.
      if (liveUpdateTokenRef.current === token) {
        liveUpdateTokenRef.current = null;
        liveUpdateInFlightRef.current = false;
      }
    }
  }, [footballApi, updateMatchesRefWithLiveMatches]);

  const refreshLiveMatches = useCallback(async () => {
    try {
      await updateLiveData();
    } catch (error) {
      console.error('Failed to refresh live matches:', error);
    }
  }, [updateLiveData]);

  // Idempotent: exactly one live-update timer per mounted provider. It is never
  // torn down on hide — a lost timer used to mean a permanently silent app.
  const ensureLiveUpdates = useCallback(() => {
    if (liveUpdateIntervalRef.current) return;

    liveUpdateIntervalRef.current = setInterval(() => {
      void updateLiveData();
    }, LIVE_UPDATE_INTERVAL_MS);
  }, [updateLiveData]);

  const refreshDataOnResume = useCallback(async () => {
    if (document.visibilityState === 'hidden') return;

    const now = Date.now();
    if (now - lastResumeRefreshAtRef.current < 2000) return;
    lastResumeRefreshAtRef.current = now;

    // Restore the timer first: even if the refresh below hangs, the app keeps
    // polling instead of staying silent forever.
    ensureLiveUpdates();

    try {
      await updateLiveData();
    } catch (error) {
      console.error('Failed to refresh data on resume:', error);
    }
  }, [ensureLiveUpdates, updateLiveData]);

  const handleVisibilityChange = useCallback(() => {
    // Hiding the page needs no action: ticks are skipped in updateLiveData while
    // it is hidden and the timer survives the background. Do not abort in-flight
    // requests here — iOS can suspend the page before the abort is delivered,
    // leaving promises pending forever.
    if (document.visibilityState === 'hidden') return;

    // Refresh on every visible transition; iOS sometimes skips
    // visibilitychange when restoring a standalone PWA, so a watchdog below
    // covers that case too.
    refreshDataOnResume();
  }, [refreshDataOnResume]);

  useEffect(() => {
    if (!isInitialLoadComplete) return;

    document.addEventListener('visibilitychange', handleVisibilityChange);
    // Free extra wake-ups: a restored PWA may deliver only some of these.
    window.addEventListener('pageshow', refreshDataOnResume);
    window.addEventListener('focus', refreshDataOnResume);
    window.addEventListener('online', refreshDataOnResume);

    // Watchdog: the page is visible, so polling must be running. Restores a lost
    // timer and kicks a refresh when the last poll is too old (frozen JS, missed
    // lifecycle event, dead radio). Sends nothing while polling is healthy.
    const watchdogId = setInterval(() => {
      if (document.visibilityState !== 'visible') return;

      if (!liveUpdateIntervalRef.current) {
        ensureLiveUpdates();
        void updateLiveData();
        return;
      }

      if (Date.now() - lastLiveUpdateAtRef.current > WATCHDOG_STALE_MS) {
        refreshDataOnResume();
      }
    }, WATCHDOG_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', refreshDataOnResume);
      window.removeEventListener('focus', refreshDataOnResume);
      window.removeEventListener('online', refreshDataOnResume);
      clearInterval(watchdogId);
    };
  }, [
    isInitialLoadComplete,
    handleVisibilityChange,
    refreshDataOnResume,
    ensureLiveUpdates,
    updateLiveData,
  ]);

  useEffect(
    () => () => {
      if (liveUpdateIntervalRef.current) {
        clearInterval(liveUpdateIntervalRef.current);
        liveUpdateIntervalRef.current = null;
      }
    },
    [],
  );

  // iOS can freeze the page in the middle of a request when the app is swiped
  // away. The request then stays pending inside the shared network process and
  // keeps its connection-pool slot busy, which is what makes later launches run
  // into a dead pool. Cancel everything on pagehide (the only event iOS reliably
  // delivers on close) so the streams are released instead of left hanging.
  useEffect(() => {
    const dropAllRequests = () => {
      if (liveUpdateIntervalRef.current) {
        clearInterval(liveUpdateIntervalRef.current);
        liveUpdateIntervalRef.current = null;
      }

      footballApi.cancelAllRequests();
    };

    window.addEventListener('pagehide', dropAllRequests);

    return () => window.removeEventListener('pagehide', dropAllRequests);
  }, [footballApi]);

  const startLiveUpdates = useCallback(async () => {
    setIsAppLoading(true);
    try {
      ensureLiveUpdates();
      setError(null);
    } catch (error) {
      setError(userFacingError(MatchesErrorType.LIVE_UPDATE, ErrorSource.LIVE_UPDATE, error));
    } finally {
      setIsAppLoading(false);
    }
  }, [ensureLiveUpdates]);

  const loadMatchDetails = useCallback(
    async (fixtureId: number): Promise<LoadMatchDetailsResult> => {
      const cache = UnifiedMatchesCache.getInstance();

      try {

        // 2. Загружаем с API
        const result = await footballApi.getEnrichedFixture(fixtureId, 5000);

        // undefined означает отмену запроса
        if (result === undefined) {
          return {
            success: false,
          };
        }

        // null означает отсутствие обогащенных данных
        if (result === null) {

          if (!alertShownRef.current) {
            alertShownRef.current = true;

            window.alert(getTranslator().t('matchDetails.detailsUnavailable'));
            alertShownRef.current = false;
          }

          return {
            success: false,
          };
        }

        // 3. Успешно загружены обогащенные данные

        // Сохраняем в кэш
        cache.setMatchDetailsScreenCacheSync(fixtureId, result);

        return {
          success: true,
          details: result,
          isFromCache: false,
        };
      } catch (error) {
        console.error(
          `❌ Failed to load enriched fixture ${fixtureId}:`,
          error,
        );

        setError(userFacingError(MatchesErrorType.MATCH_DETAILS, ErrorSource.MATCH_DETAILS, error));

        return {
          success: false,
        };
      }
    },
    [footballApi],
  );

  const waitForConnection = useCallback(async () => {
    setWaitingForConnection(true);

    try {
      let retries = 30;
      let hasInternet = navigator.onLine;

      while (!hasInternet && retries--) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        hasInternet = navigator.onLine;
      }
    } finally {
      setWaitingForConnection(false);
    }
  }, []);

  // /health with short retries: a single blip at launch (iOS resumed the PWA
  // before the radio was ready) must not leave the app without polling.
  const waitForServer = useCallback(async () => {
    for (let attempt = 1; attempt <= BOOT_HEALTH_ATTEMPTS; attempt++) {
      try {
        await footballApi.isServerAvailable();
        return;
      } catch (error) {
        if (attempt === BOOT_HEALTH_ATTEMPTS) throw error;
        await new Promise(resolve => setTimeout(resolve, attempt * 1000));
      }
    }
  }, [footballApi]);

  const loadInitialData = useCallback(async () => {
    // Same moment as RN SplashScreen.hide() — after a short beat, before data fetch.
    await new Promise(resolve => setTimeout(resolve, 500));
    hideSplash();

    try {
      await waitForConnection();
      setIsAppLoading(true);

      try {
        await waitForServer();
      } catch (error) {
        if (isRequestCanceled(error)) return;
        setError(
          userFacingError(MatchesErrorType.INITIAL_LOAD, ErrorSource.HEALTHCHECK, error),
        );
        return;
      }

      try {
        const dates = getAvailableDates(dateService.getToday(), 1);
        const result = await footballApi.getFixturesByDates(dates);

        if (!result) {
          setError(
            userFacingError(
              MatchesErrorType.INITIAL_LOAD,
              ErrorSource.FIXTURES,
              undefined,
              'Empty response from loadInitialData',
            ),
          );
          return;
        }

        slRef.current = result.sl;

        await loadFavouriteIdsFromCache();
        matchesByDateRef.current = {};

        Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
          updateMatchesRefWithMatchesForDate(date, matches);
        });

          setIsInitialLoadComplete(true);
        startLiveUpdates();
        setError(null);
        setVersion(prev => prev + 1);
      } catch (error) {
        if (isRequestCanceled(error)) return;
        setError(
          userFacingError(MatchesErrorType.INITIAL_LOAD, ErrorSource.FIXTURES, error),
        );
      }
    } catch (error) {
      if (isRequestCanceled(error)) return;
      setError(userFacingError(MatchesErrorType.INITIAL_LOAD, ErrorSource.BOOT, error));
    } finally {
      setIsAppLoading(false);
    }
  }, [
    footballApi,
    loadFavouriteIdsFromCache,
    startLiveUpdates,
    updateMatchesRefWithMatchesForDate,
    waitForConnection,
    waitForServer,
  ]);

  const loadMatchesForDate = useCallback(
    async (date: string): Promise<{ success: boolean }> => {
      // ✅ Проверяем, загружена ли уже дата
      if (matchesByDateRef.current[date]?.matches.size > 0) {
        return { success: true };
      }

      setIsAppLoading(true);
      try {
        const result = await footballApi.getFixturesByDates([date]);

        // slRef.current = result.sl;

        if (result === undefined) {
          setError(
            userFacingError(
              MatchesErrorType.RELOAD_DATE,
              ErrorSource.FIXTURES,
              undefined,
              'Empty response for date',
            ),
          );
          return { success: false };
        }

        setError(null);
        const matches = result.fixturesByDate[date] || [];
        updateMatchesRefWithMatchesForDate(date, matches);

        setVersion(prev => prev + 1);
        return { success: true };
      } catch (error) {
        if (isRequestCanceled(error)) return { success: false };
        setError(
          userFacingError(MatchesErrorType.RELOAD_DATE, ErrorSource.FIXTURES, error),
        );
        return { success: false };
      } finally {
        setIsAppLoading(false);
      }
    },
    [footballApi, updateMatchesRefWithMatchesForDate],
  );

  const reloadMatchesOnAppStart = useCallback(async () => {
    setIsAppLoading(true);
    try {
      try {
        await waitForServer();
      } catch (error) {
        if (isRequestCanceled(error)) return;
        setError(
          userFacingError(MatchesErrorType.RELOAD_ALL, ErrorSource.HEALTHCHECK, error),
        );
        return;
      }

      try {
        const dates = getAvailableDates(dateService.getToday(), 1);
        const result = await footballApi.getFixturesByDates(dates);

        if (!result) {
          setError(
            userFacingError(
              MatchesErrorType.RELOAD_ALL,
              ErrorSource.FIXTURES,
              undefined,
              'Empty response on reload',
            ),
          );
          return;
        }

        slRef.current = result.sl;
        setError(null);
        // ✅ Очищаем и загружаем заново
        matchesByDateRef.current = {};

        Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
          updateMatchesRefWithMatchesForDate(date, matches);
        });

          setIsInitialLoadComplete(true);
        startLiveUpdates();
        setVersion(prev => prev + 1);
      } catch (error) {
        if (isRequestCanceled(error)) return;
        setError(
          userFacingError(MatchesErrorType.RELOAD_ALL, ErrorSource.FIXTURES, error),
        );
      }
    } finally {
      setIsAppLoading(false);
    }
  }, [footballApi, updateMatchesRefWithMatchesForDate, startLiveUpdates, waitForServer]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Self-healing boot: a failed start (no radio at launch, resume before Wi-Fi
  // came up) used to leave the app with no polling at all until a manual
  // "Try again". Keep retrying on its own; the error object changes per failure,
  // so each attempt schedules the next one.
  useEffect(() => {
    if (isInitialLoadComplete || !error) return;

    const retryId = setTimeout(() => {
      void reloadMatchesOnAppStart();
    }, BOOT_RETRY_MS);

    return () => clearTimeout(retryId);
  }, [isInitialLoadComplete, error, reloadMatchesOnAppStart]);

  // Boot / load errors are shown inline (EmptyState + Try again) — no window.confirm/alert.

  useEffect(() => {
    setVersion(prev => prev + 1);
  }, [favouritesVersion]);

  const value: MatchesContextType = {
    sl: slRef.current,
    loadWeeklyReportData,
    getSingleMatch,
    getWeeklyReportMatches,
    getMatchesByDate,
    getLiveMatches,
    getFavouriteMatches,
    getLeagueMatchesLive,
    getLeagueMatches,
    startLiveUpdates,
    toggleFavourite,
    isFavourite,
    reloadMatchesOnAppStart,
    loadMatchesForDate,
    refreshLiveMatches,
    loadMatchDetails,
    isInitialLoadComplete,
    isAppLoading,
    isWaitingForConnection,
    version,
    error,
    clearError,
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
