type NetworkStateListener = (online: boolean) => void;

const listeners = new Set<NetworkStateListener>();

/**
 * Единое состояние сети по результатам запросов (axios и fetch):
 *   true  — сервер ответил (в том числе 4xx/5xx): связь есть;
 *   false — ответа не было (сеть/таймаут).
 * Баннер «Восстанавливаем подключение…» на списке матчей — производная
 * от этих сигналов. Отменённые запросы сюда не попадают.
 */
export const networkState = {
  subscribe(listener: NetworkStateListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  report(online: boolean) {
    listeners.forEach(listener => {
      try {
        listener(online);
      } catch {
        /* слушатель не должен ломать запрос */
      }
    });
  },
};
