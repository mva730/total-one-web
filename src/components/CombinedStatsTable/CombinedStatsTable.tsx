import type { H2HStats, MatchStats } from '../../utils/MatchStatsCalculator';
import styles from './CombinedStatsTable.module.css';

type Arrow = 'up' | 'down' | 'equal';

interface PredictionLike {
  predictions?: { goals?: { home?: string; away?: string } };
}

export interface CombinedStatsTableProps {
  type: 'team' | 'h2h';
  stats5: MatchStats | H2HStats;
  stats10?: MatchStats | H2HStats;
  homeTeamName: string;
  awayTeamName: string;
  prediction?: PredictionLike | null;
  actualMatchCount: number;
}

const fmt = (n: number) => n.toFixed(1);

/** Direction from last-5 vs last-10 averages (same as RN getArrowType). */
const arrowOf = (v5: number, v10: number): Arrow => {
  const diff = v5 - v10;
  if (Math.abs(diff) < 0.05) return 'equal';
  return diff > 0 ? 'up' : 'down';
};

/**
 * RN getArrowColorType: for GA invert the drawn arrow so that
 * ↑ is always green (good) and ↓ always red (bad).
 */
const displayArrow = (arrow: Arrow, context: 'gf' | 'ga'): Arrow => {
  if (arrow === 'equal') return 'equal';
  if (context === 'gf') return arrow;
  return arrow === 'up' ? 'down' : 'up';
};

const arrowClass = (arrow: Arrow) => {
  if (arrow === 'up') return styles.arrowUp;
  if (arrow === 'down') return styles.arrowDown;
  return styles.arrowEqual;
};

const ARROW_CHAR: Record<Arrow, string> = { up: '↑', down: '↓', equal: '=' };

const Cell = ({
  value,
  highlight,
  arrow,
  arrowCls,
}: {
  value: number | string;
  highlight?: boolean;
  arrow?: Arrow;
  arrowCls?: string;
}) => (
  <div className={`${styles.cell} ${highlight ? styles.cellHighlight : ''}`}>
    <span className={styles.cellValue}>
      {typeof value === 'number' ? fmt(value) : value}
      {arrow && (
        <span className={`${styles.arrow} ${arrowCls ?? ''}`} aria-hidden>
          {ARROW_CHAR[arrow]}
        </span>
      )}
    </span>
  </div>
);

const xg = (v?: string) =>
  v ? v.replace('+', 'Over ').replace('-', 'Under ') : 'N/A';

export const CombinedStatsTable = ({
  type,
  stats5,
  stats10,
  homeTeamName,
  awayTeamName,
  prediction,
  actualMatchCount,
}: CombinedStatsTableProps) => {
  if (type === 'h2h') {
    const h2h = stats5 as H2HStats;
    const homeRaw = prediction?.predictions?.goals?.home;
    const awayRaw = prediction?.predictions?.goals?.away;
    const homeXG = xg(homeRaw);
    const awayXG = xg(awayRaw);
    const homeValue = parseFloat(homeRaw || '') || 0;
    const awayValue = parseFloat(awayRaw || '') || 0;
    const lastLabel =
      actualMatchCount < 5 ? `Last ${actualMatchCount}` : '5';

    return (
      <div className={styles.table}>
        <div className={`${styles.grid} ${styles.gridH2h}`}>
          <div className={styles.headLast}>Last</div>
          <div className={styles.headSpan2}>Average H2H total</div>
          <div className={styles.headSpan2}>Expected Goals</div>

          <div className={styles.colHead}>Matches</div>
          <div className={styles.colHead}>1st Half</div>
          <div className={styles.colHead}>Full Time</div>
          <div className={styles.colHead} title={homeTeamName}>
            {homeTeamName}
          </div>
          <div className={styles.colHead} title={awayTeamName}>
            {awayTeamName}
          </div>

          <div className={styles.rowLabel}>{lastLabel}</div>
          <Cell value={h2h.firstHalfTotal} highlight={h2h.firstHalfTotal >= 1} />
          <Cell value={h2h.fullTimeTotal} highlight={h2h.fullTimeTotal >= 2} />
          <Cell value={homeXG} highlight={homeValue >= 1} />
          <Cell value={awayXG} highlight={awayValue >= 1} />
        </div>
      </div>
    );
  }

  const t5 = stats5 as MatchStats;
  const t10 = stats10 as MatchStats | undefined;
  const showLast10 = !!t10 && actualMatchCount >= 10;
  const lastLabel = actualMatchCount < 5 ? `Last ${actualMatchCount}` : '5';

  const arrows = showLast10 && t10
    ? {
        fhGf: displayArrow(arrowOf(t5.firstHalfAGF, t10.firstHalfAGF), 'gf'),
        fhGa: displayArrow(arrowOf(t5.firstHalfAGA, t10.firstHalfAGA), 'ga'),
        ftGf: displayArrow(arrowOf(t5.fullTimeAGF, t10.fullTimeAGF), 'gf'),
        ftGa: displayArrow(arrowOf(t5.fullTimeAGA, t10.fullTimeAGA), 'ga'),
      }
    : null;

  return (
    <div className={styles.table}>
      <div
        className={`${styles.grid} ${styles.gridTeam} ${
          showLast10 ? styles.gridTeamWith10 : ''
        }`}
      >
        <div className={styles.headLast}>Last</div>
        <div className={styles.headSpan2}>First Half</div>
        <div className={styles.headSpan2}>Full Time</div>

        <div className={styles.colHead}>Matches</div>
        <div className={styles.colHead}>GF (for)</div>
        <div className={styles.colHead}>GA (against)</div>
        <div className={styles.colHead}>GF (for)</div>
        <div className={styles.colHead}>GA (against)</div>

        <div className={styles.rowLabel}>{lastLabel}</div>
        <Cell
          value={t5.firstHalfAGF}
          highlight={t5.firstHalfAGF >= 1}
          arrow={arrows?.fhGf}
          arrowCls={arrows ? arrowClass(arrows.fhGf) : undefined}
        />
        <Cell
          value={t5.firstHalfAGA}
          highlight={t5.firstHalfAGA >= 1}
          arrow={arrows?.fhGa}
          arrowCls={arrows ? arrowClass(arrows.fhGa) : undefined}
        />
        <Cell
          value={t5.fullTimeAGF}
          highlight={t5.fullTimeAGF >= 2}
          arrow={arrows?.ftGf}
          arrowCls={arrows ? arrowClass(arrows.ftGf) : undefined}
        />
        <Cell
          value={t5.fullTimeAGA}
          highlight={t5.fullTimeAGA >= 2}
          arrow={arrows?.ftGa}
          arrowCls={arrows ? arrowClass(arrows.ftGa) : undefined}
        />

        {showLast10 && t10 && (
          <>
            <div className={styles.rowLabel}>10</div>
            <Cell value={t10.firstHalfAGF} />
            <Cell value={t10.firstHalfAGA} />
            <Cell value={t10.fullTimeAGF} />
            <Cell value={t10.fullTimeAGA} />
          </>
        )}
      </div>
    </div>
  );
};
