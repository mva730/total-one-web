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
import { BootScreen } from '../components/boot-screen/boot-screen';
import { BootStateView } from '../components/boot-state/boot-state';
import { BottomControls } from '../components/bottom-controls/bottom-controls';
import { DateSelector } from '../components/date-selector/date-selector';
import { MatchesList } from '../components/matches-list/matches-list';
import { MatchRow } from '../components/match-row/match-row';
import { NoticePopup } from '../components/notice-popup/notice-popup';
import { EmptyState, LoadingState } from '../components/states/states';
import { TopControls } from '../components/top-controls/top-controls';
import { useI18n } from '../i18n';
import { useMatchesContext } from '../contexts/matches-context';
import { useTopLeaguesContext } from '../contexts/top-leagues-context';
import { useDateManagement } from '../hooks/use-date-management';
import { useBootState } from '../hooks/use-boot-state';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFilters } from '../hooks/use-filters';
import { useMatchSelection } from '../hooks/use-match-selection';
import { usePremium } from '../stores/premium';
import { useTourStore, type TourActions } from '../stores/tour';
import {
  MAIN_COUNTRIES_LEAGUES,
  MAIN_WORLD_LEAGUES,
} from '../shared/football-config';
import {
  FINISHED_STATUSES,
  NO_DAY,
  WEEKLY_REPORT_DAY,
} from '../shared/constants';
import type {
  IFixtureData,
  PredictionFilter,
  SortOrder,
  SortType,
} from '../shared/types';
import { filterMatchesByPrediction } from '../utils/prediction-filter-utils';
import styles from './matches-page.module.css';

const isFinished = (m: IFixtureData) =>
  FINISHED_STATUSES.includes(m.fixture.status?.short || '');

const leagueIdsOf = (matches: IFixtureData[]) =>
  new Set(matches.map(m => m.league.id));

/** Ближайшая суббота (включая сегодняшний день): в субботу всегда много матчей. */
const nearestSaturday = (from: string): string => {
  const date = new Date(`${from}T00:00:00`);
  const shift = (6 - date.getDay() + 7) % 7;
  date.setDate(date.getDate() + shift);
  return date.toLocaleDateString('en-CA');
};

