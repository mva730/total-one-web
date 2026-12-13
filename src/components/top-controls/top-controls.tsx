import { memo, useMemo, useState } from 'react';
import { usePremium } from '../../stores/premium';
import type { SortOrder, SortType } from '../../types';
import styles from './top-controls.module.css';

export interface TopControlsProps {
  sortType: SortType;
  timeSortOrder: SortOrder;
  prob1hSortOrder: SortOrder;
  probFtSortOrder: SortOrder;
  probTotal3SortOrder: SortOrder;
  firstHalfTotal1Threshold: number | null;
  fullTimeTotal2Threshold: number | null;
  fullTimeTotal3Threshold: number | null;
  showLiveOnly?: boolean;
  showZeroZeroOnly?: boolean;
  showFirstHalfInProgress?: boolean;
  showSecondHalfInProgress?: boolean;
  hideFinishedMatches?: boolean;

  onToggleFirstHalfFilter: (threshold: number | null) => void;
  onToggleProbabilityFilter: (threshold: number | null) => void;
  onToggleTotal3Filter: (threshold: number | null) => void;
  onToggleScoreFilter: () => void;
  onToggleFirstHalfInProgressFilter: () => void;
  onToggleSecondHalfInProgressFilter: () => void;
  onToggleHideFinishedMatches: (hide: boolean) => void;
  onSetSortWithOrder: (type: SortType, order: SortOrder) => void;
  onResetFilters: () => void;

  loading?: boolean;
}

const THRESHOLDS = [90, 80, 70];

