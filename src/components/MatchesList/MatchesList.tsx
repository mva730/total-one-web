import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactElement, TransitionEvent } from 'react';
import { GroupedVirtuoso } from 'react-virtuoso';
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

type LeagueMeta = {
  league: League;
  isTop: boolean;
  isExpanded: boolean;
  matchCount: number;
  liveCount: number;
};

type RowItem =
  | { type: 'league'; meta: LeagueMeta }
  | {
      type: 'matches';
      leagueId: number;
      matches: IFixtureData[];
      animate: boolean;
      open: boolean;
    };

type StickyGroup = {
  key: string;
  kind: 'section' | 'league';
  /** When expand-all, first league in a section keeps the section bar above the league. */
  section?: { title: string; groupType: string };
  league?: LeagueMeta;
  items: RowItem[];
};

const LIVE_STATUSES = ['1H', '2H', 'HT', 'ET', 'BT', 'LIVE'];
const ANIM_MS = 380;
/** Same sizes as RN FlashList — used for bottom expand auto-scroll. */
const MATCH_ROW_HEIGHT = 70;
const LEAGUE_HEADER_HEIGHT = 54;

const getScrollParent = (el: HTMLElement | null): HTMLElement | null => {
  let node = el?.parentElement ?? null;
  while (node && node !== document.body) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
    node = node.parentElement;
  }
  return null;
};

const countLive = (matches: IFixtureData[]) =>
  matches.filter(m => LIVE_STATUSES.includes(m.fixture.status?.short || ''))
    .length;

const groupClassName: Record<string, string> = {
  my_leagues: styles.groupMy,
  main_world: styles.groupWorld,
  main_countries: styles.groupCountries,
  other: styles.groupOther,
};

