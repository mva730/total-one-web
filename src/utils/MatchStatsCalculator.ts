// MatchStatsCalculator.ts
import type { IFixtureData } from '../types';

export interface MatchStats {
  firstHalfAGF: number; // Average Goals For (1st half)
  fullTimeAGF: number; // Average Goals For (full time)
  firstHalfAGA: number; // Average Goals Against (1st half)
  fullTimeAGA: number; // Average Goals Against (full time)
  matchesCount: number;
}

export interface H2HStats {
  firstHalfTotal: number;
  fullTimeTotal: number;
  matchesCount: number;
}

export const calculateTeamStats = (
  matches: IFixtureData[],
  teamName: string,
): MatchStats => {
  if (!matches || matches.length === 0) {
    return {
      firstHalfAGF: 0,
      fullTimeAGF: 0,
      firstHalfAGA: 0,
      fullTimeAGA: 0,
      matchesCount: 0,
    };
  }

  let totalFirstHalfFor = 0;
  let totalFullTimeFor = 0;
  let totalFirstHalfAgainst = 0;
  let totalFullTimeAgainst = 0;

  matches.forEach(match => {
    const homeScore = match.goals.home;
    const awayScore = match.goals.away;
    const homeFirstHalf = match.score.halftime.home;
    const awayFirstHalf = match.score.halftime.away;

    const isHomeTeam = match.teams.home.name === teamName;

    if (isHomeTeam) {
      // Наша команда играла дома
      totalFirstHalfFor += homeFirstHalf;
      totalFullTimeFor += homeScore;
      totalFirstHalfAgainst += awayFirstHalf;
      totalFullTimeAgainst += awayScore;
    } else {
      // Наша команда играла в гостях
      totalFirstHalfFor += awayFirstHalf;
      totalFullTimeFor += awayScore;
      totalFirstHalfAgainst += homeFirstHalf;
      totalFullTimeAgainst += homeScore;
    }
  });

  const matchesCount = matches.length;

  return {
    firstHalfAGF: totalFirstHalfFor / matchesCount,
    fullTimeAGF: totalFullTimeFor / matchesCount,
    firstHalfAGA: totalFirstHalfAgainst / matchesCount,
    fullTimeAGA: totalFullTimeAgainst / matchesCount,
    matchesCount: matchesCount,
  };
};

export const calculateH2HStats = (matches: IFixtureData[]): H2HStats => {
  if (!matches || matches.length === 0) {
    return {
      firstHalfTotal: 0,
      fullTimeTotal: 0,
      matchesCount: 0,
    };
  }

  let totalFirstHalfGoals = 0;
  let totalFullTimeGoals = 0;

  matches.forEach(match => {
    const homeFirstHalf = match.score.halftime.home;
    const awayFirstHalf = match.score.halftime.away;
    const homeScore = match.goals.home;
    const awayScore = match.goals.away;

    totalFirstHalfGoals += homeFirstHalf + awayFirstHalf;
    totalFullTimeGoals += homeScore + awayScore;
  });

  const matchesCount = matches.length;

  return {
    firstHalfTotal: totalFirstHalfGoals / matchesCount,
    fullTimeTotal: totalFullTimeGoals / matchesCount,
    matchesCount: matchesCount,
  };
};
