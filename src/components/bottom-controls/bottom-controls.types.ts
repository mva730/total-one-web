export interface BottomControlsProps {
  showLiveOnly?: boolean;
  showFavourites?: boolean;
  showAccuracy?: boolean;
  showSchedule?: boolean;

  isAllExpanded: boolean;
  onToggleAllExpanded: () => void;

  onShowLive?: () => void;
  onShowFavourites?: () => void;
  onShowAllMatches?: () => void;
  onShowAccuracy?: () => void;

  error?: boolean;
  /** Идёт онбординг: сворачивание/разворачивание лиг недоступно. */
  tourActive?: boolean;
}

export type BottomButtonType =
  | 'accuracy'
  | 'live'
  | 'schedule'
  | 'favourites'
  | 'expand';

export interface BottomButtonConfig {
  type: BottomButtonType;
  label: string;
  icon: string;
  active: boolean;
  onClick?: () => void;
}
