import { TOTAL_ITEMS, WEEKLY_REPORT_DAY } from '../../shared/constants';
import { ViewMode } from '../../shared/types';
import { pluralMatchLabel, useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/settings-store';
import { AccountButton } from '../account-button/account-button';
import { SettingsButton } from '../settings-button/settings-button';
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
          {!hideSettings && <SettingsButton />}
          <AccountButton />
        </div>
      </header>
      {isSettingsOpen && <SettingsPopup onClose={closeSettings} />}
    </>
  );
};