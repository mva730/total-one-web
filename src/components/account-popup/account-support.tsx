import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { createSupportTicket } from '../../services/account-api';
import { StatusLine } from './account-status-line';
import styles from './account-popup.module.css';

export const AccountSupport = ({ email }: { email: string | null }) => {
	const { t, locale } = useI18n();
	const [supportOpen, setSupportOpen] = useState(false);
	const [supportEmail, setSupportEmail] = useState(email ?? '');
	const [supportMessage, setSupportMessage] = useState('');
	const [supportLoading, setSupportLoading] = useState(false);
	const [supportError, setSupportError] = useState<string | null>(null);
	const [supportSent, setSupportSent] = useState(false);

	useEffect(() => {
		setSupportEmail((previous) => previous || email || '');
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
		<section className={styles.section}>
			<button
				type="button"
				className={styles.sectionToggle}
				onClick={() => {
					setSupportOpen((value) => !value);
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
							<span className={styles.fieldLabel}>{t('account.email')}</span>
							<input
								className={styles.input}
								type="email"
								inputMode="email"
								autoComplete="email"
								placeholder={t('account.emailPlaceholder')}
								value={supportEmail}
								onChange={(event) => {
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
							onChange={(event) => {
								setSupportMessage(event.target.value);
								setSupportSent(false);
							}}
							placeholder={t('account.supportPlaceholder')}
							disabled={supportLoading}
							rows={4}
						/>
						<div className={styles.counter}>{supportMessage.length}/1000</div>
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
	);
};
