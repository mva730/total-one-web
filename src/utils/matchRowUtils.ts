import { Colors } from '../styles/tokens';
import type { IFixtureData } from '../types';

const LIVE_STATUSES = ['1H', '2H', 'HT', 'ET', 'BT', 'LIVE'];
const INTERRUPTION_STATUSES = [
  'FT',
  'AET',
  'PEN',
  'INT',
  'PST',
  'CANC',
  'ABD',
  'AWD',
  'WO',
];
const NOT_STARTED_STATUSES = ['NS', 'TBD', 'SUSP', 'PST', 'CANC'];

export interface MatchStatusInfo {
  // Статус матча
  isMatchLive: boolean;
  isMatchNotStarted: boolean;
  shouldShow1HScore: boolean;
  displayTime: string;
  statusDisplayText: string;
  currentStatus: any;

  // Счет
  home1HScore: number | null;
  away1HScore: number | null;
  homeFTScore: number;
  awayFTScore: number;
  isPenaltyWin: boolean;

  // Победитель
  winner: string | 'home' | 'away' | null;
}

export const getMatchStatusInfo = (match: IFixtureData): MatchStatusInfo => {
  const currentStatus = match.fixture?.status;

  const isMatchLive = LIVE_STATUSES.includes(currentStatus.short);
  const isMatchNotStarted = NOT_STARTED_STATUSES.includes(currentStatus.short);
  const shouldShow1HScore = currentStatus?.short !== '1H';

  const displayTime = (() => {
    if (isMatchLive && currentStatus?.elapsed) {
      if (currentStatus?.elapsed === 90) {
        return "90'+";
      }
      if (currentStatus?.elapsed === 45 && currentStatus?.short === '1H') {
        return "45'+";
      }
      return `${currentStatus.elapsed + 1}'`;
    }
    return currentStatus?.short || '';
  })();

  const statusDisplayText = (() => {
    const status = currentStatus?.short;

    if (status === 'HT') {
      return 'HT';
    }
    if (status === 'BT') {
      return 'Pause';
    }
    if (isMatchLive && !INTERRUPTION_STATUSES.includes(status || '')) {
      return `${displayTime}`;
    }
    return status || '';
  })();

  // Счет первого тайма
  const home1HScore = match.score?.halftime?.home ?? '-';
  const away1HScore = match.score?.halftime?.away ?? '-';

  // Финальный счет с учетом пенальти
  const { homeFTScore, awayFTScore, isPenaltyWin, winner } = (() => {
    const { fixture, score, teams, goals } = match;
    const isPenaltyShootout = fixture.status?.short === 'PEN';

    if (!isPenaltyShootout) {
      // Обычный матч
      const homeScore = goals?.home ?? 0;
      const awayScore = goals?.away ?? 0;

      let winner: 'home' | 'away' | null = null;
      if (homeScore > awayScore) winner = 'home';
      if (awayScore > homeScore) winner = 'away';

      return {
        homeFTScore: homeScore,
        awayFTScore: awayScore,
        isPenaltyWin: false,
        winner,
      };
    }

    // Матч с пенальти
    const homeGoals = score?.fulltime?.home ?? 0;
    const awayGoals = score?.fulltime?.away ?? 0;
    const homePenalty = score?.penalty?.home ?? 0;
    const awayPenalty = score?.penalty?.away ?? 0;

    // Определяем победителя по пенальти
    let penaltyWinner: 'home' | 'away' | null = null;

    if (teams?.home?.winner) {
      penaltyWinner = 'home';
    } else if (teams?.away?.winner) {
      penaltyWinner = 'away';
    } else if (homePenalty > awayPenalty) {
      penaltyWinner = 'home';
    } else if (awayPenalty > homePenalty) {
      penaltyWinner = 'away';
    }

    // Для победителя добавляем +1 к основному счету
    if (penaltyWinner === 'home') {
      return {
        homeFTScore: homeGoals + 1,
        awayFTScore: awayGoals,
        isPenaltyWin: true,
        winner: 'home',
      };
    } else if (penaltyWinner === 'away') {
      return {
        homeFTScore: homeGoals,
        awayFTScore: awayGoals + 1,
        isPenaltyWin: true,
        winner: 'away',
      };
    }

    // Если не смогли определить победителя (ничья в пенальти?)
    return {
      homeFTScore: homeGoals,
      awayFTScore: awayGoals,
      isPenaltyWin: false,
      winner: null,
    };
  })();

  return {
    // Статус
    isMatchLive,
    isMatchNotStarted,
    shouldShow1HScore,
    displayTime,
    statusDisplayText,
    currentStatus,

    // Счет
    home1HScore,
    away1HScore,
    homeFTScore,
    awayFTScore,
    isPenaltyWin,

    // Победитель
    winner,
  };
};

export const getProbabilityColor = (probability: number): string => {
  if (probability >= 80) return Colors.probability70;
  if (probability >= 70) return Colors.probability60;
  if (probability >= 60) return Colors.probability50;
  return Colors.probabilityBelow50;
};

export const getProbabilityColorLight = (probability: number): string => {
  if (probability >= 80) return Colors.success;
  if (probability >= 70) return Colors.info;
  if (probability >= 60) return Colors.probability50Light;
  return Colors.danger;
};

export const formatTime = (dateString: string) => {
  return new Date(dateString).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

export const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
};
