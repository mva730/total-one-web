import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { usePremium } from '../../stores/premium';
import {
	MENU_EMAIL_INPUT,
	MENU_PD_CONSENT,
	MENU_SEND_CODE,
} from '../../shared/constants/testids';
import {
	CODE_LENGTH,
	errorKeyByCode,
	isValidEmailOrLogin,
} from './account-popup-utils';
import styles from './account-popup.module.css';

type Step = 'email' | 'code';

export const AccountLogin = ({
	busy,
	runWithSpinner,
	consentHref,
	offerHref,
}: {
	busy: boolean;
	runWithSpinner: <T>(task: () => Promise<T>) => Promise<T>;
	consentHref: string;
	offerHref: string;
}) => {
	const { t, locale } = useI18n();
	const email = usePremium((s) => s.email);
	const codeCooldownUntil = usePremium((s) => s.codeCooldownUntil);
	const codeCooldownEmail = usePremium((s) => s.codeCooldownEmail);
	const codeAttemptsLeft = usePremium((s) => s.codeAttemptsLeft);
	const isLoading = usePremium((s) => s.isLoading);
	const error = usePremium((s) => s.error);
	const requestCode = usePremium((s) => s.requestCode);
	const verifyCode = usePremium((s) => s.verifyCode);
	const clearError = usePremium((s) => s.clearError);

	const [step, setStep] = useState<Step>('email');
	const [emailInput, setEmailInput] = useState(email ?? '');
	const [pdConsent, setPdConsent] = useState(false);
	const [codeDigits, setCodeDigits] = useState<string[]>(() =>
		Array(CODE_LENGTH).fill(''),
	);
	const [lastSentTo, setLastSentTo] = useState<string | null>(null);
	const autoSubmittedRef = useRef<string | null>(null);
	const codeInputsRef = useRef<Array<HTMLInputElement | null>>([]);
	const [cooldownLeft, setCooldownLeft] = useState(0);

	const focusCodeCell = (index: number) => {
		const input = codeInputsRef.current[index];
		if (!input) {
			return;
		}
		input.focus();
		input.select();
	};

	const clearCode = () => {
		autoSubmittedRef.current = null;
		setCodeDigits(Array(CODE_LENGTH).fill(''));
	};

	useEffect(() => {
		if (step !== 'code') {
			return;
		}

		const code = codeDigits.join('');
		if (code.length !== CODE_LENGTH) {
			autoSubmittedRef.current = null;
			return;
		}
		if (isLoading || autoSubmittedRef.current === code) {
			return;
		}
		if (codeAttemptsLeft === 0) {
			return;
		}

		autoSubmittedRef.current = code;
		void (async () => {
			const ok = await runWithSpinner(() => verifyCode(emailInput, code, true));
			if (ok) {
				return;
			}
			if (usePremium.getState().error !== 'invalid_code') {
				return;
			}
			autoSubmittedRef.current = null;
			setCodeDigits(Array(CODE_LENGTH).fill(''));
			requestAnimationFrame(() => codeInputsRef.current[0]?.focus());
		})();
	}, [
		codeDigits,
		emailInput,
		isLoading,
		step,
		verifyCode,
		runWithSpinner,
		codeAttemptsLeft,
	]);

	useEffect(() => {
		if (step !== 'code') {
			return;
		}
		const firstEmpty = codeDigits.findIndex((digit) => !digit);
		focusCodeCell(firstEmpty === -1 ? CODE_LENGTH - 1 : firstEmpty);
		// codeDigits намеренно не в зависимостях: фокус нужен при входе на шаг.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [step]);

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

	const cooldownActive =
		cooldownLeft > 0 && codeCooldownEmail === emailInput.trim().toLowerCase();

	const errorText = error
		? t(errorKeyByCode[error] ?? 'account.errorUnknown')
		: null;

	const handleRequestCode = async (event: React.FormEvent) => {
		event.preventDefault();
		if (cooldownActive) {
			usePremium.setState({ error: 'rate_limited' });
			return;
		}
		if (!pdConsent) {
			usePremium.setState({ error: 'consent_required' });
			return;
		}
		const normalized = emailInput.trim().toLowerCase();
		if (!isValidEmailOrLogin(normalized)) {
			usePremium.setState({ error: 'invalid_email' });
			return;
		}
		const ok = await runWithSpinner(() =>
			requestCode(normalized, locale, true),
		);
		if (!ok) {
			return;
		}
		if (usePremium.getState().signedIn) {
			return;
		}

		setLastSentTo(normalized);
		clearCode();
		setStep('code');
	};

	const handleResend = async () => {
		if (cooldownActive) {
			return;
		}
		const ok = await runWithSpinner(() =>
			requestCode(emailInput, locale, true),
		);
		if (!ok) {
			return;
		}
		clearCode();
		focusCodeCell(0);
	};

	const handleDigitChange = (index: number, value: string) => {
		const digits = value.replace(/\D/g, '');

		if (!digits) {
			setCodeDigits((previous) => {
				const next = [...previous];
				next[index] = '';
				return next;
			});
			return;
		}

		const start = digits.length >= CODE_LENGTH ? 0 : index;

		setCodeDigits((previous) => {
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
				setCodeDigits((previous) => {
					const next = [...previous];
					next[index] = '';
					return next;
				});
				return;
			}

			if (index > 0) {
				setCodeDigits((previous) => {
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
			setCodeDigits((previous) => {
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
		if (code.length !== CODE_LENGTH) {
			return;
		}
		if (codeAttemptsLeft === 0) {
			return;
		}

		const ok = await runWithSpinner(() => verifyCode(emailInput, code, true));
		if (ok) {
			return;
		}
		if (usePremium.getState().error === 'invalid_code') {
			clearCode();
			requestAnimationFrame(() => focusCodeCell(0));
		}
	};

	const handleChangeEmail = () => {
		clearError();
		clearCode();
		setStep('email');
	};

	const title = (
		<h3 className={`${styles.sectionTitle} ${styles.accountTitle}`}>
			{t('account.title')}
			{busy && <span className={styles.accountSpinner} aria-hidden="true" />}
		</h3>
	);

	if (step === 'email') {
		return (
			<section className={styles.section}>
				{title}
				<form className={styles.form} onSubmit={handleRequestCode}>
					<p className={styles.hint}>{t('account.signedOutHint')}</p>
					<label className={styles.field}>
						<span className={styles.fieldLabel}>{t('account.email')}</span>
						<input
							className={styles.input}
							type="text"
							inputMode="email"
							autoComplete="email"
							data-testid={MENU_EMAIL_INPUT}
							placeholder={t('account.emailPlaceholder')}
							value={emailInput}
							onChange={(e) => setEmailInput(e.target.value)}
							disabled={isLoading}
						/>
					</label>
					<label className={styles.consent}>
						<input
							type="checkbox"
							data-testid={MENU_PD_CONSENT}
							checked={pdConsent}
							onChange={(e) => {
								setPdConsent(e.target.checked);
								if (e.target.checked && error === 'consent_required') {
									clearError();
								}
							}}
							disabled={isLoading}
						/>
						<span>
							{t('account.pdConsentPrefix')}{' '}
							<a
								href={consentHref}
								onClick={(event) => event.stopPropagation()}
							>
								{t('account.pdConsentLink')}
							</a>
						</span>
					</label>
					{errorText && (
						<p className={styles.error} role="alert">
							{errorText}
						</p>
					)}
					<button
						type="submit"
						className={styles.primary}
						data-testid={MENU_SEND_CODE}
						disabled={isLoading || cooldownActive}
					>
						{cooldownActive
							? t('account.resendIn', { time: cooldownLabel() })
							: t('account.sendCode')}
					</button>
					<p className={styles.legalNotice}>
						{t('account.legalNoticePrefix')}{' '}
						<a href={offerHref}>{t('account.offerConsent')}</a>
					</p>
				</form>
			</section>
		);
	}

	return (
		<section className={styles.section}>
			{title}
			<form className={styles.form} onSubmit={handleVerify}>
				<p className={styles.hint}>
					{t('account.codeSent', { email: lastSentTo ?? '' })}
				</p>
				<div className={styles.field}>
					<span className={styles.fieldLabel}>{t('account.code')}</span>
					<div className={styles.codeCells}>
						{Array.from({ length: CODE_LENGTH }).map((_, index) => (
							<input
								key={index}
								ref={(element) => {
									codeInputsRef.current[index] = element;
								}}
								className={styles.codeCell}
								type="text"
								inputMode="numeric"
								pattern="[0-9]*"
								maxLength={1}
								autoComplete={index === 0 ? 'one-time-code' : 'off'}
								value={codeDigits[index] ?? ''}
								onChange={(event) =>
									handleDigitChange(index, event.target.value)
								}
								onKeyDown={(event) => handleDigitKeyDown(index, event)}
								onFocus={(event) => event.target.select()}
								onPaste={(event) => {
									event.preventDefault();
									const text = event.clipboardData
										.getData('text')
										.replace(/\D/g, '');
									if (!text) {
										return;
									}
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
	);
};
