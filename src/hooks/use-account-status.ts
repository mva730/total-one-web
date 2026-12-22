import { useEffect } from 'react';
import { toastBus } from '../components/toast/toast-bus';
import { useI18n } from '../i18n';
import {
  clearPendingPayment,
  hasPendingPayment,
  usePremium,
} from '../stores/premium';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_MS = 60 * 1000;

/** Параметр, с которым ЮKassa возвращает пользователя после оплаты. */
const PAYMENT_RETURN_PARAM = 'payment';
const PAYMENT_RETURN_VALUE = 'return';

/** Убирает ?payment=return из адресной строки, не перезагружая страницу. */
const stripPaymentReturnParam = (): void => {
  const url = new URL(window.location.href);
  if (!url.searchParams.has(PAYMENT_RETURN_PARAM)) return;
  url.searchParams.delete(PAYMENT_RETURN_PARAM);
  const search = url.searchParams.toString();
  window.history.replaceState(
    null,
    '',
    `${url.pathname}${search ? `?${search}` : ''}${url.hash}`,
  );
};

/**
 * Держит серверный paid-статус актуальным:
 *  - при старте приложения;
 *  - при возврате вкладки в foreground;
 *  - при восстановлении сети;
 *  - раз в сутки и поллинг раз в минуту — только для вошедших пользователей.
 */
export const useAccountStatus = () => {
  const { t } = useI18n();
  const refreshStatus = usePremium(s => s.refreshStatus);
  const poll = usePremium(s => s.poll);
  const signedIn = usePremium(s => s.signedIn);
  const syncPendingPayment = usePremium(s => s.syncPendingPayment);
  const loadPlan = usePremium(s => s.loadPlan);
  const plan = usePremium(s => s.plan);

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

  // Возврат со страницы оплаты: сверяем платёж и сообщаем результат.
  // Параметр убираем сразу, чтобы повторная загрузка не сверяла его снова.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get(PAYMENT_RETURN_PARAM) !== PAYMENT_RETURN_VALUE) {
      return;
    }

    stripPaymentReturnParam();

    void (async () => {
      const result = await syncPendingPayment();

      if (result === 'succeeded') {
        toastBus.show({
          title: t('account.paymentToastTitle'),
          detail: t('account.paymentSuccess'),
        });
        return;
      }

      if (result === 'pending') {
        toastBus.show({
          title: t('account.paymentToastTitle'),
          detail: t('account.paymentPending'),
        });
        return;
      }

      if (result === 'canceled') {
        toastBus.show({
          title: t('account.paymentToastTitle'),
          detail: t('account.paymentCanceled'),
        });
      }
    })();
    // t меняется вместе с языком, но параметр из URL уже удалён — повтор не страшен.
  }, [syncPendingPayment, t]);

  // Оплата, применённая вебхуком, видна по статусу: если в этой сессии был
  // запущен платёж и план стал платным — показываем тот же баннер.
  useEffect(() => {
    if (plan !== 'paid' || !hasPendingPayment()) return;

    clearPendingPayment();

    toastBus.show({
      title: t('account.paymentToastTitle'),
      detail: t('account.paymentSuccess'),
    });
  }, [plan, t]);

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