export const MatchesPage = () => {
  const { t, formatDisplayDate } = useI18n();
  const { topLeagueIds } = useTopLeaguesContext();
  const [predictionFilter, setPredictionFilter] =
    useState<PredictionFilter | null>(null);
  const [isAllExpanded, setIsAllExpanded] = useState(false);
  const [expandedLeagues, setExpandedLeagues] = useState<Set<number>>(
    () => new Set(),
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
    toggleHandicapMatches,
    setSortWithOrder,
  } = useFilters();

  const isPremium = usePremium(s => s.isPremium);
  const effectiveSortType: SortType =
    !isPremium && filters.sortType === 'ft_total_3'
      ? 'time'
      : filters.sortType;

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
    error,
    version,
    loadMatchesForDate,
    reloadMatchesOnAppStart,
    connectionNotice,
    dismissConnectionNotice,
    sl,
  } = useMatchesContext();

  // Стартовые состояния — общие с экраном матча (см. useBootState).
  const { phase: bootPhase } = useBootState();

  const { handleSelectMatch, matchLoading } = useMatchSelection();
  const location = useLocation();
  const navigate = useNavigate();
  const { today, selectedDate, availableDates, setSelectedDate } =
    useDateManagement();

  // Подписка появилась на открытом приложении (оплата, триал, вход в
  // аккаунт с подпиской, поллинг): данные до этого могли прийти без платных
  // полей — перезапрашиваем стартовые дни. Спиннер здесь ожидаем.
  const prevPremiumRef = useRef(isPremium);
  useEffect(() => {
    if (isAppLoading) {
      prevPremiumRef.current = isPremium;
      return;
    }

    const wasPremium = prevPremiumRef.current;
    prevPremiumRef.current = isPremium;
    if (!wasPremium && isPremium) {
      void (async () => {
        await reloadMatchesOnAppStart();
        // Открытая дата могла быть вне трёх стартовых дней — добираем её.
        if (selectedDate === WEEKLY_REPORT_DAY) {
          await loadWeeklyReportData();
        } else {
          await loadMatchesForDate(selectedDate);
        }
      })();
    }
  }, [
    isPremium,
    isAppLoading,
    selectedDate,
    loadMatchesForDate,
    loadWeeklyReportData,
    reloadMatchesOnAppStart,
  ]);

  const sortOrder: SortOrder = useMemo(() => {
    switch (effectiveSortType) {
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
    effectiveSortType,
    filters.timeSortOrder,
    filters.prob1hSortOrder,
    filters.probFtSortOrder,
    filters.probTotal3SortOrder,
  ]);

  // Reset the accuracy cell filter when the context changes.
  useEffect(() => {
    setPredictionFilter(null);
  }, [
    selectedDate,
    filters.showLiveOnly,
    filters.showFavourites,
    filters.showAccuracy,
  ]);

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

    if (isPremium && filters.isHandicapMatch) {
      result = result.filter(m => m.isHandicapMatch === true);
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
    const fullTimeTotal3Threshold = isPremium
      ? filters.fullTimeTotal3Threshold
      : null;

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
  }, [matchesToDisplay, filters, predictionFilter, isPremium]);

  // ---- expand / collapse ----

  const handleToggleAllExpanded = useCallback(() => {
    const next = !isAllExpanded;
    startTransition(() => {
      setIsAllExpanded(next);
      setExpandedLeagues(next ? leagueIdsOf(filteredMatches) : new Set());
    });
  }, [isAllExpanded, filteredMatches]);

  const handleToggleLeague = useCallback((leagueId: number) => {
    setExpandedLeagues(prev => {
      const next = new Set(prev);
      if (next.has(leagueId)) next.delete(leagueId);
      else next.add(leagueId);
      return next;
    });
  }, []);

  // Keep the "all expanded" flag in sync with individually toggled leagues.
  useEffect(() => {
    const ids = leagueIdsOf(filteredMatches);
    const allExpanded =
      ids.size > 0 && Array.from(ids).every(id => expandedLeagues.has(id));
    const allCollapsed = expandedLeagues.size === 0;

    if (allExpanded && !isAllExpanded) setIsAllExpanded(true);
    else if (allCollapsed && isAllExpanded) setIsAllExpanded(false);
  }, [expandedLeagues, filteredMatches, isAllExpanded]);

  // Live mode: auto-expand every league (including ones that appear later),
  // but never re-open a league the user collapsed manually.
  const liveSeenLeaguesRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (!filters.showLiveOnly) {
      liveSeenLeaguesRef.current = new Set();
      return;
    }
    const fresh: number[] = [];
    filteredMatches.forEach(m => {
      if (!liveSeenLeaguesRef.current.has(m.league.id)) {
        liveSeenLeaguesRef.current.add(m.league.id);
        fresh.push(m.league.id);
      }
    });
    if (fresh.length > 0) {
      setExpandedLeagues(prev => {
        const next = new Set(prev);
        fresh.forEach(id => next.add(id));
        return next;
      });
    }
  }, [filters.showLiveOnly, filteredMatches]);

  // ---- mode switching ----

  // Последняя дата, выбранная в «Расписании». Возврат из Accuracy/LIVE/My games
  // открывает её, а не сегодняшний день.
  const scheduleDateRef = useRef(today);

  const handleShowFavourites = useCallback(() => {
    if (filters.showFavourites) return;
    setFavouritesMode();
    setSelectedDate(NO_DAY);
    setIsAllExpanded(true);
    setExpandedLeagues(leagueIdsOf(getFavouriteMatches()));
  }, [
    filters.showFavourites,
    setFavouritesMode,
    setSelectedDate,
    getFavouriteMatches,
  ]);

  const handleShowLive = useCallback(() => {
    if (filters.showLiveOnly) return;
    setLiveMode();
    setSelectedDate(NO_DAY);
    const liveIds = leagueIdsOf(getLiveMatches());
    liveSeenLeaguesRef.current = new Set(liveIds);
    setIsAllExpanded(true);
    setExpandedLeagues(liveIds);
  }, [filters.showLiveOnly, setLiveMode, setSelectedDate, getLiveMatches]);

  const handleShowAccuracy = useCallback(async () => {
    if (filters.showAccuracy) return;
    const { success } = await loadWeeklyReportData();
    if (success) {
      setAccuracyMode();
      setSelectedDate(WEEKLY_REPORT_DAY);
      setIsAllExpanded(false);
      setExpandedLeagues(new Set());
    }
  }, [
    filters.showAccuracy,
    loadWeeklyReportData,
    setAccuracyMode,
    setSelectedDate,
  ]);

  const handlePredictionFilter = useCallback(
    (filter: PredictionFilter | null) => {
      setPredictionFilter(filter);
      if (filter) resetFilters();
    },
    [resetFilters],
  );

  const handleDateChange = useCallback(
    async (date: string) => {
      if (date === selectedDate) return;
      const { success } =
        date === WEEKLY_REPORT_DAY
          ? await loadWeeklyReportData()
          : await loadMatchesForDate(date);
      if (success) {
        // Запоминаем дату именно расписания: на неё вернёмся из других режимов.
        if (filters.showSchedule) scheduleDateRef.current = date;
        setExpandedLeagues(new Set());
        setIsAllExpanded(false);
        setSelectedDate(date);
      }
    },
    [
      filters.showSchedule,
      loadMatchesForDate,
      loadWeeklyReportData,
      selectedDate,
      setSelectedDate,
    ],
  );

  // Расписание: первое нажатие включает режим и открывает последнюю выбранную
  // в нём дату (или сегодня, если дат ещё не выбирали). Повторное нажатие в
  // этом режиме возвращает к сегодняшнему дню, если ушли на другую дату.
  const handleShowSchedule = useCallback(() => {
    if (filters.showSchedule) {
      void handleDateChange(today);
      return;
    }
    setScheduleMode();
    setSelectedDate(scheduleDateRef.current);
    setIsAllExpanded(false);
    setExpandedLeagues(new Set());
  }, [
    filters.showSchedule,
    handleDateChange,
    setScheduleMode,
    setSelectedDate,
    today,
  ]);

  // Возврат по прямой ссылке на матч: открываем список на дне матча.
  // Дату передаёт экран матча в router state; применяем один раз и сразу чистим
  // state, чтобы ручной выбор даты не перебивался следующими возвратами.
  const pendingDate = (location.state as { date?: string } | null)?.date;

  useEffect(() => {
    if (!pendingDate) return;
    navigate(location.pathname, { replace: true, state: null });
    if (pendingDate !== selectedDate) void handleDateChange(pendingDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDate]);

  const handleToggleFavourite = useCallback(
    (match: IFixtureData) => {
      const label = `${match.teams.home.name} – ${match.teams.away.name}`;
      toggleFavourite(match.fixture.id, label);
    },
    [toggleFavourite],
  );

  // ---- сценарный онбординг ----
  // Тур живёт в сторе и вызывает действия страницы; ниже они регистрируются
  // один раз, а замыкания обновляются после каждой отрисовки — так шаги
  // всегда видят актуальные фильтры, дату и список.
  const registerTourActions = useTourStore(s => s.registerActions);
  const requestFiltersExpand = useTourStore(s => s.requestFiltersExpand);
  const requestFiltersCollapse = useTourStore(
    s => s.requestFiltersCollapse,
  );
  const filtersExpand = useTourStore(s => s.filtersExpand);
  const filtersCollapse = useTourStore(s => s.filtersCollapse);
  const isTourRunning = useTourStore(s => s.status === 'running');
  const setTourBusy = useTourStore(s => s.setBusy);

  // Пока идёт онбординг, список всегда в развёрнутом состоянии — без эффектов
  // и лишних перерисовок: просто считаем все лиги раскрытыми.
  const tourExpandedLeagues = useMemo(
    () => (isTourRunning ? leagueIdsOf(filteredMatches) : expandedLeagues),
    [isTourRunning, filteredMatches, expandedLeagues],
  );
  const tourAllExpanded = isTourRunning || isAllExpanded;

  const tourActionsRef = useRef<TourActions | null>(null);

  useEffect(() => {
    tourActionsRef.current = {
      // Старт тура — ближайшая суббота (там всегда много матчей), чистые
      // фильтры и раскрытые лиги, чтобы строка с вероятностями была на экране.
      goToTourDay: async () => {
        setPredictionFilter(null);
        resetFilters();
        setExpandedLeagues(new Set());
        setIsAllExpanded(false);
        setScheduleMode();

        const tourDate = nearestSaturday(today);
        const { success } = await loadMatchesForDate(tourDate);
        if (!success) return;

        setSelectedDate(tourDate);
        setIsAllExpanded(true);
        setExpandedLeagues(leagueIdsOf(getMatchesByDate(tourDate)));
      },
      // Возврат назад с шагов матча/точности: режим расписания, дату тура
      // (субботу) не трогаем. Но если в выбранной дате лежит маркер отчёта
      // точности ('LAST 7 DAYS'), подставляем день тура — иначе «Invalid Date».
      ensureSchedule: () => {
        if (!filters.showSchedule) setScheduleMode();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
          setSelectedDate(nearestSaturday(today));
        }
      },
      // Выход из тура: расписание на сегодня.
      goToToday: () => {
        if (!filters.showSchedule) setScheduleMode();
        if (selectedDate !== today) setSelectedDate(today);
      },
      openFilters: () => requestFiltersExpand(),
      closeFilters: () => requestFiltersCollapse(),
      // Показательный матч для шагов «как анализируется» и «форма»: избранная
      // игра, иначе — по порядку групп списка (избранные турниры, мировые и
      // топовые лиги, крупные лиги и кубки стран), иначе первый в списке.
      openExampleMatch: async () => {
        // Берём расписание дня тура напрямую из контекста: так выбор не
        // зависит от текущего режима (точность/лайв) и от порядка отрисовки.
        const list = getMatchesByDate(nearestSaturday(today));
        const favouriteIds = new Set(
          getFavouriteMatches().map(m => m.fixture.id),
        );
        const match =
          list.find(m => favouriteIds.has(m.fixture.id)) ??
          list.find(m => topLeagueIds.includes(m.league.id)) ??
          list.find(m => MAIN_WORLD_LEAGUES.includes(m.league.id)) ??
          list.find(m => MAIN_COUNTRIES_LEAGUES.includes(m.league.id)) ??
          list[0];
        if (!match) return;
        // Уже на этом матче (шаг «назад» между вкладками и показателями) —
        // не пушим историю повторно.
        if (location.pathname === `/match/${match.fixture.id}`) return;
        await handleSelectMatch(match, { fromTour: true });
      },
      backToList: () => {
        if (location.pathname !== '/') navigate('/');
      },
      openAccuracy: async () => {
        await handleShowAccuracy();
      },
    };
  });

  useEffect(() => {
    registerTourActions({
      goToTourDay: () => tourActionsRef.current?.goToTourDay(),
      ensureSchedule: () => tourActionsRef.current?.ensureSchedule(),
      goToToday: () => tourActionsRef.current?.goToToday(),
      openFilters: () => tourActionsRef.current?.openFilters(),
      closeFilters: () => tourActionsRef.current?.closeFilters(),
      openExampleMatch: () => tourActionsRef.current?.openExampleMatch(),
      backToList: () => tourActionsRef.current?.backToList(),
      openAccuracy: () => tourActionsRef.current?.openAccuracy(),
    });
  }, [registerTourActions]);

  const renderMatchRow = (match: IFixtureData) => (
    <MatchRow
      key={`match_${match.fixture.id}`}
      match={match}
      onSelectMatch={handleSelectMatch}
      onToggleFavourite={handleToggleFavourite}
      isFavourite={isFavourite(match.fixture.id)}
      isTopLeague={topLeagueIds.includes(match.league.id)}
      sortType={effectiveSortType}
      sl={sl}
    />
  );

  // ---- empty state ----

  // Минимум 200 мс держат сами загрузчики (waitForMinLoading в контексте):
  // isAppLoading снимается ровно в момент применения данных, поэтому контент
  // меняется одновременно с исчезновением спиннера.
  // Пока ждём появления сети — есть свой экран «Ожидание подключения…»,
  // спиннер поверх него не нужен. Плюс спиннер, пока грузим детали матча.
  const loading = (isAppLoading || matchLoading) && bootPhase !== 'waiting';

  // Онбординг знает о загрузке напрямую: пока идут данные, подпись скрыта.
  useEffect(() => {
    setTourBusy(loading);
  }, [loading, setTourBusy]);


  const emptyState = useMemo(() => {
    if (loading) return null;
    const hasBefore = matchesToDisplay.length > 0;
    const hasAfter = filteredMatches.length > 0;
    const hasActiveFilters =
      filters.fullTimeTotal2Threshold !== null ||
      filters.firstHalfTotal1Threshold !== null ||
      (isPremium && filters.fullTimeTotal3Threshold !== null) ||
      filters.showZeroZeroOnly ||
      filters.showFirstHalfInProgress ||
      filters.showSecondHalfInProgress ||
      filters.hideFinishedMatches ||
      (isPremium && filters.isHandicapMatch);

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
    isPremium,
    predictionFilter,
    resetFilters,
    handleShowSchedule,
    selectedDate,
    t,
    formatDisplayDate,
  ]);

  const isWaiting = bootPhase === 'waiting';
  const bootFailed = bootPhase === 'error';
  const bootLoading = bootPhase === 'loading';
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

  // Пока старт не готов — только кнопка настроек и состояние загрузки.
  if (bootPhase !== 'ready') return <BootScreen />;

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

      <div key={bottomViewKey} className={styles.stage}>
        {isInitialLoadComplete && (filters.showSchedule || filters.showAccuracy) && (
          <DateSelector
            currentMode={currentMode}
            today={today}
            availableDates={availableDates}
            selectedDate={selectedDate}
            onSelectDate={date => void handleDateChange(date)}
            locked={isTourRunning}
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
              sortType={effectiveSortType}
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
              isHandicapMatch={filters.isHandicapMatch}
              onToggleFirstHalfFilter={toggleFirstHalfFilter}
              onToggleProbabilityFilter={toggleProbabilityFilter}
              onToggleTotal3Filter={toggleTotal3Filter}
              onToggleScoreFilter={toggleScoreFilter}
              onToggleFirstHalfInProgressFilter={toggleFirstHalfInProgressFilter}
              onToggleSecondHalfInProgressFilter={toggleSecondHalfInProgressFilter}
              onToggleHideFinishedMatches={toggleHideFinishedMatches}
              onToggleHandicapMatches={toggleHandicapMatches}
              onSetSortWithOrder={setSortWithOrder}
              onResetFilters={resetFilters}
              loading={isAppLoading}
              expandSignal={filtersExpand}
              collapseSignal={filtersCollapse}
            />
          )}

        {(isWaiting || (bootFailed && !loading)) && <BootStateView />}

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
            sortType={effectiveSortType}
            sortOrder={sortOrder}
            renderMatchRow={renderMatchRow}
            showLiveOnly={filters.showLiveOnly}
            isAllExpanded={tourAllExpanded}
            expandedLeagues={tourExpandedLeagues}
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
          isAllExpanded={tourAllExpanded}
          onToggleAllExpanded={handleToggleAllExpanded}
          onShowLive={handleShowLive}
          onShowFavourites={handleShowFavourites}
          onShowAllMatches={handleShowSchedule}
          onShowAccuracy={() => void handleShowAccuracy()}
          tourActive={isTourRunning}
        />
      )}

      {/* Never cover the boot error + Try again with the spinner. */}
      {loading && <LoadingState label={t('common.processingData')} />}
      {bootLoading && <LoadingState label={t('common.processingData')} />}

      {connectionNotice && (
        <NoticePopup
          message={t('matchDetails.requestFailed')}
          onClose={dismissConnectionNotice}
        />
      )}
    </div>
  );
};
