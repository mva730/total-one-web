import styles from './account-popup.module.css';

/**
 * Строка ошибки/успеха. Без текста не рендерится вовсе — не оставляет
 * пустого места в меню.
 */
export const StatusLine = ({
	error,
	success,
}: {
	error?: string | null;
	success?: string | null;
}) => {
	if (!error && !success) {
		return null;
	}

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
