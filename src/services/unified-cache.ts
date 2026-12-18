import { webStorage } from '../common/web-storage';
import type { IFixtureData, IInternalEnrichedFixture } from '../types';

// ✅ Интерфейс для легковесных данных
export interface LightMatchesCache extends CacheableData {
  fixtures: IFixtureData[];
}

// ✅ Интерфейс для детальных данных
export interface MatchDetailsScreenCache
  extends CacheableData,
    IInternalEnrichedFixture {}

/** Ключ снапшота матчей в sessionStorage (сессия = окно/вкладка). */
const SESSION_MATCHES_KEY = 'total_one:session_matches:v1';

// ✅ ИНТЕРФЕЙС ДЛЯ ИЗБРАННЫХ ID
export interface FavouriteIdsCache extends CacheableData {
  matchIds: number[];
}

interface TopLeaguesCache extends CacheableData {
  topLeagueIds: number[];
}

// ✅ УПРОЩЕННЫЙ ИНТЕРФЕЙС ДЛЯ НАСТРОЕК
export interface UserSettingsCache extends CacheableData {
  hasSeenDisclaimer: boolean; // Только одно поле достаточно
}

interface CacheableData {
  timestamp: number;
}

class CacheManager<T extends CacheableData> {
  private memoryCache: Map<string, T> = new Map();
  private readonly storageKeyPrefix: string;
  private readonly defaultTtl: number;

  constructor(
    storageKeyPrefix: string,
    defaultTtl: number = 7 * 24 * 60 * 60 * 1000,
  ) {
    this.storageKeyPrefix = storageKeyPrefix;
    this.defaultTtl = defaultTtl;
  }

  async set(key: string, data: Omit<T, 'timestamp'>): Promise<void> {
    const cacheData: T = {
      ...data,
      timestamp: Date.now(),
    } as T;

    this.memoryCache.set(key, cacheData);
    await this.saveToDisk(key, cacheData);
  }

  setSync(key: string, data: Omit<T, 'timestamp'>): void {
    const cacheData: T = {
      ...data,
      timestamp: Date.now(),
    } as T;

    this.memoryCache.set(key, cacheData);
  }

  get(key: string): T | undefined {
    const data = this.memoryCache.get(key);
    if (data && this.isExpired(data)) {
      this.memoryCache.delete(key);
      return undefined;
    }
    return data;
  }

  has(key: string): boolean {
    return this.memoryCache.has(key);
  }

  async getOrRestore(key: string): Promise<T | undefined> {
    const memoryData = this.get(key);
    if (memoryData) return memoryData;

    await this.restoreFromDisk(key);
    return this.get(key);
  }

  async restoreFromDisk(key: string): Promise<boolean> {
    try {
      const storageKey = `${this.storageKeyPrefix}_${key}`;
      const diskData = await webStorage.getItem(storageKey);

      if (!diskData) return false;

      const parsedData: T = JSON.parse(diskData);

      if (this.isExpired(parsedData)) {
        await this.remove(key);
        return false;
      }

      this.memoryCache.set(key, parsedData);
      return true;
    } catch (error) {
      console.error(`Error restoring ${key} from disk:`, error);
      return false;
    }
  }

  async hasDiskCache(key: string): Promise<boolean> {
    try {
      const storageKey = `${this.storageKeyPrefix}_${key}`;
      const diskData = await webStorage.getItem(storageKey);
      if (!diskData) return false;

      const parsedData: T = JSON.parse(diskData);
      return !this.isExpired(parsedData);
    } catch (error) {
      return false;
    }
  }

  async remove(key: string): Promise<void> {
    this.memoryCache.delete(key);
    const storageKey = `${this.storageKeyPrefix}_${key}`;
    await webStorage.removeItem(storageKey);
  }

  async clear(): Promise<void> {
    this.memoryCache.clear();
    const keys = await webStorage.getAllKeys();
    const keysToRemove = keys.filter(key =>
      key.startsWith(`${this.storageKeyPrefix}_`),
    );

    if (keysToRemove.length > 0) {
      await webStorage.multiRemove(keysToRemove);
    }
  }

  private isExpired(data: T): boolean {
    return Date.now() - data.timestamp > this.defaultTtl;
  }

  private async saveToDisk(key: string, data: T): Promise<void> {
    try {
      const storageKey = `${this.storageKeyPrefix}_${key}`;
      await webStorage.setItem(storageKey, JSON.stringify(data));
    } catch (error) {
      console.error(`Error saving ${key} to disk:`, error);
    }
  }
}

export class UnifiedMatchesCache {
  private static instance: UnifiedMatchesCache;
  private lightMatchesCache: CacheManager<LightMatchesCache>;
  private matchDetailsScreenCache: CacheManager<MatchDetailsScreenCache>;
  private topLeaguesCache: CacheManager<TopLeaguesCache>;
  private favouriteIdsCache: CacheManager<FavouriteIdsCache>;
  private userSettingsCache: CacheManager<UserSettingsCache>;

