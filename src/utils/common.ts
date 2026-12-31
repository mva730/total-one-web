import {
	MAIN_COUNTRIES_LEAGUES,
	MAIN_WORLD_LEAGUES,
} from '../shared/football-config';
import { LeagueBorderColor } from '../styles/tokens';
import type { IFixtureData, League } from '../types';

export const sortMatches = (matches: IFixtureData[]): IFixtureData[] => {
	return [...matches].sort((a, b) => {
		const comparison =
			new Date(a.fixture.date).getTime() - new Date(b.fixture.date).getTime();

		if (comparison === 0) {
			return a.league.id - b.league.id;
		}

		return comparison;
	});
};

export const groupMatchesByLeague = (matches: IFixtureData[]) => {
	const groups: Record<
		string,
		{ league: League; country: string; matches: IFixtureData[] }
	> = {};

	matches.forEach((match) => {
		const key = `${match.league.id}-${match.league.country}`;

		if (!groups[key]) {
			groups[key] = {
				league: match.league,
				country: match.league.country,
				matches: [],
			};
		}

		groups[key].matches.push(match);
	});

	return groups;
};

export const addOpacityToHex = (
	hexColor: string,
	opacity: number = 0.2,
): string => {
	const hex = hexColor.replace('#', '');
	const r = parseInt(hex.substring(0, 2), 16);
	const g = parseInt(hex.substring(2, 4), 16);
	const b = parseInt(hex.substring(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${opacity})`;
};

export const getLeagueColor = (
	leagueId: number,
	isTopLeague?: boolean,
): string => {
	if (isTopLeague) {
		return LeagueBorderColor.my_leagues;
	}
	if (MAIN_WORLD_LEAGUES.includes(leagueId)) {
		return LeagueBorderColor.main_world;
	}
	if (MAIN_COUNTRIES_LEAGUES.includes(leagueId)) {
		return LeagueBorderColor.main_countries;
	}
	return LeagueBorderColor.other;
};
