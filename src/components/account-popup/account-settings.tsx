import { useState } from 'react';
import { LOCALES, useI18n } from '../../i18n';
import type { Theme } from '../../stores/settings-store';
import { useSettingsStore } from '../../stores/settings-store';
import styles from './account-popup.module.css';

export const AccountSettings = () => {
	const { t } = useI18n();
	const [settingsOpen, setSettingsOpen] = useState(false);
	const theme = useSettingsStore((s) => s.theme);
	const setTheme = useSettingsStore((s) => s.setTheme);
	const settingsLocale = useSettingsStore((s) => s.locale);
	const setSettingsLocale = useSettingsStore((s) => s.setLocale);

	const themes: { id: Theme; label: string }[] = [
		{ id: 'light', label: t('settings.themeLight') },
		{ id: 'dark', label: t('settings.themeDark') },
	];

	const languages: { id: (typeof LOCALES)[number]; label: string }[] = [
		{ id: 'en', label: t('settings.langEn') },
		{ id: 'ru', label: t('settings.langRu') },
	];

	return (
		<section className={styles.section}>
			<button
				type="button"
				className={styles.sectionToggle}
				onClick={() => setSettingsOpen((value) => !value)}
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
							<span className={styles.rowLabel}>{t('settings.language')}</span>
							<div
								className={styles.segmented}
								role="group"
								aria-label={t('settings.language')}
							>
								{languages.map((option) => (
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
							<span className={styles.rowLabel}>{t('settings.theme')}</span>
							<div
								className={styles.segmented}
								role="group"
								aria-label={t('settings.themeAria')}
							>
								{themes.map((option) => (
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
	);
};
