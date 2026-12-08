import { useEffect, useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import { useTopLeaguesContext } from '../../contexts/TopLeaguesContext';
import { useMatchesList } from '../../hooks/useMatchesList';
import type { IFixtureData, League, SortOrder, SortType } from '../../types';
import { LeagueHeader } from '../LeagueHeader/LeagueHeader';
import styles from './MatchesList.module.css';

export interface MatchesListProps {
  matches: IFixtureData[];
  sortType: SortType;
  sortOrder: SortOrder;
  renderMatchRow: (match: IFixtureData) => ReactElement;
  showLiveOnly?: boolean;
  isAllExpanded: boolean;
  expandedLeagues: Set<number>;
  onToggleLeague: (leagueId: number) => void;
  /** Whenever this value changes the list is scrolled back to the top. */
  scrollResetKey?: string;
}

type ListItem =
  | {
      type: 'header';
      league: League;
      isTop: boolean;
      isExpanded: boolean;
      matchCount: number;
      liveCount: number;
    }
  | { type: 'match'; match: IFixtureData }
  | { type: 'group_header'; title: string; groupType: string };

const LIVE_STATUSES = ['1H', '2H', 'HT', 'ET', 'BT', 'LIVE'];

const countLive = (matches: IFixtureData[]) =>
  matches.filter(m => LIVE_STATUSES.includes(m.fixture.status?.short || ''))
    .length;

const groupClassName: Record<string, string> = {
  my_leagues: styles.groupMy,
  main_world: styles.groupWorld,
  main_countries: styles.groupCountries,
  other: styles.groupOther,
};

export const MatchesList = ({
  matches,
  sortType,
  sortOrder,
  renderMatchRow,
  showLiveOnly = false,
  isAllExpanded,
  expandedLeagues,
  onToggleLeague,
  scrollResetKey,
}: MatchesListProps) => {
  const { topLeagueIds, toggleLeagueToTop } = useTopLeaguesContext();
  const scrollRef = useRef<HTMLDivElement>(null);

  const { leagueGroups } = useMatchesList({
    matches,
    sortType,
    // the same order is used for every sort type (the active one is passed in)
    timeSortOrder: sortOrder,
    prob1hSortOrder: sortOrder,
    probFtSortOrder: sortOrder,
    topLeagueIds,
    showLiveOnly,
  });

  const listData = useMemo(() => {
    const data: ListItem[] = [];

    leagueGroups.forEach(group => {
      const nonEmpty = group.leaguesWithMatches.filter(l => l.matches.length);
      if (nonEmpty.length === 0) return;

      data.push({
        type: 'group_header',
        title: group.title,
        groupType: group.type,
      });

      nonEmpty.forEach(({ league, matches: leagueMatches }) => {
        const isExpanded = expandedLeagues.has(league.id);
        data.push({
          type: 'header',
          league,
          isTop: topLeagueIds.includes(league.id),
          isExpanded,
          matchCount: leagueMatches.length,
          liveCount: countLive(leagueMatches),
        });
        if (isExpanded) {
          leagueMatches.forEach(match => data.push({ type: 'match', match }));
        }
      });
    });

    return data;
  }, [leagueGroups, topLeagueIds, expandedLeagues]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [scrollResetKey]);

  return (
    <div className={styles.scroll} ref={scrollRef}>
      {listData.map(item => {
        if (item.type === 'group_header') {
          return (
            <div
              key={`group_${item.groupType}`}
              className={`${styles.group} ${
                groupClassName[item.groupType] ?? ''
              } ${!isAllExpanded ? styles.groupSticky : ''}`}
            >
              {item.title.toUpperCase()}
            </div>
          );
        }

        if (item.type === 'header') {
          return (
            <LeagueHeader
              key={`league_${item.league.id}_${item.league.country}`}
              league={item.league}
              isStarred={item.isTop}
              isTopLeague={item.isTop}
              isExpanded={item.isExpanded}
              showLiveOnly={showLiveOnly}
              matchCount={item.matchCount}
              liveCount={item.liveCount}
              sticky={isAllExpanded}
              onToggleLeagueToTop={() => void toggleLeagueToTop(item.league.id)}
              onPress={() => onToggleLeague(item.league.id)}
            />
          );
        }

        return renderMatchRow(item.match);
      })}
    </div>
  );
};
