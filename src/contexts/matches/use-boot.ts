import { useCallback, useEffect, useRef } from 'react';
import { getAvailableDates } from '../../hooks/use-date-management';
import { dateService } from '../../services/date-service';
import { FootballApiService } from '../../services/football-api-service';
import { UnifiedMatchesCache } from '../../services/unified-cache';
import type { IFixtureData } from '../../types';
import { usePremium } from '../../stores/premium';
import { waitForMinLoading } from '../../utils/time-utils';
import { BOOT_RETRY_MS } from './constants';
import {
  ErrorSource,
  MatchesErrorType,
  isRequestCanceled,
  userFacingError,
} from './errors';
import type { ContextError } from './errors';
import type { MatchesByDate } from './types';

interface UseBootParams {
  api: FootballApiService;
  matchesByDateRef: React.RefObject<MatchesByDate>;
  updateMatchesRefWithMatchesForDate: (
    date: string,
    matches: IFixtureData[],
  ) => void;
  rememberDates: (dates: string[]) => void;
  persistSessionMatches: () => void;
  loadFavouriteIdsFromCache: () => Promise<void>;
  startLiveUpdates: () => void;

  isInitialLoadComplete: boolean;
  setIsInitialLoadComplete: (complete: boolean) => void;
  error: ContextError;
  setError: (error: ContextError) => void;
  setAppLoading: (loading: boolean) => void;
  setWaitingForConnection: (waiting: boolean) => void;
  bumpVersion: () => void;
  slRef: React.RefObject<boolean>;
}

/**
 * Старт приложения и загрузки по датам:
 *  - `waitForConnection` — ждём сеть, но «ожидание» включаем только если её
 *    правда нет (иначе первый кадр мигал ожиданием);
 *  - `loadInitialData` — гидратация снапшота сессии (F5) + бут-запрос «сегодня±1»;
 *  - `loadMatchesForDate` — ленивая загрузка выбранного дня;
 *  - `reloadMatchesOnAppStart` — полная перезагрузка (кнопка «Повторить»).
 * Плюс автоповторы: по событию `online` и раз в BOOT_RETRY_MS, пока показан
 * экран ошибки (тихо, без спиннера).
 */
