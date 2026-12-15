import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccuracyReport } from '../components/accuracy-report/accuracy-report';
import { AppHeader } from '../components/app-header/app-header';
import { BottomControls } from '../components/bottom-controls/bottom-controls';
import { DateSelector } from '../components/date-selector/date-selector';
import { DisclaimerPopup } from '../components/disclaimer-popup/disclaimer-popup';
import { MatchesList } from '../components/matches-list/matches-list';
import { MatchRow } from '../components/match-row/match-row';
import { NoticePopup } from '../components/notice-popup/notice-popup';
import { EmptyState, LoadingState } from '../components/states/states';
import { TopControls } from '../components/top-controls/top-controls';
import { useI18n } from '../i18n';
import { useMatchesContext } from '../contexts/matches-context';
import { useTopLeaguesContext } from '../contexts/top-leagues-context';
import { useDateManagement } from '../hooks/use-date-management';
import { useFilters } from '../hooks/use-filters';
import { useMatchSelection } from '../hooks/use-match-selection';
import { UnifiedMatchesCache } from '../services/unified-cache';
import { useMatchesViewStore } from '../stores/matches-view-store';
import {
  FINISHED_STATUSES,
  NO_DAY,
  WEEKLY_REPORT_DAY,
} from '../shared/constants';
import type {
  IFixtureData,
  PredictionFilter,
  SortOrder,
} from '../shared/types';
import { filterMatchesByPrediction } from '../utils/prediction-filter-utils';
import styles from './matches-page.module.css';

const isFinished = (m: IFixtureData) =>
  FINISHED_STATUSES.includes(m.fixture.status?.short || '');

const leagueIdsOf = (matches: IFixtureData[]) =>
  new Set(matches.map(m => m.league.id));

