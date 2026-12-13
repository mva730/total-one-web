import type { League } from '../../shared/types';

export interface LeagueHeaderProps {
  league: League;
  isStarred: boolean;
  isExpanded?: boolean;
  isTopLeague?: boolean;
  showLiveOnly?: boolean;
  matchCount?: number;
  liveCount?: number;
  /** Sticky header (used when everything is expanded). */
  sticky?: boolean;
  /** Marks this header for bottom-edge expand scroll (must be on the header only). */
  dataLeagueHeader?: number;
  onToggleLeagueToTop: () => void;
  onPress?: () => void;
}
