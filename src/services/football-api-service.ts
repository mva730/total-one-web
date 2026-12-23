import axios from 'axios';
import type { IFixtureData, IInternalEnrichedFixture } from '../types';
import { APP_VERSION } from '../shared/constants';
import { CompressionUtils } from '../utils/compression-utils';

/** Empty = same origin, so the API follows whatever origin serves the PWA. */
const API_HOST = import.meta.env.VITE_API_HOST?.trim() || '';

/** Таймаут запросов к API. */
export const REQUEST_TIMEOUT_MS = 15000;

export class FootballApiService {
  private static instance: FootballApiService;
  private client;
  private abortControllers: Map<string, AbortController> = new Map();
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

  /**
   * Слушатели состояния сети по результатам запросов:
   *   true  — сервер ответил (в том числе 4xx/5xx): связь есть;
   *   false — ответа не было (сеть/таймаут), ошибка сетевая.
   * Отменённые запросы сюда не попадают.
   */
  private networkListeners = new Set<(online: boolean) => void>();

  subscribeNetworkState(listener: (online: boolean) => void): () => void {
    this.networkListeners.add(listener);
    return () => {
      this.networkListeners.delete(listener);
    };
  }

  private emitNetworkState(online: boolean) {
    this.networkListeners.forEach(listener => {
      try {
        listener(online);
      } catch {
        /* слушатель не должен ломать запрос */
      }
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
      const result = await requestFn();
      // Любой ответ сервера означает, что связь есть: баннер можно снимать.
      this.emitNetworkState(true);
      return result;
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
      const hasResponse = Boolean((error as { response?: unknown }).response);

      if (timedOut) {
        console.error(`⏱️ [TIMEOUT-${requestId}] ${fullUrl} - ${duration}ms`);
      } else if (canceled) {
        console.error(`🚫 [CANCELLED-${requestId}] ${fullUrl} - ${duration}ms`);
      } else {
        console.error(`❌ [ERROR-${requestId}] ${fullUrl} - ${duration}ms`, message);
      }

      // Отмена — не сетевой сбой. Ответ 4xx/5xx — связь есть (снимаем баннер).
      if (!canceled) this.emitNetworkState(hasResponse);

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
  }
}
