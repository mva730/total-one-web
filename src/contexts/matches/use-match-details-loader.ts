import { useCallback } from 'react';
import {
	FootballApiService,
	REQUEST_TIMEOUT_MS,
} from '../../services/football-api-service';
import { UnifiedMatchesCache } from '../../services/unified-cache';
import {
	ErrorSource,
	MatchesErrorType,
	isRequestCanceled,
	userFacingError,
} from './errors';
import type { ContextError } from './errors';
import type { LoadMatchDetailsResult } from './types';

interface UseMatchDetailsLoaderParams {
	api: FootballApiService;
	setError: (error: ContextError) => void;
}

/**
 * Загрузка деталей матча (enriched): кладёт ответ в кеш и различает причины
 * неудачи — 404 (карточки ещё нет / матча нет) и «ответа не было»
 * (сеть/таймаут), чтобы список показал попап вместо перехода в матч.
 *
 * Баннер «Восстанавливаем подключение…» снимает вызывающая сторона — после
 * перехода в матч, чтобы он не исчезал на глазах перед сменой экрана.
 */
export const useMatchDetailsLoader = ({
	api,
	setError,
}: UseMatchDetailsLoaderParams) => {
	const loadMatchDetails = useCallback(
		async (fixtureId: number): Promise<LoadMatchDetailsResult> => {
			const cache = UnifiedMatchesCache.getInstance();

			try {
				const result = await api.getEnrichedFixture(
					fixtureId,
					REQUEST_TIMEOUT_MS,
				);

				// undefined — запрос отменён, null — обогащённых данных нет.
				if (!result) {
					return { success: false, unavailable: true };
				}

				cache.setMatchDetailsScreenCacheSync(fixtureId, result);

				return { success: true, details: result };
			} catch (error) {
				console.error(
					`❌ Failed to load enriched fixture ${fixtureId}:`,
					error,
				);

				const response = (
					error as {
						response?: { status?: number; data?: { error?: string } };
					}
				)?.response;
				const status = response?.status;

				// Сервер ответил, значит связь есть. Неполный матч и отсутствие
				// записи оба приходят как 404, различаем по коду ошибки.
				if (status === 404) {
					setError(null);
					// Текущий прод ещё отвечает Fixture not found и на неполный матч —
					// карточку в обоих случаях не открываем.
					if (response?.data?.error === 'Fixture not found') {
						return { success: false, notFound: true };
					}
					return { success: false, unavailable: true };
				}

				// Ответа нет (сеть/таймаут) — поднимаем баннер и просим экран показать
				// ожидание подключения. HTTP-ошибки (429/5xx) баннер не поднимают:
				// связь есть, сломан только один запрос.
				if (!status && !isRequestCanceled(error)) {
					setError(
						userFacingError(
							MatchesErrorType.MATCH_DETAILS,
							ErrorSource.MATCH_DETAILS,
							error,
						),
					);

					return { success: false, offline: true };
				}

				return { success: false };
			}
		},
		[api, setError],
	);

	return { loadMatchDetails };
};
