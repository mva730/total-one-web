export const getMatchLocalTime = (utcDateString: string): string => {
  try {
    const date = new Date(utcDateString);
    return date.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch (error) {
    console.error('Error getting local time:', error);
    return '00:00';
  }
};

// utils/timeUtils.ts
export const isTimeInRange = (
  matchTime: string,
  filterStart: string,
  filterEnd: string,
): boolean => {
  const matchHour = parseInt(matchTime.split(':')[0]);
  const matchMinute = parseInt(matchTime.split(':')[1]);

  let startHour = filterStart === '-' ? 0 : parseInt(filterStart.split(':')[0]);
  let startMinute =
    filterStart === '-' ? 0 : parseInt(filterStart.split(':')[1]);
  let endHour = filterEnd === '-' ? 24 : parseInt(filterEnd.split(':')[0]);
  let endMinute = filterEnd === '-' ? 0 : parseInt(filterEnd.split(':')[1]);

  // Меняем местами если start > end
  let startTotalMinutes = startHour * 60 + startMinute;
  let endTotalMinutes = endHour * 60 + endMinute;

  if (startTotalMinutes > endTotalMinutes) {
    [startTotalMinutes, endTotalMinutes] = [endTotalMinutes, startTotalMinutes];
  }

  // Конвертируем все в минуты для точного сравнения
  const matchTotalMinutes = matchHour * 60 + matchMinute;

  // Если start == end, добавляем 1 минуту к end
  if (
    filterStart !== '-' &&
    filterEnd !== '-' &&
    startTotalMinutes === endTotalMinutes
  ) {
    endTotalMinutes += 1;
  }

  // Обычная логика для диапазонов
  if (filterStart === '-' && filterEnd === '-') {
    return true;
  } else if (filterStart === '-') {
    return matchTotalMinutes < endTotalMinutes;
  } else if (filterEnd === '-') {
    return matchTotalMinutes >= startTotalMinutes;
  } else {
    return (
      matchTotalMinutes >= startTotalMinutes &&
      matchTotalMinutes < endTotalMinutes
    );
  }
};

/** Минимальное время показа спиннера: короткие загрузки не должны «мигать». */
export const MIN_LOADING_MS = 200;

/**
 * Досыпает до минимального времени показа индикатора. Вызывается между
 * получением ответа и применением данных: контент меняется ровно в тот момент,
 * когда спиннер исчезает, а не раньше и не позже.
 */
export const waitForMinLoading = async (
  startedAt: number,
  minMs: number = MIN_LOADING_MS,
): Promise<void> => {
  const left = minMs - (performance.now() - startedAt);
  if (left <= 0) return;
  await new Promise(resolve => setTimeout(resolve, left));
};
