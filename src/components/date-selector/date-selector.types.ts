import type { ViewMode } from '../../shared/types';

export interface DateSelectorProps {
  availableDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  today: string;
  currentMode?: ViewMode;
  /** Заблокировано (например, на время онбординга): кроме текущей даты. */
  locked?: boolean;
}
