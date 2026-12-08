import axios from 'axios';
import type { IFixtureData, IInternalEnrichedFixture } from '../types';
import { APP_VERSION } from '../types/constants';
import { CompressionUtils } from '../utils/compressionUtils';
import { dateService } from './dateService';

const API_HOST =
  import.meta.env.VITE_API_HOST?.trim() || 'https://mva730.fvds.ru';

export class FootballApiService {
  private static instance: FootballApiService;
  private client;
  private abortControllers: Map<string, AbortController> = new Map();

  private constructor() {
    this.client = axios.create({
      baseURL: API_HOST,
      timeout: 10000,
      headers: {
        'Accept-Encoding': 'gzip',
      },
    });
  }

  // ✅ Генерируем уникальный ключ для запроса на основе эндпоинта и параметров
  private generateRequestKey(
    endpoint: string,
    params?: Record<string, any>,
  ): string {
    const sortedParams = params ? this.sortParams(params) : {};
    const paramsString = JSON.stringify(sortedParams);
    return `${endpoint}:${paramsString}`;
  }

  private sortParams(params: Record<string, any>): Record<string, any> {
    return Object.keys(params)
      .sort()
      .reduce((acc, key) => {
        acc[key] = params[key];
        return acc;
      }, {} as Record<string, any>);
  }

  private cancelPreviousIdenticalRequest(requestKey: string) {
    const existingController = this.abortControllers.get(requestKey);
    if (existingController) {
      existingController.abort();
      console.log(`🚫 Cancelled identical request: ${requestKey}`);
    }
  }

  async getFixturesByDates(
    dates: string[],
    timeout?: number,
  ): Promise<{
    fixturesByDate: { [date: string]: IFixtureData[] };
    dates: string[];
    totalFixtures: number;
    sl: boolean;
  }> {
    const URL = '/fixtures/by-dates';
    const params = {
      dates: dates.join(','),
      timezone: this.getCurrentTimezone(),
      version: APP_VERSION,
    };

    const requestKey = this.generateRequestKey(URL, params);
    this.cancelPreviousIdenticalRequest(requestKey);

    const controller = new AbortController();
    this.abortControllers.set(requestKey, controller);

    return this.logRequest(URL, params, async () => {
      try {
        const response = await this.client.get(URL, {
          params,
          signal: controller.signal,
          timeout,
        });

        this.abortControllers.delete(requestKey);

        const decompressedData = this.decompressFixturesByDates(response.data);
        const processedFixturesByDate: { [date: string]: IFixtureData[] } = {};
        Object.keys(decompressedData.fixturesByDate).forEach(date => {
          processedFixturesByDate[date] = this.processFixtures(
            decompressedData.fixturesByDate[date],
          );
        });

        return {
          fixturesByDate: processedFixturesByDate,
          dates: decompressedData.dates,
          totalFixtures: decompressedData.totalFixtures,
          sl: response.data.sl,
        };
      } catch (error) {
        this.abortControllers.delete(requestKey);
        throw error;
      }
    });
  }

  async getLightFixtures(date?: string): Promise<{
    fixtures: IFixtureData[];
  }> {
    const URL = '/fixtures/light';
    const targetDate = date || dateService.getToday();
    const params = { date: targetDate, timezone: this.getCurrentTimezone() };

    const requestKey = this.generateRequestKey(URL, params);
    this.cancelPreviousIdenticalRequest(requestKey);

    const controller = new AbortController();
    this.abortControllers.set(requestKey, controller);

    return this.logRequest(URL, params, async () => {
      try {
        const response = await this.client.get(URL, {
          params,
          signal: controller.signal,
        });

        this.abortControllers.delete(requestKey);

        const decompressedData = this.decompressFixturesArray(response.data);
        const processedFixtures = this.processFixtures(
          decompressedData.fixtures,
        );

        return {
          fixtures: processedFixtures,
        };
      } catch (error) {
        this.abortControllers.delete(requestKey);
        throw error;
      }
    });
  }

