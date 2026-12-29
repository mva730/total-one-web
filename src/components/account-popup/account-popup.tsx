import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { networkState } from '../../services/network-state';
import { usePremium } from '../../stores/premium';
import { useTourStore } from '../../stores/tour';
import { useSettingsStore } from '../../stores/settings-store';
import { Colors } from '../../styles/tokens';
import { MENU_CLOSE, MENU_DIALOG } from '../../shared/constants/testids';
import { AccountAbout } from './account-about';
import { AccountLegal } from './account-legal';
import { AccountLogin } from './account-login';
import { parseRgb } from './account-popup-utils';
import { AccountSettings } from './account-settings';
import { AccountSignedIn } from './account-signed-in';
import { AccountSupport } from './account-support';
import styles from './account-popup.module.css';

export type AccountPopupProps = {
	onClose: () => void;
};

export const AccountPopup = ({ onClose }: AccountPopupProps) => {
	const { t, locale } = useI18n();
	const signedIn = usePremium((s) => s.signedIn);
	const email = usePremium((s) => s.email);
	const subscription = usePremium((s) => s.subscription);
	const loadPlan = usePremium((s) => s.loadPlan);
	const clearError = usePremium((s) => s.clearError);
	const theme = useSettingsStore((s) => s.theme);
	const startTour = useTourStore((s) => s.start);

	const legalPrefix = locale === 'ru' ? '' : '/en';
	const themeQuery = `?theme=${theme}`;
	const privacyHref = `${legalPrefix}/privacy/${themeQuery}`;
	const consentHref = `${legalPrefix}/consent/${themeQuery}`;
	const offerHref = `${legalPrefix}/offer/${themeQuery}`;
	const disclaimerHref = `${legalPrefix}/disclaimer/${themeQuery}`;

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

	useEffect(() => {
		clearError();
		return () => clearError();
	}, [clearError]);

	useEffect(
		() =>
			networkState.subscribe((online) => {
				if (!online) {
					return;
				}
				if (usePremium.getState().error === 'network_error') {
					clearError();
				}
			}),
		[clearError],
	);

	useEffect(() => {
		if (!subscription) {
			void loadPlan();
		}
	}, [subscription, loadPlan]);

	useLayoutEffect(() => {
		const meta = document.querySelector('meta[name="theme-color"]');
		if (!meta) {
			return;
		}

		const base = parseRgb(theme === 'dark' ? '#013b57' : Colors.gray200);
		const dimmed = `rgb(${base
			.map((channel) => Math.round(channel * 0.3))
			.join(', ')})`;
		const normal = theme === 'dark' ? '#013b57' : Colors.gray200;

		meta.setAttribute('content', dimmed);

		const frame = requestAnimationFrame(() => {
			meta.setAttribute('content', dimmed);
		});

		return () => {
			cancelAnimationFrame(frame);
			meta.setAttribute('content', normal);
		};
	}, [theme]);

	return (
		<div
			className={styles.overlay}
			role="dialog"
			aria-modal="true"
			aria-labelledby="account-title"
			data-testid={MENU_DIALOG}
		>
			<div className={styles.dialog}>
				<header className={styles.header}>
					<h2 id="account-title" className={styles.title}>
						{t('account.menuTitle')}
					</h2>
					<button
						type="button"
						className={styles.close}
						data-testid={MENU_CLOSE}
						onClick={onClose}
						aria-label={t('account.closeAria')}
					>
						×
					</button>
				</header>

				<div className={styles.body}>
					<div className={styles.accountPanel}>
						{signedIn ? (
							<AccountSignedIn busy={busy} disclaimerHref={disclaimerHref} />
						) : (
							<AccountLogin
								busy={busy}
								runWithSpinner={runWithSpinner}
								consentHref={consentHref}
								offerHref={offerHref}
							/>
						)}
					</div>

					<AccountSettings />
					<AccountSupport email={email} />
					<AccountAbout
						onStartTour={() => {
							onClose();
							startTour();
						}}
					/>
					<AccountLegal
						privacyHref={privacyHref}
						consentHref={consentHref}
						offerHref={offerHref}
						disclaimerHref={disclaimerHref}
					/>
				</div>
			</div>
		</div>
	);
};
