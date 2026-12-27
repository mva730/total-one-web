/** Цвет темы (--bg) как RGB: нужен для расчёта затемнённой панели iOS. */
export const parseRgb = (value: string): [number, number, number] => {
	const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
	if (hex) {
		const raw =
			hex[1].length === 3
				? hex[1]
						.split('')
						.map((c) => c + c)
						.join('')
				: hex[1];
		return [
			parseInt(raw.slice(0, 2), 16),
			parseInt(raw.slice(2, 4), 16),
			parseInt(raw.slice(4, 6), 16),
		];
	}
	return [0, 0, 0];
};

/**
 * Проверка до запроса: строгий email или тестовый логин без кода.
 * Список логинов совпадает с серверным TEST_LOGIN_EMAILS
 * (`110`, `yookassa`); без него тестовый вход не пройдёт клиентскую проверку.
 */
const TEST_LOGINS = new Set(['110', 'yookassa']);

export const isValidEmailOrLogin = (value: string): boolean => {
	if (TEST_LOGINS.has(value)) {
		return true;
	}
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};

export const CODE_LENGTH = 6;

export const errorKeyByCode: Record<string, string> = {
	invalid_email: 'account.errorInvalidEmail',
	invalid_code: 'account.errorInvalidCode',
	code_attempts_exhausted: 'account.errorCodeAttempts',
	rate_limited: 'account.errorRateLimited',
	consent_required: 'account.errorConsentRequired',
	payments_unavailable: 'account.errorPaymentsUnavailable',
	payment_create_failed: 'account.errorPaymentCreate',
	payment_sync_failed: 'account.errorPaymentSync',
	not_authenticated: 'account.errorNotAuthenticated',
	trial_used: 'account.errorTrialUsed',
	already_active: 'account.errorAlreadyActive',
	network_error: 'account.errorNetwork',
	unknown_error: 'account.errorUnknown',
};
