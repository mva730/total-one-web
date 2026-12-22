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
  expires_at?: string;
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

export type PaymentStatus = 'pending' | 'succeeded' | 'canceled';

export interface PaymentSyncResponse {
  ok?: boolean;
  error?: string;
  status?: PaymentStatus;
  paid?: boolean;
  expires_at?: string | null;
}

interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

const request = async <T>(
  path: string,
  init?: RequestInit,
): Promise<ApiResult<T>> => {
  try {
    const res = await fetch(path, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });

    let data: T | null = null;
    try {
      data = (await res.json()) as T;
    } catch {
      data = null;
    }

    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
};

/** Понятный код ошибки для UI: серверный error, иначе сеть/HTTP. */
export const extractErrorCode = (
  result: ApiResult<unknown>,
): string => {
  const data = result.data as { error?: string } | null;
  if (data?.error) return data.error;
  if (result.status === 0) return 'network_error';
  if (result.status === 429) return 'rate_limited';
  if (result.status === 401) return 'not_authenticated';
  return 'unknown_error';
};

export const getStatus = () => request<StatusResponse>('/auth/status');

export const pollStatus = () =>
  request<StatusResponse>('/auth/poll', { method: 'POST' });

export const requestLoginCode = (email: string, locale: string) =>
  request<BasicResponse>('/auth/request-code', {
    method: 'POST',
    body: JSON.stringify({ email, locale }),
  });

export const verifyLoginCode = (email: string, code: string) =>
  request<BasicResponse>('/auth/verify-code', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  });

/** Цена и срок подписки — показываем их на кнопке оплаты. */
export const getPlan = () => request<PlanResponse>('/subscription/plan');

/** Создаёт платёж в ЮKassa и возвращает ссылку на страницу оплаты. */
export const createPayment = (locale: string) =>
  request<PaymentResponse>('/subscription/payment', {
    method: 'POST',
    body: JSON.stringify({ locale }),
  });

/**
 * Сверяет платёж после возврата со страницы оплаты. Сервер сам проверяет
 * статус в API ЮKassa, поэтому вебхук не обязателен.
 */
export const syncPayment = (paymentId: string) =>
  request<PaymentSyncResponse>(
    `/subscription/payment/${encodeURIComponent(paymentId)}/sync`,
    { method: 'POST' },
  );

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
    body: JSON.stringify({ email, message, locale }),
  });
