// hooks/useMinimumLoading.ts
import { useEffect, useState } from 'react';

export const useMinimumLoading = (
  isLoading: boolean,
  minTime: number = 250,
) => {
  const [showLoading, setShowLoading] = useState(false);
  const [loadingStartTime, setLoadingStartTime] = useState<number | null>(null);

  useEffect(() => {
    if (isLoading && !showLoading) {
      // Началась загрузка
      setShowLoading(true);
      setLoadingStartTime(Date.now());
    } else if (!isLoading && showLoading && loadingStartTime) {
      // Загрузка завершилась, ждем минимум minTime
      const elapsed = Date.now() - loadingStartTime;
      const remainingTime = Math.max(0, minTime - elapsed);

      const timer = setTimeout(() => {
        setShowLoading(false);
        setLoadingStartTime(null);
      }, remainingTime);

      return () => clearTimeout(timer);
    }
  }, [isLoading, showLoading, loadingStartTime, minTime]);

  return showLoading;
};
