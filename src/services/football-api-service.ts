import axios from 'axios';
import type { IFixtureData, IInternalEnrichedFixture } from '../types';
import { APP_VERSION } from '../shared/constants';
import { CompressionUtils } from '../utils/compression-utils';
import { dateService } from './date-service';

/** Empty = same origin, so the API follows whatever origin serves the PWA. */
const API_HOST = import.meta.env.VITE_API_HOST?.trim() || '';

/** Таймаут запросов к API. */
export const REQUEST_TIMEOUT_MS = 15000;

export class FootballApiService {
  private static instance: FootballApiService;
  private client;
  private abortControllers: Map<string, AbortController> = new Map();
  /** In-flight /health — share, never cancel (boot must wait for a real answer). */
  private healthPromise: Promise<boolean> | null = null;
  private healthController: AbortController | null = null;
  /** In-flight /fixtures/by-dates — share identical keys (StrictMode double boot). */
  private fixturesByDatesInFlight = new Map<
    string,
    Promise<{
      fixturesByDate: { [date: string]: IFixtureData[] };
      dates: string[];
      totalFixtures: number;
      sl: boolean;
    }>
  >();

  private constructor() {
    this.client = axios.create({
      baseURL: API_HOST,
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        'X-TotalOne-Client': `web/${APP_VERSION}`,
      },
      // Do not set Accept-Encoding — browsers forbid it as an unsafe header.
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
    }
  }

  /**
   * Remove bookkeeping only if it still belongs to this request.
   * A cancelled older request must not delete a newer request's controller/promise.
   */
  private releaseController(requestKey: string, controller: AbortController) {
    if (this.abortControllers.get(requestKey) === controller) {
      this.abortControllers.delete(requestKey);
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
    const inFlight = this.fixturesByDatesInFlight.get(requestKey);
    if (inFlight) return inFlight;

    const controller = new AbortController();
    this.abortControllers.set(requestKey, controller);

    let promise!: Promise<{
      fixturesByDate: { [date: string]: IFixtureData[] };
      dates: string[];
      totalFixtures: number;
      sl: boolean;
    }>;

    promise = this.logRequest(URL, params, async () => {
      try {
        const response = await this.client.get(URL, {
          params,
          signal: controller.signal,
          timeout,
        });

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
      } finally {
        this.releaseController(requestKey, controller);
        if (this.fixturesByDatesInFlight.get(requestKey) === promise) {
          this.fixturesByDatesInFlight.delete(requestKey);
        }
      }
    });

    this.fixturesByDatesInFlight.set(requestKey, promise);
    return promise;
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

        this.releaseController(requestKey, controller);

        const decompressedData = this.decompressFixturesArray(response.data);
        const processedFixtures = this.processFixtures(
          decompressedData.fixtures,
        );

        return {
          fixtures: processedFixtures,
        };
      } catch (error) {
        this.releaseController(requestKey, controller);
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

        this.releaseController(requestKey, controller);

        if (!hasEnrichment(enrichedFixture)) {
          return null;
        }

        const processedFixture =
          this.processExternalEnrichedFixture(enrichedFixture);

        return processedFixture;
      } catch (error) {
        this.releaseController(requestKey, controller);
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

  /**
   * Resolves true when /health is 200.
   * Rejects with the original axios/Error (timeout message etc.) — do not swallow.
   */
  async isServerAvailable(): Promise<boolean> {
    if (this.healthPromise) return this.healthPromise;

    const URL = '/health';
    const controller = new AbortController();
    this.healthController = controller;

    // Shared in-flight promise (StrictMode) — never cancel-previous.
    // axios timeout aborts the XHR (Chrome shows canceled) but UI fails immediately.
    this.healthPromise = this.logRequest(URL, {}, async () => {
      try {
        const response = await axios.get(`${API_HOST}${URL}`, {
          timeout: REQUEST_TIMEOUT_MS,
          signal: controller.signal,
          headers: {
            'X-TotalOne-Client': `web/${APP_VERSION}`,
          },
        });
        if (response.status !== 200) {
          throw new Error(`Health status ${response.status}`);
        }
        return true;
      } finally {
        if (this.healthController === controller) {
          this.healthController = null;
          this.healthPromise = null;
        }
      }
    });

    return this.healthPromise;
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
      return await requestFn();
    } catch (error) {
      const duration = Date.now() - startTime;
      const code = (error as { code?: string }).code;
      const message =
        error instanceof Error ? error.message : String(error);
      const timedOut = code === 'ECONNABORTED' || /timeout/i.test(message);
      const canceled =
        !timedOut &&
        ((error instanceof Error && error.name === 'AbortError') ||
          code === 'ERR_CANCELED');

      if (timedOut) {
        console.error(`⏱️ [TIMEOUT-${requestId}] ${fullUrl} - ${duration}ms`);
      } else if (canceled) {
        console.error(`🚫 [CANCELLED-${requestId}] ${fullUrl} - ${duration}ms`);
      } else {
        console.error(`❌ [ERROR-${requestId}] ${fullUrl} - ${duration}ms`, message);
      }
      throw error;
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

  /**
   * Abort in-flight by-dates calls only.
   * Live polling must not cancel match details or date loads the user waits for.
   */
  cancelFixturesByDates() {
    this.abortControllers.forEach((controller, requestKey) => {
      if (requestKey.startsWith('/fixtures/by-dates:')) {
        controller.abort();
        this.abortControllers.delete(requestKey);
      }
    });

    this.fixturesByDatesInFlight.clear();
  }

  // ✅ Отменить все запросы (например, при размонтировании компонента)
  cancelAllRequests() {
    this.abortControllers.forEach(controller => {
      controller.abort();
    });

    this.abortControllers.clear();
    this.fixturesByDatesInFlight.clear();

    // Health is shared separately; drop it too so the next boot can retry.
    this.healthController?.abort();
    this.healthController = null;
    this.healthPromise = null;
  }
}
