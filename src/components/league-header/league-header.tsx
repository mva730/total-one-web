import { memo, useEffect, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import worldLight from '../../assets/icons/world-light.png';
import { useI18n } from '../../i18n';
import { getLeagueColor } from '../../utils/common';
import { TeamLogo } from '../team-logo/team-logo';
import styles from './league-header.module.css';
import type { LeagueHeaderProps } from './league-header.types';

export type { LeagueHeaderProps } from './league-header.types';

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
  const { t, country, league: leagueName } = useI18n();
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

  // См. match-row: отпускание вне элемента не оставляет подсветку.
  useEffect(() => {
    if (!pressed) return;
    const release = () => setPressed(false);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [pressed]);

  const countryLabel = country(league.country);
  const title = leagueName(league.name);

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
        <span className={styles.name}>{title}</span>
        <span className={styles.country}>{countryLabel.toUpperCase()}</span>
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
          isStarred ? t('leagueHeader.removeFavComp') : t('leagueHeader.addFavComp')
        }
        aria-pressed={isStarred}
      >
        {isStarred ? '★' : '☆'}
      </button>
    </div>
  );
};

export const LeagueHeader = memo(LeagueHeaderComponent);