/** One Virtuoso row = whole league body; px height tween (open + close). */
const MatchesPanel = ({
  open,
  animate,
  matches,
  renderMatchRow,
  onClosed,
}: {
  open: boolean;
  animate: boolean;
  matches: IFixtureData[];
  renderMatchRow: (match: IFixtureData) => ReactElement;
  onClosed?: () => void;
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | 'auto'>(() =>
    open && !animate ? 'auto' : 0,
  );
  /** `false` while locking px height from `auto` — browsers can't tween auto→0. */
  const [tween, setTween] = useState(false);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    const panel = panelRef.current;
    const full = inner?.scrollHeight ?? 0;

    if (!animate) {
      setTween(false);
      setHeight(open ? 'auto' : 0);
      return;
    }

    if (open) {
      // expand: 0 → full
      setTween(true);
      setHeight(0);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setHeight(full));
      });
      return () => cancelAnimationFrame(id);
    }

    // collapse: auto/current → explicit px (no tween) → 0 (with tween)
    const locked =
      full ||
      (typeof height === 'number' ? height : 0) ||
      panel?.getBoundingClientRect().height ||
      0;
    setTween(false);
    setHeight(locked);
    // Force layout so the px height is committed before enabling transition.
    panel?.getBoundingClientRect();
    const id = requestAnimationFrame(() => {
      setTween(true);
      requestAnimationFrame(() => setHeight(0));
    });
    return () => cancelAnimationFrame(id);
    // height intentionally omitted — only react to open/animate/content
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, animate, matches.length]);

  const handleTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.propertyName !== 'height') return;
    if (open) {
      setTween(false);
      setHeight('auto');
    } else {
      onClosed?.();
    }
  };

  return (
    <div
      ref={panelRef}
      className={`${styles.panel} ${tween ? styles.panelSlow : styles.panelInstant}`}
      style={{ height }}
      onTransitionEnd={handleTransitionEnd}
      aria-hidden={!open}
    >
      <div className={styles.panelInner} ref={innerRef}>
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
  const prevExpandedRef = useRef(expandedLeagues);
  const matchesCacheRef = useRef(new Map<number, IFixtureData[]>());
  const [animatingLeagueId, setAnimatingLeagueId] = useState<number | null>(
    null,
  );
  /** Keep matches in the list while the close tween runs. */
  const [closingLeagueId, setClosingLeagueId] = useState<number | null>(null);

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

  // Cache match rows for close animation after a league leaves expandedLeagues.
  useEffect(() => {
    leagueGroups.forEach(group => {
      group.leaguesWithMatches.forEach(({ league, matches: leagueMatches }) => {
        if (leagueMatches.length) {
          matchesCacheRef.current.set(league.id, leagueMatches);
        }
      });
    });
  }, [leagueGroups]);

  useEffect(() => {
    setAnimatingLeagueId(null);
    setClosingLeagueId(null);
    prevExpandedRef.current = expandedLeagues;
  }, [scrollResetKey]);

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
      if (removed != null) setClosingLeagueId(removed);
      else setClosingLeagueId(null);
    } else if (delta > 1) {
      setAnimatingLeagueId(null);
      setClosingLeagueId(null);
    }
  }, [expandedLeagues]);

  // Clear open-animation flag after expand finishes.
  useEffect(() => {
    if (animatingLeagueId == null || closingLeagueId != null) return;
    const t = window.setTimeout(() => setAnimatingLeagueId(null), ANIM_MS + 40);
    return () => window.clearTimeout(t);
  }, [animatingLeagueId, closingLeagueId]);

  // Fallback if transitionend does not fire on close.
  useEffect(() => {
    if (closingLeagueId == null) return;
    const t = window.setTimeout(() => {
      setClosingLeagueId(null);
      setAnimatingLeagueId(null);
    }, ANIM_MS + 80);
    return () => window.clearTimeout(t);
  }, [closingLeagueId]);

  /**
   * GroupedVirtuoso sticky headers:
   * - collapsed view → section bars stick
   * - expand-all → each league header sticks
   * Matches of a league are ONE row so height can animate.
   */
  const { groups, groupCounts, flatItems } = useMemo(() => {
    const next: StickyGroup[] = [];

    const pushMatchesRow = (
      items: RowItem[],
      leagueId: number,
      leagueMatches: IFixtureData[],
      isExpanded: boolean,
    ) => {
      const isClosing = closingLeagueId === leagueId;
      if (!isExpanded && !isClosing) return;
      const rows =
        leagueMatches.length > 0
          ? leagueMatches
          : (matchesCacheRef.current.get(leagueId) ?? []);
      if (rows.length === 0) return;
      items.push({
        type: 'matches',
        leagueId,
        matches: rows,
        animate: animatingLeagueId === leagueId,
        open: isExpanded,
      });
    };

    leagueGroups.forEach(group => {
      const nonEmpty = group.leaguesWithMatches.filter(l => l.matches.length);
      if (nonEmpty.length === 0) return;

      if (!isAllExpanded) {
        const items: RowItem[] = [];
        nonEmpty.forEach(({ league, matches: leagueMatches }) => {
          const isExpanded = expandedLeagues.has(league.id);
          items.push({
            type: 'league',
            meta: {
              league,
              isTop: topLeagueIds.includes(league.id),
              isExpanded,
              matchCount: leagueMatches.length,
              liveCount: countLive(leagueMatches),
            },
          });
          pushMatchesRow(items, league.id, leagueMatches, isExpanded);
        });
        next.push({
          key: `section_${group.type}`,
          kind: 'section',
          section: { title: group.title, groupType: group.type },
          items,
        });
        return;
      }

      nonEmpty.forEach(({ league, matches: leagueMatches }, leagueIndex) => {
        const isExpanded = expandedLeagues.has(league.id);
        const items: RowItem[] = [];
        pushMatchesRow(items, league.id, leagueMatches, isExpanded);
        next.push({
          key: `league_${league.id}_${league.country}`,
          kind: 'league',
          // Section bar belongs in the sticky slot above the league (not as a row under it).
          section:
            leagueIndex === 0
              ? { title: group.title, groupType: group.type }
              : undefined,
          league: {
            league,
            isTop: topLeagueIds.includes(league.id),
            isExpanded,
            matchCount: leagueMatches.length,
            liveCount: countLive(leagueMatches),
          },
          items,
        });
      });
    });

    return {
      groups: next,
      groupCounts: next.map(g => g.items.length),
      flatItems: next.flatMap(g => g.items),
    };
  }, [
    leagueGroups,
    topLeagueIds,
    expandedLeagues,
    isAllExpanded,
    animatingLeagueId,
    closingLeagueId,
  ]);

  /**
   * RN FlashList parity: when expanding a league near the bottom edge,
   * nudge the list down so the first matches are visible.
   */
  const scrollAfterExpandNearBottom = useCallback(
    (leagueId: number, matchCount: number) => {
      window.setTimeout(() => {
        const header = document.querySelector<HTMLElement>(
          `[data-league-header="${leagueId}"]`,
        );
        if (!header) return;
        const scroller = getScrollParent(header);
        if (!scroller) return;

        const scrollerRect = scroller.getBoundingClientRect();
        const headerRect = header.getBoundingClientRect();
        // Roughly "last 3 rows" from the bottom — same idea as RN endIndex-2.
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
    (meta: LeagueMeta) => {
      const wasExpanded = expandedLeagues.has(meta.league.id);
      onToggleLeague(meta.league.id);
      if (wasExpanded) return;
      scrollAfterExpandNearBottom(meta.league.id, meta.matchCount);
    },
    [expandedLeagues, onToggleLeague, scrollAfterExpandNearBottom],
  );

  const renderSectionBar = (title: string, groupType: string) => (
    <div className={`${styles.group} ${groupClassName[groupType] ?? ''}`}>
      {title.toUpperCase()}
    </div>
  );

  const renderLeagueHeader = (meta: LeagueMeta) => (
    <div data-league-header={meta.league.id}>
      <LeagueHeader
        league={meta.league}
        isStarred={meta.isTop}
        isTopLeague={meta.isTop}
        isExpanded={meta.isExpanded}
        showLiveOnly={showLiveOnly}
        matchCount={meta.matchCount}
        liveCount={meta.liveCount}
        sticky={false}
        onToggleLeagueToTop={() => void toggleLeagueToTop(meta.league.id)}
        onPress={() => handleLeaguePress(meta)}
      />
    </div>
  );

  return (
    <div className={styles.scroll}>
      <GroupedVirtuoso
        key={scrollResetKey}
        className={styles.virtuoso}
        groupCounts={groupCounts}
        increaseViewportBy={240}
        groupContent={index => {
          const group = groups[index];
          if (!group) return null;
          if (group.kind === 'section' && group.section) {
            return (
              <div className={styles.stickySlot}>
                {renderSectionBar(group.section.title, group.section.groupType)}
              </div>
            );
          }
          if (group.kind === 'league' && group.league) {
            return (
              <div className={styles.stickySlot}>
                {group.section &&
                  renderSectionBar(group.section.title, group.section.groupType)}
                {renderLeagueHeader(group.league)}
              </div>
            );
          }
          return null;
        }}
        itemContent={index => {
          const item = flatItems[index];
          if (!item) return null;

          if (item.type === 'league') {
            return renderLeagueHeader(item.meta);
          }
          if (item.type === 'matches') {
            return (
              <MatchesPanel
                open={item.open}
                animate={item.animate}
                matches={item.matches}
                renderMatchRow={renderMatchRow}
                onClosed={() => {
                  setClosingLeagueId(null);
                  setAnimatingLeagueId(null);
                }}
              />
            );
          }
          return null;
        }}
        computeItemKey={index => {
          const item = flatItems[index];
          if (!item) return index;
          if (item.type === 'league') {
            return `league_row_${item.meta.league.id}_${item.meta.league.country}`;
          }
          if (item.type === 'matches') return `matches_${item.leagueId}`;
          return `row_${index}`;
        }}
      />
    </div>
  );
};
