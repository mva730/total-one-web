import { format, parseISO } from 'date-fns';
import { useEffect, useMemo, useRef } from 'react';
import { ViewMode } from '../../types';
import { TOTAL_ITEMS, WEEKLY_REPORT_DAY } from '../../types/constants';
import styles from './DateSelector.module.css';

export interface DateSelectorProps {
  availableDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  today: string;
  currentMode?: ViewMode;
}

const formatLabel = (date: string, today: string): [string, string] => {
  if (date === WEEKLY_REPORT_DAY) return ['LAST', '7 DAYS'];
  const d = parseISO(date);
  const dayMonth = format(d, 'dd.MM');
  if (date === today) return ['TODAY', dayMonth];
  return [format(d, 'EE').toUpperCase(), dayMonth];
};

export const DateSelector = ({
  availableDates,
  selectedDate,
  onSelectDate,
  today,
  currentMode,
}: DateSelectorProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

  const dates = useMemo(() => {
    if (currentMode === ViewMode.ACCURACY) {
      return [...availableDates.slice(0, TOTAL_ITEMS), WEEKLY_REPORT_DAY];
    }
    return availableDates;
  }, [availableDates, currentMode]);

  // Keep the selected date centred in the scroller.
  useEffect(() => {
    const container = containerRef.current;
    const el = itemRefs.current.get(selectedDate);
    if (!container || !el) return;
    const target = el.offsetLeft - (container.clientWidth - el.offsetWidth) / 2;
    container.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [selectedDate, dates]);

  return (
    <div className={styles.container} ref={containerRef} role="tablist">
      {dates.map(date => {
        const [top, bottom] = formatLabel(date, today);
        const isSelected = date === selectedDate;
        return (
          <button
            key={date}
            type="button"
            role="tab"
            aria-selected={isSelected}
            disabled={isSelected}
            className={`${styles.item} ${isSelected ? styles.selected : ''}`}
            ref={el => {
              if (el) itemRefs.current.set(date, el);
              else itemRefs.current.delete(date);
            }}
            onClick={() => onSelectDate(date)}
          >
            <span>{top}</span>
            <span>{bottom}</span>
          </button>
        );
      })}
    </div>
  );
};
