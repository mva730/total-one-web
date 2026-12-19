import { memo, useEffect, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { usePremium } from '../../stores/premium';
import { useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/settings-store';
import type { IFixtureData } from '../../shared/types';
import { addOpacityToHex, getLeagueColor } from '../../utils/common';
import {
  getMatchStatusInfo,
  getProbabilityColor,
  getProbabilityColorLight,
} from '../../utils/match-row-utils';
import { TeamLogo } from '../team-logo/team-logo';
import styles from './match-row.module.css';
import type { MatchRowProps } from './match-row.types';

export type { MatchRowProps } from './match-row.types';

interface ProbCellProps {
  label: string;
  value: number;
  rawValue: number;
  dimmed: boolean;
  colorFn: (p: number) => string;
  compact: boolean;
}

const ProbCell = ({
  label,
  value,
  rawValue,
  dimmed,
  colorFn,
  compact,
}: ProbCellProps) => {
  const color = colorFn(rawValue);
  return (
    <div
      className={`${styles.prob} ${compact ? styles.probCompact : ''} ${
        dimmed ? styles.probDimmed : ''
      }`}
      style={
        dimmed
          ? undefined
          : { color, backgroundColor: addOpacityToHex(color, 0.2) }
      }
    >
      {label}: {value}%
    </div>
  );
};

/**
 * Индикатор «матч с большой форой»: красный треугольник с восклицательным
 * знаком. Inline SVG вместо ассета — не зависит от темы и ретины.
 */
const HandicapBadge = ({ label }: { label: string }) => (
  <span
    className={styles.handicap}
    role="img"
    aria-label={label}
    title={label}
  >
    <svg viewBox="0 0 16 14" width="14" height="13" aria-hidden="true">
      <path d="M8 1.2 15 12.8H1z" fill="currentColor" />
      <path
        d="M8 5.2v4"
        stroke="#fff"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="8" cy="11" r="0.9" fill="#fff" />
    </svg>
  </span>
);

const MatchRowComponent = ({
  match,
  onSelectMatch,
  onToggleFavourite,
  isFavourite = false,
  isTopLeague = false,
  sortType = 'time',
  sl = true,
}: MatchRowProps) => {
  const { t, matchStatus, formatMatchTime, formatMatchDayMonth } = useI18n();
  const theme = useSettingsStore(s => s.theme);
  const isPremium = usePremium(s => s.isPremium);
  const [pressed, setPressed] = useState(false);

  const {
    isMatchLive,
    isMatchNotStarted,
    shouldShow1HScore,
    statusDisplayText,
    home1HScore,
    away1HScore,
    homeFTScore,
    awayFTScore,
    winner,
  } = getMatchStatusInfo(match);

  const evaluation = match.evaluation;
  const colorFn =
    theme === 'dark' ? getProbabilityColor : getProbabilityColorLight;

  const is1HDimmed = sortType === 'ft_total_2' || sortType === 'ft_total_3';
  const isFTDimmed = sortType === '1h_total_1' || sortType === 'ft_total_3';
  const isFT3Dimmed = sortType === 'ft_total_2' || sortType === '1h_total_1';

  const pressOn = () => setPressed(true);
  const pressOff = () => setPressed(false);

  // Отпускание пальца/мыши вне строки (жест «назад», отмена тача) не должно
  // оставлять строку подсвеченной.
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

  const handleSelect = () => {
    // Навигация не должна оставлять строку в «нажатом» виде.
    pressOff();
    onSelectMatch(match);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect();
    }
  };

  const handleStar = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onToggleFavourite?.(match, isFavourite);
  };

  const renderTeam = (side: 'home' | 'away') => {
    const team = match.teams[side];
    return (
      <div className={styles.team}>
        <TeamLogo name={team.name} logo={team.logo} showImage={sl} />
        <span
          className={`${styles.teamName} ${
            winner === side ? styles.teamWinner : ''
          }`}
        >
          {team.name}
        </span>
      </div>
    );
  };

  return (
    <div
      className={`${styles.row} ${pressed ? styles.rowPressed : ''}`}
      style={{ borderLeftColor: getLeagueColor(match.league.id, isTopLeague) }}
      role="button"
      tabIndex={0}
      onClick={handleSelect}
      onKeyDown={handleKeyDown}
      onPointerDown={pressOn}
      onPointerUp={pressOff}
      onPointerCancel={pressOff}
      onPointerLeave={pressOff}
    >
      <button
        type="button"
        className={`${styles.star} ${isFavourite ? styles.starActive : ''}`}
        onClick={handleStar}
        aria-label={
          isFavourite ? t('matchRow.removeFav') : t('matchRow.addFav')
        }
        aria-pressed={isFavourite}
      >
        {isFavourite ? '★' : '☆'}
      </button>

      <div className={styles.time}>
        <span className={styles.timeMain}>
          {formatMatchTime(match.fixture.date)}
        </span>
        <span className={styles.timeDate}>
          {formatMatchDayMonth(match.fixture.date)}
        </span>
      </div>

      <div className={styles.teams}>
        {renderTeam('home')}
        {renderTeam('away')}
      </div>

      {!isMatchNotStarted && shouldShow1HScore && (
        <div className={styles.scores}>
          <span className={styles.score1H}>{home1HScore}</span>
          <span className={styles.score1H}>{away1HScore}</span>
        </div>
      )}

      {!isMatchNotStarted && (
        <div className={styles.scores}>
          <span
            className={`${styles.scoreFT} ${isMatchLive ? styles.live : ''}`}
          >
            {homeFTScore}
          </span>
          <span
            className={`${styles.scoreFT} ${isMatchLive ? styles.live : ''}`}
          >
            {awayFTScore}
          </span>
        </div>
      )}

      {match.isHandicapMatch && (
        <HandicapBadge label={t('matchRow.handicap')} />
      )}

      <div className={styles.status}>
        {statusDisplayText && (
          <span className={isMatchLive ? styles.live : undefined}>
            {matchStatus(statusDisplayText)}
          </span>
        )}
      </div>

      <div className={styles.probs}>
        {evaluation && (
          <>
            <ProbCell
              label="0.5"
              value={Math.round(evaluation.total1FirstHalf.probability)}
              rawValue={evaluation.total1FirstHalf.probability}
              dimmed={is1HDimmed}
              colorFn={colorFn}
              compact={isPremium}
            />
            <ProbCell
              label="1.5"
              value={Math.round(evaluation.total2Match.probability)}
              rawValue={evaluation.total2Match.probability}
              dimmed={isFTDimmed}
              colorFn={colorFn}
              compact={isPremium}
            />
            {isPremium && (
              <ProbCell
                label="2.5"
                value={Math.round(evaluation.total3Match.probability)}
                rawValue={evaluation.total3Match.probability}
                dimmed={isFT3Dimmed}
                colorFn={colorFn}
                compact
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

const evalEqual = (a?: IFixtureData['evaluation'], b?: IFixtureData['evaluation']) => {
  if (!a || !b) return a === b;
  return (
    a.total1FirstHalf.probability === b.total1FirstHalf.probability &&
    a.total2Match.probability === b.total2Match.probability &&
    a.total3Match.probability === b.total3Match.probability
  );
};

export const MatchRow = memo(MatchRowComponent, (prev, next) => {
  const a = prev.match;
  const b = next.match;
  return (
    a.fixture.id === b.fixture.id &&
    a.fixture.status?.short === b.fixture.status?.short &&
    a.fixture.status?.elapsed === b.fixture.status?.elapsed &&
    a.goals.home === b.goals.home &&
    a.goals.away === b.goals.away &&
    a.score?.halftime?.home === b.score?.halftime?.home &&
    a.score?.halftime?.away === b.score?.halftime?.away &&
    a.isHandicapMatch === b.isHandicapMatch &&
    evalEqual(a.evaluation, b.evaluation) &&
    prev.isFavourite === next.isFavourite &&
    prev.isTopLeague === next.isTopLeague &&
    prev.sortType === next.sortType &&
    prev.sl === next.sl &&
    prev.onToggleFavourite === next.onToggleFavourite &&
    prev.onSelectMatch === next.onSelectMatch
  );
});
