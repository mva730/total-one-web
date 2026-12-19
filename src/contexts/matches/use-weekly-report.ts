import { useCallback } from 'react';
import { getAvailableDates } from '../../hooks/use-date-management';
import { dateService } from '../../services/date-service';
import {
  FootballApiService,
  REQUEST_TIMEOUT_MS,
} from '../../services/football-api-service';
import type { IFixtureData } from '../../types';
import { TOTAL_ITEMS } from '../../shared/constants';
import { waitForMinLoading } from '../../utils/time-utils';
import {
  ErrorSource,
  MatchesErrorType,
  isRequestCanceled,
  userFacingError,
} from './errors';
import type { ContextError } from './errors';
import type { MatchesByDate } from './types';

interface UseWeeklyReportParams {
  api: FootballApiService;
  matchesByDateRef: React.RefObject<MatchesByDate>;
  updateMatchesRefWithMatchesForDate: (
    date: string,
    matches: IFixtureData[],
  ) => void;
  rememberDates: (dates: string[]) => void;
  persistSessionMatches: () => void;
  setError: (error: ContextError) => void;
  setAppLoading: (loading: boolean) => void;
}

/**
 * Данные для отчёта точности: догружает те из 7 дней, которых ещё нет в памяти
 * (история лиг нужна для расчёта). Правило минимального времени спиннера —
 * то же, что у остальных загрузок.
 */
export const useWeeklyReport = ({
  api,
  matchesByDateRef,
  updateMatchesRefWithMatchesForDate,
  rememberDates,
  persistSessionMatches,
  setError,
  setAppLoading,
}: UseWeeklyReportParams) => {
  const loadWeeklyReportData = useCallback(async (): Promise<{
    success: boolean;
  }> => {
    const dates = getAvailableDates(dateService.getToday(), TOTAL_ITEMS).slice(
      0,
      TOTAL_ITEMS,
    );

    // Грузим только те даты, для которых ещё нет матчей.
    const missingDates = dates.filter(
      date => !matchesByDateRef.current?.[date]?.matches.size,
    );

    if (!missingDates.length) return { success: true };

    setAppLoading(true);
    const startedAt = performance.now();

    try {
      const result = await api.getFixturesByDates(
        missingDates,
        REQUEST_TIMEOUT_MS,
      );
      await waitForMinLoading(startedAt);
      setError(null);

      Object.entries(result.fixturesByDate).forEach(([date, matches]) => {
        updateMatchesRefWithMatchesForDate(date, matches);
      });
      rememberDates(Object.keys(result.fixturesByDate));
      persistSessionMatches();

      return { success: true };
    } catch (error) {
      if (isRequestCanceled(error)) return { success: false };
      setError(
        userFacingError(
          MatchesErrorType.WEEKLY_REPORT,
          ErrorSource.WEEKLY_REPORT,
          error,
        ),
      );
      return { success: false };
    } finally {
      setAppLoading(false);
    }
  }, [
    api,
    matchesByDateRef,
    persistSessionMatches,
    rememberDates,
    setAppLoading,
    setError,
    updateMatchesRefWithMatchesForDate,
  ]);

  return { loadWeeklyReportData };
};
