import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMatchesContext } from '../contexts/matches-context';
import { UnifiedMatchesCache } from '../services/unified-cache';
import type { IFixtureData } from '../types';

export const useMatchSelection = () => {
  const navigate = useNavigate();
  const [matchLoading, setMatchLoading] = useState(false);
  const { loadMatchDetails, clearError, sl } = useMatchesContext();

  const handleSelectMatch = useCallback(
    async (match: IFixtureData) => {
      try {
        const cache = UnifiedMatchesCache.getInstance();
        const fixtureId = match.fixture.id;
        const cachedDetails =
          cache.getMatchDetailsCacheByMatchIdSync(fixtureId);

        if (cachedDetails) {
          navigate(`/match/${fixtureId}`, { state: { match, sl } });
          return;
        }

        setMatchLoading(true);
        const result = await loadMatchDetails(fixtureId);

        if (result.success && result.details) {
          navigate(`/match/${fixtureId}`, { state: { match, sl } });
          clearError();
        }
      } catch (error) {
        console.error('Match selection error:', error);
      } finally {
        setMatchLoading(false);
      }
    },
    [navigate, sl, loadMatchDetails, clearError],
  );

  return {
    handleSelectMatch,
    matchLoading,
  };
};
