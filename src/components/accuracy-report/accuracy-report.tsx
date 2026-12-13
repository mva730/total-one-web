import { memo, useMemo, useState } from 'react';
import { useDayPredictionStats } from '../../hooks/use-day-prediction-stats';
import { usePremium } from '../../stores/premium';
import { useThemeStore } from '../../stores/theme-store';
import type { IFixtureData, PredictionFilter } from '../../types';
import { WEEKLY_REPORT_DAY } from '../../types/constants';
import { addOpacityToHex } from '../../utils/common';
import {
  getProbabilityColor,
  getProbabilityColorLight,
} from '../../utils/match-row-utils';
import styles from './accuracy-report.module.css';

type TotalType = PredictionFilter['totalType'];
type FilterType = PredictionFilter['type'];

export interface AccuracyReportProps {
  matches: IFixtureData[];
  selectedDate: string;
  /** Called with a filter when a hit/miss/overall cell is clicked, null to clear. */
  onFilterByPrediction?: (filter: PredictionFilter | null) => void;
  /** Currently applied filter (controlled by the parent). */
  predictionFilter: PredictionFilter | null;
  /** Server flag: shows the "Min Odd" column. */
  sl?: boolean;
}

const TABS: { type: TotalType; title: string; premium?: boolean }[] = [
  { type: 'total1', title: 'Over 0.5 (1st Half)' },
  { type: 'total2', title: 'Over 1.5 (Full Time)' },
  { type: 'total3', title: 'Over 2.5 (Full Time)', premium: true },
];

const TOTAL_LABEL: Record<TotalType, string> = {
  total1: 'Over 0.5',
  total2: 'Over 1.5',
  total3: 'Over 2.5',
};

const minOdd = (hit: number, miss: number): string => {
  const total = hit + miss;
  if (total === 0 || hit === 0) return '—';
  return (total / hit).toFixed(2);
};

