import type { ReactNode } from 'react';
import type { ViewMode } from '../../shared/types';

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
  /** «Назад» недоступна (например, на время онбординга). */
  backDisabled?: boolean;
  /** Optional logo shown before the title. */
  leading?: ReactNode;
  /** Optional content on the right (e.g. league badge). */
  trailing?: ReactNode;
  /** Hide the account/menu button (e.g. match details screen). */
  hideAccount?: boolean;
}
