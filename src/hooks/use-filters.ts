import { useCallback, useMemo } from 'react';
import { ViewMode } from '../types';
import type { FilterState } from '../types';
import { useMatchesViewStore } from '../stores/matches-view-store';

/**
 * Фильтры живут в модульном сторе (см. matches-view-store): экран матча
 * размонтирует список, а после возврата фильтры и режим должны остаться прежними.
 */
export const useFilters = () => {
  const mode = useMatchesViewStore(s => s.mode);
  const filtersByMode = useMatchesViewStore(s => s.filtersByMode);
  const updateFilter = useMatchesViewStore(s => s.updateFilter);
  const updateFilters = useMatchesViewStore(s => s.updateFilters);
  const resetFilters = useMatchesViewStore(s => s.resetFilters);
  const setSortWithOrder = useMatchesViewStore(s => s.setSortWithOrder);
  const setMode = useMatchesViewStore(s => s.setMode);

  const filters = useMemo(() => filtersByMode[mode], [filtersByMode, mode]);

  const toggleSort = useCallback(
    (type: FilterState['sortType']) => {
      const orderKey =
        type === 'time'
          ? 'timeSortOrder'
          : type === '1h_total_1'
            ? 'prob1hSortOrder'
            : type === 'ft_total_2'
              ? 'probFtSortOrder'
              : 'probTotal3SortOrder';
      const nextOrder = filters[orderKey] === 'asc' ? 'desc' : 'asc';
      setSortWithOrder(type, nextOrder);
    },
    [filters, setSortWithOrder],
  );

  const toggleScoreFilter = useCallback(() => {
    updateFilter('showZeroZeroOnly', !filters.showZeroZeroOnly);
  }, [filters.showZeroZeroOnly, updateFilter]);

  const toggleFirstHalfInProgressFilter = useCallback(() => {
    updateFilters({
      showFirstHalfInProgress: !filters.showFirstHalfInProgress,
      showSecondHalfInProgress: false,
    });
  }, [
    filters.showFirstHalfInProgress,
    updateFilters,
  ]);

  const toggleSecondHalfInProgressFilter = useCallback(() => {
    updateFilters({
      showSecondHalfInProgress: !filters.showSecondHalfInProgress,
      showFirstHalfInProgress: false,
    });
  }, [
    filters.showSecondHalfInProgress,
    updateFilters,
  ]);

  const toggleHideFinishedMatches = useCallback(
    (hide: boolean) => {
      updateFilter('hideFinishedMatches', hide);
    },
    [updateFilter],
  );

  const toggleFirstHalfTotal1Filter = useCallback(
    (threshold: number | null) => {
      updateFilter('firstHalfTotal1Threshold', threshold);
    },
    [updateFilter],
  );

  const toggleFullTimeTotal2Filter = useCallback(
    (threshold: number | null) => {
      updateFilter('fullTimeTotal2Threshold', threshold);
    },
    [updateFilter],
  );

  const toggleFullTimeTotal3Filter = useCallback(
    (threshold: number | null) => {
      updateFilter('fullTimeTotal3Threshold', threshold);
    },
    [updateFilter],
  );

  const toggleTopLeagues = useCallback(
    (show: boolean) => {
      updateFilter('showTopLeagues', show);
    },
    [updateFilter],
  );

  const setLiveMode = useCallback(() => {
    setMode(ViewMode.LIVE);
  }, [setMode]);

  const setFavouritesMode = useCallback(() => {
    setMode(ViewMode.FAVOURITES);
  }, [setMode]);

  const setScheduleMode = useCallback(() => {
    setMode(ViewMode.SCHEDULE);
  }, [setMode]);

  const setAccuracyMode = useCallback(() => {
    setMode(ViewMode.ACCURACY);
  }, [setMode]);

  return {
    filters,
    currentMode: mode,
    updateFilter,
    updateFilters,
    resetFilters,
    toggleSort,
    toggleScoreFilter,
    toggleHideFinishedMatches,
    toggleProbabilityFilter: toggleFullTimeTotal2Filter,
    toggleFirstHalfFilter: toggleFirstHalfTotal1Filter,
    toggleTotal3Filter: toggleFullTimeTotal3Filter,
    toggleFirstHalfInProgressFilter,
    toggleSecondHalfInProgressFilter,
    toggleTopLeagues,
    setSortWithOrder,
    setLiveMode,
    setFavouritesMode,
    setScheduleMode,
    setAccuracyMode,
  };
};