const Cell = ({
  children,
  active = false,
  onClick,
  disabled,
}: {
  children?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) =>
  onClick ? (
    <button
      type="button"
      className={`${styles.cell} ${active ? styles.cellActive : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
    >
      {children}
    </button>
  ) : (
    <span className={`${styles.cell} ${styles.cellEmpty}`} />
  );

interface ProbColumnProps {
  title: string;
  threshold: number | null;
  onThreshold: (t: number | null) => void;
  sortType: SortType;
  activeSortType: SortType;
  sortOrder: SortOrder;
  onSort: (type: SortType, order: SortOrder) => void;
}

const ProbColumn = ({
  title,
  threshold,
  onThreshold,
  sortType,
  activeSortType,
  sortOrder,
  onSort,
}: ProbColumnProps) => {
  const sortActive = activeSortType === sortType;
  return (
    <div className={styles.column}>
      <div className={styles.columnTitle}>{title}</div>
      {THRESHOLDS.map(t => (
        <Cell
          key={t}
          active={threshold === t}
          onClick={() => onThreshold(threshold === t ? null : t)}
        >
          {t}
        </Cell>
      ))}
      <Cell active={sortActive && sortOrder === 'asc'} onClick={() => onSort(sortType, 'asc')}>
        ASC
      </Cell>
      <Cell active={sortActive && sortOrder === 'desc'} onClick={() => onSort(sortType, 'desc')}>
        DESC
      </Cell>
    </div>
  );
};

const TopControlsComponent = ({
  sortType,
  timeSortOrder,
  prob1hSortOrder,
  probFtSortOrder,
  probTotal3SortOrder,
  firstHalfTotal1Threshold,
  fullTimeTotal2Threshold,
  fullTimeTotal3Threshold,
  showLiveOnly = false,
  showZeroZeroOnly = false,
  showFirstHalfInProgress = false,
  showSecondHalfInProgress = false,
  hideFinishedMatches = false,
  onToggleFirstHalfFilter,
  onToggleProbabilityFilter,
  onToggleTotal3Filter,
  onToggleScoreFilter,
  onToggleFirstHalfInProgressFilter,
  onToggleSecondHalfInProgressFilter,
  onToggleHideFinishedMatches,
  onSetSortWithOrder,
  onResetFilters,
  loading,
}: TopControlsProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isPremium = usePremium(s => s.isPremium);

  const hasActiveFilters =
    firstHalfTotal1Threshold !== null ||
    fullTimeTotal2Threshold !== null ||
    fullTimeTotal3Threshold !== null ||
    showZeroZeroOnly ||
    showFirstHalfInProgress ||
    showSecondHalfInProgress ||
    hideFinishedMatches ||
    sortType !== 'time' ||
    timeSortOrder !== 'asc' ||
    prob1hSortOrder !== 'asc' ||
    probFtSortOrder !== 'asc' ||
    probTotal3SortOrder !== 'asc';

  const labels = useMemo(() => {
    const out: string[] = [];
    if (firstHalfTotal1Threshold !== null) {
      out.push(`1H > 0.5, ${firstHalfTotal1Threshold}%`);
    }
    if (fullTimeTotal2Threshold !== null) {
      out.push(`FT > 1.5, ${fullTimeTotal2Threshold}%`);
    }
    if (isPremium && fullTimeTotal3Threshold !== null) {
      out.push(`FT > 2.5, ${fullTimeTotal3Threshold}%`);
    }
    if (showLiveOnly) {
      if (showZeroZeroOnly) out.push('0:0');
      if (showFirstHalfInProgress) out.push('1H Only');
      if (showSecondHalfInProgress) out.push('2H Only');
    } else if (hideFinishedMatches) {
      out.push('Hide Finished');
    }
    if (sortType === '1h_total_1') {
      out.push(`1H > 0.5, ${prob1hSortOrder.toUpperCase()}`);
    } else if (sortType === 'ft_total_2') {
      out.push(`FT > 1.5, ${probFtSortOrder.toUpperCase()}`);
    } else if (sortType === 'ft_total_3') {
      out.push(`FT > 2.5, ${probTotal3SortOrder.toUpperCase()}`);
    } else {
      out.push(`Time, ${timeSortOrder.toUpperCase()}`);
    }
    return out;
  }, [
    isPremium,
    firstHalfTotal1Threshold,
    fullTimeTotal2Threshold,
    fullTimeTotal3Threshold,
    showLiveOnly,
    showZeroZeroOnly,
    showFirstHalfInProgress,
    showSecondHalfInProgress,
    hideFinishedMatches,
    sortType,
    prob1hSortOrder,
    probFtSortOrder,
    probTotal3SortOrder,
    timeSortOrder,
  ]);

  const handleSort = (type: SortType, order: SortOrder) => {
    if (loading) return;
    onSetSortWithOrder(type, order);
  };

  return (
    <section className={styles.container}>
      <button
        type="button"
        className={styles.header}
        onClick={() => setIsExpanded(v => !v)}
        aria-expanded={isExpanded}
      >
        <span className={styles.headerTitle}>Filters</span>
        <span className={styles.labels}>
          {labels.map(l => (
            <span key={l} className={styles.label}>
              {l}
            </span>
          ))}
        </span>
        <span className={styles.arrow}>{isExpanded ? 'collapse' : 'expand'}</span>
      </button>

      <div
        className={`${styles.panel} ${isExpanded ? styles.panelOpen : ''}`}
        aria-hidden={!isExpanded}
        inert={!isExpanded ? true : undefined}
      >
        <div className={styles.panelInner}>
          <div className={styles.table}>
            <ProbColumn
              title={'Over 0.5\n(1st Half)'}
              threshold={firstHalfTotal1Threshold}
              onThreshold={onToggleFirstHalfFilter}
              sortType="1h_total_1"
              activeSortType={sortType}
              sortOrder={prob1hSortOrder}
              onSort={handleSort}
            />
            <ProbColumn
              title={'Over 1.5\n(Full Time)'}
              threshold={fullTimeTotal2Threshold}
              onThreshold={onToggleProbabilityFilter}
              sortType="ft_total_2"
              activeSortType={sortType}
              sortOrder={probFtSortOrder}
              onSort={handleSort}
            />
            {isPremium && (
              <ProbColumn
                title={'Over 2.5\n(Full Time)'}
                threshold={fullTimeTotal3Threshold}
                onThreshold={onToggleTotal3Filter}
                sortType="ft_total_3"
                activeSortType={sortType}
                sortOrder={probTotal3SortOrder}
                onSort={handleSort}
              />
            )}

            <div className={styles.column}>
              <div className={styles.columnTitle}>{'Sort by\nStart Time'}</div>
              <Cell />
              <Cell />
              <Cell />
              <Cell
                active={sortType === 'time' && timeSortOrder === 'asc'}
                onClick={() => handleSort('time', 'asc')}
              >
                ASC
              </Cell>
              <Cell
                active={sortType === 'time' && timeSortOrder === 'desc'}
                onClick={() => handleSort('time', 'desc')}
              >
                DESC
              </Cell>
            </div>

            <div className={styles.column}>
              <div className={styles.columnTitle}>
                {showLiveOnly ? 'Live\nFilters' : 'Finished\nMatches'}
              </div>
              {showLiveOnly ? (
                <>
                  <Cell active={showZeroZeroOnly} onClick={onToggleScoreFilter}>
                    0:0
                  </Cell>
                  <Cell
                    active={showFirstHalfInProgress}
                    onClick={onToggleFirstHalfInProgressFilter}
                  >
                    1H only
                  </Cell>
                  <Cell
                    active={showSecondHalfInProgress}
                    onClick={onToggleSecondHalfInProgressFilter}
                  >
                    2H only
                  </Cell>
                </>
              ) : (
                <>
                  <Cell
                    active={!hideFinishedMatches}
                    onClick={() => onToggleHideFinishedMatches(false)}
                  >
                    Show
                  </Cell>
                  <Cell
                    active={hideFinishedMatches}
                    onClick={() => onToggleHideFinishedMatches(true)}
                  >
                    Hide
                  </Cell>
                  <Cell />
                </>
              )}
              <Cell />
              <button
                type="button"
                className={styles.reset}
                disabled={!hasActiveFilters}
                onClick={onResetFilters}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const TopControls = memo(TopControlsComponent);
