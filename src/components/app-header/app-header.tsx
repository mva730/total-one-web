import type { ReactNode } from 'react';
import { useThemeStore } from '../../stores/theme-store';
import { ViewMode } from '../../types';
import { TOTAL_ITEMS, WEEKLY_REPORT_DAY } from '../../types/constants';
import styles from './app-header.module.css';

export interface AppHeaderProps {
  /** Explicit title (match details / league). Overrides the mode-based title. */
  title?: string;
  /** Explicit subtitle. Overrides the count text. */
  subtitle?: string;
  /** Current view mode (matches screen). */
  mode?: ViewMode;
  /** Number of matches shown (matches screen). */
  count?: number;
  /** Selected date (YYYY-MM-DD or WEEKLY_REPORT_DAY). */
  selectedDate?: string;
  onBack?: () => void;
  /** Optional logo shown before the title. */
  leading?: ReactNode;
  /** Optional content on the right (e.g. league badge). */
  trailing?: ReactNode;
  hideThemeToggle?: boolean;
}

const formatDisplayDate = (date: string) => {
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return date;
  }
};

const getModeTitle = (mode: ViewMode, selectedDate?: string): string => {
  switch (mode) {
    case ViewMode.FAVOURITES:
      return 'Favourites';
    case ViewMode.LIVE:
      return 'Live Matches';
    case ViewMode.ACCURACY:
      return (
        'Accuracy Report - ' +
        (selectedDate === WEEKLY_REPORT_DAY || !selectedDate
          ? `Last ${TOTAL_ITEMS} days`
          : formatDisplayDate(selectedDate))
      );
    default:
      return selectedDate ? formatDisplayDate(selectedDate) : 'All Matches';
  }
};

const getCountText = (count: number, mode?: ViewMode): string => {
  if (count === 0) {
    return mode === ViewMode.ACCURACY ? 'No finished matches' : 'No matches';
  }
  const label =
    mode === ViewMode.LIVE
      ? 'live match'
      : mode === ViewMode.ACCURACY
        ? 'finished match'
        : 'match';
  return `${count} ${count === 1 ? label : `${label}es`}`;
};

export const AppHeader = ({
  title,
  subtitle,
  mode,
  count,
  selectedDate,
  onBack,
  leading,
  trailing,
  hideThemeToggle = false,
}: AppHeaderProps) => {
  const theme = useThemeStore(s => s.theme);
  const toggleTheme = useThemeStore(s => s.toggleTheme);

  const heading =
    title ?? (mode ? getModeTitle(mode, selectedDate) : 'TotalOne');
  const sub =
    subtitle ?? (count !== undefined ? getCountText(count, mode) : undefined);

  return (
    <header className={styles.header}>
      {onBack && (
        <button
          type="button"
          className={styles.back}
          onClick={onBack}
          aria-label="Back"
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
        {mode === ViewMode.LIVE && <span className={styles.liveBadge}>LIVE</span>}
        {!hideThemeToggle && (
          <button
            type="button"
            className={styles.themeToggle}
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? 'Dark' : 'Light'}
          </button>
        )}
      </div>
    </header>
  );
};
