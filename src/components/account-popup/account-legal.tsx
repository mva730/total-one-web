import { useState } from 'react';
import { useI18n } from '../../i18n';
import styles from './account-popup.module.css';

/**
 * Правовые документы: ссылки свёрнуты в раздел меню, чтобы не занимать
 * четыре строки в списке. Ссылки получают тему через query из родителя.
 */
export const AccountLegal = ({
	privacyHref,
	consentHref,
	offerHref,
	disclaimerHref,
}: {
	privacyHref: string;
	consentHref: string;
	offerHref: string;
	disclaimerHref: string;
}) => {
	const { t } = useI18n();
	const [legalOpen, setLegalOpen] = useState(false);

	return (
		<section className={styles.section}>
			<button
				type="button"
				className={styles.sectionToggle}
				onClick={() => setLegalOpen((value) => !value)}
				aria-expanded={legalOpen}
			>
				{t('account.legalTitle')}
			</button>

			<div
				className={`${styles.collapsible} ${
					legalOpen ? styles.collapsibleOpen : ''
				}`}
				aria-hidden={!legalOpen}
				inert={!legalOpen}
			>
				<div className={styles.collapsibleInner}>
					<div
						className={`${styles.legalLinks} ${styles.collapsibleContent}`}
					>
						<a href={privacyHref}>{t('account.privacy')}</a>
						<a href={consentHref}>{t('account.consent')}</a>
						<a href={offerHref}>{t('account.offer')}</a>
						<a href={disclaimerHref}>{t('account.disclaimer')}</a>
					</div>
				</div>
			</div>
		</section>
	);
};
