// hooks/useDateManagement.ts
import { useEffect, useState } from 'react';
import { dateService } from '../services/date-service';
import { useMatchesViewStore } from '../stores/matches-view-store';

export const useDateManagement = (initialDate?: string) => {
  const { today } = useAppDate();
  const storedDate = useMatchesViewStore(s => s.selectedDate);
  const setStoredDate = useMatchesViewStore(s => s.setSelectedDate);
  const [availableDates, setAvailableDates] = useState<string[]>([]);

  // Дата тоже живёт в сторе: возврат с экрана матча не должен сбрасывать её на «сегодня».
  const selectedDate = storedDate ?? initialDate ?? today;

  const setSelectedDate = (date: string) => setStoredDate(date);

  useEffect(() => {
    const dates = getAvailableDates(today);
    setAvailableDates(dates);
  }, [today]);

  const isToday = selectedDate === today;

  return {
    today,
    selectedDate,
    availableDates,
    setSelectedDate,
    isToday,
  };
};

export const getAvailableDates = (today: string, offset = 7) => {
  const dates: string[] = [];
  for (let i = -offset; i <= offset; i++) {
    const date = new Date(today + 'T00:00:00');
    date.setDate(date.getDate() + i);
    dates.push(date.toLocaleDateString('en-CA'));
  }

  return dates;
};

export const useAppDate = () => {
  const [today, setToday] = useState(dateService.getToday());

  useEffect(() => {
    return dateService.subscribe(newDate => {
      setToday(newDate);
    });
  }, []);

  return {
    today,
    isToday: (date: string) => date === today,
  };
};
