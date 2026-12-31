import {
	startTransition,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import { useI18n } from '../i18n';
import { useMatchesContext } from '../contexts/matches-context';
import { useTopLeaguesContext } from '../contexts/top-leagues-context';
import { useDateManagement } from '../hooks/use-date-management';
import { useBootState } from '../hooks/use-boot-state';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFilters } from '../hooks/use-filters';
import { useMatchSelection } from '../hooks/use-match-selection';
import { usePremium } from '../stores/premium';
import { NO_DAY, WEEKLY_REPORT_DAY } from '../shared/constants';
import type {
	IFixtureData,
	PredictionFilter,
	SortOrder,
	SortType,
} from '../shared/types';
import { filterMatchesByPrediction } from '../utils/prediction-filter-utils';
import { isFinished, leagueIdsOf } from './matches-page-utils';
import { useMatchesTour } from './use-matches-tour';

export const useMatchesPage = () => {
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
	} = useFilters();

	const isPremium = usePremium((s) => s.isPremium);
	// Список всегда идёт по времени начала, по возрастанию.
	const effectiveSortType: SortType = 'time';
	const sortOrder: SortOrder = 'asc';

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
		// Пока список грузится, не фиксируем статус: иначе покупка во время
		// загрузки запишет isPremium и после спиннера перезапрос уже не случится.
		if (isAppLoading) {
			return;
		}

		const wasPremium = prevPremiumRef.current;
		prevPremiumRef.current = isPremium;
		if (wasPremium !== isPremium) {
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

	// Reset the accuracy cell filter when the context changes.
	useEffect(() => {
		setPredictionFilter(null);
	}, [
		selectedDate,
		filters.showLiveOnly,
		filters.showFavourites,
		filters.showAccuracy,
	]);

	// Без премиума порог 90 в отчёте скрыт: оставшийся фильтр по нему снимаем.
	useEffect(() => {
		if (!isPremium && predictionFilter?.threshold === 90) {
			setPredictionFilter(null);
		}
	}, [isPremium, predictionFilter]);

	// The context getters read from refs, `version` signals that data changed.
	const matchesToDisplay = useMemo(() => {
		if (filters.showFavourites) {
			return getFavouriteMatches();
		}
		if (filters.showLiveOnly) {
			return getLiveMatches();
		}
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
			result = result.filter((m) => !isFinished(m));
		}

		if (isPremium && filters.isHandicapMatch) {
			result = result.filter((m) => m.isHandicapMatch === true);
		}

		if (predictionFilter && (isPremium || predictionFilter.threshold !== 90)) {
			return filterMatchesByPrediction(result, predictionFilter);
		}

		if (filters.showLiveOnly) {
			if (filters.showZeroZeroOnly) {
				result = result.filter((m) => m.goals.home === 0 && m.goals.away === 0);
			}
			if (filters.showFirstHalfInProgress) {
				result = result.filter((m) => m.fixture.status.short === '1H');
			}
			if (filters.showSecondHalfInProgress) {
				// HT относим ко второму тайму: перерыв уже после первого
				result = result.filter((m) =>
					['2H', 'HT'].includes(m.fixture.status.short),
				);
			}
		}

		const visibleThreshold = (value: number | null) =>
			value === 90 && !isPremium ? null : value;
		const fullTimeTotal2Threshold = visibleThreshold(
			filters.fullTimeTotal2Threshold,
		);
		const firstHalfTotal1Threshold = visibleThreshold(
			filters.firstHalfTotal1Threshold,
		);
		const fullTimeTotal3Threshold = isPremium
			? visibleThreshold(filters.fullTimeTotal3Threshold)
			: null;

		if (fullTimeTotal2Threshold) {
			result = result.filter(
				(m) =>
					(m.evaluation?.total2Match?.probability || 0) >=
					fullTimeTotal2Threshold,
			);
		}
		if (firstHalfTotal1Threshold) {
			result = result.filter(
				(m) =>
					(m.evaluation?.total1FirstHalf?.probability || 0) >=
					firstHalfTotal1Threshold,
			);
		}
		if (fullTimeTotal3Threshold) {
			result = result.filter(
				(m) =>
					(m.evaluation?.total3Match?.probability || 0) >=
					fullTimeTotal3Threshold,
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
		setExpandedLeagues((prev) => {
			const next = new Set(prev);
			if (next.has(leagueId)) {
				next.delete(leagueId);
			} else {
				next.add(leagueId);
			}
			return next;
		});
	}, []);

	// Keep the "all expanded" flag in sync with individually toggled leagues.
	useEffect(() => {
		const ids = leagueIdsOf(filteredMatches);
		const allExpanded =
			ids.size > 0 && Array.from(ids).every((id) => expandedLeagues.has(id));
		const allCollapsed = expandedLeagues.size === 0;

		if (allExpanded && !isAllExpanded) {
			setIsAllExpanded(true);
		} else if (allCollapsed && isAllExpanded) {
			setIsAllExpanded(false);
		}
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
		filteredMatches.forEach((m) => {
			if (!liveSeenLeaguesRef.current.has(m.league.id)) {
				liveSeenLeaguesRef.current.add(m.league.id);
				fresh.push(m.league.id);
			}
		});
		if (fresh.length > 0) {
			setExpandedLeagues((prev) => {
				const next = new Set(prev);
				fresh.forEach((id) => next.add(id));
				return next;
			});
		}
	}, [filters.showLiveOnly, filteredMatches]);

	// ---- mode switching ----

	// Последняя дата, выбранная в «Расписании». Возврат из Accuracy/LIVE/My games
	// открывает её, а не сегодняшний день.
	const scheduleDateRef = useRef(today);

	const handleShowFavourites = useCallback(() => {
		if (filters.showFavourites) {
			return;
		}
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
		if (filters.showLiveOnly) {
			return;
		}
		setLiveMode();
		setSelectedDate(NO_DAY);
		const liveIds = leagueIdsOf(getLiveMatches());
		liveSeenLeaguesRef.current = new Set(liveIds);
		setIsAllExpanded(true);
		setExpandedLeagues(liveIds);
	}, [filters.showLiveOnly, setLiveMode, setSelectedDate, getLiveMatches]);

	const handleShowAccuracy = useCallback(async () => {
		if (filters.showAccuracy) {
			return;
		}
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
			if (filter) {
				resetFilters();
			}
		},
		[resetFilters],
	);

	const handleDateChange = useCallback(
		async (date: string) => {
			if (date === selectedDate) {
				return;
			}
			const { success } =
				date === WEEKLY_REPORT_DAY
					? await loadWeeklyReportData()
					: await loadMatchesForDate(date);
			if (success) {
				// Запоминаем дату именно расписания: на неё вернёмся из других режимов.
				if (filters.showSchedule) {
					scheduleDateRef.current = date;
				}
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
		if (!pendingDate) {
			return;
		}
		navigate(location.pathname, { replace: true, state: null });
		if (pendingDate !== selectedDate) {
			void handleDateChange(pendingDate);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [pendingDate]);

	const handleToggleFavourite = useCallback(
		(match: IFixtureData) => {
			const label = `${match.teams.home.name} – ${match.teams.away.name}`;
			toggleFavourite(match.fixture.id, label);
		},
		[toggleFavourite],
	);

	const {
		filtersExpand,
		filtersCollapse,
		tourExpandedLeagues,
		tourAllExpanded,
		setTourBusy,
	} = useMatchesTour({
		today,
		selectedDate,
		setSelectedDate,
		filters,
		resetFilters,
		setScheduleMode,
		setPredictionFilter,
		setExpandedLeagues,
		setIsAllExpanded,
		expandedLeagues,
		isAllExpanded,
		filteredMatches,
		loadMatchesForDate,
		getMatchesByDate,
		getFavouriteMatches,
		handleSelectMatch,
		handleShowAccuracy,
	});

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
		if (loading) {
			return null;
		}
		const hasBefore = matchesToDisplay.length > 0;
		const hasAfter = filteredMatches.length > 0;
		const thresholdActive = (value: number | null) =>
			value !== null && (isPremium || value !== 90);
		const hasActiveFilters =
			thresholdActive(filters.fullTimeTotal2Threshold) ||
			thresholdActive(filters.firstHalfTotal1Threshold) ||
			(isPremium && thresholdActive(filters.fullTimeTotal3Threshold)) ||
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
					buttonText: t('matches.goToAll'),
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


	return {
		t,
		bootPhase,
		currentMode,
		filteredMatches,
		today,
		selectedDate,
		isInitialLoadComplete,
		error,
		bottomViewKey,
		filters,
		availableDates,
		handleDateChange,
		showAccuracyReport,
		matchesToDisplay,
		handlePredictionFilter,
		predictionFilter,
		sl,
		effectiveSortType,
		filtersExpand,
		filtersCollapse,
		toggleFirstHalfFilter,
		toggleProbabilityFilter,
		toggleTotal3Filter,
		toggleScoreFilter,
		toggleFirstHalfInProgressFilter,
		toggleSecondHalfInProgressFilter,
		toggleHideFinishedMatches,
		toggleHandicapMatches,
		resetFilters,
		isAppLoading,
		isWaiting,
		bootFailed,
		loading,
		emptyState,
		handleSelectMatch,
		handleToggleFavourite,
		isFavourite,
		topLeagueIds,
		sortOrder,
		tourAllExpanded,
		tourExpandedLeagues,
		handleToggleLeague,
		scrollResetKey,
		handleToggleAllExpanded,
		handleShowLive,
		handleShowFavourites,
		handleShowSchedule,
		handleShowAccuracy,
		bootLoading,
		connectionNotice,
		dismissConnectionNotice,
	};
};
