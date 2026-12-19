import { useCallback, useRef } from 'react';
import { getAvailableDates } from '../../hooks/use-date-management';
import { dateService } from '../../services/date-service';
import { UnifiedMatchesCache } from '../../services/unified-cache';
import type { IFixtureData } from '../../types';
import { TOTAL_ITEMS } from '../../shared/constants';
import { LIVE_STATUS_SET, SESSION_DATES_LIMIT } from './constants';
import type { MatchesByDate } from './types';

interface UseMatchesStorageParams {
  /** Перерисовать подписчиков (инкремент `version` контекста). */
  bumpVersion: () => void;
}

/**
 * Хранилище матчей по дням + снапшот сессии.
 *
 * `matchesByDateRef` — единственный источник данных для списка и экрана матча:
 * его наполняют бут-запрос, загрузка даты, отчёт точности и live-поллинг.
 * Снапшот последних дат кладём в sessionStorage: F5 показывает их без запроса,
 * новый запуск PWA начинает с пустого (сессия новая).
 */
export const useMatchesStorage = ({ bumpVersion }: UseMatchesStorageParams) => {
  const matchesByDateRef = useRef<MatchesByDate>({});

  /** Последние открытые даты — ими ограничиваем снапшот (квота sessionStorage). */
  const recentDatesRef = useRef<string[]>([]);

  const updateMatchesRefWithMatchesForDate = useCallback(
    (date: string, matches: IFixtureData[]) => {
      if (!matchesByDateRef.current[date]) {
        matchesByDateRef.current[date] = { matches: new Map() };
      }

      const dateData = matchesByDateRef.current[date];
      dateData.matches.clear();

      matches.forEach(match => {
        dateData.matches.set(match.fixture.id, { ...match, localDate: date });
      });
    },
    [],
  );

  const updateMatchesRefWithLiveMatches = useCallback(
    (fixturesByDate: Record<string, IFixtureData[]>) => {
      Object.entries(fixturesByDate).forEach(([date, matches]) => {
        updateMatchesRefWithMatchesForDate(date, matches);
      });

      bumpVersion();
    },
    [bumpVersion, updateMatchesRefWithMatchesForDate],
  );

  const getMatchesByDate = useCallback((date: string): IFixtureData[] => {
    const dateData = matchesByDateRef.current[date];
    return dateData ? Array.from(dateData.matches.values()) : [];
  }, []);

  /** Матчи за 7 дней — для отчёта точности. */
  const getWeeklyReportMatches = useCallback((): IFixtureData[] => {
    const dates = getAvailableDates(dateService.getToday()).slice(
      0,
      TOTAL_ITEMS,
    );

    return dates.flatMap(date => {
      const dateData = matchesByDateRef.current[date];
      return dateData ? Array.from(dateData.matches.values()) : [];
    });
  }, []);

  /** Идущие сейчас матчи (сегодня/вчера) — для LIVE-режима. */
  const getLiveMatches = useCallback((): IFixtureData[] => {
    const dates = [dateService.getToday(), dateService.getYesterday()];

    return dates.flatMap(date => {
      const dateData = matchesByDateRef.current[date];
      if (!dateData) return [];

      return Array.from(dateData.matches.values()).filter(match =>
        LIVE_STATUS_SET.has(match.fixture.status.short),
      );
    });
  }, []);

  /** Матч по id — только сегодня/вчера (там счёт меняется). */
  const getSingleMatch = useCallback(
    (fixtureId: number): IFixtureData | undefined =>
      [dateService.getToday(), dateService.getYesterday()]
        .map(date => matchesByDateRef.current[date]?.matches.get(fixtureId))
        .find(Boolean),
    [],
  );

  const rememberDates = useCallback((dates: string[]) => {
    const next = [
      ...dates,
      ...recentDatesRef.current.filter(d => !dates.includes(d)),
    ];
    recentDatesRef.current = next.slice(0, SESSION_DATES_LIMIT);
  }, []);

  /** Снапшот загруженных дат в sessionStorage (переживает F5 в этой сессии). */
  const persistSessionMatches = useCallback(() => {
    const dates = recentDatesRef.current.length
      ? recentDatesRef.current
      : Object.keys(matchesByDateRef.current);

    const snapshot: Record<string, IFixtureData[]> = {};
    dates.forEach(date => {
      const data = matchesByDateRef.current[date];
      if (data?.matches.size) {
        snapshot[date] = Array.from(data.matches.values());
      }
    });

    UnifiedMatchesCache.getInstance().setSessionMatches(snapshot);
  }, []);

  return {
    matchesByDateRef,
    updateMatchesRefWithMatchesForDate,
    updateMatchesRefWithLiveMatches,
    getMatchesByDate,
    getWeeklyReportMatches,
    getLiveMatches,
    getSingleMatch,
    rememberDates,
    persistSessionMatches,
  };
};
