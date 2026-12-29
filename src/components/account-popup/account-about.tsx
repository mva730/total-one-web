import { useI18n } from '../../i18n';
import { MENU_START_TOUR } from '../../shared/constants/testids';
import styles from './account-popup.module.css';

export const AccountAbout = ({ onStartTour }: { onStartTour: () => void }) => {
	const { t } = useI18n();

	return (
		<section className={styles.section}>
			<h3 className={styles.sectionTitle}>{t('account.aboutTitle')}</h3>
			<button
				type="button"
				className={styles.primary}
				data-testid={MENU_START_TOUR}
				onClick={onStartTour}
			>
				{t('account.startOnboarding')}
			</button>
		</section>
	);
};
