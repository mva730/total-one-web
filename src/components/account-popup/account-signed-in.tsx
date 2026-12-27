import { useState } from 'react';
import { useI18n } from '../../i18n';
import { usePremium } from '../../stores/premium';
import { daysUntil } from '../../utils/days-left';
import { MENU_SIGNED_IN } from '../../shared/constants/testids';
import { ConfirmPopup } from '../confirm-popup/confirm-popup';
import { StatusLine } from './account-status-line';
import { errorKeyByCode } from './account-popup-utils';
import styles from './account-popup.module.css';

const formatPrice = (amount: string, currency: string): string => {
	const value = Number(amount);
	if (!Number.isFinite(value)) {
		return amount;
	}
	const rounded = Number.isInteger(value) ? String(value) : value.toFixed(2);
	return currency === 'RUB' ? `${rounded} ₽` : `${rounded} ${currency}`;
};

export const AccountSignedIn = ({
	busy,
	disclaimerHref,
}: {
	busy: boolean;
	disclaimerHref: string;
}) => {
	const { t, locale } = useI18n();
	const isPremium = usePremium((s) => s.isPremium);
	const email = usePremium((s) => s.email);
	const expiresAt = usePremium((s) => s.expiresAt);
	const trialUsed = usePremium((s) => s.trialUsed);
	const plan = usePremium((s) => s.plan);
	const isLoading = usePremium((s) => s.isLoading);
	const error = usePremium((s) => s.error);
	const subscription = usePremium((s) => s.subscription);
	const pay = usePremium((s) => s.pay);
	const startTrial = usePremium((s) => s.startTrial);
	const logout = usePremium((s) => s.logout);

	const [paying, setPaying] = useState(false);
	const [startingTrial, setStartingTrial] = useState(false);
	const [subscriptionAction, setSubscriptionAction] = useState<
		'trial' | 'pay' | null
	>(null);
	const [trialConfirmOpen, setTrialConfirmOpen] = useState(false);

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
		if (mod10 === 1 && mod100 !== 11) {
			return t('account.dayOne');
		}
		if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
			return t('account.dayFew');
		}
		return t('account.dayMany');
	})();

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

	return (
		<>
			<section className={styles.section} data-testid={MENU_SIGNED_IN}>
				<h3 className={`${styles.sectionTitle} ${styles.accountTitle}`}>
					{t('account.title')}
					{busy && (
						<span className={styles.accountSpinner} aria-hidden="true" />
					)}
				</h3>
				<div className={styles.identity}>
					<div className={styles.identityInfo}>
						<div className={styles.email}>{email ?? '—'}</div>
						{isPremium && (
							<>
								<span
									className={
										plan === 'trial' ? styles.badgeTrial : styles.badgePremium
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
						onClick={() => void logout()}
					>
						{t('account.logout')}
					</button>
				</div>

				<div className={styles.subBlock}>
					<h4 className={styles.subTitle}>{t('account.subscribeTitle')}</h4>

					{!isPremium && (
						<div className={styles.subSection}>
							{trialUsed ? (
								<p className={styles.hint}>{t('account.trialUsed')}</p>
							) : (
								<>
									<p className={styles.hint}>{t('account.trialHint')}</p>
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
						<p className={styles.legalNotice}>
							{t('account.paymentLegal')}{' '}
							<a href={disclaimerHref}>{t('account.disclaimer')}</a>
						</p>

						{subscriptionAction === 'pay' && <StatusLine error={errorText} />}

						{subscription && !subscription.configured && (
							<p className={styles.hint}>
								{t('account.paymentsUnavailable')}
							</p>
						)}
					</div>
				</div>
			</section>

			{trialConfirmOpen && (
				<ConfirmPopup
					message={t('account.trialConfirm')}
					confirmText={t('account.trialStart')}
					onConfirm={() => void handleStartTrial()}
					onCancel={() => setTrialConfirmOpen(false)}
				/>
			)}
		</>
	);
};
