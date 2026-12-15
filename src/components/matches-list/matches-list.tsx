import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactElement } from 'react';
import { useTopLeaguesContext } from '../../contexts/top-leagues-context';
import { useI18n } from '../../i18n';
import { useMatchesViewStore } from '../../stores/matches-view-store';
import { useMatchesList } from '../../hooks/use-matches-list';
import {
  LEAGUE_HEADER_HEIGHT,
  LIVE_STATUSES,
  MATCH_ROW_HEIGHT,
} from '../../shared/constants';
import type { IFixtureData } from '../../shared/types';
import { LeagueHeader } from '../league-header/league-header';
import styles from './matches-list.module.css';
import type { MatchesListItem, MatchesListProps } from './matches-list.types';

export type { MatchesListProps } from './matches-list.types';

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

/**
 * Mount match rows only when near the viewport.
 * Expand-all stays cheap: off-screen leagues are height placeholders.
 */
const LazyLeagueMatches = ({
  matches,
  renderMatchRow,
}: {
  matches: IFixtureData[];
  renderMatchRow: (match: IFixtureData) => ReactElement;
}) => {
  const slotRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const el = slotRef.current;
    if (!el || ready) return;

    const scroller = getScrollParent(el);
    const rootBox = (
      scroller ?? document.documentElement
    ).getBoundingClientRect();
    const box = el.getBoundingClientRect();
    const margin = 320;
    if (box.top < rootBox.bottom + margin && box.bottom > rootBox.top - margin) {
      setReady(true);
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setReady(true);
        io.disconnect();
      },
      { root: scroller, rootMargin: `${margin}px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ready]);

  return (
    <div
      ref={slotRef}
      className={styles.matchesSlot}
      style={
        ready
          ? undefined
          : { height: Math.max(matches.length, 1) * MATCH_ROW_HEIGHT }
      }
    >
      {ready ? matches.map(match => renderMatchRow(match)) : null}
    </div>
  );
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
  const { country, league: leagueName } = useI18n();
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
    const data: MatchesListItem[] = [];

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

  // Возврат с экрана матча: список монтируется заново, поэтому позицию
  // прокрутки восстанавливаем из стора (и не сбрасываем её на монтировании).
  const savedScrollRef = useRef(useMatchesViewStore.getState().listScroll);
  const saveListScroll = useMatchesViewStore(s => s.saveListScroll);
  const rafRef = useRef(0);

  useLayoutEffect(() => {
    const saved = savedScrollRef.current;
    savedScrollRef.current = null;
    const scroller = scrollRef.current;
    if (!scroller || !saved || saved.key !== (scrollResetKey ?? '')) return;
    scroller.scrollTop = saved.top;
    // Только на монтировании: ключ режима/даты проверяется внутри.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prevResetKeyRef = useRef(scrollResetKey);
  useEffect(() => {
    if (prevResetKeyRef.current === scrollResetKey) return;
    prevResetKeyRef.current = scrollResetKey;
    scrollRef.current?.scrollTo({ top: 0 });
  }, [scrollResetKey]);

  const handleScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const scroller = scrollRef.current;
      if (scroller) saveListScroll(scrollResetKey ?? '', scroller.scrollTop);
    });
  }, [scrollResetKey, saveListScroll]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // Collapse-all: jump to top instantly (smooth scroll jerks as rows unmount).
  const wasAllExpandedRef = useRef(isAllExpanded);
  useLayoutEffect(() => {
    if (wasAllExpandedRef.current && !isAllExpanded) {
      const scroller = scrollRef.current;
      if (scroller) scroller.scrollTop = 0;
    }
    wasAllExpandedRef.current = isAllExpanded;
  }, [isAllExpanded]);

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
    <div
      className={`${styles.scroll} list-scroll`}
      ref={scrollRef}
      onScroll={handleScroll}
    >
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
            <LeagueHeader
              league={item.league}
              isStarred={item.isTop}
              isTopLeague={item.isTop}
              isExpanded={item.isExpanded}
              showLiveOnly={showLiveOnly}
              matchCount={item.matchCount}
              liveCount={item.liveCount}
              sticky={isAllExpanded}
              dataLeagueHeader={item.league.id}
              onToggleLeagueToTop={() =>
                void toggleLeagueToTop(
                  item.league.id,
                  item.league.country
                    ? `${leagueName(item.league.name)} · ${country(item.league.country)}`
                    : leagueName(item.league.name),
                )
              }
              onPress={() =>
                handleLeaguePress(
                  item.league.id,
                  item.matchCount,
                  item.isExpanded,
                )
              }
            />
            {item.isExpanded && item.matches.length > 0 && (
              <LazyLeagueMatches
                matches={item.matches}
                renderMatchRow={renderMatchRow}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
