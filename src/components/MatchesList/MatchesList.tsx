import { useCallback, useEffect, useMemo, useRef } from 'react';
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
      matches: IFixtureData[];
    }
  | { type: 'group_header'; title: string; groupType: string };

const LIVE_STATUSES = ['1H', '2H', 'HT', 'ET', 'BT', 'LIVE'];
const MATCH_ROW_HEIGHT = 70;
const LEAGUE_HEADER_HEIGHT = 54;

const countLive = (matches: IFixtureData[]) =>
  matches.filter(m => LIVE_STATUSES.includes(m.fixture.status?.short || ''))
    .length;

const groupClassName: Record<string, string> = {
  my_leagues: styles.groupMy,
  main_world: styles.groupWorld,
  main_countries: styles.groupCountries,
  other: styles.groupOther,
};

const getScrollParent = (el: HTMLElement | null): HTMLElement | null => {
  let node = el?.parentElement ?? null;
  while (node && node !== document.body) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
    node = node.parentElement;
  }
  return null;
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
        data.push({
          type: 'header',
          league,
          isTop: topLeagueIds.includes(league.id),
          isExpanded: expandedLeagues.has(league.id),
          matchCount: leagueMatches.length,
          liveCount: countLive(leagueMatches),
          matches: leagueMatches,
        });
      });
    });

    return data;
  }, [leagueGroups, topLeagueIds, expandedLeagues]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [scrollResetKey]);

  const scrollAfterExpandNearBottom = useCallback(
    (leagueId: number, matchCount: number) => {
      window.setTimeout(() => {
        const header = document.querySelector<HTMLElement>(
          `[data-league-header="${leagueId}"]`,
        );
        if (!header) return;
        const scroller = getScrollParent(header) ?? scrollRef.current;
        if (!scroller) return;

        const scrollerRect = scroller.getBoundingClientRect();
        const headerRect = header.getBoundingClientRect();
        const nearBottomPx = LEAGUE_HEADER_HEIGHT * 2.5;
        if (headerRect.bottom < scrollerRect.bottom - nearBottomPx) return;

        const delta =
          LEAGUE_HEADER_HEIGHT / 2 +
          MATCH_ROW_HEIGHT * Math.min(Math.max(matchCount, 1), 2);
        scroller.scrollBy({ top: delta, behavior: 'smooth' });
      }, 40);
    },
    [],
  );

  const handleLeaguePress = useCallback(
    (leagueId: number, matchCount: number, isExpanded: boolean) => {
      onToggleLeague(leagueId);
      if (isExpanded) return;
      scrollAfterExpandNearBottom(leagueId, matchCount);
    },
    [onToggleLeague, scrollAfterExpandNearBottom],
  );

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

        const leagueKey = `league_${item.league.id}_${item.league.country}`;

        return (
          <div key={leagueKey}>
            <div data-league-header={item.league.id}>
              <LeagueHeader
                league={item.league}
                isStarred={item.isTop}
                isTopLeague={item.isTop}
                isExpanded={item.isExpanded}
                showLiveOnly={showLiveOnly}
                matchCount={item.matchCount}
                liveCount={item.liveCount}
                sticky={isAllExpanded}
                onToggleLeagueToTop={() =>
                  void toggleLeagueToTop(item.league.id)
                }
                onPress={() =>
                  handleLeaguePress(
                    item.league.id,
                    item.matchCount,
                    item.isExpanded,
                  )
                }
              />
            </div>
            {item.isExpanded &&
              item.matches.map(match => renderMatchRow(match))}
          </div>
        );
      })}
    </div>
  );
};
