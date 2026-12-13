import { LOCALES, useI18n } from '../../i18n';
import type { Theme } from '../../stores/settings-store';
import { useSettingsStore } from '../../stores/settings-store';
import styles from './settings-popup.module.css';

export type SettingsPopupProps = {
  onClose: () => void;
};

export const SettingsPopup = ({ onClose }: SettingsPopupProps) => {
  const theme = useSettingsStore(s => s.theme);
  const setTheme = useSettingsStore(s => s.setTheme);
  const locale = useSettingsStore(s => s.locale);
  const setLocale = useSettingsStore(s => s.setLocale);
  const { t } = useI18n();

  const themes: { id: Theme; label: string }[] = [
    { id: 'light', label: t('settings.themeLight') },
    { id: 'dark', label: t('settings.themeDark') },
  ];

  const languages: { id: (typeof LOCALES)[number]; label: string }[] = [
    { id: 'en', label: t('settings.langEn') },
    { id: 'ru', label: t('settings.langRu') },
  ];

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div className={styles.dialog} onClick={e => e.stopPropagation()}>
        <header className={styles.header}>
          <h2 id="settings-title" className={styles.title}>
            {t('settings.title')}
          </h2>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label={t('settings.closeAria')}
          >
            ×
          </button>
        </header>

        <div className={styles.body}>
          <div className={styles.row}>
            <span className={styles.rowLabel}>{t('settings.language')}</span>
            <div
              className={styles.segmented}
              role="group"
              aria-label={t('settings.language')}
            >
              {languages.map(option => (
                <button
                  key={option.id}
                  type="button"
                  className={
                    locale === option.id ? styles.segmentActive : styles.segment
                  }
                  aria-pressed={locale === option.id}
                  onClick={() => setLocale(option.id)}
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
              {themes.map(option => (
                <button
                  key={option.id}
                  type="button"
                  className={
                    theme === option.id ? styles.segmentActive : styles.segment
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
  );
};