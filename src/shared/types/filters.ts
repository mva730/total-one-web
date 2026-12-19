export type SortType = 'time' | '1h_total_1' | 'ft_total_2' | 'ft_total_3';

export type SortOrder = 'asc' | 'desc';

export interface FilterState {
  showFirstHalfInProgress: boolean;
  showSecondHalfInProgress: boolean;

  showLiveOnly: boolean;
  showFavourites: boolean;
  showZeroZeroOnly: boolean;
  showAccuracy: boolean;
  showSchedule: boolean;
  hideFinishedMatches: boolean;
  /** Только матчи с большой форой (TIER 1/2 против команды не из этого TIER). */
  isHandicapMatch: boolean;

  firstHalfTotal1Threshold: number | null;
  fullTimeTotal2Threshold: number | null;
  fullTimeTotal3Threshold: number | null;

  sortType: SortType;
  timeSortOrder: SortOrder;
  prob1hSortOrder: SortOrder;
  probFtSortOrder: SortOrder;
  probTotal3SortOrder: SortOrder;
  groupType: 'matches' | 'leagues' | 'grouped';

  showTopLeagues?: boolean;
  isTopControlsExpanded?: boolean;
}

export interface PredictionFilter {
  type: 'hit' | 'miss' | 'overall';
  threshold: number;
  time: '1H' | 'FT';
  totalType: 'total1' | 'total2' | 'total3';
  count?: number;
}

export const ViewMode = {
  SCHEDULE: 'schedule',
  LIVE: 'live',
  FAVOURITES: 'favourites',
  ACCURACY: 'accuracy',
} as const;

export type ViewMode = (typeof ViewMode)[keyof typeof ViewMode];
