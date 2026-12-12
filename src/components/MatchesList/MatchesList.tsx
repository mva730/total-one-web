import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactElement, TransitionEvent } from 'react';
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

type LeagueBlock = {
  league: League;
  isTop: boolean;
  isExpanded: boolean;
  matchCount: number;
  liveCount: number;
  matches: IFixtureData[];
  /** Section label above this league when expand-all (first in section). */
  sectionLabel?: { title: string; groupType: string };
};

type SectionBlock = {
  title: string;
  groupType: string;
  leagues: LeagueBlock[];
};

const LIVE_STATUSES = ['1H', '2H', 'HT', 'ET', 'BT', 'LIVE'];
const ANIM_MS = 360;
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

/**
 * Smooth height open/close for a single league.
 * Expand-all uses animate=false → instant show/hide.
 */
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
    open && !animate ? 'auto' : open ? 0 : 0,
  );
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
      setTween(true);
      setHeight(0);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setHeight(full || inner?.scrollHeight || 0));
      });
      return () => cancelAnimationFrame(id);
    }

    // Close: lock px (no tween), then animate to 0.
    const locked =
      full ||
      (typeof height === 'number' && height > 0 ? height : 0) ||
      panel?.getBoundingClientRect().height ||
      0;
    setTween(false);
    setHeight(locked);
    panel?.getBoundingClientRect();
    const id = requestAnimationFrame(() => {
      setTween(true);
      requestAnimationFrame(() => setHeight(0));
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, animate]);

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

  if (!open && !animate && height === 0) return null;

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
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevExpandedRef = useRef(expandedLeagues);
  const matchesCacheRef = useRef(new Map<number, IFixtureData[]>());
  const [animatingLeagueId, setAnimatingLeagueId] = useState<number | null>(
    null,
  );
  const [closingLeagueId, setClosingLeagueId] = useState<number | null>(null);

  const { leagueGroups } = useMatchesList({
    matches,
    sortType,
    timeSortOrder: sortOrder,
    prob1hSortOrder: sortOrder,
    probFtSortOrder: sortOrder,
    topLeagueIds,
    showLiveOnly,
  });

  const sections = useMemo((): SectionBlock[] => {
    const out: SectionBlock[] = [];

    leagueGroups.forEach(group => {
      const nonEmpty = group.leaguesWithMatches.filter(l => l.matches.length);
      if (nonEmpty.length === 0) return;

      out.push({
        title: group.title,
        groupType: group.type,
        leagues: nonEmpty.map(({ league, matches: leagueMatches }, index) => {
          matchesCacheRef.current.set(league.id, leagueMatches);
          return {
            league,
            isTop: topLeagueIds.includes(league.id),
            isExpanded: expandedLeagues.has(league.id),
            matchCount: leagueMatches.length,
            liveCount: countLive(leagueMatches),
            matches: leagueMatches,
            sectionLabel:
              isAllExpanded && index === 0
                ? { title: group.title, groupType: group.type }
                : undefined,
          };
        }),
      });
    });

    return out;
  }, [leagueGroups, topLeagueIds, expandedLeagues, isAllExpanded]);

  useEffect(() => {
    setAnimatingLeagueId(null);
    setClosingLeagueId(null);
    prevExpandedRef.current = expandedLeagues;
    scrollRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollResetKey]);

  // Single-league toggle → animate; expand/collapse all → instant.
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
      setClosingLeagueId(removed);
    } else if (delta > 1) {
      setAnimatingLeagueId(null);
      setClosingLeagueId(null);
    }
  }, [expandedLeagues]);

  useEffect(() => {
    if (animatingLeagueId == null || closingLeagueId != null) return;
    const t = window.setTimeout(() => setAnimatingLeagueId(null), ANIM_MS + 40);
    return () => window.clearTimeout(t);
  }, [animatingLeagueId, closingLeagueId]);

  useEffect(() => {
    if (closingLeagueId == null) return;
    const t = window.setTimeout(() => {
      setClosingLeagueId(null);
      setAnimatingLeagueId(null);
    }, ANIM_MS + 80);
    return () => window.clearTimeout(t);
  }, [closingLeagueId]);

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

  const renderSectionBar = (
    title: string,
    groupType: string,
    sticky: boolean,
  ) => (
    <div
      className={`${styles.group} ${groupClassName[groupType] ?? ''} ${
        sticky ? styles.groupSticky : ''
      }`}
    >
      {title.toUpperCase()}
    </div>
  );

  return (
    <div className={styles.scroll} ref={scrollRef}>
      {sections.map(section => (
        <div key={section.groupType} className={styles.section}>
          {!isAllExpanded &&
            renderSectionBar(section.title, section.groupType, true)}

          {section.leagues.map(block => {
            const isClosing = closingLeagueId === block.league.id;
            const showPanel = block.isExpanded || isClosing;
            const animate = animatingLeagueId === block.league.id;
            const rows =
              block.matches.length > 0
                ? block.matches
                : (matchesCacheRef.current.get(block.league.id) ?? []);

            return (
              <div
                key={`league_${block.league.id}_${block.league.country}`}
                className={styles.leagueBlock}
              >
                {block.sectionLabel &&
                  renderSectionBar(
                    block.sectionLabel.title,
                    block.sectionLabel.groupType,
                    false,
                  )}

                <div data-league-header={block.league.id}>
                  <LeagueHeader
                    league={block.league}
                    isStarred={block.isTop}
                    isTopLeague={block.isTop}
                    isExpanded={block.isExpanded}
                    showLiveOnly={showLiveOnly}
                    matchCount={block.matchCount}
                    liveCount={block.liveCount}
                    sticky={isAllExpanded}
                    onToggleLeagueToTop={() =>
                      void toggleLeagueToTop(block.league.id)
                    }
                    onPress={() =>
                      handleLeaguePress(
                        block.league.id,
                        block.matchCount,
                        block.isExpanded,
                      )
                    }
                  />
                </div>

                {showPanel && rows.length > 0 && (
                  <MatchesPanel
                    open={block.isExpanded}
                    animate={animate}
                    matches={rows}
                    renderMatchRow={renderMatchRow}
                    onClosed={() => {
                      if (closingLeagueId === block.league.id) {
                        setClosingLeagueId(null);
                        setAnimatingLeagueId(null);
                      }
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
