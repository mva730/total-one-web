export interface FilterState {
	showFirstHalfInProgress: boolean;
	showSecondHalfInProgress: boolean;

	showLiveOnly: boolean;
	showFavourites: boolean;
	showZeroZeroOnly: boolean;
	showAccuracy: boolean;
	showSchedule: boolean;
	hideFinishedMatches: boolean;
	/** Только матчи с форой: разные уровни домашних лиг одной страны. */
	isHandicapMatch: boolean;

	firstHalfTotal1Threshold: number | null;
	fullTimeTotal2Threshold: number | null;
	fullTimeTotal3Threshold: number | null;
}

export interface PredictionFilter {
	type: 'hit' | 'miss' | 'overall';
	threshold: number;
	time: '1H' | 'FT';
	totalType: 'total1' | 'total2' | 'total3';
	count?: number;
}

export const ViewMode = {
	SCHEDULE: 'schedule',
	LIVE: 'live',
	FAVOURITES: 'favourites',
	ACCURACY: 'accuracy',
} as const;

export type ViewMode = (typeof ViewMode)[keyof typeof ViewMode];
