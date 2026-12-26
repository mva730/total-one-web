import { useI18n } from '../../i18n';
import {
	DISCLAIMER_ACCEPT,
	DISCLAIMER_DIALOG,
} from '../../shared/constants/testids';
import styles from './disclaimer-popup.module.css';

export const DisclaimerPopup = ({ onClose }: { onClose: () => void }) => {
	const { t } = useI18n();

	return (
		<div
			className={styles.overlay}
			role="dialog"
			aria-modal="true"
			aria-labelledby="disclaimer-title"
			data-testid={DISCLAIMER_DIALOG}
		>
			<div className={styles.dialog}>
				<h2 id="disclaimer-title" className={styles.title}>
					{t('disclaimer.title')}
				</h2>
				<div className={styles.content}>
					<p>
						<strong>{t('disclaimer.lead')}</strong>
					</p>
					<ul>
						<li>{t('disclaimer.item1')}</li>
						<li>{t('disclaimer.item2')}</li>
						<li>{t('disclaimer.item3')}</li>
					</ul>
				</div>
				<button
					type="button"
					className={styles.button}
					data-testid={DISCLAIMER_ACCEPT}
					onClick={onClose}
				>
					{t('disclaimer.agree')}
				</button>
			</div>
		</div>
	);
};