  async getEnrichedFixture(
    fixtureId: number,
    timeout?: number,
  ): Promise<IInternalEnrichedFixture> {
    const URL = `/fixtures/enriched/${fixtureId}`;
    const params = {};

    const requestKey = this.generateRequestKey(URL, params);
    this.cancelPreviousIdenticalRequest(requestKey);

    const controller = new AbortController();
    this.abortControllers.set(requestKey, controller);

    return this.logRequest(URL, params, async () => {
      try {
        const response = await this.client.get(URL, {
          signal: controller.signal,
          timeout,
        });

        const enrichedFixture = response.data;

        const hasEnrichment = (data: IInternalEnrichedFixture): boolean => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { fixture, ...rest } = data;
          return Object.keys(rest).length > 0;
        };

        this.abortControllers.delete(requestKey);

        if (!hasEnrichment(enrichedFixture)) {
          return null;
        }

        const processedFixture =
          this.processExternalEnrichedFixture(enrichedFixture);

        return processedFixture;
      } catch (error) {
        this.abortControllers.delete(requestKey);
        throw error;
      }
    });
  }

  // ✅ Новые методы декомпрессии для нашего формата
  private decompressFixturesByDates(data: any): any {
    const fixturesByDate: { [date: string]: IFixtureData[] } = {};

    Object.keys(data.fixturesByDate).forEach(date => {
      fixturesByDate[date] = data.fixturesByDate[date]
        .map((compressed: any) =>
          CompressionUtils.decompressFromDBFormat(compressed),
        )
        .filter(Boolean);
    });

    return {
      fixturesByDate,
      dates: data.dates,
      totalFixtures: data.totalFixtures,
    };
  }

  private decompressFixturesArray(data: any): any {
    const fixtures = (data.fixtures || [])
      .map((compressed: any) =>
        CompressionUtils.decompressFromDBFormat(compressed),
      )
      .filter(Boolean);

    return {
      fixtures,
      date: data.date,
      timezone: data.timezone,
    };
  }

  public static getInstance(): FootballApiService {
    if (!FootballApiService.instance) {
      FootballApiService.instance = new FootballApiService();
    }
    return FootballApiService.instance;
  }

  /**
   * Обрабатывает один матч (IFixtureData) - преобразует пути логотипов
   */
  private processFixture(fixture: IFixtureData): IFixtureData {
    return {
      ...fixture,
      teams: {
        home: {
          ...fixture.teams.home,
          logo: this.buildLogoUrl(fixture.teams.home.logo),
        },
        away: {
          ...fixture.teams.away,
          logo: this.buildLogoUrl(fixture.teams.away.logo),
        },
      },
      league: {
        ...fixture.league,
        logo: this.buildLogoUrl(fixture.league.logo),
        flag: this.buildLogoUrl(fixture.league.flag),
      },
    };
  }

  /**
   * Обрабатывает массив матчей
   */
  private processFixtures(fixtures: IFixtureData[]): IFixtureData[] {
    return fixtures.map(fixture => this.processFixture(fixture));
  }

  /**
   * Обрабатывает ExternalEnrichedFixture
   */
  private processExternalEnrichedFixture(
    enriched: IInternalEnrichedFixture,
  ): IInternalEnrichedFixture {
    return {
      ...enriched,
      fixture: this.processFixture(enriched.fixture),
      homeTeamLastMatches: this.processFixtures(enriched.homeTeamLastMatches),
      awayTeamLastMatches: this.processFixtures(enriched.awayTeamLastMatches),
      headToHead: this.processFixtures(enriched.headToHead),
      awayTeamMatchesAway: this.processFixtures(enriched.awayTeamMatchesAway),
      homeTeamMatchesAtHome: this.processFixtures(
        enriched.homeTeamMatchesAtHome,
      ),
      prediction: enriched.prediction,
    };
  }

  async isServerAvailable(): Promise<boolean> {
    const URL = '/health';
    const params = {};

    const requestKey = this.generateRequestKey(URL, params);
    this.cancelPreviousIdenticalRequest(requestKey);

    const controller = new AbortController();
    this.abortControllers.set(requestKey, controller);

    return this.logRequest(URL, params, async () => {
      try {
        const response = await axios.get(`${API_HOST}${URL}`, {
          timeout: 3000,
          signal: controller.signal,
        });

        this.abortControllers.delete(requestKey);
        const isAvailable = response.status === 200;
        console.log(`🔍 Server status: ${isAvailable ? 'online' : 'offline'}`);

        return isAvailable;
      } catch (error) {
        this.abortControllers.delete(requestKey);
        // /health is unreliable on this host; do not block boot — real fetches will fail if needed.
        console.log(
          '🔍 Server /health unreachable; continuing without health gate',
          error instanceof Error ? error.message : error,
        );
        return true;
      }
    });
  }

  /**
   * Формирует полный URL для логотипов
   */
  private buildLogoUrl(logoPath: string): string {
    if (!logoPath) return '';

    if (logoPath.startsWith('http')) {
      return logoPath;
    }

    const cleanPath = logoPath.startsWith('/') ? logoPath.slice(1) : logoPath;
    return `${API_HOST}/${cleanPath}`;
  }

  /**
   * Логирование запросов с таймингом
   */
  private async logRequest(
    endpoint: string,
    params: Record<string, any>,
    requestFn: () => Promise<any>,
  ): Promise<any> {
    const startTime = Date.now();
    const requestId = Math.random().toString(36).substring(7);

    // Формируем полный URL с параметрами
    const fullUrl = this.buildFullUrlWithParams(endpoint, params);

    try {
      console.log(`📤 [REQUEST-${requestId}] ${fullUrl}`);

      const response = await requestFn();

      const duration = Date.now() - startTime;
      console.log(`📥 [RESPONSE-${requestId}] ${fullUrl} - ${duration}ms`);

      return response;
    } catch (error) {
      const duration = Date.now() - startTime;

      if (
        (error instanceof Error && error.name === 'AbortError') ||
        (error as { code?: string }).code === 'ERR_CANCELED'
      ) {
        console.error(`🚫 [CANCELLED-${requestId}] ${fullUrl} - ${duration}ms`);
      } else {
        console.error(
          `❌ [ERROR-${requestId}] ${fullUrl} - ${duration}ms`,
          (error instanceof Error ? error.message : String(error)),
        );
        throw error;
      }
    }
  }

  /**
   * Формирует полный URL с query-параметрами
   */
  private buildFullUrlWithParams(
    endpoint: string,
    params: Record<string, any>,
  ): string {
    const baseUrl = `${API_HOST}${endpoint}`;

    if (!params || Object.keys(params).length === 0) {
      return baseUrl;
    }

    // Формируем query строку
    const queryString = Object.keys(params)
      .filter(
        key =>
          params[key] !== undefined &&
          params[key] !== null &&
          params[key] !== '',
      )
      .map(
        key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`,
      )
      .join('&');

    return queryString ? `${baseUrl}?${queryString}` : baseUrl;
  }

  private getCurrentTimezone(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }

  // ✅ Отменить все запросы (например, при размонтировании компонента)
  cancelAllRequests() {
    this.abortControllers.forEach((controller, requestKey) => {
      controller.abort();
      console.log(`🚫 Cancelled: ${requestKey}`);
    });

    this.abortControllers.clear();
    console.log('✅ All requests cancelled');
  }
}
