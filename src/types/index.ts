export interface Team {
  id: number;
  name: string;
  logo: string;
  code?: string;
  country?: string;
  winner?: boolean;
}

export interface League {
  id: number;
  name: string;
  country: string;
  logo: string;
  flag: string;
  season?: number;
  round?: string;
}

export interface Fixture {
  id: number;
  referee: string | null;
  timezone: string;
  date: string;
  timestamp: number;
  status: {
    long: string;
    short: string;
    elapsed: number | null;
  };
}

export interface IFixtureData {
  fixture: Fixture;
  evaluation?: Evaluation;
  league: League;
  teams: {
    home: Team;
    away: Team;
  };
  goals: {
    home: number;
    away: number;
  };
  score: {
    halftime: {
      home: number;
      away: number;
    };
    fulltime: {
      home: number;
      away: number;
    };
    extratime: any;
    penalty: {
      home: number;
      away: number;
    };
  };
  isFavourite: boolean;
  isLive: boolean;
  localDate: string;
}

export interface ExternalEnrichedFixture {
  fixture: IFixtureData;
  homeTeamLastMatches: IFixtureData[];
  awayTeamLastMatches: IFixtureData[];
  headToHead: IFixtureData[];
  prediction: any;
}

export interface ILogoDictionary {
  logoDictionary: {
    teams: { [id: number]: string };
    leagues: { [id: number]: string };
  } | null;
}

export interface LeagueGroupData {
  league: {
    id: number;
    name: string;
    country: string;
    logo: string;
    flag: string;
    season: number;
    round: string;
  };
  country: string;
  matches: IFixtureData[];
}

export interface EnrichedFixturesResponse {
  enrichedFixtures: ExternalEnrichedFixture[];
}

export interface IInternalEnrichedFixture extends ExternalEnrichedFixture {
  homeTeamMatchesAtHome: IFixtureData[];
  awayTeamMatchesAway: IFixtureData[];
}

export interface TotalStats {
  fullTime: number;
  firstHalf: number;
  matchesCount: number;
}

export interface Evaluation {
  total1FirstHalf: { probability: number };
  total2Match: { probability: number };
  total3Match: { probability: number };
}

export type SortType = 'time' | '1h_total_1' | 'ft_total_2' | 'ft_total_3';

export interface FilterState {
  showFirstHalfInProgress: boolean;
  showSecondHalfInProgress: boolean;

  showLiveOnly: boolean;
  showFavourites: boolean;
  showZeroZeroOnly: boolean;
  showAccuracy: boolean;
  showSchedule: boolean;
  hideFinishedMatches: boolean;

  firstHalfTotal1Threshold: number | null;
  fullTimeTotal2Threshold: number | null;
  fullTimeTotal3Threshold: number | null;

  sortType: 'time' | '1h_total_1' | 'ft_total_2' | 'ft_total_3';
  timeSortOrder: 'asc' | 'desc';
  prob1hSortOrder: 'asc' | 'desc';
  probFtSortOrder: 'asc' | 'desc';
  probTotal3SortOrder: 'asc' | 'desc';
  groupType: 'matches' | 'leagues' | 'grouped';

  showTopLeagues?: boolean;
  isTopControlsExpanded?: boolean;
}

export type SortOrder = 'asc' | 'desc';

export type FilterKey = keyof FilterState;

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
