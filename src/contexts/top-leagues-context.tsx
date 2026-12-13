import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { toastBus } from '../components/toast/toast-bus';
import { getTranslator } from '../i18n';
import { UnifiedMatchesCache } from '../services/unified-cache';
import { FootballConfig } from '../shared/football-config';

const TopLeaguesContext = createContext<ReturnType<
  typeof useTopLeagues
> | null>(null);

export const TopLeaguesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const topLeaguesData = useTopLeagues();

  return (
    <TopLeaguesContext.Provider value={topLeaguesData}>
      {children}
    </TopLeaguesContext.Provider>
  );
};

export const useTopLeaguesContext = () => {
  const context = useContext(TopLeaguesContext);
  if (!context) {
    throw new Error(
      'useTopLeaguesContext must be used within TopLeaguesProvider',
    );
  }
  return context;
};

export const useTopLeagues = () => {
  const cache = UnifiedMatchesCache.getInstance();
  // ✅ СИНХРОННАЯ инициализация из кэша
  const [topLeagueIds, setTopLeagueIds] = useState<number[]>([]);

  const loadTopLeagues = useCallback(async () => {
    try {
      let ids = cache.getTopLeaguesSync();
      if (!ids.length) {
        ids = await cache.getTopLeaguesAsync();
      }

      if (
        ids.length > 0 &&
        JSON.stringify(ids.sort()) !== JSON.stringify(topLeagueIds.sort())
      ) {
        setTopLeagueIds(ids);
      } else {
        setTopLeagueIds(FootballConfig.DEFAULT_TOP_LEAGUES_IDS);
      }
    } catch (error) {
      console.error('❌ Error loading top leagues:', error);
    }
  }, [cache, topLeagueIds]);

  // Загружаем только если в кэше пусто
  useEffect(() => {
    if (topLeagueIds.length === 0) {
      loadTopLeagues();
    }
  }, [loadTopLeagues, topLeagueIds.length]);

  const toggleTopLeague = useCallback(
    async (leagueId: number, label?: string) => {
      try {
        const currentIds = topLeagueIds;
        const removing = currentIds.includes(leagueId);
        const newIds = removing
          ? currentIds.filter(id => id !== leagueId)
          : [...currentIds, leagueId];

        await cache.setTopLeagues(newIds);
        setTopLeagueIds(newIds);

        const { t } = getTranslator();
        const title =
          label?.trim() || t('toast.leagueFallback', { id: leagueId });
        toastBus.show({
          title,
          detail: removing
            ? t('toast.removedFavComp')
            : t('toast.addedFavComp'),
        });
      } catch (error) {
        console.error('❌ Error toggling top league:', error);
      }
    },
    [topLeagueIds, cache],
  );

  return {
    topLeagueIds,
    toggleLeagueToTop: toggleTopLeague,
    loadTopLeagues,
  };
};
