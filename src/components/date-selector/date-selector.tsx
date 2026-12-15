import { format, parseISO } from 'date-fns';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { formatWeekdayShortUpper, useI18n } from '../../i18n';
import { useMatchesViewStore } from '../../stores/matches-view-store';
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
}: DateSelectorProps) => {
  const { t, locale } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef(new Map<string, HTMLButtonElement>());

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

  const scrollToSelected = useCallback(
    (behavior: ScrollBehavior) => {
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
        scrollToX =
          index * slotWidth - container.clientWidth / 2 + slotWidth / 2;
      }

      const maxScroll = Math.max(
        0,
        dates.length * slotWidth - container.clientWidth,
      );
      container.scrollTo({
        left: Math.max(0, Math.min(scrollToX, maxScroll)),
        behavior,
      });
    },
    [dates, selectedDate],
  );

  // Возврат с экрана матча: полоса дат остаётся там, где пользователь её оставил.
  const stripKey = currentMode ?? '';
  const savedScrollRef = useRef(useMatchesViewStore.getState().dateScroll);
  const saveDateScroll = useMatchesViewStore(s => s.saveDateScroll);
  const didInitRef = useRef(false);
  const rafRef = useRef(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || dates.length === 0) return;

    if (!didInitRef.current) {
      didInitRef.current = true;
      const saved = savedScrollRef.current;
      savedScrollRef.current = null;
      if (saved && saved.key === stripKey) {
        container.scrollLeft = saved.left;
        return;
      }
      // Холодный старт: сразу на выбранной дате, без видимой прокрутки.
      scrollToSelected('auto');
      return;
    }

    scrollToSelected('smooth');
  }, [selectedDate, dates, stripKey, scrollToSelected]);

  const handleScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const container = containerRef.current;
      if (container) saveDateScroll(stripKey, container.scrollLeft);
    });
  }, [stripKey, saveDateScroll]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  return (
    <div
      className={styles.container}
      ref={containerRef}
      role="tablist"
      onScroll={handleScroll}
    >
      {dates.map(date => {
        const [top, bottom] = formatLabel(date);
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
