import { useEffect, useRef } from 'react';
import { toastBus } from '../components/toast/toast-bus';
import { useI18n } from '../i18n';
import { hasPendingPayment, usePremium } from '../stores/premium';

const DAY_MS = 24 * 60 * 60 * 1000;
const POLL_MS = 60 * 1000;
/** Пока оплата на стороне ЮKassa не завершена, статус смотрим чаще. */
const PAYMENT_WAIT_POLL_MS = 10 * 1000;
const PAYMENT_WAIT_LIMIT_MS = 15 * 60 * 1000;
/** Не дублируем баннер, который только что показали на возврате с оплаты. */
const RETURN_TOAST_GUARD_MS = 30 * 1000;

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
  const paymentAppliedTick = usePremium(s => s.paymentAppliedTick);
  /** Когда последний раз показывали баннер по возврату с оплаты. */
  const returnToastAtRef = useRef(0);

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
        returnToastAtRef.current = Date.now();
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

  useEffect(() => {
    if (!paymentAppliedTick) return;
    if (Date.now() - returnToastAtRef.current < RETURN_TOAST_GUARD_MS) return;

    toastBus.show({
      title: t('account.paymentToastTitle'),
      detail: t('account.paymentSuccess'),
    });
  }, [paymentAppliedTick, t]);

  // Пока в localStorage висит незавершённый платёж, опрашиваем статус чаще:
  // так вебхук, применивший оплату, покажет баннер в течение ~10 секунд.
  useEffect(() => {
    if (!signedIn) return;

    let waitingSince: number | null = null;

    const timer = window.setInterval(() => {
      if (!hasPendingPayment()) {
        waitingSince = null;
        return;
      }

      if (waitingSince === null) waitingSince = Date.now();
      if (Date.now() - waitingSince > PAYMENT_WAIT_LIMIT_MS) return;

      void poll();
    }, PAYMENT_WAIT_POLL_MS);

    return () => window.clearInterval(timer);
  }, [signedIn, poll]);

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
