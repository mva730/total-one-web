import { create } from 'zustand';
import type { Locale } from '../i18n/locales';
import {
  createPayment as createPaymentRequest,
  extractErrorCode,
  getPlan,
  getStatus,
  logout as logoutRequest,
  pollStatus,
  requestLoginCode,
  startTrial as startTrialRequest,
  syncPayment as syncPaymentRequest,
  verifyLoginCode,
} from '../services/account-api';
import type { PaymentStatus } from '../services/account-api';

/** Цена и срок, которые показывает кнопка оплаты. */
export interface SubscriptionPlan {
  amount: string;
  currency: string;
  days: number;
  configured: boolean;
}

/** Результат сверки платежа после возврата со страницы оплаты. */
export type PaymentCheckResult =
  | 'none'
  | 'succeeded'
  | 'pending'
  | 'canceled'
  | 'error';

const PENDING_PAYMENT_KEY = 'totalone.pending-payment';

const readPendingPayment = (): string | null => {
  try {
    return window.localStorage.getItem(PENDING_PAYMENT_KEY);
  } catch {
    return null;
  }
};

const writePendingPayment = (paymentId: string | null): void => {
  try {
    if (paymentId) {
      window.localStorage.setItem(PENDING_PAYMENT_KEY, paymentId);
    } else {
      window.localStorage.removeItem(PENDING_PAYMENT_KEY);
    }
  } catch {
    /* привате-режим: обойдёмся без запоминания */
  }
};

/**
 * Серверный статус подписки — единственный источник истины.
 * Клиент ничего не персистит: после перезагрузки статус приходит из /auth/status.
 */
interface PremiumState {
  isPremium: boolean;
  signedIn: boolean;
  email: string | null;
  /** ISO-дата окончания текущей подписки или пробного периода. */
  expiresAt: string | null;
  /** Бесплатный пробный период уже использован. */
  trialUsed: boolean;
  /** Текущий активный план: пробный или оплаченный. */
  plan: 'trial' | 'paid' | null;
  /** Что продаём: цена и срок с сервера. */
  subscription: SubscriptionPlan | null;
  /** До какого момента нельзя запросить новый код (epoch ms). */
  codeCooldownUntil: number | null;
  /** Сколько попыток ввода осталось по текущему коду. */
  codeAttemptsLeft: number | null;
  isLoading: boolean;
  error: string | null;

