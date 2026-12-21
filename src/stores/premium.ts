import { create } from 'zustand';
import type { Locale } from '../i18n/locales';
import type { AccountOutcome } from '../services/account-api';
import {
  extractErrorCode,
  getStatus,
  logout as logoutRequest,
  pollStatus,
  requestLoginCode,
  startTrial as startTrialRequest,
  subscribe as subscribeRequest,
  verifyLoginCode,
} from '../services/account-api';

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
  isLoading: boolean;
  error: string | null;

  refreshStatus: () => Promise<boolean>;
  poll: () => Promise<void>;
  requestCode: (email: string, locale: Locale) => Promise<boolean>;
  verifyCode: (email: string, code: string) => Promise<boolean>;
  subscribe: (outcome: AccountOutcome) => Promise<boolean>;
  startTrial: () => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

let refreshStatusInFlight: Promise<boolean> | null = null;

export const usePremium = create<PremiumState>(set => ({
  isPremium: false,
  signedIn: false,
  email: null,
  expiresAt: null,
  trialUsed: false,
  plan: null,
  isLoading: false,
  error: null,

  refreshStatus: () => {
    if (refreshStatusInFlight) return refreshStatusInFlight;

    const request = (async () => {
      set({ isLoading: true });
      const result = await getStatus();

      if (!result.ok || !result.data) {
        set({ isLoading: false });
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
        isLoading: false,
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
      set({ isLoading: false, error: extractErrorCode(result) });
      return false;
    }

    set({ isLoading: false });
    return true;
  },

  verifyCode: async (email: string, code: string) => {
    set({ isLoading: true, error: null });
    const result = await verifyLoginCode(
      email.trim().toLowerCase(),
      code.trim(),
    );

    if (!result.ok) {
      set({ isLoading: false, error: extractErrorCode(result) });
      return false;
    }

    set({
      isLoading: false,
      isPremium: !!result.data?.paid,
      signedIn: true,
      email: email.trim().toLowerCase(),
    });

    // Синхронизируем premium_* cookie и точный paid-статус.
    void usePremium.getState().refreshStatus();
    return true;
  },

  subscribe: async (outcome: AccountOutcome) => {
    set({ isLoading: true, error: null });
    const result = await subscribeRequest(outcome);

    if (!result.ok) {
      set({ isLoading: false, error: extractErrorCode(result) });
      return false;
    }

    set({ isLoading: false, isPremium: true });
    void usePremium.getState().refreshStatus();
    return true;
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

