import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMatchesContext } from '../contexts/matches-context';
import type { IFixtureData } from '../types';

/**
 * Экран матча открывается сразу, а не после загрузки enriched-данных:
 * раньше список блокировался полупрозрачным спиннером до ответа API, и
 * «назад» во время этой загрузки возвращал к висящему спиннеру.
 * Данные догружает сам экран матча.
 *
 * Без сети в матч не заходим: показываем сообщение «Повторите запрос позже».
 * Повторного действия не предлагаем — приложение само восстановится, когда
 * соединение вернётся.
 */
export const useMatchSelection = () => {
  const navigate = useNavigate();
  const { sl } = useMatchesContext();
  const [offlineNotice, setOfflineNotice] = useState(false);

  const handleSelectMatch = useCallback(
    (match: IFixtureData) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setOfflineNotice(true);
        return;
      }

      navigate(`/match/${match.fixture.id}`, { state: { match, sl } });
    },
    [navigate, sl],
  );

  const dismissOfflineNotice = useCallback(() => setOfflineNotice(false), []);

  return {
    handleSelectMatch,
    offlineNotice,
    dismissOfflineNotice,
  };
};
