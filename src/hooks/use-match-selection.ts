import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMatchesContext } from '../contexts/matches-context';
import type { IFixtureData } from '../types';

/**
 * Экран матча открывается сразу, а не после загрузки enriched-данных:
 * раньше список блокировался полупрозрачным спиннером до ответа API, и
 * «назад» во время этой загрузки возвращал к висящему спиннеру.
 * Данные догружает сам экран матча — там же показывается попап при ошибке.
 */
export const useMatchSelection = () => {
  const navigate = useNavigate();
  const { sl } = useMatchesContext();

  const handleSelectMatch = useCallback(
    (match: IFixtureData) => {
      navigate(`/match/${match.fixture.id}`, { state: { match, sl } });
    },
    [navigate, sl],
  );

  return {
    handleSelectMatch,
  };
};