export const MatchesPage = () => {
  const { t, formatDisplayDate } = useI18n();
  const { topLeagueIds } = useTopLeaguesContext();
  const [showDisclaimer, setShowDisclaimer] = useState(false);

  // Режим/дата/фильтры/раскрытые лиги живут в сторе: экран матча размонтирует
  // список, а «назад» должен возвращать ровно тот же экран (в т.ч. «Точность»).
  const predictionFilter = useMatchesViewStore(s => s.predictionFilter);
  const setPredictionFilter = useMatchesViewStore(s => s.setPredictionFilter);
  const isAllExpanded = useMatchesViewStore(s => s.isAllExpanded);
  const setIsAllExpanded = useMatchesViewStore(s => s.setAllExpanded);
  const expandedLeagueIds = useMatchesViewStore(s => s.expandedLeagues);
  const setExpandedLeagues = useMatchesViewStore(s => s.setExpandedLeagues);
  const expandLeagues = useMatchesViewStore(s => s.expandLeagues);
  const toggleLeague = useMatchesViewStore(s => s.toggleLeague);
  const expandedLeagues = useMemo(
    () => new Set(expandedLeagueIds),
    [expandedLeagueIds],
  );
  const {
    filters,
    currentMode,
    resetFilters,
    setLiveMode,
    setFavouritesMode,
    setScheduleMode,
    setAccuracyMode,
    toggleScoreFilter,
    toggleFirstHalfInProgressFilter,
    toggleSecondHalfInProgressFilter,
    toggleProbabilityFilter,
    toggleTotal3Filter,
    toggleFirstHalfFilter,
    toggleHideFinishedMatches,
    setSortWithOrder,
  } = useFilters();

  const {
    loadWeeklyReportData,
    getWeeklyReportMatches,
    getMatchesByDate,
    getLiveMatches,
    getFavouriteMatches,
    toggleFavourite,
    isInitialLoadComplete,
    isFavourite,
    isAppLoading,
    isWaitingForConnection,
    error,
    version,
    loadMatchesForDate,
    reloadMatchesOnAppStart,
    sl,
  } = useMatchesContext();

  const { handleSelectMatch, offlineNotice, dismissOfflineNotice } =
    useMatchSelection();
  const { today, selectedDate, availableDates, setSelectedDate } =
    useDateManagement();

  const sortOrder: SortOrder = useMemo(() => {
    switch (filters.sortType) {
      case 'time':
        return filters.timeSortOrder;
      case '1h_total_1':
        return filters.prob1hSortOrder;
      case 'ft_total_2':
        return filters.probFtSortOrder;
      case 'ft_total_3':
        return filters.probTotal3SortOrder;
      default:
        return 'asc';
    }
  }, [
    filters.sortType,
    filters.timeSortOrder,
    filters.prob1hSortOrder,
    filters.probFtSortOrder,
    filters.probTotal3SortOrder,
  ]);

  // Reset the accuracy cell filter when the context changes.
  // На монтировании (возврат с экрана матча) не сбрасываем — состояние должно
  // восстановиться ровно таким, каким пользователь его оставил.
  const filterContextKey = [
    selectedDate,
    filters.showLiveOnly,
    filters.showFavourites,
    filters.showAccuracy,
  ].join('|');
  const lastFilterContextKey = useRef(filterContextKey);

  useEffect(() => {
    if (lastFilterContextKey.current === filterContextKey) return;
    lastFilterContextKey.current = filterContextKey;
    setPredictionFilter(null);
  }, [filterContextKey, setPredictionFilter]);

  // Disclaimer: show once after the initial load.
  useEffect(() => {
    if (!isInitialLoadComplete) return;
    let cancelled = false;
    void UnifiedMatchesCache.getInstance()
      .getHasSeenDisclaimer()
      .then(hasSeen => {
        if (!cancelled && !hasSeen) setShowDisclaimer(true);
      })
      .catch(() => {
        /* ignore storage errors */
      });
    return () => {
      cancelled = true;
    };
  }, [isInitialLoadComplete]);

  const handleCloseDisclaimer = useCallback(() => {
    setShowDisclaimer(false);
    void UnifiedMatchesCache.getInstance().setHasSeenDisclaimer(true);
  }, []);

  // The context getters read from refs, `version` signals that data changed.
  const matchesToDisplay = useMemo(() => {
    if (filters.showFavourites) return getFavouriteMatches();
    if (filters.showLiveOnly) return getLiveMatches();
    if (filters.showAccuracy) {
      const all =
        selectedDate === WEEKLY_REPORT_DAY
          ? getWeeklyReportMatches()
          : getMatchesByDate(selectedDate);
      return all.filter(isFinished);
    }
    return getMatchesByDate(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    filters.showFavourites,
    filters.showLiveOnly,
    filters.showAccuracy,
    selectedDate,
    version,
    isInitialLoadComplete,
  ]);

  const filteredMatches = useMemo(() => {
    let result = matchesToDisplay;

    if (
      filters.hideFinishedMatches &&
      !filters.showAccuracy &&
      !filters.showLiveOnly
    ) {
      result = result.filter(m => !isFinished(m));
    }

    if (predictionFilter) {
      return filterMatchesByPrediction(result, predictionFilter);
    }

    if (filters.showLiveOnly) {
      if (filters.showZeroZeroOnly) {
        result = result.filter(m => m.goals.home === 0 && m.goals.away === 0);
      }
      if (filters.showFirstHalfInProgress) {
        result = result.filter(m => m.fixture.status.short === '1H');
      }
      if (filters.showSecondHalfInProgress) {
        result = result.filter(m => m.fixture.status.short === '2H');
      }
    }

    const { fullTimeTotal2Threshold, firstHalfTotal1Threshold } = filters;
    const fullTimeTotal3Threshold = filters.fullTimeTotal3Threshold;

    if (fullTimeTotal2Threshold) {
      result = result.filter(
        m => (m.evaluation?.total2Match?.probability || 0) >= fullTimeTotal2Threshold,
      );
    }
    if (firstHalfTotal1Threshold) {
      result = result.filter(
        m =>
          (m.evaluation?.total1FirstHalf?.probability || 0) >=
          firstHalfTotal1Threshold,
      );
    }
    if (fullTimeTotal3Threshold) {
      result = result.filter(
        m => (m.evaluation?.total3Match?.probability || 0) >= fullTimeTotal3Threshold,
      );
    }

    return result;
  }, [matchesToDisplay, filters, predictionFilter]);

  // ---- expand / collapse ----

  const handleToggleAllExpanded = useCallback(() => {
    const next = !isAllExpanded;
    startTransition(() => {
      setIsAllExpanded(next);
      setExpandedLeagues(next ? Array.from(leagueIdsOf(filteredMatches)) : []);
    });
  }, [isAllExpanded, filteredMatches, setIsAllExpanded, setExpandedLeagues]);

  const handleToggleLeague = useCallback(
    (leagueId: number) => {
      toggleLeague(leagueId);
    },
    [toggleLeague],
  );

  // Keep the "all expanded" flag in sync with individually toggled leagues.
  useEffect(() => {
    const ids = leagueIdsOf(filteredMatches);
    const allExpanded =
      ids.size > 0 && Array.from(ids).every(id => expandedLeagues.has(id));
    const allCollapsed = expandedLeagues.size === 0;

    if (allExpanded && !isAllExpanded) setIsAllExpanded(true);
    else if (allCollapsed && isAllExpanded) setIsAllExpanded(false);
  }, [expandedLeagues, filteredMatches, isAllExpanded, setIsAllExpanded]);

  // Live mode: auto-expand every league (including ones that appear later),
  // but never re-open a league the user collapsed manually.
  // `null` — эффект ещё не работал (вход в лайв или возврат с экрана матча):
  // раскрытые лиги уже лежат в сторе, повторно их не раскрываем.
  const liveSeenLeaguesRef = useRef<Set<number> | null>(null);
  useEffect(() => {
    if (!filters.showLiveOnly) {
      liveSeenLeaguesRef.current = null;
      return;
    }
    if (!liveSeenLeaguesRef.current) {
      liveSeenLeaguesRef.current = new Set(
        filteredMatches.map(m => m.league.id),
      );
      return;
    }
    const seen = liveSeenLeaguesRef.current;
    const fresh: number[] = [];
    filteredMatches.forEach(m => {
      if (!seen.has(m.league.id)) {
        seen.add(m.league.id);
        fresh.push(m.league.id);
      }
    });
    if (fresh.length > 0) {
      expandLeagues(fresh);
    }
  }, [filters.showLiveOnly, filteredMatches, expandLeagues]);

  // ---- mode switching ----

  const handleShowFavourites = useCallback(() => {
    if (filters.showFavourites) return;
    setFavouritesMode();
    setSelectedDate(NO_DAY);
    setIsAllExpanded(true);
    setExpandedLeagues(Array.from(leagueIdsOf(getFavouriteMatches())));
  }, [
    filters.showFavourites,
    setFavouritesMode,
    setSelectedDate,
    getFavouriteMatches,
    setIsAllExpanded,
    setExpandedLeagues,
  ]);

  const handleShowLive = useCallback(() => {
    if (filters.showLiveOnly) return;
    setLiveMode();
    setSelectedDate(NO_DAY);
    const liveIds = leagueIdsOf(getLiveMatches());
    liveSeenLeaguesRef.current = new Set(liveIds);
    setIsAllExpanded(true);
    setExpandedLeagues(Array.from(liveIds));
  }, [
    filters.showLiveOnly,
    setLiveMode,
    setSelectedDate,
    getLiveMatches,
    setIsAllExpanded,
    setExpandedLeagues,
  ]);

  const handleShowSchedule = useCallback(() => {
    if (filters.showSchedule) return;
    setScheduleMode();
    setSelectedDate(today);
    setIsAllExpanded(false);
    setExpandedLeagues([]);
  }, [
    filters.showSchedule,
    setScheduleMode,
    setSelectedDate,
    today,
    setIsAllExpanded,
    setExpandedLeagues,
  ]);

  const handleShowAccuracy = useCallback(async () => {
    if (filters.showAccuracy) return;
    const { success } = await loadWeeklyReportData();
    if (success) {
      setAccuracyMode();
      setSelectedDate(WEEKLY_REPORT_DAY);
      setIsAllExpanded(false);
      setExpandedLeagues([]);
    }
  }, [
    filters.showAccuracy,
    loadWeeklyReportData,
    setAccuracyMode,
    setSelectedDate,
    setIsAllExpanded,
    setExpandedLeagues,
  ]);

  const handlePredictionFilter = useCallback(
    (filter: PredictionFilter | null) => {
      setPredictionFilter(filter);
      if (filter) resetFilters();
    },
    [resetFilters, setPredictionFilter],
  );

  const handleDateChange = useCallback(
    async (date: string) => {
      if (date === selectedDate) return;
      const { success } =
        date === WEEKLY_REPORT_DAY
          ? await loadWeeklyReportData()
          : await loadMatchesForDate(date);
      if (success) {
        setExpandedLeagues([]);
        setIsAllExpanded(false);
        setSelectedDate(date);
      }
    },
    [
      loadMatchesForDate,
      loadWeeklyReportData,
      selectedDate,
      setSelectedDate,
      setIsAllExpanded,
      setExpandedLeagues,
    ],
  );

  const handleToggleFavourite = useCallback(
    (match: IFixtureData) => {
      const label = `${match.teams.home.name} – ${match.teams.away.name}`;
      toggleFavourite(match.fixture.id, label);
    },
    [toggleFavourite],
  );

  const renderMatchRow = (match: IFixtureData) => (
    <MatchRow
      key={`match_${match.fixture.id}`}
      match={match}
      onSelectMatch={handleSelectMatch}
      onToggleFavourite={handleToggleFavourite}
      isFavourite={isFavourite(match.fixture.id)}
      isTopLeague={topLeagueIds.includes(match.league.id)}
      sortType={filters.sortType}
      currentMode={currentMode}
      sl={sl}
    />
  );

  // ---- empty state ----

  const loading = isAppLoading;

  const emptyState = useMemo(() => {
    if (loading) return null;
    const hasBefore = matchesToDisplay.length > 0;
    const hasAfter = filteredMatches.length > 0;
    const hasActiveFilters =
      filters.fullTimeTotal2Threshold !== null ||
      filters.firstHalfTotal1Threshold !== null ||
      filters.fullTimeTotal3Threshold !== null ||
      filters.showZeroZeroOnly ||
      filters.showFirstHalfInProgress ||
      filters.showSecondHalfInProgress ||
      filters.hideFinishedMatches;

    if (hasBefore && !hasAfter && (hasActiveFilters || predictionFilter)) {
      return {
        message: filters.showFavourites
          ? t('matches.allFavFiltered')
          : filters.showLiveOnly
            ? t('matches.allLiveFiltered')
            : t('matches.allFiltered'),
        buttonText: t('matches.resetFilters'),
        onAction: () => {
          setPredictionFilter(null);
          resetFilters();
        },
      };
    }

    if (!hasBefore) {
      if (filters.showFavourites) {
        return {
          message: t('matches.noFavourites'),
          buttonText: t('matches.getFirstFromAll'),
          onAction: handleShowSchedule,
        };
      }
      if (filters.showLiveOnly) {
        return {
          message: t('matches.noLive'),
          buttonText: t('matches.goToAll'),
          onAction: handleShowSchedule,
        };
      }
      if (filters.showAccuracy) {
        return {
          message: t('matches.noFinishedAccuracy'),
        };
      }
      return {
        message: t('matches.noScheduled', {
          date: formatDisplayDate(selectedDate),
        }),
      };
    }

    return null;
  }, [
    loading,
    matchesToDisplay.length,
    filteredMatches.length,
    filters,
    predictionFilter,
    resetFilters,
    setPredictionFilter,
    handleShowSchedule,
    selectedDate,
    t,
    formatDisplayDate,
  ]);

  const isWaiting = isWaitingForConnection;
  const bootFailed = !!error && !isInitialLoadComplete && !isWaitingForConnection;
  const showAccuracyReport =
    isInitialLoadComplete &&
    filters.showAccuracy &&
    !filters.showLiveOnly &&
    !filters.showFavourites &&
    matchesToDisplay.length > 0;

  const scrollResetKey = [
    currentMode,
    selectedDate,
    predictionFilter?.type,
    predictionFilter?.threshold,
    predictionFilter?.totalType,
  ].join('|');

  const bottomViewKey = filters.showLiveOnly
    ? 'live'
    : filters.showFavourites
      ? 'favourites'
      : filters.showAccuracy
        ? 'accuracy'
        : 'schedule';

  // Анимация появления — только при реальной смене вида. Возврат с экрана
  // матча монтирует страницу заново, и анимация читалась как «моргание».
  // Ключ читаем через ref: класс не должен меняться на следующем рендере,
  // иначе CSS-анимация обрывается сразу после старта.
  const lastStageKeyRef = useRef(useMatchesViewStore.getState().stageKey);
  const setStageKey = useMatchesViewStore(s => s.setStageKey);
  const animateStage = lastStageKeyRef.current !== bottomViewKey;

  useEffect(() => {
    lastStageKeyRef.current = bottomViewKey;
    setStageKey(bottomViewKey);
  }, [bottomViewKey, setStageKey]);

  return (
    <div className={styles.page}>
      <AppHeader
        mode={currentMode}
        count={filteredMatches.length}
        selectedDate={filters.showLiveOnly ? today : selectedDate}
      />

      {isInitialLoadComplete && error && (
        <div className={styles.errorBanner} role="status">
          <span className={styles.errorDot} aria-hidden="true" />
          {t('matches.restoringConnection')}
        </div>
      )}

      <div
        key={bottomViewKey}
        className={`${styles.stage} ${animateStage ? '' : styles.stageStatic}`}
      >
        {isInitialLoadComplete && (filters.showSchedule || filters.showAccuracy) && (
          <DateSelector
            currentMode={currentMode}
            today={today}
            availableDates={availableDates}
            selectedDate={selectedDate}
            onSelectDate={date => void handleDateChange(date)}
          />
        )}

        {showAccuracyReport && (
          <AccuracyReport
            matches={matchesToDisplay}
            selectedDate={selectedDate}
            onFilterByPrediction={handlePredictionFilter}
            predictionFilter={predictionFilter}
            sl={sl}
          />
        )}

        {isInitialLoadComplete &&
          !filters.showAccuracy &&
          !filters.showFavourites && (
            <TopControls
              sortType={filters.sortType}
              timeSortOrder={filters.timeSortOrder}
              prob1hSortOrder={filters.prob1hSortOrder}
              probFtSortOrder={filters.probFtSortOrder}
              probTotal3SortOrder={filters.probTotal3SortOrder}
              firstHalfTotal1Threshold={filters.firstHalfTotal1Threshold}
              fullTimeTotal2Threshold={filters.fullTimeTotal2Threshold}
              fullTimeTotal3Threshold={filters.fullTimeTotal3Threshold}
              showLiveOnly={filters.showLiveOnly}
              showZeroZeroOnly={filters.showZeroZeroOnly}
              showFirstHalfInProgress={filters.showFirstHalfInProgress}
              showSecondHalfInProgress={filters.showSecondHalfInProgress}
              hideFinishedMatches={filters.hideFinishedMatches}
              onToggleFirstHalfFilter={toggleFirstHalfFilter}
              onToggleProbabilityFilter={toggleProbabilityFilter}
              onToggleTotal3Filter={toggleTotal3Filter}
              onToggleScoreFilter={toggleScoreFilter}
              onToggleFirstHalfInProgressFilter={toggleFirstHalfInProgressFilter}
              onToggleSecondHalfInProgressFilter={toggleSecondHalfInProgressFilter}
              onToggleHideFinishedMatches={toggleHideFinishedMatches}
              onSetSortWithOrder={setSortWithOrder}
              onResetFilters={resetFilters}
              loading={loading}
            />
          )}

        {isWaiting && (
          <EmptyState message={t('matches.waitingInternet')} />
        )}

        {bootFailed && !loading && (
          <EmptyState
            message={t('matches.checkInternet')}
            reason={error?.reason}
            buttonText={t('common.tryAgain')}
            onAction={() => void reloadMatchesOnAppStart()}
          />
        )}

        {!isWaiting && !bootFailed && isInitialLoadComplete && emptyState && (
          <EmptyState
            message={emptyState.message}
            buttonText={emptyState.buttonText}
            onAction={emptyState.onAction}
          />
        )}

        {!isWaiting && !bootFailed && !emptyState && isInitialLoadComplete && (
          <MatchesList
            matches={filteredMatches}
            sortType={filters.sortType}
            sortOrder={sortOrder}
            renderMatchRow={renderMatchRow}
            showLiveOnly={filters.showLiveOnly}
            isAllExpanded={isAllExpanded}
            expandedLeagues={expandedLeagues}
            onToggleLeague={handleToggleLeague}
            scrollResetKey={scrollResetKey}
          />
        )}
      </div>

      {/* Keeps the bottom bar pinned when a spacer is needed (loading, empty). */}
      {isInitialLoadComplete && (
        <BottomControls
          showLiveOnly={filters.showLiveOnly}
          showFavourites={filters.showFavourites}
          showAccuracy={filters.showAccuracy}
          showSchedule={filters.showSchedule}
          isAllExpanded={isAllExpanded}
          onToggleAllExpanded={handleToggleAllExpanded}
          onShowLive={handleShowLive}
          onShowFavourites={handleShowFavourites}
          onShowAllMatches={handleShowSchedule}
          onShowAccuracy={() => void handleShowAccuracy()}
          loading={loading}
        />
      )}

      {/* Never cover the boot error + Try again with the spinner. */}
      {loading && <LoadingState label={t('common.loading')} />}
      {!isInitialLoadComplete && !isWaiting && !bootFailed && (
        <LoadingState label={t('common.loading')} />
      )}

      {offlineNotice && (
        <NoticePopup
          message={t('matchDetails.requestFailed')}
          onClose={dismissOfflineNotice}
        />
      )}

      {showDisclaimer && <DisclaimerPopup onClose={handleCloseDisclaimer} />}
    </div>
  );
};
