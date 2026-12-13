import { useMemo } from 'react';
import type { IFixtureData } from '../types';
import { filterMatchesByPrediction } from '../utils/prediction-filter-utils';

interface PredictionStats {
  threshold: number;
  time: '1H' | 'FT';
  totalType: 'total1' | 'total2' | 'total3';
  hitMatches: number;
  missMatches: number;
  accuracy: number;
}

export const useDayPredictionStats = (matches: IFixtureData[]) => {
  const stats = useMemo((): PredictionStats[] => {
    if (!matches || matches.length === 0) {
      return [];
    }

    const thresholds = [90, 80, 70];
    const results: PredictionStats[] = [];

    thresholds.forEach(threshold => {
      // Для TOTAL1 (1H)
      const hitTotal1Matches = filterMatchesByPrediction(matches, {
        threshold,
        time: '1H',
        type: 'hit',
        count: 0,
        totalType: 'total1',
      });

      const missTotal1Matches = filterMatchesByPrediction(matches, {
        threshold,
        time: '1H',
        type: 'miss',
        count: 0,
        totalType: 'total1',
      });

      const validTotal1Matches = [...hitTotal1Matches, ...missTotal1Matches];
      const accuracyTotal1 =
        validTotal1Matches.length > 0
          ? Math.round(
              (hitTotal1Matches.length / validTotal1Matches.length) * 100,
            )
          : 0;

      results.push({
        threshold,
        time: '1H',
        totalType: 'total1',
        hitMatches: hitTotal1Matches.length,
        missMatches: missTotal1Matches.length,
        accuracy: accuracyTotal1,
      });

      // Для TOTAL2 (FT)
      const hitTotal2Matches = filterMatchesByPrediction(matches, {
        threshold,
        time: 'FT',
        type: 'hit',
        count: 0,
        totalType: 'total2',
      });

      const missTotal2Matches = filterMatchesByPrediction(matches, {
        threshold,
        time: 'FT',
        type: 'miss',
        count: 0,
        totalType: 'total2',
      });

      const validTotal2Matches = [...hitTotal2Matches, ...missTotal2Matches];
      const accuracyTotal2 =
        validTotal2Matches.length > 0
          ? Math.round(
              (hitTotal2Matches.length / validTotal2Matches.length) * 100,
            )
          : 0;

      results.push({
        threshold,
        time: 'FT',
        totalType: 'total2',
        hitMatches: hitTotal2Matches.length,
        missMatches: missTotal2Matches.length,
        accuracy: accuracyTotal2,
      });

      // Для TOTAL3 (FT)
      const hitTotal3Matches = filterMatchesByPrediction(matches, {
        threshold,
        time: 'FT',
        type: 'hit',
        count: 0,
        totalType: 'total3',
      });

      const missTotal3Matches = filterMatchesByPrediction(matches, {
        threshold,
        time: 'FT',
        type: 'miss',
        count: 0,
        totalType: 'total3',
      });

      const validTotal3Matches = [...hitTotal3Matches, ...missTotal3Matches];
      const accuracyTotal3 =
        validTotal3Matches.length > 0
          ? Math.round(
              (hitTotal3Matches.length / validTotal3Matches.length) * 100,
            )
          : 0;

      results.push({
        threshold,
        time: 'FT',
        totalType: 'total3',
        hitMatches: hitTotal3Matches.length,
        missMatches: missTotal3Matches.length,
        accuracy: accuracyTotal3,
      });
    });

    return results;
  }, [matches]);

  const error = null;

  return {
    stats,
    error,
  };
};
