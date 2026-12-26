import { format, parseISO } from 'date-fns';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { formatWeekdayShortUpper, useI18n } from '../../i18n';
import { TOTAL_ITEMS, WEEKLY_REPORT_DAY } from '../../shared/constants';
import { ViewMode } from '../../shared/types';
import styles from './date-selector.module.css';
import type { DateSelectorProps } from './date-selector.types';

export type { DateSelectorProps } from './date-selector.types';

export const DateSelector = ({
  availableDates,
  selectedDate,
  onSelectDate,
  today,
  currentMode,
  locked = false,
}: DateSelectorProps) => {
  const { t, locale } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());
  /** Первое позиционирование — без анимации: открываемся сразу на «сегодня». */
  const positionedRef = useRef(false);

  const formatLabel = (date: string): [string, string] => {
    if (date === WEEKLY_REPORT_DAY) {
      return [t('dateSelector.report7'), t('dateSelector.report7Days')];
    }
    const d = parseISO(date);
    const dayMonth = format(d, 'dd.MM').toUpperCase();
    if (date === today) return [t('dateSelector.today'), dayMonth];
    return [formatWeekdayShortUpper(d, locale), dayMonth];
  };

  const dates = useMemo(() => {
    if (currentMode === ViewMode.ACCURACY) {
      return [...availableDates.slice(0, TOTAL_ITEMS), WEEKLY_REPORT_DAY];
    }
    return availableDates;
  }, [availableDates, currentMode]);

  // Первое позиционирование делаем до отрисовки и без анимации: при старте
  // список дат сразу стоит на «сегодня», без видимого проезда слева направо.
  // Плавная прокрутка остаётся для последующих переключений дат.
  useLayoutEffect(() => {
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
    const target = Math.max(0, Math.min(scrollToX, maxScroll));

    // Уже стоим на месте (повторный эффект после догрузки дат): не дёргаем.
    if (Math.abs(container.scrollLeft - target) < 1) {
      positionedRef.current = true;
      return;
    }

    container.scrollTo({
      left: target,
      behavior: positionedRef.current ? 'smooth' : 'auto',
    });
    positionedRef.current = true;
  }, [selectedDate, dates]);

  return (
    <div className={styles.container} ref={containerRef} role="tablist">
      {dates.map(date => {
        const [top, bottom] = formatLabel(date);
        const isSelected = date === selectedDate;
        return (
          <div key={date} className={styles.slot}>
            <button
              type="button"
              role="tab"
              aria-selected={isSelected}
              disabled={isSelected || locked}
              className={`${styles.item} ${isSelected ? styles.selected : ''} ${
                locked && !isSelected ? styles.locked : ''
              }`}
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