export const useBoot = ({
  api,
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
  setAppLoading,
  setWaitingForConnection,
  bumpVersion,
  slRef,
}: UseBootParams) => {
  const bootStartedRef = useRef(false);

  const waitForConnection = useCallback(async () => {
    let retries = 30;
    let hasInternet = navigator.onLine;

    if (!hasInternet) setWaitingForConnection(true);

    try {
      while (!hasInternet && retries--) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        hasInternet = navigator.onLine;
      }
    } finally {
      setWaitingForConnection(false);
    }
  }, [setWaitingForConnection]);

  const loadInitialData = useCallback(async () => {
    // F5 в той же сессии: показываем снапшот сразу, без запроса за даты.
    // Новый запуск PWA = пустой sessionStorage → обычная загрузка.
    const sessionMatches = UnifiedMatchesCache.getInstance().getSessionMatches();
    const hydrated = !!sessionMatches;

    if (sessionMatches) {
      matchesByDateRef.current = {};
      Object.entries(sessionMatches).forEach(([date, matches]) => {
        updateMatchesRefWithMatchesForDate(date, matches);
      });
      rememberDates(Object.keys(sessionMatches));
      setIsInitialLoadComplete(true);
      startLiveUpdates();
      bumpVersion();
    }

    try {
      await waitForConnection();

      // Первый сетевой запрос — статус. Он же проверяет, что сервер и
      // интернет доступны, и успевает выставить subscription-cookie до фикстур.
      const statusOk = await usePremium.getState().refreshStatus();
      if (!statusOk) {
        if (!hydrated) {
          setError(
            userFacingError(
              MatchesErrorType.INITIAL_LOAD,
              ErrorSource.BOOT,
              undefined,
              'Status request failed',
            ),
          );
        }
        return;
      }

      if (!hydrated) setAppLoading(true);
      const startedAt = performance.now();

      // Отдельный /health не нужен: если by-dates ответил — сервер жив.
      try {
        const result = await api.getFixturesByDates(
          getAvailableDates(dateService.getToday(), 1),
        );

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

        // Данные применяем только после минимального времени показа спиннера.
        // Если показываем снапшот — спиннера нет, ждать нечего.
        if (!hydrated) await waitForMinLoading(startedAt);

        slRef.current = result.sl;

        await loadFavouriteIdsFromCache();
        // При гидратации из снапшота не выкидываем остальные загруженные даты —
        // бут обновляет только «сегодня±1», а открытая пользователем дата
        // должна остаться в памяти (и в снапшоте).
        if (!hydrated) matchesByDateRef.current = {};

        Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
          updateMatchesRefWithMatchesForDate(date, matches);
        });
        rememberDates(Object.keys(result.fixturesByDate));

        setIsInitialLoadComplete(true);
        startLiveUpdates();
        setError(null);
        persistSessionMatches();
        bumpVersion();
      } catch (error) {
        if (isRequestCanceled(error)) return;
        setError(
          userFacingError(
            MatchesErrorType.INITIAL_LOAD,
            ErrorSource.FIXTURES,
            error,
          ),
        );
      }
    } catch (error) {
      if (isRequestCanceled(error)) return;
      setError(
        userFacingError(MatchesErrorType.INITIAL_LOAD, ErrorSource.BOOT, error),
      );
    } finally {
      setAppLoading(false);
    }
  }, [
    api,
    bumpVersion,
    loadFavouriteIdsFromCache,
    matchesByDateRef,
    persistSessionMatches,
    rememberDates,
    setAppLoading,
    setError,
    setIsInitialLoadComplete,
    setWaitingForConnection,
    slRef,
    startLiveUpdates,
    updateMatchesRefWithMatchesForDate,
    waitForConnection,
  ]);

  const loadMatchesForDate = useCallback(
    async (date: string): Promise<{ success: boolean }> => {
      // Дата уже загружена — запрос не нужен.
      if (matchesByDateRef.current?.[date]?.matches.size) {
        return { success: true };
      }

      setAppLoading(true);
      const startedAt = performance.now();

      try {
        const result = await api.getFixturesByDates([date]);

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

        await waitForMinLoading(startedAt);
        setError(null);

        updateMatchesRefWithMatchesForDate(
          date,
          result.fixturesByDate[date] || [],
        );
        rememberDates([date]);
        persistSessionMatches();
        bumpVersion();

        return { success: true };
      } catch (error) {
        if (isRequestCanceled(error)) return { success: false };
        setError(
          userFacingError(
            MatchesErrorType.RELOAD_DATE,
            ErrorSource.FIXTURES,
            error,
          ),
        );
        return { success: false };
      } finally {
        setAppLoading(false);
      }
    },
    [
      api,
      bumpVersion,
      matchesByDateRef,
      persistSessionMatches,
      rememberDates,
      setAppLoading,
      setError,
      updateMatchesRefWithMatchesForDate,
    ],
  );

  /**
   * Принудительно перечитывает уже загруженные даты (без спиннера и без
   * кэша браузера). Нужно после оплаты/триала: сервер отдаёт платные поля
   * только при наличии subscription-cookie, а до неё клиент видел гостевые.
   */
  const refreshLoadedMatches = useCallback(async (): Promise<void> => {
    const dates = Object.keys(matchesByDateRef.current ?? {}).filter(
      date => matchesByDateRef.current?.[date]?.matches.size,
    );
    if (!dates.length) return;

    try {
      const result = await api.getFixturesByDates(dates, undefined, {
        force: true,
      });
      if (!result) return;

      slRef.current = result.sl;
      Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
        updateMatchesRefWithMatchesForDate(date, matches);
      });
      rememberDates(Object.keys(result.fixturesByDate));
      persistSessionMatches();
      bumpVersion();
    } catch (error) {
      if (!isRequestCanceled(error)) {
        console.error('Failed to refresh fixtures after purchase:', error);
      }
    }
  }, [
    api,
    bumpVersion,
    matchesByDateRef,
    persistSessionMatches,
    rememberDates,
    slRef,
    updateMatchesRefWithMatchesForDate,
  ]);

  const reloadMatchesOnAppStart = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!options?.silent) setAppLoading(true);
      const startedAt = performance.now();

      try {
        const statusOk = await usePremium.getState().refreshStatus();
        if (!statusOk) {
          setError(
            userFacingError(
              MatchesErrorType.RELOAD_ALL,
              ErrorSource.BOOT,
              undefined,
              'Status request failed',
            ),
          );
          return;
        }

        const result = await api.getFixturesByDates(
          getAvailableDates(dateService.getToday(), 1),
        );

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

        if (!options?.silent) await waitForMinLoading(startedAt);

        slRef.current = result.sl;
        setError(null);
        matchesByDateRef.current = {};

        Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
          updateMatchesRefWithMatchesForDate(date, matches);
        });
        rememberDates(Object.keys(result.fixturesByDate));

        setIsInitialLoadComplete(true);
        startLiveUpdates();
        persistSessionMatches();
        bumpVersion();
      } catch (error) {
        if (isRequestCanceled(error)) return;
        setError(
          userFacingError(MatchesErrorType.RELOAD_ALL, ErrorSource.FIXTURES, error),
        );
      } finally {
        if (!options?.silent) setAppLoading(false);
      }
    },
    [
      api,
      bumpVersion,
      matchesByDateRef,
      persistSessionMatches,
      rememberDates,
      setAppLoading,
      setError,
      setIsInitialLoadComplete,
      slRef,
      startLiveUpdates,
      updateMatchesRefWithMatchesForDate,
    ],
  );

  // Бут один раз за документ.
  useEffect(() => {
    if (bootStartedRef.current) return;
    bootStartedRef.current = true;
    void loadInitialData();
  }, [loadInitialData]);

  // Сеть вернулась — сразу пробуем загрузиться, не ждём таймер ретрая.
  useEffect(() => {
    const retry = () => {
      if (!isInitialLoadComplete && error) {
        void reloadMatchesOnAppStart({ silent: true });
      }
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [isInitialLoadComplete, error, reloadMatchesOnAppStart]);

  // Автоповтор: пользователю не нужно жать «Повторить». Пока показан экран
  // ошибки, раз в BOOT_RETRY_MS пробуем снова — тихо, без спиннера.
  // Каждая неудача даёт новый объект error, поэтому таймер ставится заново.
  useEffect(() => {
    if (isInitialLoadComplete || !error) return;

    const retryId = setTimeout(() => {
      void reloadMatchesOnAppStart({ silent: true });
    }, BOOT_RETRY_MS);

    return () => clearTimeout(retryId);
  }, [isInitialLoadComplete, error, reloadMatchesOnAppStart]);

  return {
    loadInitialData,
    loadMatchesForDate,
    refreshLoadedMatches,
    reloadMatchesOnAppStart,
  };
};
