import type { ReactElement } from 'react';
import type { IFixtureData, League, SortOrder, SortType } from '../../shared/types';

export interface MatchesListProps {
  matches: IFixtureData[];
  sortType: SortType;
  sortOrder: SortOrder;
  renderMatchRow: (match: IFixtureData) => ReactElement;
  showLiveOnly?: boolean;
  isAllExpanded: boolean;
  expandedLeagues: Set<number>;
  onToggleLeague: (leagueId: number) => void;
  /** Whenever this value changes the list is scrolled back to the top. */
  scrollResetKey?: string;
}

export type MatchesListItem =
  | {
      type: 'header';
      league: League;
      isTop: boolean;
      isExpanded: boolean;
      matchCount: number;
      liveCount: number;
      matches: IFixtureData[];
    }
  | { type: 'group_header'; title: string; groupType: string };
