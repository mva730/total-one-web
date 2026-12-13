import type { IFixtureData, SortType, ViewMode } from '../../shared/types';

export interface MatchRowProps {
  match: IFixtureData;
  onSelectMatch: (match: IFixtureData) => void;
  onToggleFavourite?: (match: IFixtureData, isFavourite: boolean) => void;
  isFavourite?: boolean;
  isTopLeague?: boolean;
  sortType?: SortType;
  currentMode?: ViewMode;
  /** Server flag: when true team logos are displayed. */
  sl?: boolean;
}
