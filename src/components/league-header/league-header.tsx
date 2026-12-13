import { memo, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import worldLight from '../../assets/icons/world-light.png';
import type { League } from '../../types';
import { getLeagueColor } from '../../utils/common';
import { TeamLogo } from '../team-logo/team-logo';
import styles from './league-header.module.css';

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

const LeagueHeaderComponent = ({
  league,
  isStarred,
  isExpanded = false,
  isTopLeague,
  showLiveOnly,
  matchCount,
  liveCount,
  sticky = false,
  dataLeagueHeader,
  onToggleLeagueToTop,
  onPress,
}: LeagueHeaderProps) => {
  const [pressed, setPressed] = useState(false);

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

  const pressOn = () => setPressed(true);
  const pressOff = () => setPressed(false);

  return (
    <div
      className={`${styles.header} ${sticky ? styles.sticky : ''} ${
        pressed ? styles.headerPressed : ''
      }`}
      style={{ borderLeftColor: getLeagueColor(league.id, isTopLeague) }}
      data-league-header={dataLeagueHeader}
      role="button"
      tabIndex={0}
      aria-expanded={isExpanded}
      onClick={onPress}
      onKeyDown={handleKeyDown}
      onPointerDown={pressOn}
      onPointerUp={pressOff}
      onPointerCancel={pressOff}
      onPointerLeave={pressOff}
    >
      <TeamLogo
        name={league.name}
        logo={league.country === 'World' ? worldLight : league.flag}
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
