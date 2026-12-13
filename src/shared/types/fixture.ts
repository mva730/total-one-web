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

export interface Evaluation {
  total1FirstHalf: { probability: number };
  total2Match: { probability: number };
  total3Match: { probability: number };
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

export interface IInternalEnrichedFixture extends ExternalEnrichedFixture {
  homeTeamMatchesAtHome: IFixtureData[];
  awayTeamMatchesAway: IFixtureData[];
}

export interface EnrichedFixturesResponse {
  enrichedFixtures: ExternalEnrichedFixture[];
}

export interface ILogoDictionary {
  logoDictionary: {
    teams: { [id: number]: string };
    leagues: { [id: number]: string };
  } | null;
}

export interface LeagueGroupData {
  league: League;
  country: string;
  matches: IFixtureData[];
}

export interface TotalStats {
  fullTime: number;
  firstHalf: number;
  matchesCount: number;
}
