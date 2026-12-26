import { useMatchesContext } from '../contexts/matches-context';
import type { ContextError } from '../contexts/matches-context';

export type BootPhase = 'waiting' | 'loading' | 'error' | 'ready';

export interface BootState {
	phase: BootPhase;
	error: ContextError;
}

/**
 * Состояние стартовой загрузки — общее для списка матчей и экрана матча
 * (прямая ссылка). Один и тот же алгоритм:
 *   нет сети → waiting (внутри контекста идёт опрос navigator.onLine);
 *   грузим → loading;
 *   запрос упал → error (кнопка «Повторить», фоновый ретрай в контексте);
 *   данные есть → ready.
 */
export const useBootState = (): BootState => {
	const { isInitialLoadComplete, isWaitingForConnection, error } =
		useMatchesContext();

	if (isInitialLoadComplete) {
		return { phase: 'ready', error };
	}
	if (isWaitingForConnection) {
		return { phase: 'waiting', error };
	}
	// Ответа не было (сеть/таймаут) — это ожидание подключения, а не ошибка.
	if (error?.offline) {
		return { phase: 'waiting', error };
	}
	if (error) {
		return { phase: 'error', error };
	}

	return { phase: 'loading', error };
};
