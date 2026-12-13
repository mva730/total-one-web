// hooks/useDateManagement.ts
import { useEffect, useState } from 'react';
import { dateService } from '../services/date-service';

export const useDateManagement = (initialDate?: string) => {
  const { today } = useAppDate();
  const [selectedDate, setSelectedDate] = useState<string>(
    initialDate || today,
  );
  const [availableDates, setAvailableDates] = useState<string[]>([]);

  useEffect(() => {
    const dates = getAvailableDates(today);
    setAvailableDates(dates);
  }, [today]);

  // Добавляем isToday для совместимости с MatchesScreen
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