export const AccuracyReport = memo(
  ({
    matches,
    selectedDate,
    onFilterByPrediction,
    predictionFilter,
    sl = false,
  }: AccuracyReportProps) => {
    const theme = useThemeStore(s => s.theme);
    const isPremium = usePremium(s => s.isPremium);
    const [isExpanded, setIsExpanded] = useState(true);
    const [activeTab, setActiveTab] = useState<TotalType>('total1');

    const { stats, error } = useDayPredictionStats(matches);
    const colorFn =
      theme === 'dark' ? getProbabilityColor : getProbabilityColorLight;

    const rows = useMemo(
      () =>
        stats
          .filter(s => s.totalType === activeTab)
          .sort((a, b) => b.threshold - a.threshold),
      [stats, activeTab],
    );

    if (error || stats.length === 0) return null;

    const isActive = (type: FilterType, threshold: number) =>
      predictionFilter?.type === type &&
      predictionFilter.threshold === threshold &&
      predictionFilter.totalType === activeTab;

    const handleCell = (
      type: FilterType,
      threshold: number,
      time: PredictionFilter['time'],
      count: number,
    ) => {
      if (isActive(type, threshold)) {
        onFilterByPrediction?.(null);
        return;
      }
      onFilterByPrediction?.({
        type,
        threshold,
        time,
        totalType: activeTab,
        count,
      });
    };

    const handleTab = (tab: TotalType) => {
      if (tab === activeTab) return;
      setActiveTab(tab);
      if (predictionFilter) onFilterByPrediction?.(null);
    };

    const filterLabel = predictionFilter
      ? `${
          predictionFilter.type === 'hit'
            ? 'Hit'
            : predictionFilter.type === 'miss'
              ? 'Miss'
              : 'All'
        }, ${predictionFilter.threshold}%, ${
          predictionFilter.time === '1H' ? 'First Half' : 'Full Time'
        } ${TOTAL_LABEL[predictionFilter.totalType]}`
      : null;

    const renderCount = (
      type: FilterType,
      threshold: number,
      time: PredictionFilter['time'],
      count: number,
    ) => {
      const active = isActive(type, threshold);
      return (
        <button
          type="button"
          className={`${styles.count} ${
            active ? styles[`active_${type}`] : ''
          }`}
          disabled={count === 0}
          aria-pressed={active}
          onClick={() => handleCell(type, threshold, time, count)}
        >
          {count}
        </button>
      );
    };

    return (
      <section className={styles.container}>
        <button
          type="button"
          className={styles.header}
          onClick={() => setIsExpanded(v => !v)}
          aria-expanded={isExpanded}
        >
          <span className={styles.title}>
            Accuracy
            <small className={styles.period}>
              {selectedDate === WEEKLY_REPORT_DAY ? ' · 7 days' : ''}
            </small>
          </span>
          {filterLabel && (
            <span
              className={`${styles.filterLabel} ${
                predictionFilter?.type === 'miss'
                  ? styles.filterLabelMiss
                  : predictionFilter?.type === 'overall'
                    ? styles.filterLabelOverall
                    : ''
              }`}
            >
              {filterLabel}
            </span>
          )}
          <span className={styles.arrow}>{isExpanded ? 'collapse' : 'expand'}</span>
        </button>

        <div
          className={`${styles.panel} ${isExpanded ? styles.panelOpen : ''}`}
          aria-hidden={!isExpanded}
          inert={!isExpanded ? true : undefined}
        >
          <div className={styles.panelInner}>
            <div className={styles.body}>
              <div className={styles.tabs} role="tablist">
                {TABS.filter(t => !t.premium || isPremium).map(t => (
                  <button
                    key={t.type}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === t.type}
                    className={`${styles.tab} ${
                      activeTab === t.type ? styles.tabActive : ''
                    }`}
                    onClick={() => handleTab(t.type)}
                  >
                    {t.title}
                  </button>
                ))}
              </div>

              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Threshold</th>
                    <th>Hit</th>
                    <th>Miss</th>
                    <th>Overall</th>
                    <th>Accuracy</th>
                    {sl && <th>Min Odd</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(stat => {
                    const overall = stat.hitMatches + stat.missMatches;
                    const hasData = overall > 0;
                    const thresholdColor = colorFn(stat.threshold);
                    const accuracyColor = colorFn(stat.accuracy);
                    return (
                      <tr key={`${stat.threshold}-${stat.totalType}`}>
                        <td>
                          <span
                            className={styles.pill}
                            style={{
                              color: thresholdColor,
                              backgroundColor: addOpacityToHex(
                                thresholdColor,
                                0.2,
                              ),
                            }}
                          >
                            {stat.threshold}
                          </span>
                        </td>
                        <td>
                          {renderCount(
                            'hit',
                            stat.threshold,
                            stat.time,
                            stat.hitMatches,
                          )}
                        </td>
                        <td>
                          {renderCount(
                            'miss',
                            stat.threshold,
                            stat.time,
                            stat.missMatches,
                          )}
                        </td>
                        <td>
                          {renderCount(
                            'overall',
                            stat.threshold,
                            stat.time,
                            overall,
                          )}
                        </td>
                        <td>
                          {hasData ? (
                            <span
                              className={styles.pill}
                              style={{
                                color: accuracyColor,
                                backgroundColor: addOpacityToHex(
                                  accuracyColor,
                                  0.2,
                                ),
                              }}
                            >
                              {stat.accuracy}%
                            </span>
                          ) : (
                            <span className={styles.empty}>—</span>
                          )}
                        </td>
                        {sl && (
                          <td>
                            {hasData && stat.hitMatches > 0 ? (
                              <span
                                className={styles.pill}
                                style={{
                                  color: accuracyColor,
                                  backgroundColor: addOpacityToHex(
                                    accuracyColor,
                                    0.2,
                                  ),
                                }}
                              >
                                {minOdd(stat.hitMatches, stat.missMatches)}
                              </span>
                            ) : (
                              <span className={styles.empty}>—</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    );
  },
);
