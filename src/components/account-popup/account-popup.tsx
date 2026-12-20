import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import type {
  AccountOutcome,
  SupportTicket,
} from '../../services/account-api';
import {
  createSupportTicket,
  getSupportTickets,
} from '../../services/account-api';
import { usePremium } from '../../stores/premium';
import styles from './account-popup.module.css';

export type AccountPopupProps = {
  onClose: () => void;
};

type Step = 'email' | 'code';

const errorKeyByCode: Record<string, string> = {
  invalid_email: 'account.errorInvalidEmail',
  invalid_code: 'account.errorInvalidCode',
  rate_limited: 'account.errorRateLimited',
  payment_failed: 'account.errorPaymentFailed',
  not_authenticated: 'account.errorNotAuthenticated',
  network_error: 'account.errorNetwork',
  unknown_error: 'account.errorUnknown',
};

export const AccountPopup = ({ onClose }: AccountPopupProps) => {
  const { t, locale } = useI18n();
  const isPremium = usePremium(s => s.isPremium);
  const signedIn = usePremium(s => s.signedIn);
  const email = usePremium(s => s.email);
  const isLoading = usePremium(s => s.isLoading);
  const error = usePremium(s => s.error);
  const requestCode = usePremium(s => s.requestCode);
  const verifyCode = usePremium(s => s.verifyCode);
  const subscribe = usePremium(s => s.subscribe);
  const logout = usePremium(s => s.logout);
  const clearError = usePremium(s => s.clearError);

  const [step, setStep] = useState<Step>('email');
  const [emailInput, setEmailInput] = useState(email ?? '');
  const [codeInput, setCodeInput] = useState('');
  const [lastSentTo, setLastSentTo] = useState<string | null>(null);
  /** Код, который уже отправляли автоматически: не дублируем запрос. */
  const autoSubmittedRef = useRef<string | null>(null);

  const [supportOpen, setSupportOpen] = useState(false);
  const [supportMessage, setSupportMessage] = useState('');
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportError, setSupportError] = useState<string | null>(null);
  const [supportSent, setSupportSent] = useState(false);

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

  const errorText = error
    ? t(errorKeyByCode[error] ?? 'account.errorUnknown')
    : null;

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

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    await verifyCode(emailInput, codeInput);
  };

  const handleSubscribe = async (outcome: AccountOutcome) => {
    await subscribe(outcome);
  };

  const handleChangeEmail = () => {
    clearError();
    setStep('email');
  };

  useEffect(() => {
    if (!signedIn) {
      setSupportTickets([]);
      return;
    }

    let cancelled = false;
    void getSupportTickets().then(result => {
      if (!cancelled && result.ok && Array.isArray(result.data)) {
        setSupportTickets(result.data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [signedIn, supportOpen]);

  const handleSupportSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = supportMessage.trim();
    if (!message || message.length > 1000) return;

    setSupportLoading(true);
    setSupportError(null);
    setSupportSent(false);

    const result = await createSupportTicket(message);

    if (result.ok && result.data) {
      setSupportTickets(prev => [result.data as SupportTicket, ...prev]);
      setSupportMessage('');
      setSupportSent(true);
    } else {
      setSupportError(t('account.supportError'));
    }

    setSupportLoading(false);
  };

  const supportStatusLabel: Record<SupportTicket['status'], string> = {
    todo: t('account.supportStatusTodo'),
    in_progress: t('account.supportStatusInProgress'),
    done: t('account.supportStatusDone'),
    wont_do: t('account.supportStatusWontDo'),
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-title"
      onClick={onClose}
    >
      <div className={styles.dialog} onClick={e => e.stopPropagation()}>
        <header className={styles.header}>
          <h2 id="account-title" className={styles.title}>
            {t('account.title')}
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
            <>
              <div className={styles.identity}>
                <div className={styles.email}>{email ?? '—'}</div>
                <span
                  className={
                    isPremium ? styles.badgePremium : styles.badgeFree
                  }
                >
                  {isPremium ? t('account.planActive') : t('account.planFree')}
                </span>
              </div>

              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  {t('account.subscribeTitle')}
                </h3>
                <p className={styles.hint}>{t('account.subscribeHint')}</p>
                <div className={styles.subscribeActions}>
                  <button
                    type="button"
                    className={styles.payButton}
                    disabled={isLoading}
                    onClick={() => handleSubscribe('success')}
                  >
                    {t('account.paySuccess')}
                  </button>
                  <button
                    type="button"
                    className={styles.failButton}
                    disabled={isLoading}
                    onClick={() => handleSubscribe('failure')}
                  >
                    {t('account.payFailure')}
                  </button>
                </div>
              </section>

              {errorText && (
                <p className={styles.error} role="alert">
                  {errorText}
                </p>
              )}

              <button
                type="button"
                className={styles.logout}
                disabled={isLoading}
                onClick={() => void logout()}
              >
                {t('account.logout')}
              </button>

              <section className={styles.section}>
                <h3 className={styles.sectionTitle}>
                  {t('account.supportTitle')}
                </h3>
                <button
                  type="button"
                  className={styles.supportWrite}
                  onClick={() => {
                    setSupportOpen(value => !value);
                    setSupportSent(false);
                  }}
                >
                  {t('account.supportWrite')}
                </button>

                {supportOpen && (
                  <form className={styles.form} onSubmit={handleSupportSubmit}>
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
                        supportLoading || !supportMessage.trim().length
                      }
                    >
                      {supportLoading
                        ? t('account.supportSending')
                        : t('account.supportSend')}
                    </button>
                  </form>
                )}

                {supportTickets.length === 0 ? (
                  <p className={styles.hint}>{t('account.supportEmpty')}</p>
                ) : (
                  <div className={styles.tickets}>
                    {supportTickets.map(ticket => (
                      <article key={ticket.id} className={styles.ticket}>
                        <div className={styles.ticketHead}>
                          <span>#{ticket.id}</span>
                          <span className={styles.ticketStatus}>
                            {supportStatusLabel[ticket.status]}
                          </span>
                        </div>
                        <p className={styles.ticketMessage}>{ticket.message}</p>
                        {ticket.replies.map(reply => (
                          <div key={reply.id} className={styles.reply}>
                            <span className={styles.replyLabel}>
                              {t('account.supportReply')}
                            </span>
                            <p className={styles.replyText}>{reply.message}</p>
                          </div>
                        ))}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : step === 'email' ? (
            <form className={styles.form} onSubmit={handleRequestCode}>
              <p className={styles.hint}>{t('account.signedOutHint')}</p>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{t('account.email')}</span>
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
              <button
                type="submit"
                className={styles.primary}
                disabled={isLoading || !emailInput.trim()}
              >
                {t('account.sendCode')}
              </button>
            </form>
          ) : (
            <form className={styles.form} onSubmit={handleVerify}>
              <p className={styles.hint}>
                {t('account.codeSent', { email: lastSentTo ?? '' })}
              </p>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>{t('account.code')}</span>
                <input
                  className={`${styles.input} ${styles.codeInput}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder={t('account.codePlaceholder')}
                  value={codeInput}
                  onChange={e =>
                    setCodeInput(e.target.value.replace(/\D/g, ''))
                  }
                  disabled={isLoading}
                  required
                />
              </label>
              {errorText && (
                <p className={styles.error} role="alert">
                  {errorText}
                </p>
              )}
              <button
                type="submit"
                className={styles.primary}
                disabled={isLoading || codeInput.length !== 6}
              >
                {t('account.verify')}
              </button>
              <div className={styles.secondaryActions}>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={isLoading}
                  onClick={() => void requestCode(emailInput, locale)}
                >
                  {t('account.resend')}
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
          )}
        </div>
      </div>
    </div>
  );
};
