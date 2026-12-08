import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { UnifiedMatchesCache } from '../services/unifiedCache';
import { FootballConfig } from '../shared/footballConfig';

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
      console.log('📥 Loading top leagues from storage...');
      let ids = cache.getTopLeaguesSync();
      if (!ids.length) {
        ids = await cache.getTopLeaguesAsync();
      }

      if (
        ids.length > 0 &&
        JSON.stringify(ids.sort()) !== JSON.stringify(topLeagueIds.sort())
      ) {
        console.log('✅ Loaded top leagues from storage:', ids.length);
        setTopLeagueIds(ids);
      } else {
        console.log('✅ Setting default top leagues');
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
    async (leagueId: number) => {
      console.log('⭐ Toggle top league:', leagueId);

      try {
        const currentIds = topLeagueIds;
        const newIds = currentIds.includes(leagueId)
          ? currentIds.filter(id => id !== leagueId)
          : [...currentIds, leagueId];

        console.log('🔄 New top leagues:', newIds.length);

        // Пишем в кэш
        await cache.setTopLeagues(newIds);

        // ✅ Сразу обновляем состояние из кэша (синхронно)
        setTopLeagueIds(newIds);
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
