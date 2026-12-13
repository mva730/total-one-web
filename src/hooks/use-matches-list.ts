// MatchesList/MatchesList.hooks.ts
import { useMemo } from 'react';
import { getTranslator } from '../i18n';
import { useSettingsStore } from '../stores/settings-store';
import { MAIN_COUNTRIES_LEAGUES, MAIN_WORLD_LEAGUES,  } from '../shared/football-config';
import type { IFixtureData, League, SortType } from '../types';
import { groupMatchesByLeague, sortMatches } from '../utils/common';

export interface UseMatchesListParams {
  matches: IFixtureData[];
  sortType: SortType;
  timeSortOrder?: 'asc' | 'desc';
  prob1hSortOrder?: 'asc' | 'desc';
  probFtSortOrder?: 'asc' | 'desc';
  topLeagueIds: number[];
  showLiveOnly?: boolean;
}

// Тип для группы лиг
export interface LeagueGroup {
  type: 'my_leagues' | 'main_world' | 'main_countries' | 'other';
  title: string;
  leaguesWithMatches: {
    matches: IFixtureData[];
    league: League;
    country: string;
  }[];
}

// Хук для сортировки матчей
const useMatchSorting = (
  matches: IFixtureData[],
  sortType: SortType,
  timeSortOrder?: 'asc' | 'desc',
  prob1hSortOrder?: 'asc' | 'desc',
  probFtSortOrder?: 'asc' | 'desc',
  showLiveOnly: boolean = false,
) => {
  const sortOrder = useMemo(() => {
    return sortType === 'time'
      ? timeSortOrder
      : sortType === '1h_total_1'
      ? prob1hSortOrder
      : probFtSortOrder;
  }, [sortType, timeSortOrder, prob1hSortOrder, probFtSortOrder]);

  const sortedMatches = useMemo(() => {
    return sortMatches(matches, sortType, sortOrder, showLiveOnly);
  }, [matches, sortType, sortOrder, showLiveOnly]);

  return {
    sortedMatches,
    sortOrder,
  };
};

