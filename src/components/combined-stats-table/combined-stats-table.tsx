import type { ReactNode } from 'react';
import { useI18n } from '../../i18n';
import type { H2HStats, MatchStats } from '../../utils/match-stats-calculator';
import styles from './combined-stats-table.module.css';
import type {
  CombinedStatsTableProps,
  StatsArrow as Arrow,
} from './combined-stats-table.types';

export type { CombinedStatsTableProps } from './combined-stats-table.types';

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
  /** RN: GF / totals → green, GA → red. */
  highlight?: 'green' | 'red';
  arrow?: Arrow;
  arrowCls?: string;
}) => (
  <div
    className={`${styles.cell} ${
      highlight === 'green'
        ? styles.cellHighlightGreen
        : highlight === 'red'
          ? styles.cellHighlightRed
          : ''
    }`}
  >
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

const HalfBlock = ({
  title,
  colA,
  colB,
  children,
}: {
  title: string;
  colA: string;
  colB: string;
  children: ReactNode;
}) => (
  <div className={styles.halfBlock}>
    <div className={styles.halfTitle}>{title}</div>
    <div className={styles.halfCols}>
      <div className={styles.colHead} title={colA}>
        {colA}
      </div>
      <div className={styles.colHead} title={colB}>
        {colB}
      </div>
      {children}
    </div>
  </div>
);

export const CombinedStatsTable = ({
  type,
  stats5,
  stats10,
  homeTeamName,
  awayTeamName,
  prediction,
  actualMatchCount,
}: CombinedStatsTableProps) => {
  const { t } = useI18n();

  /** "+2.5" -> ">2,5" (ru) / ">2.5" (en), "-1.5" -> "<1,5" */
  const formatXg = (v?: string) =>
    v
      ? v
          .replace('+', t('common.over'))
          .replace('-', t('common.under'))
          .replace('.', t('common.decimalSeparator'))
      : t('common.na');

  if (type === 'h2h') {
    const h2h = stats5 as H2HStats;
    const homeRaw = prediction?.predictions?.goals?.home;
    const awayRaw = prediction?.predictions?.goals?.away;
    const homeXG = formatXg(homeRaw);
    const awayXG = formatXg(awayRaw);
    const homeValue = parseFloat(homeRaw || '') || 0;
    const awayValue = parseFloat(awayRaw || '') || 0;
    const lastLabel =
      actualMatchCount < 5
        ? t('stats.lastN', { n: actualMatchCount })
        : '5';

    return (
      <div className={styles.table}>
        <div className={styles.row}>
          <div className={styles.labels}>
            <div className={styles.labelsHead}>{t('stats.last')}</div>
            <div className={styles.labelsSub}>{t('stats.matches')}</div>
            <div className={styles.rowLabel}>{lastLabel}</div>
          </div>

          <div className={styles.main}>
            <HalfBlock
              title={t('stats.avgH2hTotal')}
              colA={t('stats.firstHalf')}
              colB={t('stats.fullTime')}
            >
              <Cell
                value={h2h.firstHalfTotal}
                highlight={h2h.firstHalfTotal >= 1 ? 'green' : undefined}
              />
              <Cell
                value={h2h.fullTimeTotal}
                highlight={h2h.fullTimeTotal >= 2 ? 'green' : undefined}
              />
            </HalfBlock>

            <HalfBlock
              title={t('stats.expectedGoals')}
              colA={homeTeamName}
              colB={awayTeamName}
            >
              <Cell
                value={homeXG}
                highlight={homeValue >= 1 ? 'green' : undefined}
              />
              <Cell
                value={awayXG}
                highlight={awayValue >= 1 ? 'green' : undefined}
              />
            </HalfBlock>
          </div>
        </div>
      </div>
    );
  }

  const t5 = stats5 as MatchStats;
  const t10 = stats10 as MatchStats | undefined;
  const showLast10 = !!t10 && actualMatchCount >= 10;
  const lastLabel =
    actualMatchCount < 5 ? t('stats.lastN', { n: actualMatchCount }) : '5';

  const arrows =
    showLast10 && t10
      ? {
          fhGf: displayArrow(arrowOf(t5.firstHalfAGF, t10.firstHalfAGF), 'gf'),
          fhGa: displayArrow(arrowOf(t5.firstHalfAGA, t10.firstHalfAGA), 'ga'),
          ftGf: displayArrow(arrowOf(t5.fullTimeAGF, t10.fullTimeAGF), 'gf'),
          ftGa: displayArrow(arrowOf(t5.fullTimeAGA, t10.fullTimeAGA), 'ga'),
        }
      : null;

  return (
    <div className={styles.table}>
      <div className={styles.row}>
        <div className={styles.labels}>
          <div className={styles.labelsHead}>{t('stats.last')}</div>
          <div className={styles.labelsSub}>{t('stats.matches')}</div>
          <div className={styles.rowLabel}>{lastLabel}</div>
          {showLast10 && <div className={styles.rowLabel}>10</div>}
        </div>

        <div className={styles.main}>
          <HalfBlock
            title={t('stats.firstHalfBlock')}
            colA={t('stats.gfFor')}
            colB={t('stats.gaAgainst')}
          >
            <Cell
              value={t5.firstHalfAGF}
              highlight={t5.firstHalfAGF >= 1 ? 'green' : undefined}
              arrow={arrows?.fhGf}
              arrowCls={arrows ? arrowClass(arrows.fhGf) : undefined}
            />
            <Cell
              value={t5.firstHalfAGA}
              highlight={t5.firstHalfAGA >= 1 ? 'red' : undefined}
              arrow={arrows?.fhGa}
              arrowCls={arrows ? arrowClass(arrows.fhGa) : undefined}
            />
            {showLast10 && t10 && (
              <>
                <Cell value={t10.firstHalfAGF} />
                <Cell value={t10.firstHalfAGA} />
              </>
            )}
          </HalfBlock>

          <HalfBlock
            title={t('stats.fullTimeBlock')}
            colA={t('stats.gfFor')}
            colB={t('stats.gaAgainst')}
          >
            <Cell
              value={t5.fullTimeAGF}
              highlight={t5.fullTimeAGF >= 2 ? 'green' : undefined}
              arrow={arrows?.ftGf}
              arrowCls={arrows ? arrowClass(arrows.ftGf) : undefined}
            />
            <Cell
              value={t5.fullTimeAGA}
              highlight={t5.fullTimeAGA >= 2 ? 'red' : undefined}
              arrow={arrows?.ftGa}
              arrowCls={arrows ? arrowClass(arrows.ftGa) : undefined}
            />
            {showLast10 && t10 && (
              <>
                <Cell value={t10.fullTimeAGF} />
                <Cell value={t10.fullTimeAGA} />
              </>
            )}
          </HalfBlock>
        </div>
      </div>
    </div>
  );
};
