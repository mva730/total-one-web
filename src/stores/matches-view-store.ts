import { create } from 'zustand';
import { ViewMode } from '../shared/types';
import type { FilterState, PredictionFilter, SortOrder, SortType } from '../shared/types';

/**
 * Экран списка матчей должен оставаться «тем же» после возврата с экрана
 * матча: React Router размонтирует страницу, поэтому режим, дата, фильтры и
 * раскрытые лиги живут в модульном сторе, а не в useState страницы.
 * Диск не используем: после реальной перезагрузки данные всё равно грузятся заново.
 */

const defaultFilters: FilterState = {
  showZeroZeroOnly: false,
  showFirstHalfInProgress: false,
  showSecondHalfInProgress: false,
  fullTimeTotal2Threshold: null,
  firstHalfTotal1Threshold: null,
  fullTimeTotal3Threshold: null,
  sortType: 'time',
  timeSortOrder: 'asc',
  prob1hSortOrder: 'asc',
  probFtSortOrder: 'asc',
  probTotal3SortOrder: 'asc',
  groupType: 'leagues',
  showTopLeagues: false,
  hideFinishedMatches: false,
  showLiveOnly: false,
  showFavourites: false,
  showAccuracy: false,
  showSchedule: true,
};

const initialFiltersByMode = (): Record<ViewMode, FilterState> => ({
  [ViewMode.SCHEDULE]: {
    ...defaultFilters,
    showLiveOnly: false,
    showFavourites: false,
    showAccuracy: false,
    showSchedule: true,
  },
  [ViewMode.LIVE]: {
    ...defaultFilters,
    showLiveOnly: true,
    showFavourites: false,
    showAccuracy: false,
    showSchedule: false,
  },
  [ViewMode.FAVOURITES]: {
    ...defaultFilters,
    showLiveOnly: false,
    showFavourites: true,
    showAccuracy: false,
    showSchedule: false,
  },
  [ViewMode.ACCURACY]: {
    ...defaultFilters,
    showLiveOnly: false,
    showFavourites: false,
    showAccuracy: true,
    showSchedule: false,
  },
});

interface MatchesViewStore {
  mode: ViewMode;
  filtersByMode: Record<ViewMode, FilterState>;
  /** `null` — выбран сегодняшний день (дата не фиксировалась вручную). */
  selectedDate: string | null;
  expandedLeagues: number[];
  isAllExpanded: boolean;
  predictionFilter: PredictionFilter | null;
  /** Последняя прокрутка списка: чтобы вернуться туда же с экрана матча. */
  listScroll: { key: string; top: number } | null;
  /** Ключ последнего показанного вида: анимация нужна только при смене вида. */
  stageKey: string | null;
  /** Горизонтальная прокрутка полосы дат: назад не должна её сдвигать. */
  dateScroll: { key: string; left: number } | null;

  setMode: (mode: ViewMode) => void;
  updateFilter: <K extends keyof FilterState>(
    key: K,
    value: FilterState[K],
  ) => void;
  updateFilters: (updates: Partial<FilterState>) => void;
  resetFilters: () => void;
  setSortWithOrder: (type: SortType, order: SortOrder) => void;

  setSelectedDate: (date: string | null) => void;
  setExpandedLeagues: (ids: number[]) => void;
  expandLeagues: (ids: number[]) => void;
  toggleLeague: (id: number) => void;
  setAllExpanded: (expanded: boolean) => void;
  setPredictionFilter: (filter: PredictionFilter | null) => void;
  saveListScroll: (key: string, top: number) => void;
  saveDateScroll: (key: string, left: number) => void;
  setStageKey: (key: string) => void;
}

const sortOrderKey = (type: SortType): keyof FilterState =>
  type === 'time'
    ? 'timeSortOrder'
    : type === '1h_total_1'
      ? 'prob1hSortOrder'
      : type === 'ft_total_2'
        ? 'probFtSortOrder'
        : 'probTotal3SortOrder';

export const useMatchesViewStore = create<MatchesViewStore>((set, get) => ({
  mode: ViewMode.SCHEDULE,
  filtersByMode: initialFiltersByMode(),
  selectedDate: null,
  expandedLeagues: [],
  isAllExpanded: false,
  predictionFilter: null,
  listScroll: null,
  stageKey: null,
  dateScroll: null,

  setMode: mode => set({ mode }),

  updateFilter: (key, value) =>
    set(state => ({
      filtersByMode: {
        ...state.filtersByMode,
        [state.mode]: { ...state.filtersByMode[state.mode], [key]: value },
      },
    })),

  updateFilters: updates =>
    set(state => ({
      filtersByMode: {
        ...state.filtersByMode,
        [state.mode]: { ...state.filtersByMode[state.mode], ...updates },
      },
    })),

  resetFilters: () =>
    set(state => ({
      filtersByMode: {
        ...state.filtersByMode,
        [state.mode]: {
          ...state.filtersByMode[state.mode],
          showZeroZeroOnly: false,
          showFirstHalfInProgress: false,
          showSecondHalfInProgress: false,
          firstHalfTotal1Threshold: null,
          fullTimeTotal2Threshold: null,
          fullTimeTotal3Threshold: null,
          hideFinishedMatches: false,
          sortType: 'time',
          timeSortOrder: 'asc',
          prob1hSortOrder: 'asc',
          probFtSortOrder: 'asc',
          probTotal3SortOrder: 'asc',
        },
      },
    })),

  setSortWithOrder: (type, order) => {
    const { updateFilters } = get();
    updateFilters({ sortType: type, [sortOrderKey(type)]: order });
  },

  setSelectedDate: selectedDate => set({ selectedDate }),

  setExpandedLeagues: ids => set({ expandedLeagues: [...new Set(ids)] }),

  expandLeagues: ids =>
    set(state => ({
      expandedLeagues: [...new Set([...state.expandedLeagues, ...ids])],
    })),

  toggleLeague: id =>
    set(state => ({
      expandedLeagues: state.expandedLeagues.includes(id)
        ? state.expandedLeagues.filter(leagueId => leagueId !== id)
        : [...state.expandedLeagues, id],
    })),

  setAllExpanded: isAllExpanded => set({ isAllExpanded }),

  setPredictionFilter: predictionFilter => set({ predictionFilter }),

  saveListScroll: (key, top) => set({ listScroll: { key, top } }),

  saveDateScroll: (key, left) => set({ dateScroll: { key, left } }),

  setStageKey: stageKey => set({ stageKey }),
}));
