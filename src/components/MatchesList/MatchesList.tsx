import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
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
/** Background warm-up while collapsed — keeps expand-all instant. */
const PREMOUNT_CHUNK = 8;

const countLive = (matches: IFixtureData[]) =>
  matches.filter(m => LIVE_STATUSES.includes(m.fixture.status?.short || ''))
    .length;

const groupClassName: Record<string, string> = {
  my_leagues: styles.groupMy,
  main_world: styles.groupWorld,
  main_countries: styles.groupCountries,
  other: styles.groupOther,
};

const LeagueMatches = ({
  isExpanded,
  animate,
  matches,
  renderMatchRow,
}: {
  isExpanded: boolean;
  animate: boolean;
  matches: IFixtureData[];
  renderMatchRow: (match: IFixtureData) => ReactElement;
}) => {
  const [open, setOpen] = useState(isExpanded && !animate);

  useLayoutEffect(() => {
    if (!animate) {
      setOpen(isExpanded);
      return;
    }

    if (isExpanded) {
      setOpen(false);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setOpen(true));
      });
      return () => cancelAnimationFrame(id);
    }

    setOpen(false);
  }, [isExpanded, animate]);

  return (
    <div
      className={`${styles.panel} ${open ? styles.panelOpen : ''} ${
        animate ? styles.panelSlow : styles.panelInstant
      }`}
      hidden={!isExpanded && !animate}
      aria-hidden={!isExpanded}
      inert={!isExpanded ? true : undefined}
    >
      <div className={styles.panelInner}>
        {matches.map(match => renderMatchRow(match))}
      </div>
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
  const { topLeagueIds, toggleLeagueToTop } = useTopLeaguesContext();
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevExpandedRef = useRef(expandedLeagues);
  const premountGenRef = useRef(0);
  const [animatingLeagueId, setAnimatingLeagueId] = useState<number | null>(
    null,
  );
  /** Rows stay mounted once warmed up — expand/collapse all only toggles CSS. */
  const [mountedLeagues, setMountedLeagues] = useState<Set<number>>(
    () => new Set(expandedLeagues),
  );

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

  const allLeagueIds = useMemo(() => {
    const ids: number[] = [];
    listData.forEach(item => {
      if (item.type === 'header') ids.push(item.league.id);
    });
    return ids;
  }, [listData]);

  // Reset warm cache when the list identity changes.
  useEffect(() => {
    premountGenRef.current += 1;
    setMountedLeagues(new Set(expandedLeagues));
    setAnimatingLeagueId(null);
    prevExpandedRef.current = expandedLeagues;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on list identity
  }, [scrollResetKey]);

  // Animate only single-league toggles; bulk expand/collapse stays instant.
  useLayoutEffect(() => {
    const prev = prevExpandedRef.current;
    prevExpandedRef.current = expandedLeagues;

    let added: number | null = null;
    let removed: number | null = null;
    let delta = 0;

    expandedLeagues.forEach(id => {
      if (!prev.has(id)) {
        added = id;
        delta += 1;
      }
    });
    prev.forEach(id => {
      if (!expandedLeagues.has(id)) {
        removed = id;
        delta += 1;
      }
    });

    if (delta === 1) {
      setAnimatingLeagueId(added ?? removed);
    } else if (delta > 1) {
      setAnimatingLeagueId(null);
    }
  }, [expandedLeagues]);

  // Drop single-league animation flag after the slow transition ends.
  useEffect(() => {
    if (animatingLeagueId == null) return;
    const t = window.setTimeout(() => setAnimatingLeagueId(null), 480);
    return () => window.clearTimeout(t);
  }, [animatingLeagueId, expandedLeagues]);

  // Single-league open: mount that league immediately for the slow animation.
  useLayoutEffect(() => {
    if (animatingLeagueId == null) return;
    setMountedLeagues(prev => {
      if (prev.has(animatingLeagueId)) return prev;
      const next = new Set(prev);
      next.add(animatingLeagueId);
      return next;
    });
  }, [animatingLeagueId]);

  // Warm-mount every league in the background so expand/collapse all is CSS-only.
  // If expand-all fires early, catch up in larger frame chunks (never one sync mount).
  useEffect(() => {
    const pending = allLeagueIds.filter(id => !mountedLeagues.has(id));
    if (pending.length === 0) return;

    const chunk = isAllExpanded ? 16 : PREMOUNT_CHUNK;
    const gen = ++premountGenRef.current;
    let index = 0;
    let raf = 0;

    const step = () => {
      if (gen !== premountGenRef.current) return;

      const slice = pending.slice(index, index + chunk);
      index += slice.length;
      if (slice.length === 0) return;

      setMountedLeagues(prev => {
        const next = new Set(prev);
        slice.forEach(id => next.add(id));
        return next;
      });

      if (index < pending.length) {
        raf = requestAnimationFrame(step);
      }
    };

    raf = requestAnimationFrame(step);
    return () => {
      premountGenRef.current += 1;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- warm against list ids
  }, [allLeagueIds, scrollResetKey, isAllExpanded]);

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

        const leagueKey = `league_${item.league.id}_${item.league.country}`;
        const mounted = mountedLeagues.has(item.league.id);
        const animate = animatingLeagueId === item.league.id;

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
              onToggleLeagueToTop={() => void toggleLeagueToTop(item.league.id)}
              onPress={() => onToggleLeague(item.league.id)}
            />
            {mounted && (
              <LeagueMatches
                isExpanded={item.isExpanded}
                animate={animate}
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
