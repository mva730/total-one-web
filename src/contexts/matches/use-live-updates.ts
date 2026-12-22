import { useCallback, useEffect, useRef } from 'react';
import { dateService } from '../../services/date-service';
import { usePremium } from '../../stores/premium';
import {
  FootballApiService,
  REQUEST_TIMEOUT_MS,
} from '../../services/football-api-service';
import type { IFixtureData } from '../../types';
import {
  LIVE_UPDATE_INTERVAL_MS,
  WATCHDOG_INTERVAL_MS,
  WATCHDOG_STALE_MS,
} from './constants';
import {
  ErrorSource,
  MatchesErrorType,
  isRequestCanceled,
  userFacingError,
} from './errors';
import type { ContextError } from './errors';

interface UseLiveUpdatesParams {
  api: FootballApiService;
  isInitialLoadComplete: boolean;
  updateMatchesRefWithLiveMatches: (
    fixturesByDate: Record<string, IFixtureData[]>,
  ) => void;
  /** Сохранить снапшот перед выгрузкой страницы (для F5). */
  persistSessionMatches: () => void;
  setError: (error: ContextError) => void;
  setAppLoading: (loading: boolean) => void;
}

/**
 * Live-поллинг сегодня/вчера (раз в 20 с) + самовосстановление:
 * - таймер живёт всегда после старта, тики пропускаются на скрытой странице;
 * - при возврате на вкладку — внеочередной опрос;
 * - watchdog раз в 10 с поднимает умерший таймер и «протухший» опрос;
 * - на pagehide отменяем запросы, чтобы iOS не держал мёртвые соединения.
 */
export const useLiveUpdates = ({
  api,
  isInitialLoadComplete,
  updateMatchesRefWithLiveMatches,
  persistSessionMatches,
  setError,
  setAppLoading,
}: UseLiveUpdatesParams) => {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastUpdateAtRef = useRef(0);
  /** Был ли документ реально скрыт: только тогда visible = возврат в приложение. */
  const wasHiddenRef = useRef(false);
  const lastResumeRefreshAtRef = useRef(0);
  const inFlightRef = useRef(false);
  const startedAtRef = useRef(0);
  const tokenRef = useRef<object | null>(null);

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
    const stale = now - startedAtRef.current > 15000;
    if (inFlightRef.current && !stale) return false;
    if (inFlightRef.current) {
      // Drop only the stuck live poll: cancelAllRequests() would also abort
      // match details / date loads the user is waiting for.
      api.cancelFixturesByDates();
    }

    lastUpdateAtRef.current = now;
    const token = {};
    tokenRef.current = token;
    inFlightRef.current = true;
    startedAtRef.current = now;

    try {
      // ✅ Live-обновления только для сегодня и вчера
      const result = await api.getFixturesByDates(
        [dateService.getYesterday(), dateService.getToday()],
        REQUEST_TIMEOUT_MS,
      );

      if (result === undefined) {
        return false;
      }

      setError(null);
      updateMatchesRefWithLiveMatches(result.fixturesByDate);

      return true;
    } catch (error) {
      if (isRequestCanceled(error)) return false;
      setError(
        userFacingError(
          MatchesErrorType.LIVE_UPDATE,
          ErrorSource.LIVE_UPDATE,
          error,
        ),
      );
      return false;
    } finally {
      // A newer attempt may have replaced this one; only the owner clears it.
      if (tokenRef.current === token) {
        tokenRef.current = null;
        inFlightRef.current = false;
      }
    }
  }, [api, setError, updateMatchesRefWithLiveMatches]);

  // Idempotent: exactly one live-update timer per mounted provider. It is never
  // torn down on hide — a lost timer used to mean a permanently silent app.
  const ensureLiveUpdates = useCallback(() => {
    if (intervalRef.current) return;

    intervalRef.current = setInterval(() => {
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

    // На возврате сначала проверяем статус/сеть и обновляем subscription,
    // и только потом идём за фикстурами.
    const statusOk = await usePremium.getState().refreshStatus();
    if (!statusOk) return;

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
    if (document.visibilityState === 'hidden') {
      wasHiddenRef.current = true;
      return;
    }

    // Событие visible приходит и на старте: приложение никуда не уходило,
    // поэтому внеочередной опрос не нужен. Ждём настоящий возврат.
    if (!wasHiddenRef.current) return;
    wasHiddenRef.current = false;

    refreshDataOnResume();
  }, [refreshDataOnResume]);

  useEffect(() => {
    if (!isInitialLoadComplete) return;

    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Watchdog: the page is visible, so polling must be running. Restores a lost
    // timer and kicks a refresh when the last poll is too old (frozen JS, missed
    // lifecycle event, dead radio). Sends nothing while polling is healthy.
    const watchdogId = setInterval(() => {
      if (document.visibilityState !== 'visible') return;

      if (!intervalRef.current) {
        ensureLiveUpdates();
        void updateLiveData();
        return;
      }

      // До первого живого опроса «протухания» нет: данные только что пришли
      // из бут-загрузки, второй статус и фикстуры на старте не нужны.
      if (
        lastUpdateAtRef.current > 0 &&
        Date.now() - lastUpdateAtRef.current > WATCHDOG_STALE_MS
      ) {
        refreshDataOnResume();
      }
    }, WATCHDOG_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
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
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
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
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      // Успеваем сохранить актуальные данные (включая live-счёт) для F5.
      persistSessionMatches();
      api.cancelAllRequests();
    };

    window.addEventListener('pagehide', dropAllRequests);

    return () => window.removeEventListener('pagehide', dropAllRequests);
  }, [api, persistSessionMatches]);

  const startLiveUpdates = useCallback(async () => {
    setAppLoading(true);
    try {
      ensureLiveUpdates();
      setError(null);
    } catch (error) {
      setError(
        userFacingError(
          MatchesErrorType.LIVE_UPDATE,
          ErrorSource.LIVE_UPDATE,
          error,
        ),
      );
    } finally {
      setAppLoading(false);
    }
  }, [ensureLiveUpdates, setAppLoading, setError]);

  return {
    updateLiveData,
    ensureLiveUpdates,
    refreshDataOnResume,
    startLiveUpdates,
  };
};
