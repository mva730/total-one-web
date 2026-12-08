import type { IFixtureData } from './index';

export type RootStackParamList = {
  Matches: undefined;
  MatchDetails: {
    match: IFixtureData;
    sl: boolean;
  };
};
