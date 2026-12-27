import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTopLeaguesContext } from '../contexts/top-leagues-context';
import { useTourStore, type TourActions } from '../stores/tour';
import {
	MAIN_COUNTRIES_LEAGUES,
	MAIN_WORLD_LEAGUES,
} from '../shared/football-config';
import type { IFixtureData, PredictionFilter } from '../shared/types';
import { leagueIdsOf, nearestSaturday } from './matches-page-utils';

type MatchesTourArgs = {
	today: string;
	selectedDate: string;
	setSelectedDate: (date: string) => void;
	filters: { showSchedule: boolean };
	resetFilters: () => void;
	setScheduleMode: () => void;
	setPredictionFilter: (filter: PredictionFilter | null) => void;
	setExpandedLeagues: (value: Set<number> | ((prev: Set<number>) => Set<number>)) => void;
	setIsAllExpanded: (value: boolean) => void;
	expandedLeagues: Set<number>;
	isAllExpanded: boolean;
	filteredMatches: IFixtureData[];
	loadMatchesForDate: (date: string) => Promise<{ success: boolean }>;
	getMatchesByDate: (date: string) => IFixtureData[];
	getFavouriteMatches: () => IFixtureData[];
	handleSelectMatch: (match: IFixtureData) => Promise<unknown> | unknown;
	handleShowAccuracy: () => Promise<void>;
};

/** Регистрирует действия страницы матчей, которые вызывает онбординг. */
export const useMatchesTour = (args: MatchesTourArgs) => {
	const { topLeagueIds } = useTopLeaguesContext();
	const location = useLocation();
	const navigate = useNavigate();

	const registerTourActions = useTourStore((s) => s.registerActions);
	const requestFiltersExpand = useTourStore((s) => s.requestFiltersExpand);
	const requestFiltersCollapse = useTourStore((s) => s.requestFiltersCollapse);
	const filtersExpand = useTourStore((s) => s.filtersExpand);
	const filtersCollapse = useTourStore((s) => s.filtersCollapse);
	const isTourRunning = useTourStore((s) => s.status === 'running');
	const setTourBusy = useTourStore((s) => s.setBusy);

	const tourExpandedLeagues = useMemo(
		() =>
			isTourRunning ? leagueIdsOf(args.filteredMatches) : args.expandedLeagues,
		[isTourRunning, args.filteredMatches, args.expandedLeagues],
	);
	const tourAllExpanded = isTourRunning || args.isAllExpanded;

	const tourActionsRef = useRef<TourActions | null>(null);
	const argsRef = useRef(args);

	useEffect(() => {
		argsRef.current = args;
	});

	useEffect(() => {
		tourActionsRef.current = {
			goToTourDay: async () => {
				const current = argsRef.current;
				current.setPredictionFilter(null);
				current.resetFilters();
				current.setExpandedLeagues(new Set());
				current.setIsAllExpanded(false);
				current.setScheduleMode();

				const tourDate = nearestSaturday(current.today);
				const { success } = await current.loadMatchesForDate(tourDate);
				if (!success) {
					return;
				}

				current.setSelectedDate(tourDate);
				current.setIsAllExpanded(true);
				current.setExpandedLeagues(
					leagueIdsOf(current.getMatchesByDate(tourDate)),
				);
			},
			ensureSchedule: () => {
				const current = argsRef.current;
				if (!current.filters.showSchedule) {
					current.setScheduleMode();
				}
				if (!/^\d{4}-\d{2}-\d{2}$/.test(current.selectedDate)) {
					current.setSelectedDate(nearestSaturday(current.today));
				}
			},
			goToToday: () => {
				const current = argsRef.current;
				if (!current.filters.showSchedule) {
					current.setScheduleMode();
				}
				if (current.selectedDate !== current.today) {
					current.setSelectedDate(current.today);
				}
			},
			openFilters: () => requestFiltersExpand(),
			closeFilters: () => requestFiltersCollapse(),
			openExampleMatch: async () => {
				const current = argsRef.current;
				const list = current.getMatchesByDate(nearestSaturday(current.today));
				const favouriteIds = new Set(
					current.getFavouriteMatches().map((m) => m.fixture.id),
				);
				const match =
					list.find((m) => favouriteIds.has(m.fixture.id)) ??
					list.find((m) => topLeagueIds.includes(m.league.id)) ??
					list.find((m) => MAIN_WORLD_LEAGUES.includes(m.league.id)) ??
					list.find((m) => MAIN_COUNTRIES_LEAGUES.includes(m.league.id)) ??
					list[0];
				if (!match) {
					return;
				}
				if (location.pathname === `/match/${match.fixture.id}`) {
					return;
				}
				await current.handleSelectMatch(match);
			},
			backToList: () => {
				if (location.pathname !== '/') {
					navigate('/');
				}
			},
			openAccuracy: async () => {
				await argsRef.current.handleShowAccuracy();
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

	return {
		filtersExpand,
		filtersCollapse,
		tourExpandedLeagues,
		tourAllExpanded,
		setTourBusy,
	};
};
