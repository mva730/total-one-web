// hooks/useAccuracyEvaluation.ts
import { useMemo } from 'react';
import type { IFixtureData } from '../types';

interface UseAccuracyEvaluationProps {
  selectedDate: string;
  probabilityThreshold: number;
  firstHalfThreshold: number;
  matches: IFixtureData[];
}

interface AccuracyResult {
  total1Accuracy: number;
  total2Accuracy: number;
  total3Accuracy: number;
  matchesCountTotal1: number;
  matchesCountTotal2: number;
  matchesCountTotal3: number;
  totalMatches: number;
}

export const useAccuracyEvaluation = ({
  probabilityThreshold,
  firstHalfThreshold,
  matches,
}: UseAccuracyEvaluationProps) => {
  const accuracyResult = useMemo((): AccuracyResult | null => {
    if (!matches || matches.length === 0) {
      return null;
    }

    // ФИЛЬТР ДЛЯ TOTAL1 (1H)
    const validTotal1Matches = matches.filter(match => {
      const isMatchFinished = ['FT', 'AET', 'PEN'].includes(
        match.fixture.status?.short || '',
      );
      const has1HData =
        match.score?.halftime?.home !== null &&
        match.score?.halftime?.away !== null;
      const probability = match.evaluation?.total1FirstHalf?.probability || 0;

      return isMatchFinished && has1HData && probability >= firstHalfThreshold;
    });

    // РАСЧЕТ TOTAL1 ACCURACY
    const correctTotal1Matches = validTotal1Matches.filter(match => {
      const halftimeHome = match.score.halftime?.home || 0;
      const halftimeAway = match.score.halftime?.away || 0;
      const total1HGoals = halftimeHome + halftimeAway;
      return total1HGoals >= 1;
    });

    const total1Accuracy =
      validTotal1Matches.length > 0
        ? Math.round(
            (correctTotal1Matches.length / validTotal1Matches.length) * 100,
          )
        : 0;

    // ФИЛЬТР ДЛЯ TOTAL2
    const validTotal2Matches = matches.filter(match => {
      const isMatchFinished = ['FT', 'AET', 'PEN'].includes(
        match.fixture.status?.short || '',
      );
      const hasFTData =
        match.goals?.home !== null && match.goals?.away !== null;
      const probability = match.evaluation?.total2Match?.probability || 0;

      return (
        isMatchFinished && hasFTData && probability >= probabilityThreshold
      );
    });

    // РАСЧЕТ TOTAL2 ACCURACY
    const correctTotal2Matches = validTotal2Matches.filter(match => {
      const fullTimeHome = match.goals.home || 0;
      const fullTimeAway = match.goals.away || 0;
      const totalFTGoals = fullTimeHome + fullTimeAway;
      return totalFTGoals >= 2;
    });

    const total2Accuracy =
      validTotal2Matches.length > 0
        ? Math.round(
            (correctTotal2Matches.length / validTotal2Matches.length) * 100,
          )
        : 0;

    // ФИЛЬТР ДЛЯ TOTAL3
    const validTotal3Matches = matches.filter(match => {
      const isMatchFinished = ['FT', 'AET', 'PEN'].includes(
        match.fixture.status?.short || '',
      );
      const hasFTData =
        match.goals?.home !== null && match.goals?.away !== null;
      const probability = match.evaluation?.total3Match?.probability || 0;

      return (
        isMatchFinished && hasFTData && probability >= probabilityThreshold
      );
    });

    // РАСЧЕТ TOTAL3 ACCURACY
    const correctTotal3Matches = validTotal3Matches.filter(match => {
      const fullTimeHome = match.goals.home || 0;
      const fullTimeAway = match.goals.away || 0;
      const totalFTGoals = fullTimeHome + fullTimeAway;
      return totalFTGoals >= 3;
    });

    const total3Accuracy =
      validTotal3Matches.length > 0
        ? Math.round(
            (correctTotal3Matches.length / validTotal3Matches.length) * 100,
          )
        : 0;

    return {
      total1Accuracy,
      total2Accuracy,
      total3Accuracy,
      matchesCountTotal1: validTotal1Matches.length,
      matchesCountTotal2: validTotal2Matches.length,
      matchesCountTotal3: validTotal3Matches.length,
      totalMatches: matches.length,
    };
  }, [matches, probabilityThreshold, firstHalfThreshold]);

  const isLoading = false;
  const error = null;

  return {
    accuracyResult,
    isLoading,
    error,
  };
};