// Хук для группировки лиг по категориям
const useLeagueGrouping = (
  matches: IFixtureData[],
  sortType: SortType,
  topLeagueIds: number[],
  showLiveOnly: boolean = false,
  timeSortOrder?: 'asc' | 'desc',
  prob1hSortOrder?: 'asc' | 'desc',
  probFtSortOrder?: 'asc' | 'desc',
) => {
  const locale = useSettingsStore(s => s.locale);
  const { t } = useMemo(() => getTranslator(locale), [locale]);

  // ✅ ФИКС: ПРАВИЛЬНО ОПРЕДЕЛЯЕМ SORT ORDER
  const sortOrder = useMemo(() => {
    return sortType === 'time'
      ? timeSortOrder
      : sortType === '1h_total_1'
      ? prob1hSortOrder
      : probFtSortOrder;
  }, [sortType, timeSortOrder, prob1hSortOrder, probFtSortOrder]);

  const { leagueGroups, topLeagues, regularLeagues } = useMemo(() => {
    const groupedByLeague = groupMatchesByLeague(matches);

    // ✅ ВСЕГДА ОБРАБАТЫВАЕМ ВСЕ ЛИГИ
    const leaguesToProcess = Object.values(groupedByLeague);

    const allLeagueGroups = leaguesToProcess.map(leagueGroup => ({
      ...leagueGroup,
      matches: sortMatches(
        leagueGroup.matches,
        sortType,
        sortOrder,
        showLiveOnly,
      ),
    }));

    // ✅ СОЗДАЕМ ГРУППУ MY LEAGUES (бывшие top leagues)
    const myLeagues: LeagueGroup = {
      type: 'my_leagues',
      title: t('leagueGroups.myLeagues'),
      leaguesWithMatches: allLeagueGroups
        .filter(leagueGroup => topLeagueIds.includes(leagueGroup.league.id))
        .sort((a, b) => {
          // Сортируем по названию страны и лиги
          const countryCompare = a.league.country.localeCompare(
            b.league.country,
          );
          if (countryCompare !== 0) {
            return countryCompare;
          }
          return a.league.name.localeCompare(b.league.name);
        }),
    };

    // ✅ Создаем остальные группы лиг
    const mainWorldLeagues: LeagueGroup = {
      type: 'main_world',
      title: t('leagueGroups.mainWorld'),
      leaguesWithMatches: allLeagueGroups
        .filter(
          leagueGroup =>
            MAIN_WORLD_LEAGUES.includes(leagueGroup.league.id) &&
            !topLeagueIds.includes(leagueGroup.league.id), // ✅ Исключаем лиги из My Leagues
        )
        .sort((a, b) => {
          const aIndex = MAIN_WORLD_LEAGUES.indexOf(a.league.id);
          const bIndex = MAIN_WORLD_LEAGUES.indexOf(b.league.id);
          return aIndex - bIndex;
        }),
    };

    const mainCountriesLeagues: LeagueGroup = {
      type: 'main_countries',
      title: t('leagueGroups.mainCountries'),
      leaguesWithMatches: allLeagueGroups
        .filter(
          leagueGroup =>
            MAIN_COUNTRIES_LEAGUES.includes(leagueGroup.league.id) &&
            !MAIN_WORLD_LEAGUES.includes(leagueGroup.league.id) &&
            !topLeagueIds.includes(leagueGroup.league.id), // ✅ Исключаем лиги из My Leagues
        )
        .sort((a, b) => {
          const countryCompare = a.league.country.localeCompare(
            b.league.country,
          );
          if (countryCompare !== 0) {
            return countryCompare;
          }

          const aIndex = MAIN_COUNTRIES_LEAGUES.indexOf(a.league.id);
          const bIndex = MAIN_COUNTRIES_LEAGUES.indexOf(b.league.id);
          return aIndex - bIndex;
        }),
    };

    const otherLeagues: LeagueGroup = {
      type: 'other',
      title: t('leagueGroups.other'),
      leaguesWithMatches: allLeagueGroups
        .filter(
          leagueGroup =>
            !MAIN_WORLD_LEAGUES.includes(leagueGroup.league.id) &&
            !MAIN_COUNTRIES_LEAGUES.includes(leagueGroup.league.id) &&
            !topLeagueIds.includes(leagueGroup.league.id), // ✅ Исключаем лиги из My Leagues
        )
        .sort((a, b) => {
          const countryCompare = a.league.country.localeCompare(
            b.league.country,
          );
          if (countryCompare !== 0) {
            return countryCompare;
          }
          return a.league.name.localeCompare(b.league.name);
        }),
    };

    // ✅ СОБИРАЕМ ВСЕ ГРУППЫ ВМЕСТЕ (My Leagues идет первой)
    const allGroups = [
      myLeagues,
      mainWorldLeagues,
      mainCountriesLeagues,
      otherLeagues,
    ].filter(group => group.leaguesWithMatches.length > 0);

    // Для обратной совместимости
    const top = allLeagueGroups.filter(leagueGroup =>
      topLeagueIds.includes(leagueGroup.league.id),
    );

    const regular = allLeagueGroups.filter(
      leagueGroup => !topLeagueIds.includes(leagueGroup.league.id),
    );

    return {
      leagueGroups: allGroups,
      topLeagues: top,
      regularLeagues: regular,
    };
  }, [matches, sortType, sortOrder, showLiveOnly, topLeagueIds, t]);

  return {
    leagueGroups,
    topLeagues,
    regularLeagues,
  };
};

// Главный хук
export const useMatchesList = (props: UseMatchesListParams) => {
  const {
    matches,
    sortType,
    timeSortOrder,
    prob1hSortOrder,
    probFtSortOrder,
    topLeagueIds,
    showLiveOnly = false,
  } = props;

  // Сортировка матчей
  const { sortedMatches, sortOrder } = useMatchSorting(
    matches,
    sortType,
    timeSortOrder,
    prob1hSortOrder,
    probFtSortOrder,
    showLiveOnly,
  );

  // Группировка лиг
  const { leagueGroups, topLeagues, regularLeagues } = useLeagueGrouping(
    matches,
    sortType,
    topLeagueIds,
    showLiveOnly,
    timeSortOrder,
    prob1hSortOrder,
    probFtSortOrder,
  );

  // Сортируем матчи выбранной лиги
  const sortedLeagueMatches = useMemo(() => {
    return sortMatches(matches, sortType, sortOrder, showLiveOnly);
  }, [matches, sortType, sortOrder, showLiveOnly]);

  return {
    sortedAllMatches: sortedMatches,
    sortedLeagueMatches,
    leagueGroups,
    topLeagues,
    regularLeagues,
  };
};