  static getInstance(): UnifiedMatchesCache {
    if (!UnifiedMatchesCache.instance) {
      UnifiedMatchesCache.instance = new UnifiedMatchesCache();
    }
    return UnifiedMatchesCache.instance;
  }

  private constructor() {
    this.lightMatchesCache = new CacheManager<LightMatchesCache>(
      'light_matches',
      7 * 24 * 60 * 60 * 1000, // 7 дней
    );
    this.matchDetailsScreenCache = new CacheManager<MatchDetailsScreenCache>(
      'match_details',
      7 * 24 * 60 * 60 * 1000, // 7 дней
    );
    this.topLeaguesCache = new CacheManager<TopLeaguesCache>(
      'top_leagues',
      365 * 24 * 60 * 60 * 1000, // 365 дней
    );
    this.favouriteIdsCache = new CacheManager<FavouriteIdsCache>(
      'favourite_ids',
      7 * 24 * 60 * 60 * 1000, // 7 дней
    );
    this.userSettingsCache = new CacheManager<UserSettingsCache>(
      'user_settings',
      365 * 24 * 60 * 60 * 1000, // 365 дней
    );
  }

  // ✅ МЕТОДЫ ДЛЯ DISCLAIMER
  async getHasSeenDisclaimer(): Promise<boolean> {
    try {
      const cached = await this.userSettingsCache.getOrRestore('disclaimer');
      return cached?.hasSeenDisclaimer || false;
    } catch (error) {
      console.error('❌ Error getting disclaimer status:', error);
      return false;
    }
  }

  async setHasSeenDisclaimer(hasSeen: boolean): Promise<void> {
    await this.userSettingsCache.set('disclaimer', {
      hasSeenDisclaimer: hasSeen,
    });
  }

  // ✅ МЕТОДЫ ДЛЯ ИЗБРАННЫХ ID
  async getFavouriteMatchIds(): Promise<number[]> {
    try {
      const cached = await this.favouriteIdsCache.getOrRestore(
        'favourite_ids_data',
      );

      if (cached) {
        return cached.matchIds;
      }

      return [];
    } catch (error) {
      console.error('❌ Error getting favourite IDs from cache:', error);
      return [];
    }
  }

  async setFavouriteMatchIds(matchIds: number[]): Promise<void> {
    await this.favouriteIdsCache.set('favourite_ids_data', { matchIds });
  }

  // ✅ Методы для топ лиг
  async getTopLeaguesAsync(): Promise<number[]> {
    try {
      const cached = await this.topLeaguesCache.getOrRestore(
        'top_leagues_data',
      );

      if (cached) {
        return cached.topLeagueIds;
      }

      return [];
    } catch (error) {
      console.error('❌ Error getting top leagues from cache:', error);
      return [];
    }
  }

  getTopLeaguesSync(): number[] {
    const cached = this.topLeaguesCache.get('top_leagues_data');
    return cached?.topLeagueIds || [];
  }

  async setTopLeagues(topLeagueIds: number[]): Promise<void> {
    await this.topLeaguesCache.set('top_leagues_data', { topLeagueIds });
  }

  // ✅ Снапшот матчей текущей сессии: переживает F5, но не новый запуск PWA
  // (sessionStorage живёт до закрытия окна/вкладки).
  getSessionMatches(): Record<string, IFixtureData[]> | null {
    try {
      const raw = sessionStorage.getItem(SESSION_MATCHES_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        dates?: Record<string, IFixtureData[]>;
      };
      return parsed?.dates ?? null;
    } catch {
      return null;
    }
  }

  setSessionMatches(dates: Record<string, IFixtureData[]>): void {
    // Порядок ключей = «свежие сначала»: при нехватке квоты оставляем их.
    let entries = Object.entries(dates);

    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        sessionStorage.setItem(
          SESSION_MATCHES_KEY,
          JSON.stringify({ dates: Object.fromEntries(entries) }),
        );
        return;
      } catch {
        // Приватный режим или переполнение квоты — урезаем снапшот вдвое.
        if (entries.length <= 1) return;
        entries = entries.slice(0, Math.ceil(entries.length / 2));
      }
    }
  }

  setMatchDetailsScreenCacheSync(
    matchId: number,
    details: Omit<MatchDetailsScreenCache, 'timestamp'>,
  ): void {
    this.matchDetailsScreenCache.setSync(matchId.toString(), details);
  }

  getMatchDetailsCacheByMatchIdSync(
    matchId: number,
  ): MatchDetailsScreenCache | undefined {
    return this.matchDetailsScreenCache.get(matchId.toString());
  }

  // ✅ Методы для очистки
  async clear(): Promise<void> {
    await this.lightMatchesCache.clear();
    await this.matchDetailsScreenCache.clear();
    await this.favouriteIdsCache.clear();
    await this.userSettingsCache.clear();
  }
}
