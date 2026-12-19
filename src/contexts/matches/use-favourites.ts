import { useCallback, useRef, useState } from 'react';
import { toastBus } from '../../components/toast/toast-bus';
import { getTranslator } from '../../i18n';
import { UnifiedMatchesCache } from '../../services/unified-cache';
import type { IFixtureData } from '../../types';
import type { MatchesByDate } from './types';

/**
 * Избранные матчи: id в памяти + запись в кеш (localStorage), тост на переключение.
 * Возвращает версию, чтобы подписчики перерисовались.
 */
export const useFavourites = () => {
  const favouriteMatchIdsRef = useRef<Set<number>>(new Set());
  const [favouritesVersion, setFavouritesVersion] = useState(0);
  const cache = UnifiedMatchesCache.getInstance();

  const saveFavouriteIdsToCache = useCallback(async () => {
    try {
      await cache.setFavouriteMatchIds([...favouriteMatchIdsRef.current]);
    } catch (error) {
      console.error('Failed to save favourites to cache:', error);
    }
  }, [cache]);

  const loadFavouriteIdsFromCache = useCallback(async () => {
    try {
      const favouriteIds = await cache.getFavouriteMatchIds();
      favouriteMatchIdsRef.current = new Set(favouriteIds);
    } catch (error) {
      console.error('Failed to load favourites from cache:', error);
    }
  }, [cache]);

  const toggleFavourite = useCallback(
    (matchId: number, label?: string) => {
      const { t } = getTranslator();
      const title = label?.trim() || `Match #${matchId}`;
      if (favouriteMatchIdsRef.current.has(matchId)) {
        favouriteMatchIdsRef.current.delete(matchId);
        toastBus.show({ title, detail: t('toast.removedFav') });
      } else {
        favouriteMatchIdsRef.current.add(matchId);
        toastBus.show({ title, detail: t('toast.addedFav') });
      }
      saveFavouriteIdsToCache();
      setFavouritesVersion(prev => prev + 1);
    },
    [saveFavouriteIdsToCache],
  );

  const isFavourite = useCallback((matchId: number): boolean => {
    return favouriteMatchIdsRef.current.has(matchId);
  }, []);

  const getFavouriteMatches = useCallback(
    (matchesByDate: MatchesByDate): IFixtureData[] => {
      const matches: IFixtureData[] = [];

      favouriteMatchIdsRef.current.forEach(matchId => {
        for (const date in matchesByDate) {
          const match = matchesByDate[date].matches.get(matchId);
          if (match) {
            matches.push(match);
            break;
          }
        }
      });

      return matches;
    },
    [],
  );

  return {
    favouritesVersion,
    toggleFavourite,
    isFavourite,
    getFavouriteMatches,
    loadFavouriteIdsFromCache,
  };
};
