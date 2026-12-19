import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMatchesContext } from '../contexts/matches-context';
import { UnifiedMatchesCache } from '../services/unified-cache';
import { waitForMinLoading } from '../utils/time-utils';
import type { IFixtureData } from '../types';

/**
 * Открытие матча. Для матчей, которых нет в кеше:
 *  1) показываем спиннер поверх списка;
 *  2) проверяем navigator.onLine — нет сети → попап, остаёмся на списке;
 *  3) запрос деталей: успех → прячем спиннер и открываем матч,
 *     неудача → прячем спиннер и показываем «Повторите запрос позже».
 * Баннер «Восстанавливаем подключение…» ведёт за собой loadMatchDetails.
 * В router state ничего не передаём: экрану нужен только id из URL, а данные
 * он берёт из enriched (из кеша, если детали уже грузили).
 */
export const useMatchSelection = () => {
  const navigate = useNavigate();
  const {
    loadMatchDetails,
    reportConnectionError,
    clearConnectionError,
    showConnectionNotice,
  } = useMatchesContext();
  const [matchLoading, setMatchLoading] = useState(false);

  const handleSelectMatch = useCallback(
    async (match: IFixtureData) => {
      const fixtureId = match.fixture.id;
      const cache = UnifiedMatchesCache.getInstance();

      // Уже загружали — открываем сразу, без спиннера и запроса.
      if (cache.getMatchDetailsCacheByMatchIdSync(fixtureId)) {
        navigate(`/match/${fixtureId}`);
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reportConnectionError(new Error('offline'));
        showConnectionNotice();
        return;
      }

      setMatchLoading(true);
      const startedAt = performance.now();

      try {
        const result = await loadMatchDetails(fixtureId);
        // Спиннер не мигает: держим его минимум MIN_LOADING_MS.
        await waitForMinLoading(startedAt);

        if (result.success) {
          // Спиннер убираем ДО перехода: браузер снимает «снимок» списка для
          // жеста «назад», и спиннер не должен попасть в этот кадр.
          setMatchLoading(false);
          navigate(`/match/${fixtureId}`);
          // Баннер снимаем после перехода — иначе виден «прыжок».
          clearConnectionError();
        } else {
          showConnectionNotice();
        }
      } catch (error) {
        console.error('Match selection error:', error);
        showConnectionNotice();
      } finally {
        setMatchLoading(false);
      }
    },
    [
      navigate,
      loadMatchDetails,
      reportConnectionError,
      clearConnectionError,
      showConnectionNotice,
    ],
  );

  return {
    handleSelectMatch,
    matchLoading,
  };
};
