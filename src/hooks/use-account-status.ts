import { useEffect } from 'react';
import { usePremium } from '../stores/premium';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_MS = 60 * 1000;

/**
 * Держит серверный paid-статус актуальным:
 *  - при старте приложения;
 *  - при возврате вкладки в foreground;
 *  - при восстановлении сети;
 *  - раз в сутки;
 *  - поллинг раз в минуту (вход с другого устройства гасит доступ).
 */
export const useAccountStatus = () => {
  const refreshStatus = usePremium(s => s.refreshStatus);
  const poll = usePremium(s => s.poll);

  useEffect(() => {
    void refreshStatus();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshStatus();
    };

    const handleOnline = () => {
      // Не ждём минутный поллинг: сразу проверяем статус и обновляем
      // subscription-cookie, если сеть только что вернулась.
      void refreshStatus();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    const dailyTimer = window.setInterval(() => {
      void refreshStatus();
    }, DAY_MS);

    const pollTimer = window.setInterval(() => {
      void poll();
    }, POLL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.clearInterval(dailyTimer);
      window.clearInterval(pollTimer);
    };
  }, [refreshStatus, poll]);
};
