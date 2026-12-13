import { MAIN_COUNTRIES_LEAGUES, MAIN_WORLD_LEAGUES,  } from '../shared/football-config';
import { LeagueBorderColor } from '../styles/tokens';
import type { IFixtureData, League, SortType } from '../types';

export const sortMatches = (
  matches: IFixtureData[],
  sortType: SortType,
  sortOrder?: 'asc' | 'desc',
  _showLiveOnly: boolean = false,
): IFixtureData[] => {
  return [...matches].sort((a, b) => {
    const evaluationA = a.evaluation;
    const evaluationB = b.evaluation;

    let comparison = 0;

    switch (sortType) {
      case 'time':
        // if (showLiveOnly) {
        //   // При включенном live-фильтре сортируем по elapsed времени
        //   const aElapsed = a.fixture.status?.elapsed || 0;
        //   const bElapsed = b.fixture.status?.elapsed || 0;
        //   comparison = aElapsed - bElapsed;
        // } else {
        // Обычная сортировка по времени начала матча
        comparison =
          new Date(a.fixture.date).getTime() -
          new Date(b.fixture.date).getTime();
        // }

        if (comparison === 0) {
          comparison = a.league.id - b.league.id;
        }
        break;

      case '1h_total_1':
        if (!evaluationA || !evaluationB) comparison = 0;
        else
          comparison =
            evaluationA.total1FirstHalf.probability -
            evaluationB.total1FirstHalf.probability;
        break;

      case 'ft_total_2':
        if (!evaluationA || !evaluationB) comparison = 0;
        else
          comparison =
            evaluationA.total2Match.probability -
            evaluationB.total2Match.probability;
        break;

      case 'ft_total_3':
        if (!evaluationA || !evaluationB) comparison = 0;
        else
          comparison =
            evaluationA.total3Match.probability -
            evaluationB.total3Match.probability;
        break;

      default:
        comparison = 0;
    }

    return sortOrder === 'asc' ? comparison : -comparison;
  });
};

export const groupMatchesByLeague = (matches: IFixtureData[]) => {
  const groups: Record<
    string,
    { league: League; country: string; matches: IFixtureData[] }
  > = {};

  matches.forEach(match => {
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

export const getShortTeamName = (teamName: string): string => {
  const prefixes = [
    'FC',
    '1. FC',
    '2. FC',
    '3. FC',
    'AFC',
    'SC',
    'SOC',
    'AS',
    'US',
    'SV',
    'TSV',
    'KS',
    'NK',
    'FK',
  ];

  let processedName = teamName;

  for (const prefix of prefixes) {
    if (teamName.startsWith(prefix + ' ')) {
      processedName = teamName.substring(prefix.length + 1);
      break;
    }
  }

  const shortName = processedName.substring(0, 3).toUpperCase();
  return shortName;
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
  if (isTopLeague) return LeagueBorderColor.my_leagues;
  if (MAIN_WORLD_LEAGUES.includes(leagueId)) return LeagueBorderColor.main_world;
  if (MAIN_COUNTRIES_LEAGUES.includes(leagueId)) {
    return LeagueBorderColor.main_countries;
  }
  return LeagueBorderColor.other;
};
