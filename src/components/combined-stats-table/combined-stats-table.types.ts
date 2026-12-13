import type { H2HStats, MatchStats } from '../../utils/match-stats-calculator';

export type StatsArrow = 'up' | 'down' | 'equal';

export interface CombinedStatsPrediction {
  predictions?: { goals?: { home?: string; away?: string } };
}

export interface CombinedStatsTableProps {
  type: 'team' | 'h2h';
  stats5: MatchStats | H2HStats;
  stats10?: MatchStats | H2HStats;
  homeTeamName: string;
  awayTeamName: string;
  prediction?: CombinedStatsPrediction | null;
  actualMatchCount: number;
}
