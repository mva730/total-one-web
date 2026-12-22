import { useEffect, useRef, useState } from 'react';
import { LOCALES, useI18n } from '../../i18n';
import { createSupportTicket } from '../../services/account-api';
import { usePremium } from '../../stores/premium';
import type { Theme } from '../../stores/settings-store';
import { useSettingsStore } from '../../stores/settings-store';
import { daysUntil } from '../../utils/days-left';
import styles from './account-popup.module.css';

export type AccountPopupProps = {
  onClose: () => void;
};

type Step = 'email' | 'code';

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

export const AccountPopup = ({ onClose }: AccountPopupProps) => {
  const { t, locale } = useI18n();

  // Прямые ссылки /privacy и /offer ведут на русскую версию,
  // английская живёт под /en/.
  const legalPrefix = locale === 'ru' ? '' : '/en';
  const privacyHref = `${legalPrefix}/privacy/`;
  const offerHref = `${legalPrefix}/offer/`;
  const isPremium = usePremium(s => s.isPremium);
  const signedIn = usePremium(s => s.signedIn);
  const email = usePremium(s => s.email);
  const expiresAt = usePremium(s => s.expiresAt);
  const trialUsed = usePremium(s => s.trialUsed);
  const codeCooldownUntil = usePremium(s => s.codeCooldownUntil);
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
  const settingsLocale = useSettingsStore(s => s.locale);
  const setSettingsLocale = useSettingsStore(s => s.setLocale);

  const [step, setStep] = useState<Step>('email');
  const [emailInput, setEmailInput] = useState(email ?? '');
  const [codeInput, setCodeInput] = useState('');
  const [lastSentTo, setLastSentTo] = useState<string | null>(null);
  /** Код, который уже отправляли автоматически: не дублируем запрос. */
  const autoSubmittedRef = useRef<string | null>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const [codeFocused, setCodeFocused] = useState(false);
  /** Секунды до возможности запросить новый код: считаем на клиенте. */
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportEmail, setSupportEmail] = useState(email ?? '');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSent, setSupportSent] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);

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

  // Как только в поле 6 цифр — сразу проверяем код, без кнопки «Войти».
  // Ошибку покажем под полем; повторно тот же код не шлём (сброс — если
  // пользователь стёр ввод и набрал заново).
  useEffect(() => {
    if (step !== 'code' || signedIn) return;

    if (codeInput.length !== 6) {
      autoSubmittedRef.current = null;
      return;
    }

    if (isLoading || autoSubmittedRef.current === codeInput) return;

    autoSubmittedRef.current = codeInput;
    void verifyCode(emailInput, codeInput);
  }, [codeInput, emailInput, isLoading, signedIn, step, verifyCode]);

  /** Фокус в скрытое поле и курсор в конец: клик по любой ячейке продолжает ввод. */
  const focusCodeInput = () => {
    const input = codeInputRef.current;
    if (!input) return;
    input.focus();
    const end = input.value.length;
    input.setSelectionRange(end, end);
  };

  // На шаге кода сразу ставим фокус в скрытое поле — можно набирать без клика.
  useEffect(() => {
    if (step === 'code') focusCodeInput();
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
    const normalized = emailInput.trim().toLowerCase();
    const ok = await requestCode(normalized, locale);
    if (ok) {
      setLastSentTo(normalized);
      setCodeInput('');
      setStep('code');
    }
  };

  // Новый код — новый счётчик попыток: введённые цифры старого кода сбрасываем.
  const handleResend = async () => {
    const ok = await requestCode(emailInput, locale);
    if (!ok) return;
    autoSubmittedRef.current = null;
    setCodeInput('');
  };

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    // Неполный код не отправляем: проверка идёт только после 6 цифр.
    if (codeInput.length !== 6) return;
    await verifyCode(emailInput, codeInput);
  };

  // «199.00» → «199 ₽»: копейки показываем только если они есть.
  const formatPrice = (amount: string, currency: string): string => {
    const value = Number(amount);
    if (!Number.isFinite(value)) return amount;
    const rounded = Number.isInteger(value) ? String(value) : value.toFixed(2);
    return currency === 'RUB' ? `${rounded} ₽` : `${rounded} ${currency}`;
  };

  const handleChangeEmail = () => {
    clearError();
    setStep('email');
  };

  useEffect(() => {
    void loadPlan();
  }, [loadPlan]);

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
    setSupportError(null);
    setSupportSent(false);

    const result = await createSupportTicket(normalizedEmail, message, locale);

    if (result.ok) {
      setSupportMessage('');
      setSupportSent(true);
    } else {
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
            onClick={onClose}
            aria-label={t('account.closeAria')}
          >
            ×
          </button>
        </header>

        <div className={styles.body}>
          {signedIn ? (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>{t('account.title')}</h3>
              <div className={styles.identity}>
                <div className={styles.identityInfo}>
                  <div className={styles.email}>{email ?? '—'}</div>
                  <span
                    className={
                      isPremium
                        ? plan === 'trial'
                          ? styles.badgeTrial
                          : styles.badgePremium
                        : styles.badgeFree
                    }
                  >
                    {isPremium
                      ? plan === 'trial'
                        ? t('account.planTrial')
                        : t('account.planPremium')
                      : t('account.planFree')}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.logout}
                  disabled={isLoading}
                  onClick={() => void logout()}
                >
                  {t('account.logout')}
                </button>
              </div>

              <div className={styles.subBlock}>
                <h4 className={styles.subTitle}>
                  {t('account.subscribeTitle')}
                </h4>

                {!isPremium && !trialUsed && (
                  <div className={styles.trial}>
                    <span className={styles.trialBadge}>
                      {t('account.trialBadge')}
                    </span>
                    <button
                      type="button"
                      className={styles.primary}
                      disabled={isLoading}
                      onClick={() => void startTrial()}
                    >
                      {t('account.trialStart')}
                    </button>
                  </div>
                )}
                {!isPremium && trialUsed && (
                  <p className={styles.hint}>{t('account.trialUsed')}</p>
                )}

                <p className={styles.daysLeft}>
                  {t('account.daysLeft', {
                    days: daysLeft,
                    unit: daysUnit,
                  })}
                </p>

                <p className={styles.hint}>
                  {t('account.subscribeHint', {
                    days: subscription?.days ?? 0,
                  })}
                </p>
                <div className={styles.subscribeActions}>
                  <button
                    type="button"
                    className={styles.payButton}
                    disabled={
                      isLoading || !subscription || !subscription.configured
                    }
                    onClick={() => void pay(locale)}
                  >
                    {subscription
                      ? t('account.payButton', {
                          price: formatPrice(
                            subscription.amount,
                            subscription.currency,
                          ),
                        })
                      : t('account.payLoading')}
                  </button>
                </div>
                {subscription && !subscription.configured && (
                  <p className={styles.hint}>
                    {t('account.paymentsUnavailable')}
                  </p>
                )}
              </div>

              {errorText && (
                <p className={styles.error} role="alert">
                  {errorText}
                </p>
              )}
            </section>
          ) : step === 'email' ? (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>{t('account.title')}</h3>
              <form className={styles.form} onSubmit={handleRequestCode}>
                <p className={styles.hint}>{t('account.signedOutHint')}</p>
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
                    value={emailInput}
                    onChange={e => setEmailInput(e.target.value)}
                    disabled={isLoading}
                    required
                  />
                </label>
                {errorText && (
                  <p className={styles.error} role="alert">
                    {errorText}
                  </p>
                )}
                <p className={styles.legalNotice}>
                  {t('account.legalConsentPrefix')}{' '}
                  <a href={privacyHref}>{t('account.privacy')}</a>{' '}
                  {t('account.legalAnd')}{' '}
                  <a href={offerHref}>{t('account.offer')}</a>
                </p>
                <button
                  type="submit"
                  className={styles.primary}
                  disabled={isLoading || !emailInput.trim()}
                >
                  {t('account.sendCode')}
                </button>
              </form>
            </section>
          ) : (
            <section className={styles.section}>
              <h3 className={styles.sectionTitle}>{t('account.title')}</h3>
              <form className={styles.form} onSubmit={handleVerify}>
                <p className={styles.hint}>
                  {t('account.codeSent', { email: lastSentTo ?? '' })}
                </p>
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>
                    {t('account.code')}
                  </span>
                  <div className={styles.codeCells} onClick={focusCodeInput}>
                    <input
                      ref={codeInputRef}
                      className={styles.codeHiddenInput}
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={codeInput}
                      onChange={e => {
                        setCodeInput(e.target.value.replace(/\D/g, ''));
                        // Правка кода сбрасывает старую ошибку проверки.
                        if (error) clearError();
                      }}
                      onFocus={() => setCodeFocused(true)}
                      onBlur={() => setCodeFocused(false)}
                      aria-label={t('account.code')}
                    />
                    {Array.from({ length: 6 }).map((_, index) => {
                      const activeIndex = Math.min(codeInput.length, 5);
                      const isActive =
                        codeFocused && index === activeIndex;
                      return (
                        <span
                          key={index}
                          className={`${styles.codeCell} ${
                            isActive ? styles.codeCellActive : ''
                          }`}
                          aria-hidden
                        >
                          {codeInput[index] ?? ''}
                          {isActive && !codeInput[index] && (
                            <span className={styles.codeCaret} />
                          )}
                        </span>
                      );
                    })}
                  </div>
                </label>
                {errorText && (
                  <p className={styles.error} role="alert">
                    {errorText}
                  </p>
                )}
                {!errorText &&
                  typeof codeAttemptsLeft === 'number' &&
                  codeAttemptsLeft > 0 && (
                    <p className={styles.hint}>
                      {t('account.attemptsLeft', {
                        count: codeAttemptsLeft,
                      })}
                    </p>
                  )}
                <div className={styles.secondaryActions}>
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={isLoading || cooldownLeft > 0}
                    onClick={() => void handleResend()}
                  >
                    {cooldownLeft > 0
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
                {supportError && (
                  <p className={styles.error} role="alert">
                    {supportError}
                  </p>
                )}
                {supportSent && (
                  <p className={styles.success}>
                    {t('account.supportSent')}
                  </p>
                )}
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
        </div>
      </div>
    </div>
  );
};
