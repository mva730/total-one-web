// MatchesList/MatchesList.hooks.ts
import { useMemo } from 'react';
import { getTranslator } from '../i18n';
import { useSettingsStore } from '../stores/settings-store';
import {
	MAIN_COUNTRIES_LEAGUES,
	MAIN_WORLD_LEAGUES,
} from '../shared/football-config';
import type { IFixtureData, League } from '../types';
import { groupMatchesByLeague, sortMatches } from '../utils/common';

export interface UseMatchesListParams {
	matches: IFixtureData[];
	topLeagueIds: number[];
}

export interface LeagueGroup {
	type: 'my_leagues' | 'main_world' | 'main_countries' | 'other';
	title: string;
	leaguesWithMatches: {
		matches: IFixtureData[];
		league: League;
		country: string;
	}[];
}

const useLeagueGrouping = (
	matches: IFixtureData[],
	topLeagueIds: number[],
) => {
	const locale = useSettingsStore((s) => s.locale);
	const { t, country, league } = useMemo(() => getTranslator(locale), [locale]);

	const leagueGroups = useMemo(() => {
		const groupedByLeague = groupMatchesByLeague(matches);
		const leaguesToProcess = Object.values(groupedByLeague);

		const allLeagueGroups = leaguesToProcess.map((leagueGroup) => ({
			...leagueGroup,
			matches: sortMatches(leagueGroup.matches),
		}));

		const myLeagues: LeagueGroup = {
			type: 'my_leagues',
			title: t('leagueGroups.myLeagues'),
			leaguesWithMatches: allLeagueGroups
				.filter((leagueGroup) => topLeagueIds.includes(leagueGroup.league.id))
				.sort((a, b) => {
					const countryCompare = country(a.league.country).localeCompare(
						country(b.league.country),
						locale,
					);
					if (countryCompare !== 0) {
						return countryCompare;
					}
					return league(a.league.name).localeCompare(
						league(b.league.name),
						locale,
					);
				}),
		};

		const mainWorldLeagues: LeagueGroup = {
			type: 'main_world',
			title: t('leagueGroups.mainWorld'),
			leaguesWithMatches: allLeagueGroups
				.filter(
					(leagueGroup) =>
						MAIN_WORLD_LEAGUES.includes(leagueGroup.league.id) &&
						!topLeagueIds.includes(leagueGroup.league.id),
				)
				.sort((a, b) => {
					const aIndex = MAIN_WORLD_LEAGUES.indexOf(a.league.id);
					const bIndex = MAIN_WORLD_LEAGUES.indexOf(b.league.id);
					return aIndex - bIndex;
				}),
		};

		const mainCountriesLeagues: LeagueGroup = {
			type: 'main_countries',
			title: t('leagueGroups.mainCountries'),
			leaguesWithMatches: allLeagueGroups
				.filter(
					(leagueGroup) =>
						MAIN_COUNTRIES_LEAGUES.includes(leagueGroup.league.id) &&
						!MAIN_WORLD_LEAGUES.includes(leagueGroup.league.id) &&
						!topLeagueIds.includes(leagueGroup.league.id),
				)
				.sort((a, b) => {
					const countryCompare = country(a.league.country).localeCompare(
						country(b.league.country),
						locale,
					);
					if (countryCompare !== 0) {
						return countryCompare;
					}

					const aIndex = MAIN_COUNTRIES_LEAGUES.indexOf(a.league.id);
					const bIndex = MAIN_COUNTRIES_LEAGUES.indexOf(b.league.id);
					return aIndex - bIndex;
				}),
		};

		const otherLeagues: LeagueGroup = {
			type: 'other',
			title: t('leagueGroups.other'),
			leaguesWithMatches: allLeagueGroups
				.filter(
					(leagueGroup) =>
						!MAIN_WORLD_LEAGUES.includes(leagueGroup.league.id) &&
						!MAIN_COUNTRIES_LEAGUES.includes(leagueGroup.league.id) &&
						!topLeagueIds.includes(leagueGroup.league.id),
				)
				.sort((a, b) => {
					const countryCompare = country(a.league.country).localeCompare(
						country(b.league.country),
						locale,
					);
					if (countryCompare !== 0) {
						return countryCompare;
					}
					return league(a.league.name).localeCompare(
						league(b.league.name),
						locale,
					);
				}),
		};

		return [
			myLeagues,
			mainWorldLeagues,
			mainCountriesLeagues,
			otherLeagues,
		].filter((group) => group.leaguesWithMatches.length > 0);
	}, [matches, topLeagueIds, t, country, league, locale]);

	return { leagueGroups };
};

export const useMatchesList = ({
	matches,
	topLeagueIds,
}: UseMatchesListParams) => {
	const { leagueGroups } = useLeagueGrouping(matches, topLeagueIds);

	return {
		leagueGroups,
	};
};
