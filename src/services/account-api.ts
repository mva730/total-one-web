export type AccountOutcome = 'success' | 'failure';

export interface StatusResponse {
  paid?: boolean;
  signedIn?: boolean;
  email?: string | null;
}

export interface BasicResponse {
  ok?: boolean;
  error?: string;
  paid?: boolean;
}

export interface SubscribeResponse extends BasicResponse {
  expires_at?: string;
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

export const subscribe = (outcome: AccountOutcome) =>
  request<SubscribeResponse>('/subscription/subscribe', {
    method: 'POST',
    body: JSON.stringify({ outcome }),
  });

export const logout = () =>
  request<BasicResponse>('/auth/logout', { method: 'POST' });

export type SupportStatus = 'todo' | 'in_progress' | 'done' | 'wont_do';

export interface SupportReply {
  id: number;
  message: string;
  created_at: string;
}

export interface SupportTicket {
  id: number;
  status: SupportStatus;
  message: string;
  created_at: string;
  updated_at: string;
  replies: SupportReply[];
}

export const createSupportTicket = (message: string) =>
  request<SupportTicket>('/support/tickets', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });

export const getSupportTickets = () =>
  request<SupportTicket[]>('/support/tickets');
