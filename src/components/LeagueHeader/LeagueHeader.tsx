import { memo } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import type { League } from '../../types';
import { getLeagueColor } from '../../utils/common';
import { TeamLogo } from '../TeamLogo/TeamLogo';
import styles from './LeagueHeader.module.css';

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
  onToggleLeagueToTop: () => void;
  onPress?: () => void;
}

const LeagueHeaderComponent = ({
  league,
  isStarred,
  isExpanded = false,
  isTopLeague,
  showLiveOnly,
  matchCount,
  liveCount,
  sticky = false,
  onToggleLeagueToTop,
  onPress,
}: LeagueHeaderProps) => {
  const handleStar = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onToggleLeagueToTop();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPress?.();
    }
  };

  return (
    <div
      className={`${styles.header} ${sticky ? styles.sticky : ''}`}
      style={{ borderLeftColor: getLeagueColor(league.id, isTopLeague) }}
      role="button"
      tabIndex={0}
      aria-expanded={isExpanded}
      onClick={onPress}
      onKeyDown={handleKeyDown}
    >
      <TeamLogo
        name={league.name}
        logo={league.country === 'World' ? undefined : league.flag}
        size={28}
      />

      <div className={styles.info}>
        <span className={styles.name}>{league.name}</span>
        <span className={styles.country}>{league.country.toUpperCase()}</span>
      </div>

      {matchCount !== undefined && (
        <div className={styles.counters}>
          {liveCount !== undefined && liveCount > 0 && (
            <span className={styles.liveBadge}>{liveCount}</span>
          )}
          {!showLiveOnly && <span className={styles.totalBadge}>{matchCount}</span>}
        </div>
      )}

      <span className={styles.chevron} aria-hidden="true">
        {isExpanded ? '▾' : '▸'}
      </span>

      <button
        type="button"
        className={`${styles.star} ${isStarred ? styles.starActive : ''}`}
        onClick={handleStar}
        aria-label={
          isStarred ? 'Remove from favourite competitions' : 'Add to favourite competitions'
        }
        aria-pressed={isStarred}
      >
        {isStarred ? '★' : '☆'}
      </button>
    </div>
  );
};

export const LeagueHeader = memo(LeagueHeaderComponent);
