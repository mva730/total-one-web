import { useEffect } from 'react';
import { usePremium } from '../stores/premium';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_MS = 60 * 1000;

/**
 * Держит серверный paid-статус актуальным:
 *  - при старте приложения;
 *  - при возврате вкладки в foreground;
 *  - при восстановлении сети;
 *  - раз в сутки и поллинг раз в минуту — только для вошедших пользователей.
 */
export const useAccountStatus = () => {
  const refreshStatus = usePremium(s => s.refreshStatus);
  const poll = usePremium(s => s.poll);
  const signedIn = usePremium(s => s.signedIn);

  useEffect(() => {
    // Первый статус нужен и гостю: так мы узнаём, есть ли уже client_secret.
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshStatus();
    };

    const handleOnline = () => {
      // Не ждём минутный поллинг: сразу проверяем статус и обновляем
      // subscription-cookie, если сеть только что вернулась.
      void refreshStatus();
    };

    // События дешёвые и нужны в том числе гостю: так находится сессия,
    // если первый status не прошёл из-за сети.
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [refreshStatus]);

  useEffect(() => {
    // Гостя не поллим: у него нет client_secret, подписка сама не появится.
    // Как только он вошёл — signedIn станет true, и таймеры запустятся.
    if (!signedIn) return;

    const dailyTimer = window.setInterval(() => {
      void refreshStatus();
    }, DAY_MS);

    const pollTimer = window.setInterval(() => {
      void poll();
    }, POLL_MS);

    return () => {
      window.clearInterval(dailyTimer);
      window.clearInterval(pollTimer);
    };
  }, [signedIn, refreshStatus, poll]);
};
