import { FINISHED_STATUSES } from '../shared/constants';
import type { IFixtureData } from '../shared/types';

export const isFinished = (m: IFixtureData) =>
	FINISHED_STATUSES.includes(m.fixture.status?.short || '');

export const leagueIdsOf = (matches: IFixtureData[]) =>
	new Set(matches.map((m) => m.league.id));

/** Ближайшая суббота (включая сегодняшний день): в субботу всегда много матчей. */
export const nearestSaturday = (from: string): string => {
	const date = new Date(`${from}T00:00:00`);
	const shift = (6 - date.getDay() + 7) % 7;
	date.setDate(date.getDate() + shift);
	return date.toLocaleDateString('en-CA');
};
