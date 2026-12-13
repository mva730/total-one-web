import type { IFixtureData, PredictionFilter } from '../../shared/types';

export type AccuracyTotalType = PredictionFilter['totalType'];
export type AccuracyFilterType = PredictionFilter['type'];

export interface AccuracyReportProps {
  matches: IFixtureData[];
  selectedDate: string;
  /** Called with a filter when a hit/miss/overall cell is clicked, null to clear. */
  onFilterByPrediction?: (filter: PredictionFilter | null) => void;
  /** Currently applied filter (controlled by the parent). */
  predictionFilter: PredictionFilter | null;
  /** Server flag: shows the "Min Odd" column. */
  sl?: boolean;
}
