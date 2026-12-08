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

const arrowOf = (v5: number, v10: number): Arrow => {
  const diff = v5 - v10;
  if (Math.abs(diff) < 0.05) return 'equal';
  return diff > 0 ? 'up' : 'down';
};

/** For goals-against an increase is bad, so the colour is inverted. */
const arrowClass = (arrow: Arrow, context: 'gf' | 'ga') => {
  if (arrow === 'equal') return styles.arrowEqual;
  const good = context === 'gf' ? arrow === 'up' : arrow === 'down';
  return good ? styles.arrowGood : styles.arrowBad;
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
    {typeof value === 'number' ? fmt(value) : value}
    {arrow && <span className={`${styles.arrow} ${arrowCls}`}>{ARROW_CHAR[arrow]}</span>}
  </div>
);

const Block = ({
  title,
  gf,
  ga,
  threshold,
  arrows,
}: {
  title: string;
  gf: number;
  ga: number;
  threshold: number;
  arrows?: { gf: Arrow; ga: Arrow };
}) => (
  <div className={styles.block}>
    <div className={styles.blockTitle}>{title}</div>
    <div className={styles.row}>
      <div className={styles.colHead}>GF (for)</div>
      <div className={styles.colHead}>GA (against)</div>
    </div>
    <div className={styles.row}>
      <Cell
        value={gf}
        highlight={gf >= threshold}
        arrow={arrows?.gf}
        arrowCls={arrows ? arrowClass(arrows.gf, 'gf') : undefined}
      />
      <Cell
        value={ga}
        highlight={ga >= threshold}
        arrow={arrows?.ga}
        arrowCls={arrows ? arrowClass(arrows.ga, 'ga') : undefined}
      />
    </div>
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
    return (
      <div className={styles.table}>
        <div className={styles.games}>
          Games: <strong>{actualMatchCount}</strong>
        </div>
        <div className={styles.blocks}>
          <div className={styles.block}>
            <div className={styles.blockTitle}>Average H2H total</div>
            <div className={styles.row}>
              <div className={styles.colHead}>1st Half</div>
              <div className={styles.colHead}>Full Time</div>
            </div>
            <div className={styles.row}>
              <Cell value={h2h.firstHalfTotal} highlight={h2h.firstHalfTotal >= 1} />
              <Cell value={h2h.fullTimeTotal} highlight={h2h.fullTimeTotal >= 2} />
            </div>
          </div>
          <div className={styles.block}>
            <div className={styles.blockTitle}>Expected Goals</div>
            <div className={styles.xgRow}>
              <span className={styles.xgTeam}>{homeTeamName}</span>
              <span>{xg(prediction?.predictions?.goals?.home)}</span>
            </div>
            <div className={styles.xgRow}>
              <span className={styles.xgTeam}>{awayTeamName}</span>
              <span>{xg(prediction?.predictions?.goals?.away)}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const t5 = stats5 as MatchStats;
  const t10 = stats10 as MatchStats | undefined;
  const showArrows = !!t10 && actualMatchCount >= 10;

  return (
    <div className={styles.table}>
      <div className={styles.games}>
        Games: <strong>{actualMatchCount}</strong>
        {showArrows ? ' (last 5 vs last 10)' : ''}
      </div>
      <div className={styles.blocks}>
        <Block
          title="First Half"
          gf={t5.firstHalfAGF}
          ga={t5.firstHalfAGA}
          threshold={1}
          arrows={
            showArrows && t10
              ? {
                  gf: arrowOf(t5.firstHalfAGF, t10.firstHalfAGF),
                  ga: arrowOf(t5.firstHalfAGA, t10.firstHalfAGA),
                }
              : undefined
          }
        />
        <Block
          title="Full Time"
          gf={t5.fullTimeAGF}
          ga={t5.fullTimeAGA}
          threshold={2}
          arrows={
            showArrows && t10
              ? {
                  gf: arrowOf(t5.fullTimeAGF, t10.fullTimeAGF),
                  ga: arrowOf(t5.fullTimeAGA, t10.fullTimeAGA),
                }
              : undefined
          }
        />
      </div>
    </div>
  );
};
