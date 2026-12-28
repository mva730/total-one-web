export interface Team {
	id: number;
	name: string;
	logo: string;
	code?: string;
	country?: string;
	winner?: boolean;
	/** Основная лига клуба — подпись под названием на экране матча. */
	mainLeague?: string;
	/** Страна лиги (показывается, если страны команд разные). */
	mainLeagueCountry?: string;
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
	/**
	 * Матч с форой: разные уровни лиг одной страны либо TIER 1/2 против не из TIER.
	 * Считается на сервере (флаг `hcap` в light-фикстуре).
	 */
	isHandicapMatch?: boolean;
	/** Команды из разных лиг — на экране матча показываем подписи лиг. */
	isDifferentLeagues?: boolean;
	/** Фаворит матча с форой: сторона из более высокой лиги или старшего TIER. */
	favorite?: 'home' | 'away';
	/** Число корон у фаворита: разница ступеней лиг, для TIER — 1. */
	favoriteCrowns?: number;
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
