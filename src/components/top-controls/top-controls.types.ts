import type { SortOrder, SortType } from '../../shared/types';

export interface TopControlsProps {
  sortType: SortType;
  timeSortOrder: SortOrder;
  prob1hSortOrder: SortOrder;
  probFtSortOrder: SortOrder;
  probTotal3SortOrder: SortOrder;
  firstHalfTotal1Threshold: number | null;
  fullTimeTotal2Threshold: number | null;
  fullTimeTotal3Threshold: number | null;
  showLiveOnly?: boolean;
  showZeroZeroOnly?: boolean;
  showFirstHalfInProgress?: boolean;
  showSecondHalfInProgress?: boolean;
  hideFinishedMatches?: boolean;
  isHandicapMatch?: boolean;

  onToggleFirstHalfFilter: (threshold: number | null) => void;
  onToggleProbabilityFilter: (threshold: number | null) => void;
  onToggleTotal3Filter: (threshold: number | null) => void;
  onToggleScoreFilter: () => void;
  onToggleFirstHalfInProgressFilter: () => void;
  onToggleSecondHalfInProgressFilter: () => void;
  onToggleHideFinishedMatches: (hide: boolean) => void;
  onToggleHandicapMatches?: () => void;
  onSetSortWithOrder: (type: SortType, order: SortOrder) => void;
  onResetFilters: () => void;

  loading?: boolean;
  /** Сигнал из тура: развернуть панель фильтров (счётчик). */
  expandSignal?: number;
  /** Сигнал из тура: свернуть панель фильтров (счётчик). */
  collapseSignal?: number;
}

export const TOP_CONTROL_THRESHOLDS = [90, 80, 70] as const;
