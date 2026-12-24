import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LOCALES, useI18n } from '../../i18n';
import { createSupportTicket } from '../../services/account-api';
import { networkState } from '../../services/network-state';
import { usePremium } from '../../stores/premium';
import type { Theme } from '../../stores/settings-store';
import { useSettingsStore } from '../../stores/settings-store';
import { Colors } from '../../styles/tokens';
import { daysUntil } from '../../utils/days-left';
import { ConfirmPopup } from '../confirm-popup/confirm-popup';
import styles from './account-popup.module.css';

export type AccountPopupProps = {
  onClose: () => void;
};

type Step = 'email' | 'code';

/** Цвет темы (--bg) как RGB: нужен для расчёта затемнённой панели iOS. */
const parseRgb = (value: string): [number, number, number] => {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (hex) {
    const raw =
      hex[1].length === 3
        ? hex[1]
            .split('')
            .map(c => c + c)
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

const isValidEmailOrLogin = (value: string): boolean => {
  if (TEST_LOGINS.has(value)) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
};

const CODE_LENGTH = 6;
/** Системная задержка перекраски статус-бара iOS: синхронизируем закрытие. */
const PANEL_SYNC_MS = 67;

const errorKeyByCode: Record<string, string> = {
  invalid_email: 'account.errorInvalidEmail',
  invalid_code: 'account.errorInvalidCode',
  code_attempts_exhausted: 'account.errorCodeAttempts',
  rate_limited: 'account.errorRateLimited',
  payments_unavailable: 'account.errorPaymentsUnavailable',
  payment_create_failed: 'account.errorPaymentCreate',
  payment_sync_failed: 'account.errorPaymentSync',
  not_authenticated: 'account.errorNotAuthenticated',
  trial_used: 'account.errorTrialUsed',
  already_active: 'account.errorAlreadyActive',
  network_error: 'account.errorNetwork',
  unknown_error: 'account.errorUnknown',
};

/**
 * Строка ошибки/успеха. Без текста не рендерится вовсе — не оставляет
 * пустого места в меню.
 */
const StatusLine = ({
  error,
  success,
}: {
  error?: string | null;
  success?: string | null;
}) => {
  if (!error && !success) return null;

  return (
    <div aria-live="polite">
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : (
        <p className={styles.success}>{success}</p>
      )}
    </div>
  );
};

export const AccountPopup = ({ onClose }: AccountPopupProps) => {
  const { t, locale } = useI18n();

  const isPremium = usePremium(s => s.isPremium);
  const signedIn = usePremium(s => s.signedIn);
  const email = usePremium(s => s.email);
  const expiresAt = usePremium(s => s.expiresAt);
  const trialUsed = usePremium(s => s.trialUsed);
  const codeCooldownUntil = usePremium(s => s.codeCooldownUntil);
  const codeCooldownEmail = usePremium(s => s.codeCooldownEmail);
  const codeAttemptsLeft = usePremium(s => s.codeAttemptsLeft);
  const plan = usePremium(s => s.plan);
  const isLoading = usePremium(s => s.isLoading);
  const error = usePremium(s => s.error);
  const requestCode = usePremium(s => s.requestCode);
  const verifyCode = usePremium(s => s.verifyCode);
  const subscription = usePremium(s => s.subscription);
  const loadPlan = usePremium(s => s.loadPlan);
  const pay = usePremium(s => s.pay);
  const startTrial = usePremium(s => s.startTrial);
  const logout = usePremium(s => s.logout);
  const clearError = usePremium(s => s.clearError);

  const theme = useSettingsStore(s => s.theme);
  const setTheme = useSettingsStore(s => s.setTheme);

  // Прямые ссылки /privacy и /offer ведут на русскую версию, английская —
  // под /en/. Тему передаём параметром: страницы документов статические и
  // не видят состояние приложения.
  const legalPrefix = locale === 'ru' ? '' : '/en';
  const themeQuery = `?theme=${theme}`;
  const privacyHref = `${legalPrefix}/privacy/${themeQuery}`;
  const offerHref = `${legalPrefix}/offer/${themeQuery}`;
  const aboutHref = `${legalPrefix}/about/${themeQuery}`;
  const settingsLocale = useSettingsStore(s => s.locale);
  const setSettingsLocale = useSettingsStore(s => s.setLocale);

  const [step, setStep] = useState<Step>('email');
  const [emailInput, setEmailInput] = useState(email ?? '');
  // Шесть независимых ячеек: каждую можно поправить отдельно.
  const [codeDigits, setCodeDigits] = useState<string[]>(() =>
    Array(CODE_LENGTH).fill(''),
  );
  const [lastSentTo, setLastSentTo] = useState<string | null>(null);
  /** Код, который уже отправляли автоматически: не дублируем запрос. */
  const autoSubmittedRef = useRef<string | null>(null);
  const codeInputsRef = useRef<Array<HTMLInputElement | null>>([]);
  /** Секунды до возможности запросить новый код: считаем на клиенте. */
  const [cooldownLeft, setCooldownLeft] = useState(0);

  /** Какое действие сейчас выполняется: гасим только свою кнопку. */
  const [paying, setPaying] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);
  /** Какая кнопка подписки запустила запрос — под ней и покажем ошибку. */
  const [subscriptionAction, setSubscriptionAction] = useState<
    'trial' | 'pay' | null
  >(null);
  /** Спиннер справа от «Account», пока идёт запрос. */
  const [busy, setBusy] = useState(false);

  const runWithSpinner = useCallback(
    async <T,>(task: () => Promise<T>): Promise<T> => {
      setBusy(true);
      try {
        return await task();
      } finally {
        setBusy(false);
      }
    },
    [],
  );
  /** Триал активируется один раз: всегда сначала спрашиваем подтверждение. */
  const [trialConfirmOpen, setTrialConfirmOpen] = useState(false);

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportEmail, setSupportEmail] = useState(email ?? '');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSent, setSupportSent] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);

  const restoreThemeColor = useCallback(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    meta.setAttribute(
      'content',
      theme === 'dark' ? Colors.primary : Colors.gray200,
    );
  }, [theme]);

  const handleClose = useCallback(() => {
    // Панель iOS перекрашивается с системной задержкой: сначала возвращаем
    // цвет, а фон убираем через ту же паузу — чтобы вернулись одновременно.
    restoreThemeColor();
    window.setTimeout(onClose, PANEL_SYNC_MS);
  }, [onClose, restoreThemeColor]);

  const themes: { id: Theme; label: string }[] = [
    { id: 'light', label: t('settings.themeLight') },
    { id: 'dark', label: t('settings.themeDark') },
  ];

  const languages: { id: (typeof LOCALES)[number]; label: string }[] = [
    { id: 'en', label: t('settings.langEn') },
    { id: 'ru', label: t('settings.langRu') },
  ];

  useEffect(() => {
    clearError();
    return () => clearError();
  }, [clearError]);

  // Сетевая ошибка в меню должна исчезнуть, как только сеть вернулась
  // (любой успешный запрос сообщает об этом через networkState).
  useEffect(
    () =>
      networkState.subscribe(online => {
        if (!online) return;
        if (usePremium.getState().error === 'network_error') {
          clearError();
        }
      }),
    [clearError],
  );

  // Цена могла не загрузиться, если приложение стартовало без сети: при
  // открытии меню пробуем ещё раз, чтобы кнопка оплаты не осталась навсегда
  // в состоянии «Загружаем цену…».
  useEffect(() => {
    if (!subscription) void loadPlan();
  }, [subscription, loadPlan]);

  // iOS красит статус-бар по meta[theme-color]. Пока открыто меню, панель
  // должна быть затемнена так же, как фон под оверлеем (30% цвета темы).
  useLayoutEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;

    const base = parseRgb(theme === 'dark' ? Colors.primary : Colors.gray200);
    const dimmed = `rgb(${base
      .map(channel => Math.round(channel * 0.3))
      .join(', ')})`;
    const normal = theme === 'dark' ? Colors.primary : Colors.gray200;

    // Сразу — чтобы панель начала темнеть одновременно с оверлеем.
    meta.setAttribute('content', dimmed);

    // Повторно в следующем кадре: useApplyTheme пишет theme-color при смене
    // темы и может выполниться уже после этого layout-эффекта.
    const frame = requestAnimationFrame(() => {
      meta.setAttribute('content', dimmed);
    });

    return () => {
      cancelAnimationFrame(frame);
      meta.setAttribute('content', normal);
    };
  }, [theme]);

  // Как только в поле 6 цифр — сразу проверяем код, без кнопки «Войти».
  // Ошибку покажем под полем; повторно тот же код не шлём (сброс — если
  // пользователь стёр ввод и набрал заново).
  useEffect(() => {
    if (step !== 'code' || signedIn) return;

    const code = codeDigits.join('');

    if (code.length !== CODE_LENGTH) {
      autoSubmittedRef.current = null;
      return;
    }

    if (isLoading || autoSubmittedRef.current === code) return;
    // Попытки кончились — новые запросы к серверу не отправляем.
    if (codeAttemptsLeft === 0) return;

    autoSubmittedRef.current = code;
    void (async () => {
      const ok = await runWithSpinner(() => verifyCode(emailInput, code));
      if (ok) return;
      // Неверный код: стираем ввод и возвращаем фокус в первую ячейку.
      if (usePremium.getState().error !== 'invalid_code') return;
      autoSubmittedRef.current = null;
      setCodeDigits(Array(CODE_LENGTH).fill(''));
      requestAnimationFrame(() => codeInputsRef.current[0]?.focus());
    })();
  }, [
    codeDigits,
    emailInput,
    isLoading,
    signedIn,
    step,
    verifyCode,
    runWithSpinner,
    codeAttemptsLeft,
  ]);

  /** Фокус в конкретную ячейку и выделение цифры — ввод заменит её. */
  const focusCodeCell = (index: number) => {
    const input = codeInputsRef.current[index];
    if (!input) return;
    input.focus();
    input.select();
  };

  const clearCode = () => {
    autoSubmittedRef.current = null;
    setCodeDigits(Array(CODE_LENGTH).fill(''));
  };

  // На шаге кода ставим фокус в первую пустую ячейку — можно набирать сразу.
  useEffect(() => {
    if (step !== 'code') return;
    const firstEmpty = codeDigits.findIndex(digit => !digit);
    focusCodeCell(firstEmpty === -1 ? CODE_LENGTH - 1 : firstEmpty);
    // codeDigits намеренно не в зависимостях: фокус нужен при входе на шаг.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Отсчёт идёт в UI: сервер лишь сообщает, до какого момента ждать.
  useEffect(() => {
    if (!codeCooldownUntil) {
      setCooldownLeft(0);
      return;
    }

    const tick = () => {
      const left = Math.ceil((codeCooldownUntil - Date.now()) / 1000);
      setCooldownLeft(left > 0 ? left : 0);
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [codeCooldownUntil]);

  const cooldownLabel = () => {
    const minutes = Math.floor(cooldownLeft / 60);
    const seconds = cooldownLeft % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  };

  /** Пауза действует только для того email, на который отправляли код. */
  const cooldownActive =
    cooldownLeft > 0 &&
    codeCooldownEmail === emailInput.trim().toLowerCase();

  const errorText = error
    ? t(errorKeyByCode[error] ?? 'account.errorUnknown')
    : null;

  const daysLeft = daysUntil(expiresAt);

  const daysUnit = (() => {
    if (locale !== 'ru') {
      return daysLeft === 1 ? t('account.dayOne') : t('account.dayMany');
    }
    const mod10 = daysLeft % 10;
    const mod100 = daysLeft % 100;
    if (mod10 === 1 && mod100 !== 11) return t('account.dayOne');
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
      return t('account.dayFew');
    }
    return t('account.dayMany');
  })();

  const handleRequestCode = async (event: React.FormEvent) => {
    event.preventDefault();
    // Пауза после отправки/429: не долбим сервер повторными запросами.
    if (cooldownActive) {
      usePremium.setState({ error: 'rate_limited' });
      return;
    }
    const normalized = emailInput.trim().toLowerCase();
    // Заведомо неверный email не отправляем: ответ 400 не нужен.
    if (!isValidEmailOrLogin(normalized)) {
      usePremium.setState({ error: 'invalid_email' });
      return;
    }
    const ok = await runWithSpinner(() => requestCode(normalized, locale));
    if (!ok) return;

    // Тестовый вход без кода: сервер уже открыл сессию, экран кода не нужен.
    if (usePremium.getState().signedIn) return;

    setLastSentTo(normalized);
    clearCode();
    setStep('code');
  };

  // Новый код — новый счётчик попыток: введённые цифры старого кода сбрасываем.
  const handleResend = async () => {
    if (cooldownActive) return;
    const ok = await runWithSpinner(() => requestCode(emailInput, locale));
    if (!ok) return;
    clearCode();
    focusCodeCell(0);
  };

  /** Ввод в ячейку: одна цифра заменяет содержимое, пачка цифр — заполняет дальше. */
  const handleDigitChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, '');

    if (!digits) {
      setCodeDigits(previous => {
        const next = [...previous];
        next[index] = '';
        return next;
      });
      return;
    }

    const start = digits.length >= CODE_LENGTH ? 0 : index;

    setCodeDigits(previous => {
      const next = [...previous];
      for (
        let offset = 0;
        offset < digits.length && start + offset < CODE_LENGTH;
        offset += 1
      ) {
        next[start + offset] = digits[offset];
      }
      return next;
    });

    focusCodeCell(Math.min(start + digits.length, CODE_LENGTH - 1));
  };

  const handleDigitKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === 'Backspace') {
      event.preventDefault();

      if (codeDigits[index]) {
        setCodeDigits(previous => {
          const next = [...previous];
          next[index] = '';
          return next;
        });
        return;
      }

      if (index > 0) {
        setCodeDigits(previous => {
          const next = [...previous];
          next[index - 1] = '';
          return next;
        });
        focusCodeCell(index - 1);
      }
      return;
    }

    if (event.key === 'Delete') {
      event.preventDefault();
      setCodeDigits(previous => {
        const next = [...previous];
        next[index] = '';
        return next;
      });
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusCodeCell(index - 1);
      return;
    }

    if (event.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      event.preventDefault();
      focusCodeCell(index + 1);
    }
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    const code = codeDigits.join('');
    // Неполный код не отправляем: проверка идёт только после 6 цифр.
    if (code.length !== CODE_LENGTH) return;
    // Попытки кончились — без запроса к серверу.
    if (codeAttemptsLeft === 0) return;

    const ok = await runWithSpinner(() => verifyCode(emailInput, code));
    if (ok) return;
    // Неверный код: стираем ввод и возвращаем фокус в первую ячейку.
    if (usePremium.getState().error === 'invalid_code') {
      clearCode();
      requestAnimationFrame(() => focusCodeCell(0));
    }
  };

  // «199.00» → «199 ₽»: копейки показываем только если они есть.
  const formatPrice = (amount: string, currency: string): string => {
    const value = Number(amount);
    if (!Number.isFinite(value)) return amount;
    const rounded = Number.isInteger(value) ? String(value) : value.toFixed(2);
    return currency === 'RUB' ? `${rounded} ₽` : `${rounded} ${currency}`;
  };

  const handlePay = async () => {
    setSubscriptionAction('pay');
    setPaying(true);
    try {
      await pay(locale);
    } finally {
      setPaying(false);
    }
  };

  const handleStartTrial = async () => {
    setSubscriptionAction('trial');
    setTrialConfirmOpen(false);
    setStartingTrial(true);
    try {
      await startTrial();
    } finally {
      setStartingTrial(false);
    }
  };

  // После выхода возвращаемся к вводу email, а не к экрану кода.
  const handleLogout = async () => {
    await logout();
    clearCode();
    setLastSentTo(null);
    setStep('email');
  };

  const handleChangeEmail = () => {
    clearError();
    clearCode();
    setStep('email');
  };

  useEffect(() => {
    setSupportEmail(previous => previous || email || '');
  }, [email]);

  const handleSupportSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalizedEmail = supportEmail.trim().toLowerCase();
    const message = supportMessage.trim();

    if (!normalizedEmail) {
      setSupportError(t('account.errorInvalidEmail'));
      return;
    }

    if (!message || message.length > 1000) {
      setSupportError(t('account.supportError'));
      return;
    }

    setSupportLoading(true);

    const result = await createSupportTicket(normalizedEmail, message, locale);

    if (result.ok) {
      setSupportMessage('');
      setSupportError(null);
      setSupportSent(true);
    } else {
      setSupportSent(false);
      setSupportError(t('account.supportError'));
    }

    setSupportLoading(false);
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
    >
      <div className={styles.dialog}>
        <header className={styles.header}>
          <h2 id="account-title" className={styles.title}>
            {t('account.menuTitle')}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={handleClose}
            aria-label={t('account.closeAria')}
          >
            ×
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.accountPanel}>
            {signedIn ? (
            <section className={styles.section}>
              <h3 className={`${styles.sectionTitle} ${styles.accountTitle}`}>
                {t('account.title')}
                {busy && (
                  <span className={styles.accountSpinner} aria-hidden="true" />
                )}
              </h3>
              <div className={styles.identity}>
                <div className={styles.identityInfo}>
                  <div className={styles.email}>{email ?? '—'}</div>
                  {/* У бесплатного аккаунта статуса и дней нет — только email. */}
                  {isPremium && (
                    <>
                      <span
                        className={
                          plan === 'trial'
                            ? styles.badgeTrial
                            : styles.badgePremium
                        }
                      >
                        {plan === 'trial'
                          ? t('account.planTrial')
                          : t('account.planPremium')}
                      </span>
                      <p className={styles.daysLeft}>
                        {t('account.daysLeft', {
                          days: daysLeft,
                          unit: daysUnit,
                        })}
                      </p>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className={styles.logout}
                  disabled={isLoading}
                  onClick={() => void handleLogout()}
                >
                  {t('account.logout')}
                </button>
              </div>

              <div className={styles.subBlock}>
                <h4 className={styles.subTitle}>
                  {t('account.subscribeTitle')}
                </h4>

                {/* Триал показываем только тем, у кого нет активного премиума. */}
                {!isPremium && (
                  <div className={styles.subSection}>
                    {trialUsed ? (
                      <p className={styles.hint}>{t('account.trialUsed')}</p>
                    ) : (
                      <>
                        <p className={styles.hint}>
                          {t('account.trialHint')}
                        </p>
                        <button
                          type="button"
                          className={styles.primary}
                          disabled={startingTrial}
                          onClick={() => setTrialConfirmOpen(true)}
                        >
                          {t('account.trialStart')}
                        </button>
                        {subscriptionAction === 'trial' && (
                          <StatusLine error={errorText} />
                        )}
                      </>
                    )}
                  </div>
                )}

                <div className={styles.subSection}>
                  {/* Цена — над кнопкой. */}
                  {subscription && (
                    <p className={styles.hint}>
                      {t('account.subscribeHint', {
                        days: subscription.days,
                        price: formatPrice(
                          subscription.amount,
                          subscription.currency,
                        ),
                      })}
                    </p>
                  )}

                  <div className={styles.subscribeActions}>
                    <button
                      type="button"
                      className={styles.payButton}
                      disabled={
                        paying || !subscription || !subscription.configured
                      }
                      onClick={() => void handlePay()}
                    >
                      {subscription
                        ? isPremium
                          ? t('account.payExtend', {
                              days: subscription.days,
                            })
                          : t('account.payBuy', {
                              days: subscription.days,
                            })
                        : t('account.payLoading')}
                    </button>
                  </div>

                  {subscriptionAction === 'pay' && (
                    <StatusLine error={errorText} />
                  )}

                  {subscription && !subscription.configured && (
                    <p className={styles.hint}>
                      {t('account.paymentsUnavailable')}
                    </p>
                  )}
                </div>
              </div>
            </section>
          ) : step === 'email' ? (
            <section className={styles.section}>
              <h3 className={`${styles.sectionTitle} ${styles.accountTitle}`}>
                {t('account.title')}
                {busy && (
                  <span className={styles.accountSpinner} aria-hidden="true" />
                )}
              </h3>
              <form className={styles.form} onSubmit={handleRequestCode}>
                <p className={styles.hint}>{t('account.signedOutHint')}</p>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>
                    {t('account.email')}
                  </span>
                  <input
                    className={styles.input}
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    placeholder={t('account.emailPlaceholder')}
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    disabled={isLoading}
                  />
                </label>
                <p className={styles.legalNotice}>
                  {t('account.legalConsentPrefix')}{' '}
                  <a href={privacyHref}>{t('account.privacyConsent')}</a>{' '}
                  {t('account.legalAnd')}{' '}
                  <a href={offerHref}>{t('account.offerConsent')}</a>
                </p>
                {errorText && (
                  <p className={styles.error} role="alert">
                    {errorText}
                  </p>
                )}
                <button
                  type="submit"
                  className={styles.primary}
                  disabled={isLoading || cooldownActive}
                >
                  {cooldownActive
                    ? t('account.resendIn', { time: cooldownLabel() })
                    : t('account.sendCode')}
                </button>
              </form>
            </section>
          ) : (
            <section className={styles.section}>
              <h3 className={`${styles.sectionTitle} ${styles.accountTitle}`}>
                {t('account.title')}
                {busy && (
                  <span className={styles.accountSpinner} aria-hidden="true" />
                )}
              </h3>
              <form className={styles.form} onSubmit={handleVerify}>
                <p className={styles.hint}>
                  {t('account.codeSent', { email: lastSentTo ?? '' })}
                </p>
                <div className={styles.field}>
                  <span className={styles.fieldLabel}>
                    {t('account.code')}
                  </span>
                  <div className={styles.codeCells}>
                    {Array.from({ length: CODE_LENGTH }).map((_, index) => (
                      <input
                        key={index}
                        ref={element => {
                          codeInputsRef.current[index] = element;
                        }}
                        className={styles.codeCell}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={1}
                        autoComplete={
                          index === 0 ? 'one-time-code' : 'off'
                        }
                        value={codeDigits[index] ?? ''}
                        onChange={event =>
                          handleDigitChange(index, event.target.value)
                        }
                        onKeyDown={event =>
                          handleDigitKeyDown(index, event)
                        }
                        onFocus={event => event.target.select()}
                        onPaste={event => {
                          // Вставка из буфера или автозаполнение: раскидываем
                          // цифры по ячейкам начиная с текущей (или с первой).
                          event.preventDefault();
                          const text = event.clipboardData
                            .getData('text')
                            .replace(/\D/g, '');
                          if (!text) return;
                          handleDigitChange(
                            text.length >= CODE_LENGTH ? 0 : index,
                            text,
                          );
                        }}
                        disabled={isLoading || codeAttemptsLeft === 0}
                        aria-label={`${t('account.code')} ${index + 1}`}
                      />
                    ))}
                  </div>
                </div>
                {codeAttemptsLeft === 0 ? (
                  <p className={styles.error} role="alert">
                    {t('account.errorCodeAttempts')}
                  </p>
                ) : errorText ? (
                  <p className={styles.error} role="alert">
                    {errorText}
                  </p>
                ) : null}
                <div className={styles.hintSlot}>
                  {typeof codeAttemptsLeft === 'number' && (
                    <p className={styles.hint}>
                      {t('account.attemptsLeft', {
                        count: codeAttemptsLeft,
                      })}
                    </p>
                  )}
                </div>
                <div className={styles.secondaryActions}>
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={isLoading || cooldownActive}
                    onClick={() => void handleResend()}
                  >
                    {cooldownActive
                      ? t('account.resendIn', { time: cooldownLabel() })
                      : t('account.resend')}
                  </button>
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={isLoading}
                    onClick={handleChangeEmail}
                  >
                    {t('account.changeEmail')}
                  </button>
                </div>
              </form>
            </section>
          )}

          </div>

          <section className={styles.section}>
            <button
              type="button"
              className={styles.sectionToggle}
              onClick={() => setSettingsOpen(value => !value)}
              aria-expanded={settingsOpen}
            >
              {t('settings.title')}
            </button>

            <div
              className={`${styles.collapsible} ${
                settingsOpen ? styles.collapsibleOpen : ''
              }`}
              aria-hidden={!settingsOpen}
              inert={!settingsOpen}
            >
              <div className={styles.collapsibleInner}>
                <div
                  className={`${styles.settingsPanel} ${styles.collapsibleContent}`}
                >
                  <div className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t('settings.language')}
                    </span>
                    <div
                      className={styles.segmented}
                      role="group"
                      aria-label={t('settings.language')}
                    >
                      {languages.map(option => (
                        <button
                          key={option.id}
                          type="button"
                          className={
                            settingsLocale === option.id
                              ? styles.segmentActive
                              : styles.segment
                          }
                          aria-pressed={settingsLocale === option.id}
                          onClick={() => setSettingsLocale(option.id)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.row}>
                    <span className={styles.rowLabel}>
                      {t('settings.theme')}
                    </span>
                    <div
                      className={styles.segmented}
                      role="group"
                      aria-label={t('settings.themeAria')}
                    >
                      {themes.map(option => (
                        <button
                          key={option.id}
                          type="button"
                          className={
                            theme === option.id
                              ? styles.segmentActive
                              : styles.segment
                          }
                          aria-pressed={theme === option.id}
                          onClick={() => setTheme(option.id)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <button
              type="button"
              className={styles.sectionToggle}
              onClick={() => {
                setSupportOpen(value => !value);
                setSupportSent(false);
              }}
              aria-expanded={supportOpen}
            >
              {t('account.supportTitle')}
            </button>

            <div
              className={`${styles.collapsible} ${
                supportOpen ? styles.collapsibleOpen : ''
              }`}
              aria-hidden={!supportOpen}
              inert={!supportOpen}
            >
              <div className={styles.collapsibleInner}>
                <form
                  className={`${styles.form} ${styles.collapsibleContent}`}
                  onSubmit={handleSupportSubmit}
                >
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>
                    {t('account.email')}
                  </span>
                  <input
                    className={styles.input}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder={t('account.emailPlaceholder')}
                    value={supportEmail}
                    onChange={event => {
                      setSupportEmail(event.target.value);
                      setSupportSent(false);
                    }}
                    disabled={supportLoading}
                    required
                  />
                </label>
                <textarea
                  className={styles.supportTextarea}
                  maxLength={1000}
                  value={supportMessage}
                  onChange={event => {
                    setSupportMessage(event.target.value);
                    setSupportSent(false);
                  }}
                  placeholder={t('account.supportPlaceholder')}
                  disabled={supportLoading}
                  rows={4}
                />
                <div className={styles.counter}>
                  {supportMessage.length}/1000
                </div>
                <StatusLine
                  error={supportError}
                  success={supportSent ? t('account.supportSent') : null}
                />
                <button
                  type="submit"
                  className={styles.primary}
                  disabled={
                    supportLoading ||
                    !supportEmail.trim().length ||
                    !supportMessage.trim().length
                  }
                >
                  {supportLoading
                    ? t('account.supportSending')
                    : t('account.supportSend')}
                </button>
              </form>
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <h3 className={styles.sectionTitle}>
              {t('account.legalTitle')}
            </h3>
            <div className={styles.legalLinks}>
              <a href={privacyHref}>{t('account.privacy')}</a>
              <a href={offerHref}>{t('account.offer')}</a>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.legalLinks}>
              <a href={aboutHref}>{t('account.about')}</a>
            </div>
          </section>
        </div>
      </div>

      {trialConfirmOpen && (
        <ConfirmPopup
          message={t('account.trialConfirm')}
          confirmText={t('account.trialStart')}
          onConfirm={() => void handleStartTrial()}
          onCancel={() => setTrialConfirmOpen(false)}
        />
      )}
    </div>
  );
};
