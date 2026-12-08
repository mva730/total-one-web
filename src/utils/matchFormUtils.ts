// utils/matchFormUtils.ts
import type { IFixtureData } from '../types';

/**
 * Получает форму команды за последние 5 матчей в формате WWDWD
 */
export const getTeamForm = (
  matches: IFixtureData[],
  teamName: string,
): string => {
  if (!matches || matches.length === 0) return '';

  const last5Matches = matches.slice(0, 5);
  const form: string[] = [];

  last5Matches.forEach(match => {
    const isHomeTeam = match.teams.home.name === teamName;
    const isAwayTeam = match.teams.away.name === teamName;

    if (!isHomeTeam && !isAwayTeam) return;

    const homeGoals = match.goals.home ?? 0;
    const awayGoals = match.goals.away ?? 0;

    if (isHomeTeam) {
      if (homeGoals > awayGoals) form.push('W'); // Win
      else if (homeGoals < awayGoals) form.push('L'); // Loss
      else form.push('D'); // Draw
    } else if (isAwayTeam) {
      if (awayGoals > homeGoals) form.push('W'); // Win
      else if (awayGoals < homeGoals) form.push('L'); // Loss
      else form.push('D'); // Draw
    }
  });

  // Заполняем оставшиеся слоты прочерками, если матчей меньше 5
  while (form.length < 5) {
    form.push('-');
  }

  return form.join('');
};

/**
 * Получает форму для домашней команды за последние 5 домашних матчей
 */
export const getHomeTeamForm = (
  homeMatchesLast5: IFixtureData[],
  homeTeamName: string,
): string => {
  return getTeamForm(homeMatchesLast5, homeTeamName);
};

/**
 * Получает форму для гостевой команды за последние 5 гостевых матчей
 */
export const getAwayTeamForm = (
  awayMatchesLast5: IFixtureData[],
  awayTeamName: string,
): string => {
  return getTeamForm(awayMatchesLast5, awayTeamName);
};
