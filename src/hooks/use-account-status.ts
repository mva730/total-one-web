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
  const loadPlan = usePremium(s => s.loadPlan);

  // Возврат из bfcache (например, «назад» со страницы оплаты): если в момент
  // ухода что-то грузилось, состояние загрузки не должно блокировать кнопки.
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        usePremium.setState({ isLoading: false });
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  useEffect(() => {
    // Первый статус нужен и гостю: так мы узнаём, есть ли уже client_secret.
    void refreshStatus();
    // Цена и срок общие для всех — грузим заранее, чтобы меню открывалось
    // сразу с готовой кнопкой.
    void loadPlan();
  }, [refreshStatus, loadPlan]);

  useEffect(() => {
    // visible приходит и на старте, когда страница была скрыта до подписки:
    // это не возврат в приложение, лишний статус не нужен.
    let wasHidden = false;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        wasHidden = true;
        return;
      }

      if (!wasHidden) return;
      wasHidden = false;
      void refreshStatus();
      // Если цену не удалось получить на старте (например, не было сети),
      // возврат в приложение — ещё одна возможность её догрузить.
      if (!usePremium.getState().subscription) void loadPlan();
    };

    const handleOnline = () => {
      // Не ждём минутный поллинг: сразу проверяем статус и обновляем
      // subscription-cookie, если сеть только что вернулась. Цену тоже
      // догружаем, если первая попытка пришлась на офлайн.
      void refreshStatus();
      if (!usePremium.getState().subscription) void loadPlan();
    };

    // События дешёвые и нужны в том числе гостю: так находится сессия,
    // если первый status не прошёл из-за сети.
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
    };
  }, [refreshStatus, loadPlan]);

  useEffect(() => {
    // Гостя не поллим: у него нет client_secret, подписка сама не появится.
    // Как только он вошёл — signedIn станет true, и таймеры запустятся.
    if (!signedIn) return;

    // Пока приложение не видно (свёрнуто, другая вкладка, заблокирован экран),
    // фоновые запросы не нужны: тики пропускаем. При возврате статус всё равно
    // обновит visibilitychange, а не пропущенный тик.
    const isVisible = () => document.visibilityState === 'visible';

    const dailyTimer = window.setInterval(() => {
      if (!isVisible()) return;
      void refreshStatus();
    }, DAY_MS);

    const pollTimer = window.setInterval(() => {
      if (!isVisible()) return;
      void poll();
    }, POLL_MS);

    return () => {
      window.clearInterval(dailyTimer);
      window.clearInterval(pollTimer);
    };
  }, [signedIn, refreshStatus, poll]);
};