  refreshStatus: () => Promise<boolean>;
  poll: () => Promise<void>;
  requestCode: (email: string, locale: Locale) => Promise<boolean>;
  verifyCode: (email: string, code: string) => Promise<boolean>;
  loadPlan: () => Promise<void>;
  /** Создаёт платёж на языке приложения и уводит на оплату ЮKassa. */
  pay: (locale: Locale) => Promise<boolean>;
  /** Сверяет отложенный платёж после возврата с оплаты. */
  syncPendingPayment: () => Promise<PaymentCheckResult>;
  startTrial: () => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

let refreshStatusInFlight: Promise<boolean> | null = null;

/** Есть ли платёж, запущенный в этой сессии и ещё не подтверждённый. */
export const hasPendingPayment = (): boolean => !!readPendingPayment();

/** Забыть платёж: после того как он применён или отменён. */
export const clearPendingPayment = (): void => writePendingPayment(null);

export const usePremium = create<PremiumState>(set => ({
  isPremium: false,
  signedIn: false,
  email: null,
  expiresAt: null,
  trialUsed: false,
  plan: null,
  subscription: null,
  codeCooldownUntil: null,
  codeAttemptsLeft: null,
  isLoading: false,
  error: null,

  refreshStatus: () => {
    if (refreshStatusInFlight) return refreshStatusInFlight;

    const request = (async () => {
      // Фоновую проверку статуса не подсвечиваем как загрузку: иначе поля
      // формы на мгновение становятся disabled и ввод теряет фокус.
      const result = await getStatus();

      if (!result.ok || !result.data) {
        return false;
      }

      const paid = !!result.data.paid;
      const signedIn = !!result.data.signedIn;

      set({
        isPremium: paid,
        signedIn,
        email: signedIn ? (result.data.email ?? null) : null,
        expiresAt: paid ? (result.data.expires_at ?? null) : null,
        trialUsed: !!result.data.trial_used,
        plan: paid ? (result.data.plan ?? 'paid') : null,
      });
      return true;
    })();

    const tracked = request.finally(() => {
      if (refreshStatusInFlight === tracked) {
        refreshStatusInFlight = null;
      }
    });

    refreshStatusInFlight = tracked;
    return tracked;
  },

  poll: async () => {
    const result = await pollStatus();
    if (!result.ok || !result.data) return;

    const paid = !!result.data.paid;
    const signedIn = !!result.data.signedIn;

    set({
      isPremium: paid,
      signedIn,
      email: signedIn ? (result.data.email ?? null) : null,
      expiresAt: paid ? (result.data.expires_at ?? null) : null,
      trialUsed: !!result.data.trial_used,
      plan: paid ? (result.data.plan ?? 'paid') : null,
    });
  },

  requestCode: async (email: string, locale: Locale) => {
    set({ isLoading: true, error: null });
    const result = await requestLoginCode(email.trim().toLowerCase(), locale);

    if (!result.ok) {
      const retryAfter = result.data?.retry_after;
      set({
        isLoading: false,
        error: extractErrorCode(result),
        // Сервер знает, сколько осталось: таймер продолжаем с этой точки.
        codeCooldownUntil:
          typeof retryAfter === 'number' && retryAfter > 0
            ? Date.now() + retryAfter * 1000
            : null,
      });
      return false;
    }

    // Тестовый вход без кода: сервер сразу открыл сессию.
    if (result.data?.signed_in) {
      set({
        isLoading: false,
        signedIn: true,
        email: result.data.email ?? null,
        isPremium: !!result.data.paid,
      });
      void usePremium.getState().refreshStatus();
      return true;
    }

    const retryAfter = result.data?.retry_after ?? 60;
    set({
      isLoading: false,
      codeCooldownUntil: Date.now() + retryAfter * 1000,
      codeAttemptsLeft: result.data?.attempts_left ?? null,
    });
    return true;
  },

  verifyCode: async (email: string, code: string) => {
    set({ isLoading: true, error: null });
    const result = await verifyLoginCode(
      email.trim().toLowerCase(),
      code.trim(),
    );

    if (!result.ok) {
      const left = result.data?.attempts_left;
      const retryAfter = result.data?.retry_after;
      const exhausted = left === 0;
      set({
        isLoading: false,
        // Попытки кончились — это не «слишком много запросов», а свой текст.
        error: exhausted ? 'code_attempts_exhausted' : extractErrorCode(result),
        codeAttemptsLeft: typeof left === 'number' ? left : null,
        // Новый код доступен только после истечения текущего: показываем таймер.
        ...(exhausted && typeof retryAfter === 'number' && retryAfter > 0
          ? { codeCooldownUntil: Date.now() + retryAfter * 1000 }
          : {}),
      });
      return false;
    }

    set({
      isLoading: false,
      isPremium: !!result.data?.paid,
      signedIn: true,
      email: email.trim().toLowerCase(),
      codeAttemptsLeft: null,
    });

    // Синхронизируем premium_* cookie и точный paid-статус.
    void usePremium.getState().refreshStatus();
    return true;
  },

  loadPlan: async () => {
    const result = await getPlan();
    if (!result.ok || !result.data) return;

    set({
      subscription: {
        amount: result.data.amount ?? '',
        currency: result.data.currency ?? 'RUB',
        days: result.data.days ?? 0,
        configured: !!result.data.configured,
      },
    });
  },

  pay: async (locale: Locale) => {
    set({ isLoading: true, error: null });
    const result = await createPaymentRequest(locale);

    if (!result.ok || !result.data?.confirmation_url) {
      set({ isLoading: false, error: extractErrorCode(result) });
      return false;
    }

    writePendingPayment(result.data.payment_id ?? null);
    // Снимаем загрузку до перехода: иначе состояние с isLoading=true попадёт
    // в bfcache, и после «назад» со страницы оплаты кнопки останутся disabled.
    set({ isLoading: false });
    window.location.assign(result.data.confirmation_url);
    return true;
  },

  syncPendingPayment: async () => {
    const paymentId = readPendingPayment();
    if (!paymentId) return 'none';

    const result = await syncPaymentRequest(paymentId);

    if (!result.ok || !result.data) {
      set({ error: extractErrorCode(result) });
      return 'error';
    }

    // Решаем по статусу платежа, а не по активности подписки: при продлении
    // подписка уже активна, но новый платёж может быть ещё не оплачен.
    const status: PaymentStatus = result.data.status ?? 'pending';

    if (status === 'succeeded') {
      writePendingPayment(null);
      set({ isPremium: true, expiresAt: result.data.expires_at ?? null });
      void usePremium.getState().refreshStatus();
      return 'succeeded';
    }

    if (status === 'canceled') {
      writePendingPayment(null);
      return 'canceled';
    }

    // pending: платёж ещё не подтверждён (например, карта не прошла),
    // id оставляем для следующей проверки.
    return 'pending';
  },

  startTrial: async () => {
    set({ isLoading: true, error: null });
    const result = await startTrialRequest();

    if (!result.ok || !result.data) {
      set({ isLoading: false, error: extractErrorCode(result) });
      return false;
    }

    set({
      isLoading: false,
      isPremium: true,
      trialUsed: true,
      plan: 'trial',
      expiresAt: result.data.expires_at ?? null,
    });
    void usePremium.getState().refreshStatus();
    return true;
  },

  logout: async () => {
    set({ isLoading: true, error: null });
    await logoutRequest();
    set({
      isLoading: false,
      isPremium: false,
      signedIn: false,
      email: null,
      expiresAt: null,
      trialUsed: false,
      plan: null,
      // Счётчики кода относятся к прошлой сессии.
      codeCooldownUntil: null,
      codeAttemptsLeft: null,
    });
  },

  clearError: () => set({ error: null }),

  reset: () =>
    set({
      isPremium: false,
      signedIn: false,
      email: null,
      expiresAt: null,
      trialUsed: false,
      plan: null,
      error: null,
    }),
}));

