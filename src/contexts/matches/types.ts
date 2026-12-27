import type { IFixtureData, IInternalEnrichedFixture } from '../../types';
import type { ContextError } from './errors';

/** Матчи, сгруппированные по датам (ключ — 'YYYY-MM-DD'). */
export interface MatchesByDate {
	[date: string]: {
		matches: Map<number, IFixtureData>;
	};
}

export interface LoadMatchDetailsResult {
	success: boolean;
	details?: IInternalEnrichedFixture;
	/** Матча нет в API (404) — показываем «Матч не найден», а не сетевую ошибку. */
	notFound?: boolean;
	/** Матч есть, но форма/H2H ещё не прогреты — карточку не открываем. */
	unavailable?: boolean;
	/** Ответа не было (сеть/таймаут) — экран показывает ожидание подключения. */
	offline?: boolean;
}

/** Публичное API контекста матчей. */
export interface MatchesContextType {
	/** Сеть недоступна со стороны экрана матча: поднять баннер на списке. */
	reportConnectionError: (error: unknown) => void;
	/** Снять баннер «Восстанавливаем подключение…» после успешного запроса. */
	clearConnectionError: () => void;
	/**
	 * Сообщение существующего NoticePopup на списке:
	 * requestFailed — нет сети / запрос деталей не удался;
	 * detailsUnavailable — матч есть, полной карточки ещё нет.
	 */
	matchNotice: 'requestFailed' | 'detailsUnavailable' | null;
	showMatchNotice: (kind: 'requestFailed' | 'detailsUnavailable') => void;
	dismissMatchNotice: () => void;
	isInitialLoadComplete: boolean;
	startLiveUpdates: () => void;
	getMatchesByDate: (date: string) => IFixtureData[];
	getWeeklyReportMatches: () => IFixtureData[];
	loadWeeklyReportData: () => Promise<{ success: boolean }>;
	getLiveMatches: () => IFixtureData[];
	getSingleMatch: (fixtureId: number) => IFixtureData | undefined;
	getFavouriteMatches: () => IFixtureData[];
	/** `label` — e.g. "Arsenal – Bournemouth" for the toast title. */
	toggleFavourite: (matchId: number, label?: string) => void;
	isFavourite: (matchId: number) => boolean;
	loadMatchesForDate: (date: string) => Promise<{ success: boolean }>;
	reloadMatchesOnAppStart: () => Promise<void>;
	loadMatchDetails: (fixtureId: number) => Promise<LoadMatchDetailsResult>;
	isAppLoading: boolean;
	isWaitingForConnection: boolean;
	version: number;
	error: ContextError;
	sl: boolean;
}
