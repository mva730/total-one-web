import { getTranslator } from '../../i18n';

export const MatchesErrorType = {
	INTERNET_CONNECTION: 'internet-connection',
	INITIAL_LOAD: 'initial-load',
	LIVE_UPDATE: 'live-update',
	RELOAD_ALL: 'reload-all',
	RELOAD_DATE: 'reload-date',
	MATCH_DETAILS: 'match-details',
	WEEKLY_REPORT: 'weekly-report',
} as const;

export type MatchesErrorType =
	(typeof MatchesErrorType)[keyof typeof MatchesErrorType];

/** Reason-line prefixes — what failed (API / stage). */
export const ErrorSource = {
	HEALTHCHECK: 'Healthcheck',
	FIXTURES: 'Fixtures',
	LIVE_UPDATE: 'Live update',
	MATCH_DETAILS: 'Match details',
	WEEKLY_REPORT: 'Weekly report',
	BOOT: 'Boot',
} as const;

export type ErrorSource = (typeof ErrorSource)[keyof typeof ErrorSource];

export type ContextError = {
	type: MatchesErrorType;
	/** Short user-facing copy (RN-style). */
	message: string;
	/** Technical detail under the message. */
	reason?: string;
	/** Ответа не было (сеть/таймаут): показываем ожидание, а не «проверьте подключение». */
	offline?: boolean;
} | null;

const isTimeoutError = (error: unknown): boolean => {
	const code = (error as { code?: string })?.code;
	const msg = error instanceof Error ? error.message : String(error);
	// Axios may surface timeouts as ECONNABORTED or as ERR_CANCELED + "timeout".
	return code === 'ECONNABORTED' || /timeout/i.test(msg);
};

export const isRequestCanceled = (error: unknown): boolean => {
	if (isTimeoutError(error)) {
		return false;
	}
	return (
		(error instanceof Error && error.name === 'AbortError') ||
		(error as { code?: string })?.code === 'ERR_CANCELED'
	);
};

/** Bottom line — raw Error.message, prefixed with where it failed. */
const rawErrorMessage = (error: unknown): string | undefined => {
	if (error instanceof Error) {
		return error.message;
	}
	if (error === undefined || error === null) {
		return undefined;
	}
	return String(error);
};

export const userFacingError = (
	type: MatchesErrorType,
	source: ErrorSource,
	error?: unknown,
	fallbackReason?: string,
): NonNullable<ContextError> => {
	const detail = rawErrorMessage(error) ?? fallbackReason ?? 'unknown error';
	// Нет response — до сервера не дошли (сеть/таймаут). Это «ждём подключение»,
	// а не «проверьте подключение» с технической строкой.
	const offline =
		error !== null && error !== undefined
			? !(error as { response?: unknown })?.response
			: false;

	return {
		type,
		message: getTranslator().t('matches.checkInternet'),
		reason: `${source}: ${detail}`,
		offline,
	};
};
