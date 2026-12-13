import { format, parseISO } from 'date-fns';
import { useEffect, useMemo, useRef } from 'react';
import { ViewMode } from '../../types';
import { TOTAL_ITEMS, WEEKLY_REPORT_DAY } from '../../types/constants';
import styles from './date-selector.module.css';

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
  const dayMonth = format(d, 'dd.MM').toUpperCase();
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

  useEffect(() => {
    const container = containerRef.current;
    const el = itemRefs.current.get(selectedDate);
    if (!container || !el) return;

    const index = dates.indexOf(selectedDate);
    const slotWidth = container.clientWidth / TOTAL_ITEMS;
    let scrollToX: number;

    if (index < 3) {
      scrollToX = 0;
    } else if (index > dates.length - 4) {
      scrollToX = dates.length * slotWidth - container.clientWidth;
    } else {
      scrollToX = index * slotWidth - container.clientWidth / 2 + slotWidth / 2;
    }

    const maxScroll = Math.max(0, dates.length * slotWidth - container.clientWidth);
    container.scrollTo({
      left: Math.max(0, Math.min(scrollToX, maxScroll)),
      behavior: 'smooth',
    });
  }, [selectedDate, dates]);

  return (
    <div className={styles.container} ref={containerRef} role="tablist">
      {dates.map(date => {
        const [top, bottom] = formatLabel(date, today);
        const isSelected = date === selectedDate;
        return (
          <div key={date} className={styles.slot}>
            <button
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
              <span className={styles.line}>{top}</span>
              <span className={styles.line}>{bottom}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
};
