// components/MatchDetails/MatchDetails.hooks.ts
import { useMemo } from 'react';
import { UnifiedMatchesCache } from '../services/unified-cache';
import type { IFixtureData, IInternalEnrichedFixture } from '../types';

const createEmptyDetails = (match: IFixtureData): IInternalEnrichedFixture => ({
  fixture: match,
  homeTeamMatchesAtHome: [],
  awayTeamMatchesAway: [],
  headToHead: [],
  homeTeamLastMatches: [],
  awayTeamLastMatches: [],
  prediction: null,
});

export const useMatchDetails = (match: IFixtureData) => {
  const cache = UnifiedMatchesCache.getInstance();

  const { details, error } = useMemo(() => {
    try {
      const result = cache.getMatchDetailsCacheByMatchIdSync(match.fixture.id);
      if (result) {
        return { details: result, error: null };
      } else {
        return {
          details: createEmptyDetails(match),
          error: 'No cached data available',
        };
      }
    } catch (err) {
      return {
        details: createEmptyDetails(match),
        error: 'Failed to load match details',
      };
    }
  }, [cache, match]);

  return {
    evaluation: details?.fixture?.evaluation,
    homeMatches: details?.homeTeamMatchesAtHome || [],
    awayMatches: details?.awayTeamMatchesAway || [],
    h2hMatches: details?.headToHead || [],
    homeMatchesLast5: details?.homeTeamLastMatches || [],
    awayMatchesLast5: details?.awayTeamLastMatches || [],
    prediction: details?.prediction,
    error,
  };
};
