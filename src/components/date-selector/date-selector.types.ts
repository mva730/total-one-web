import type { ViewMode } from '../../shared/types';

export interface DateSelectorProps {
  availableDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  today: string;
  currentMode?: ViewMode;
}
