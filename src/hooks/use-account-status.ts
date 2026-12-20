import { useEffect } from 'react';
import { usePremium } from '../stores/premium';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_MS = 60 * 1000;

/**
 * Держит серверный paid-статус актуальным:
 *  - при старте приложения;
 *  - при возврате вкладки в foreground;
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

    document.addEventListener('visibilitychange', handleVisibility);

    const dailyTimer = window.setInterval(() => {
      void refreshStatus();
    }, DAY_MS);

    const pollTimer = window.setInterval(() => {
      void poll();
    }, POLL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(dailyTimer);
      window.clearInterval(pollTimer);
    };
  }, [refreshStatus, poll]);
};
