import { memo, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { usePremium } from '../../stores/premium';
import type { SortOrder, SortType } from '../../shared/types';
import styles from './top-controls.module.css';
import type { TopControlsProps } from './top-controls.types';
import { TOP_CONTROL_THRESHOLDS as THRESHOLDS } from './top-controls.types';

export type { TopControlsProps } from './top-controls.types';

const Cell = ({
  children,
  active = false,
  onClick,
  disabled,
  title,
}: {
  children?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
}) =>
  onClick ? (
    <button
      type="button"
      className={`${styles.cell} ${active ? styles.cellActive : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={title}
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
  const { t } = useI18n();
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
        {t('common.asc')}
      </Cell>
      <Cell active={sortActive && sortOrder === 'desc'} onClick={() => onSort(sortType, 'desc')}>
        {t('common.desc')}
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
  isHandicapMatch = false,
  onToggleFirstHalfFilter,
  onToggleProbabilityFilter,
  onToggleTotal3Filter,
  onToggleScoreFilter,
  onToggleFirstHalfInProgressFilter,
  onToggleSecondHalfInProgressFilter,
  onToggleHideFinishedMatches,
  onToggleHandicapMatches,
  onSetSortWithOrder,
  onResetFilters,
  loading,
  expandSignal,
  collapseSignal,
}: TopControlsProps) => {
  const [isExpanded, setIsExpanded] = useState(false);

  // Тур просит развернуть панель: сигнал приходит счётчиком, чтобы повторный
  // запуск снова раскрывал её, даже если человек её свернул.
  useEffect(() => {
    if (expandSignal) setIsExpanded(true);
  }, [expandSignal]);

  useEffect(() => {
    if (collapseSignal) setIsExpanded(false);
  }, [collapseSignal]);
  const { t } = useI18n();
  const isPremium = usePremium(s => s.isPremium);

  const hasActiveFilters =
    firstHalfTotal1Threshold !== null ||
    fullTimeTotal2Threshold !== null ||
    fullTimeTotal3Threshold !== null ||
    showZeroZeroOnly ||
    showFirstHalfInProgress ||
    showSecondHalfInProgress ||
    hideFinishedMatches ||
    (isPremium && isHandicapMatch) ||
    sortType !== 'time' ||
    timeSortOrder !== 'asc' ||
    prob1hSortOrder !== 'asc' ||
    probFtSortOrder !== 'asc' ||
    probTotal3SortOrder !== 'asc';

  const labels = useMemo(() => {
    const out: string[] = [];
    const sortOrderLabel = (order: string) =>
      order === 'asc' ? t('common.asc') : t('common.desc');

    if (firstHalfTotal1Threshold !== null) {
      out.push(
        t('filters.chip1hProb', { pct: firstHalfTotal1Threshold }),
      );
    }
    if (fullTimeTotal2Threshold !== null) {
      out.push(
        t('filters.chipFt15Prob', { pct: fullTimeTotal2Threshold }),
      );
    }
    if (isPremium && fullTimeTotal3Threshold !== null) {
      out.push(
        t('filters.chipFt25Prob', { pct: fullTimeTotal3Threshold }),
      );
    }
    if (showLiveOnly) {
      if (showZeroZeroOnly) out.push('0:0');
      if (showFirstHalfInProgress) out.push(t('filters.chip1hOnly'));
      if (showSecondHalfInProgress) out.push(t('filters.chip2hOnly'));
    } else if (hideFinishedMatches) {
      out.push(t('filters.chipHideFinished'));
    }
    if (isPremium && isHandicapMatch) {
      out.push(t('filters.chipHandicap'));
    }
    if (sortType === '1h_total_1') {
      out.push(
        t('filters.chipSort1h', { order: sortOrderLabel(prob1hSortOrder) }),
      );
    } else if (sortType === 'ft_total_2') {
      out.push(
        t('filters.chipSortFt15', { order: sortOrderLabel(probFtSortOrder) }),
      );
    } else if (sortType === 'ft_total_3') {
      out.push(
        t('filters.chipSortFt25', { order: sortOrderLabel(probTotal3SortOrder) }),
      );
    } else {
      out.push(
        t('filters.chipSortTime', { order: sortOrderLabel(timeSortOrder) }),
      );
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
    isHandicapMatch,
    sortType,
    prob1hSortOrder,
    probFtSortOrder,
    probTotal3SortOrder,
    timeSortOrder,
    t,
  ]);

  const handleSort = (type: SortType, order: SortOrder) => {
    if (loading) return;
    onSetSortWithOrder(type, order);
  };

  return (
    // data-tour — якорь шага «фильтры»: подсвечиваем блок целиком вместе с
    // шапкой, где написано «Фильтры» и активные чипы.
    <section className={styles.container} data-tour="filter-thresholds">
      <button
        type="button"
        className={styles.header}
        onClick={() => setIsExpanded(v => !v)}
        aria-expanded={isExpanded}
        // Тур: после такого нажатия экран перекладывается — подпись прячется.
        data-tour-reflow
      >
        <span className={styles.headerTitle}>{t('filters.title')}</span>
        <span className={styles.labels}>
          {labels.map(l => (
            <span key={l} className={styles.label}>
              {l}
            </span>
          ))}
        </span>
        <span className={styles.arrow}>
          {isExpanded ? t('common.collapse') : t('common.expand')}
        </span>
      </button>

      <div
        className={`${styles.panel} ${isExpanded ? styles.panelOpen : ''}`}
        aria-hidden={!isExpanded}
        inert={!isExpanded ? true : undefined}
      >
        <div className={styles.panelInner}>
          <div className={styles.table}>
            <ProbColumn
              title={t('filters.over05FirstHalf')}
              threshold={firstHalfTotal1Threshold}
              onThreshold={onToggleFirstHalfFilter}
              sortType="1h_total_1"
              activeSortType={sortType}
              sortOrder={prob1hSortOrder}
              onSort={handleSort}
            />
            <ProbColumn
              title={t('filters.over15FullTime')}
              threshold={fullTimeTotal2Threshold}
              onThreshold={onToggleProbabilityFilter}
              sortType="ft_total_2"
              activeSortType={sortType}
              sortOrder={probFtSortOrder}
              onSort={handleSort}
            />
            {isPremium && (
              <ProbColumn
                title={t('filters.over25FullTime')}
                threshold={fullTimeTotal3Threshold}
                onThreshold={onToggleTotal3Filter}
                sortType="ft_total_3"
                activeSortType={sortType}
                sortOrder={probTotal3SortOrder}
                onSort={handleSort}
              />
            )}

            <div className={styles.column}>
              <div className={styles.columnTitle}>{t('filters.sortByStart')}</div>
              <Cell />
              <Cell />
              <Cell />
              <Cell
                active={sortType === 'time' && timeSortOrder === 'asc'}
                onClick={() => handleSort('time', 'asc')}
              >
                {t('common.asc')}
              </Cell>
              <Cell
                active={sortType === 'time' && timeSortOrder === 'desc'}
                onClick={() => handleSort('time', 'desc')}
              >
                {t('common.desc')}
              </Cell>
            </div>

            <div className={styles.column}>
              <div className={styles.columnTitle}>
                {showLiveOnly
                  ? t('filters.liveFilters')
                  : t('filters.finishedMatches')}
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
                    {t('filters.half1Only')}
                  </Cell>
                  <Cell
                    active={showSecondHalfInProgress}
                    onClick={onToggleSecondHalfInProgressFilter}
                  >
                    {t('filters.half2Only')}
                  </Cell>
                </>
              ) : (
                <>
                  <Cell
                    active={!hideFinishedMatches}
                    onClick={() => onToggleHideFinishedMatches(false)}
                  >
                    {t('common.show')}
                  </Cell>
                  <Cell
                    active={hideFinishedMatches}
                    onClick={() => onToggleHideFinishedMatches(true)}
                  >
                    {t('common.hide')}
                  </Cell>
                  <Cell />
                </>
              )}
              {/* Без HCP оставляем пустую строку, чтобы Reset оставался
                  последним и колонки не разъезжались по высоте. */}
              {isPremium ? (
                <Cell
                  active={isHandicapMatch}
                  onClick={onToggleHandicapMatches}
                  title={t('filters.chipHandicap')}
                >
                  <span className={styles.cellHandicap}>
                    {t('filters.handicap')}
                  </span>
                </Cell>
              ) : (
                <Cell />
              )}
              <button
                type="button"
                className={styles.reset}
                disabled={!hasActiveFilters}
                onClick={onResetFilters}
              >
                {t('filters.reset')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const TopControls = memo(TopControlsComponent);
