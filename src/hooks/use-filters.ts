// hooks/useFilters.ts
import { useCallback, useMemo, useState } from 'react';
import { ViewMode } from '../types';
import type { FilterState } from '../types';

const defaultFilters: FilterState = {
	showZeroZeroOnly: false,
	showFirstHalfInProgress: false,
	showSecondHalfInProgress: false,
	fullTimeTotal2Threshold: null,
	firstHalfTotal1Threshold: null,
	fullTimeTotal3Threshold: null,
	hideFinishedMatches: false,
	showLiveOnly: false,
	showFavourites: false,
	showAccuracy: false,
	showSchedule: true,
	isHandicapMatch: false,
};

export const useFilters = () => {
	const [filtersByMode, setFiltersByMode] = useState<
		Record<ViewMode, FilterState>
	>({
		[ViewMode.SCHEDULE]: {
			...defaultFilters,
			showLiveOnly: false,
			showFavourites: false,
			showAccuracy: false,
			showSchedule: true,
		},
		[ViewMode.LIVE]: {
			...defaultFilters,
			showLiveOnly: true,
			showFavourites: false,
			showAccuracy: false,
			showSchedule: false,
		},
		[ViewMode.FAVOURITES]: {
			...defaultFilters,
			showLiveOnly: false,
			showFavourites: true,
			showAccuracy: false,
			showSchedule: false,
		},
		[ViewMode.ACCURACY]: {
			...defaultFilters,
			showLiveOnly: false,
			showFavourites: false,
			showAccuracy: true,
			showSchedule: false,
		},
	});

	const [currentMode, setCurrentMode] = useState<ViewMode>(ViewMode.SCHEDULE);

	const filters = useMemo(
		() => filtersByMode[currentMode],
		[filtersByMode, currentMode],
	);

	const updateFilter = useCallback(
		<K extends keyof FilterState>(key: K, value: FilterState[K]) => {
			setFiltersByMode((prev) => ({
				...prev,
				[currentMode]: {
					...prev[currentMode],
					[key]: value,
				},
			}));
		},
		[currentMode],
	);

	const setLiveMode = useCallback(() => {
		setCurrentMode(ViewMode.LIVE);
	}, []);

	const setFavouritesMode = useCallback(() => {
		setCurrentMode(ViewMode.FAVOURITES);
	}, []);

	const setScheduleMode = useCallback(() => {
		setCurrentMode(ViewMode.SCHEDULE);
	}, []);

	const setAccuracyMode = useCallback(() => {
		setCurrentMode(ViewMode.ACCURACY);
	}, []);

	const resetFilters = useCallback(() => {
		setFiltersByMode((prev) => ({
			...prev,
			[currentMode]: {
				...prev[currentMode],
				showZeroZeroOnly: false,
				showFirstHalfInProgress: false,
				showSecondHalfInProgress: false,
				firstHalfTotal1Threshold: null,
				fullTimeTotal2Threshold: null,
				fullTimeTotal3Threshold: null,
				hideFinishedMatches: false,
				isHandicapMatch: false,
			},
		}));
	}, [currentMode]);

	const toggleScoreFilter = useCallback(() => {
		updateFilter('showZeroZeroOnly', !filters.showZeroZeroOnly);
	}, [filters.showZeroZeroOnly, updateFilter]);

	const toggleFirstHalfInProgressFilter = useCallback(() => {
		updateFilter('showFirstHalfInProgress', !filters.showFirstHalfInProgress);
		updateFilter('showSecondHalfInProgress', false);
	}, [filters.showFirstHalfInProgress, updateFilter]);

	const toggleSecondHalfInProgressFilter = useCallback(() => {
		updateFilter('showSecondHalfInProgress', !filters.showSecondHalfInProgress);
		updateFilter('showFirstHalfInProgress', false);
	}, [filters.showSecondHalfInProgress, updateFilter]);

	const toggleHideFinishedMatches = useCallback(() => {
		updateFilter('hideFinishedMatches', !filters.hideFinishedMatches);
	}, [filters.hideFinishedMatches, updateFilter]);

	const toggleFirstHalfTotal1Filter = useCallback(
		(threshold: number | null) => {
			updateFilter('firstHalfTotal1Threshold', threshold);
		},
		[updateFilter],
	);

	const toggleFullTimeTotal2Filter = useCallback(
		(threshold: number | null) => {
			updateFilter('fullTimeTotal2Threshold', threshold);
		},
		[updateFilter],
	);

	const toggleFullTimeTotal3Filter = useCallback(
		(threshold: number | null) => {
			updateFilter('fullTimeTotal3Threshold', threshold);
		},
		[updateFilter],
	);

	const toggleHandicapMatches = useCallback(() => {
		updateFilter('isHandicapMatch', !filters.isHandicapMatch);
	}, [filters.isHandicapMatch, updateFilter]);

	return {
		filters,
		currentMode,
		resetFilters,
		toggleScoreFilter,
		toggleHideFinishedMatches,
		toggleProbabilityFilter: toggleFullTimeTotal2Filter,
		toggleFirstHalfFilter: toggleFirstHalfTotal1Filter,
		toggleTotal3Filter: toggleFullTimeTotal3Filter,
		toggleFirstHalfInProgressFilter,
		toggleSecondHalfInProgressFilter,
		toggleHandicapMatches,
		setLiveMode,
		setFavouritesMode,
		setScheduleMode,
		setAccuracyMode,
	};
};
