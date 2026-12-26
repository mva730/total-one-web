import { memo, useEffect, useMemo, useState } from 'react';
import { useDayPredictionStats } from '../../hooks/use-day-prediction-stats';
import { usePremium } from '../../stores/premium';
import { useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/settings-store';
import { WEEKLY_REPORT_DAY } from '../../shared/constants';
import type { PredictionFilter } from '../../shared/types';
import { addOpacityToHex } from '../../utils/common';
import {
  getProbabilityColor,
  getProbabilityColorLight,
} from '../../utils/match-row-utils';
import styles from './accuracy-report.module.css';

import type {
  AccuracyFilterType as FilterType,
  AccuracyReportProps,
  AccuracyTotalType as TotalType,
} from './accuracy-report.types';

export type { AccuracyReportProps } from './accuracy-report.types';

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
    const { t } = useI18n();
    const theme = useSettingsStore(s => s.theme);
    const isPremium = usePremium(s => s.isPremium);
    /** Триал даёт премиум, но точность «Больше 2.5» — только платная подписка. */
    const plan = usePremium(s => s.plan);
    const showTotal3 = isPremium && plan === 'paid';
    const [isExpanded, setIsExpanded] = useState(true);
    const [activeTab, setActiveTab] = useState<TotalType>('total1');

    // Если 2.5 стала недоступна (например, платная подписка сменилась триалом),
    // не оставляем пользователя на скрытой вкладке.
    useEffect(() => {
      if (activeTab === 'total3' && !showTotal3) setActiveTab('total1');
    }, [activeTab, showTotal3]);

    const tabs: { type: TotalType; title: string; premium?: boolean }[] = [
      { type: 'total1', title: t('accuracy.tabOver05FirstHalf') },
      { type: 'total2', title: t('accuracy.tabOver15FullTime') },
      {
        type: 'total3',
        title: t('accuracy.tabOver25FullTime'),
        premium: true,
      },
    ];

    const totalLabel: Record<TotalType, string> = {
      total1: t('accuracy.totalOver05'),
      total2: t('accuracy.totalOver15'),
      total3: t('accuracy.totalOver25'),
    };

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
            ? t('accuracy.filterHit')
            : predictionFilter.type === 'miss'
              ? t('accuracy.filterMiss')
              : t('accuracy.filterAll')
        }, ${predictionFilter.threshold}%, ${
          predictionFilter.time === '1H'
            ? t('accuracy.firstHalf')
            : t('accuracy.fullTime')
        } ${totalLabel[predictionFilter.totalType]}`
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
      <section className={styles.container} data-tour="accuracy-report">
        <button
          type="button"
          className={styles.header}
          onClick={() => setIsExpanded(v => !v)}
          aria-expanded={isExpanded}
          data-tour-reflow
        >
          <span className={styles.title}>
            {t('accuracy.title')}
            <small className={styles.period}>
              {selectedDate === WEEKLY_REPORT_DAY ? t('accuracy.period7Days') : ''}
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
            <div className={styles.body}>
              <div className={styles.tabs} role="tablist">
                {tabs
                  .filter(tab => !tab.premium || showTotal3)
                  .map(tab => (
                    <button
                      key={tab.type}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.type}
                      data-tour-reflow
                      className={`${styles.tab} ${
                        activeTab === tab.type ? styles.tabActive : ''
                      }`}
                      onClick={() => handleTab(tab.type)}
                    >
                      {tab.title}
                    </button>
                  ))}
              </div>

              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t('accuracy.colThreshold')}</th>
                    <th>{t('accuracy.colHit')}</th>
                    <th>{t('accuracy.colMiss')}</th>
                    <th>{t('accuracy.colOverall')}</th>
                    <th>{t('accuracy.colAccuracy')}</th>
                    {sl && <th>{t('accuracy.colMinOdd')}</th>}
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
