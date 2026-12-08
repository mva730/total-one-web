// utils/predictionFilterUtils.ts
import type { IFixtureData, PredictionFilter } from '../types';

export const filterMatchesByPrediction = (
  matches: IFixtureData[],
  filter: PredictionFilter,
): IFixtureData[] => {
  return matches.filter(match => {
    // Берем только завершенные матчи
    if (!['FT', 'AET', 'PEN'].includes(match.fixture.status?.short || '')) {
      return false;
    }
    const { threshold, time, type, totalType } = filter;

    if (type === null || type === 'overall') {
      let probability = 0;

      if (time === 'FT') {
        if (totalType === 'total2') {
          probability = match.evaluation?.total2Match?.probability || 0;
        } else if (totalType === 'total3') {
          probability = match.evaluation?.total3Match?.probability || 0;
        } else {
          return false; // total1 не применимо для FT
        }
      } else {
        // 1H
        if (totalType !== 'total1') return false;
        probability = match.evaluation?.total1FirstHalf?.probability || 0;
      }

      return probability >= threshold; // ← ПРОВЕРЯЕМ ПОРОГ!
    }

    // Существующая логика для hit/miss фильтров
    if (time === 'FT') {
      let probability = 0;
      let targetGoals = 0;

      // Определяем вероятность и целевое количество голов в зависимости от totalType
      if (totalType === 'total2') {
        probability = match.evaluation?.total2Match?.probability || 0;
        targetGoals = 2;
      } else if (totalType === 'total3') {
        probability = match.evaluation?.total3Match?.probability || 0;
        targetGoals = 3;
      } else {
        return false; // total1 не применимо для FT
      }

      const hasFTData =
        match.goals?.home !== null && match.goals?.away !== null;

      const totalGoals = (match.goals.home || 0) + (match.goals.away || 0);
      const isHit = totalGoals >= targetGoals;
      const isMiss = totalGoals < targetGoals;

      return (
        hasFTData &&
        probability >= threshold &&
        ((type === 'hit' && isHit) || (type === 'miss' && isMiss))
      );
    } else {
      // 1H - только для total1
      if (totalType !== 'total1') return false;

      const probability = match.evaluation?.total1FirstHalf?.probability || 0;
      const has1HData =
        match.score?.halftime?.home !== null &&
        match.score?.halftime?.away !== null;
      const total1HGoals =
        (match.score.halftime?.home || 0) + (match.score.halftime?.away || 0);
      const isHit = total1HGoals >= 1;
      const isMiss = total1HGoals === 0;

      return (
        has1HData &&
        probability >= threshold &&
        ((type === 'hit' && isHit) || (type === 'miss' && isMiss))
      );
    }
  });
};
