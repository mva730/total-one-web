import { TOTAL_ITEMS, WEEKLY_REPORT_DAY } from '../../shared/constants';
import { ViewMode } from '../../shared/types';
import { pluralMatchLabel, useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/settings-store';
import { SettingsPopup } from '../settings-popup/settings-popup';
import styles from './app-header.module.css';
import type { AppHeaderProps } from './app-header.types';

export type { AppHeaderProps } from './app-header.types';

export const AppHeader = ({
  title,
  subtitle,
  mode,
  count,
  selectedDate,
  onBack,
  leading,
  trailing,
  hideSettings = false,
}: AppHeaderProps) => {
  const { t, locale, formatDisplayDate } = useI18n();
  const isSettingsOpen = useSettingsStore(s => s.isSettingsOpen);
  const openSettings = useSettingsStore(s => s.openSettings);
  const closeSettings = useSettingsStore(s => s.closeSettings);

  const getModeTitle = (): string => {
    if (!mode) return t('header.appName');
    switch (mode) {
      case ViewMode.FAVOURITES:
        return t('header.favourites');
      case ViewMode.LIVE:
        return t('header.liveMatches');
      case ViewMode.ACCURACY:
        if (selectedDate === WEEKLY_REPORT_DAY || !selectedDate) {
          return `${t('header.accuracyReport')} — ${t('header.accuracyReportSuffix', { days: TOTAL_ITEMS })}`;
        }
        return `${t('header.accuracyReport')} — ${formatDisplayDate(selectedDate)}`;
      default:
        return selectedDate
          ? formatDisplayDate(selectedDate)
          : t('header.allMatches');
    }
  };

  const getCountText = (): string | undefined => {
    if (count === undefined) return undefined;
    if (count === 0) {
      return mode === ViewMode.ACCURACY
        ? t('header.noFinishedMatches')
        : t('header.noMatches');
    }
    const kind =
      mode === ViewMode.LIVE
        ? 'live'
        : mode === ViewMode.ACCURACY
          ? 'finished'
          : 'default';
    return `${count} ${pluralMatchLabel(count, locale, kind)}`;
  };

  const heading = title ?? (mode ? getModeTitle() : t('header.appName'));
  const sub = subtitle ?? getCountText();

  return (
    <>
      <header className={styles.header}>
        {onBack && (
          <button
            type="button"
            className={styles.back}
            onClick={onBack}
            aria-label={t('common.back')}
          >
            ‹
          </button>
        )}
        {leading && <div className={styles.leading}>{leading}</div>}
        <div className={styles.text}>
          <h1 className={styles.title}>{heading}</h1>
          {sub && <p className={styles.subtitle}>{sub}</p>}
        </div>
        <div className={styles.right}>
          {trailing && <div className={styles.trailing}>{trailing}</div>}
          {mode === ViewMode.LIVE && (
            <span className={styles.liveBadge}>{t('header.liveBadge')}</span>
          )}
          {!hideSettings && (
            <button
              type="button"
              className={styles.settingsButton}
              onClick={openSettings}
              aria-label={t('header.settingsAria')}
            >
              <svg
                className={styles.settingsIcon}
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden
              >
                <path d="M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97 0-.33-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.08-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.61.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1 0 .33.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.08.74 1.69.99l.37 2.63c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.63c.61-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.66Z" />
              </svg>
              {t('settings.title')}
            </button>
          )}
        </div>
      </header>
      {isSettingsOpen && <SettingsPopup onClose={closeSettings} />}
    </>
  );
};