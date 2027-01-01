import axios from 'axios';
import { getStoredUtm } from '../common/utm';
import { networkState } from './network-state';

export interface StatusResponse {
	paid?: boolean;
	signedIn?: boolean;
	email?: string | null;
	expires_at?: string | null;
	trial_used?: boolean;
	plan?: 'trial' | 'paid' | null;
}

export interface BasicResponse {
	ok?: boolean;
	error?: string;
	paid?: boolean;
	expires_at?: string | null;
	trial_used?: boolean;
	plan?: 'trial' | 'paid' | null;
	/** Сервер уже открыл сессию (тестовый вход без кода). */
	signed_in?: boolean;
	email?: string;
	/** Через сколько секунд можно запросить новый код. */
	retry_after?: number;
	/** Сколько попыток ввода осталось по текущему коду. */
	attempts_left?: number;
}

export interface PlanResponse {
	ok?: boolean;
	configured?: boolean;
	amount?: string;
	currency?: string;
	days?: number;
}

export interface PaymentResponse extends BasicResponse {
	payment_id?: string;
	confirmation_url?: string | null;
	amount?: { value: string; currency: string };
	days?: number;
}

interface ApiResult<T> {
	ok: boolean;
	status: number;
	data: T | null;
}

const client = axios.create({
	withCredentials: true,
	headers: { 'Content-Type': 'application/json' },
	timeout: 15000,
});

interface RequestOptions {
	method?: 'GET' | 'POST';
	data?: unknown;
}

const request = async <T>(
	path: string,
	options: RequestOptions = {},
): Promise<ApiResult<T>> => {
	try {
		const res = await client.request<T>({
			url: path,
			method: options.method ?? 'GET',
			data: options.data,
		});

		// Сервер ответил — связь есть.
		networkState.report(true);
		return { ok: true, status: res.status, data: res.data ?? null };
	} catch (error) {
		const response = (error as { response?: { status: number; data?: T } })
			.response;

		if (response) {
			// Сервер ответил 4xx/5xx — связь есть, но запрос отклонён.
			networkState.report(true);
			return {
				ok: false,
				status: response.status,
				data: response.data ?? null,
			};
		}

		// Ответа не было (сеть/таймаут).
		networkState.report(false);
		return { ok: false, status: 0, data: null };
	}
};

/** Понятный код ошибки для UI: серверный error, иначе сеть/HTTP. */
export const extractErrorCode = (result: ApiResult<unknown>): string => {
	const data = result.data as { error?: string } | null;
	if (data?.error) {
		return data.error;
	}
	if (result.status === 0) {
		return 'network_error';
	}
	if (result.status === 429) {
		return 'rate_limited';
	}
	if (result.status === 401) {
		return 'not_authenticated';
	}
	return 'unknown_error';
};

const utmPayload = (): {
	utm_source?: string;
	utm_campaign?: string;
} => {
	const utm = getStoredUtm();
	return {
		...(utm.source ? { utm_source: utm.source } : {}),
		...(utm.campaign ? { utm_campaign: utm.campaign } : {}),
	};
};

export const getStatus = () => request<StatusResponse>('/auth/status');

export const pollStatus = () =>
	request<StatusResponse>('/auth/poll', { method: 'POST' });

export const requestLoginCode = (
	email: string,
	locale: string,
	pdConsent = false,
) =>
	request<BasicResponse>('/auth/request-code', {
		method: 'POST',
		// Согласие на обработку персональных данных фиксируется на сервере.
		data: { email, locale, pd_consent: pdConsent, ...utmPayload() },
	});

export const verifyLoginCode = (
	email: string,
	code: string,
	pdConsent = false,
) =>
	request<BasicResponse>('/auth/verify-code', {
		method: 'POST',
		data: { email, code, pd_consent: pdConsent, ...utmPayload() },
	});

/** Цена и срок подписки — показываем их на кнопке оплаты. */
export const getPlan = () => request<PlanResponse>('/subscription/plan');

/** Создаёт платёж в ЮKassa и возвращает ссылку на страницу оплаты. */
export const createPayment = (locale: string) =>
	request<PaymentResponse>('/subscription/payment', {
		method: 'POST',
		data: { locale },
	});

export const startTrial = () =>
	request<BasicResponse>('/subscription/trial', { method: 'POST' });

export const logout = () =>
	request<BasicResponse>('/auth/logout', { method: 'POST' });

export interface SupportResponse extends BasicResponse {
	id?: number;
}

export const createSupportTicket = (
	email: string,
	message: string,
	locale: string,
) =>
	request<SupportResponse>('/support/tickets', {
		method: 'POST',
		data: { email, message, locale },
	});
