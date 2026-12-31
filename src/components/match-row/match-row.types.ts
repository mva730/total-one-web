import type { IFixtureData } from '../../shared/types';

export interface MatchRowProps {
	match: IFixtureData;
	onSelectMatch: (match: IFixtureData) => void;
	onToggleFavourite?: (match: IFixtureData, isFavourite: boolean) => void;
	isFavourite?: boolean;
	isTopLeague?: boolean;
	/** Server flag: when true team logos are displayed. */
	sl?: boolean;
}
