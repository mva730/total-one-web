import { create } from 'zustand';

/**
 * Действия страниц, которые сценарий тура вызывает сам: перевести список на
 * сегодня, развернуть фильтры, открыть матч, вернуться, открыть точность.
 * Регистрирует MatchesPage — она владеет этим состоянием.
 */
export type TourActions = {
  /** Привести список к дню онбординга: ближайшая суббота, чистые фильтры. */
  goToTourDay: () => void | Promise<void>;
  /** Вернуть режим расписания, не меняя дату. */
  ensureSchedule: () => void;
  /** Выход из тура: расписание на сегодня. */
  goToToday: () => void;
  openFilters: () => void;
  /** Свернуть панель фильтров — «закрываем за собой» при уходе с шага. */
  closeFilters: () => void;
  /** Открыть показательный матч: избранный, иначе из топовых лиг. */
  openExampleMatch: () => void | Promise<void>;
  backToList: () => void;
  openAccuracy: () => void | Promise<void>;
};

interface TourState {
  status: 'idle' | 'running';
  index: number;
  actions: TourActions | null;
  /** Сигнал TopControls развернуть панель фильтров. */
  filtersExpand: number;
  /** Сигнал TopControls свернуть панель фильтров. */
  filtersCollapse: number;
  /** Экран грузит данные (смена даты/режима) — подпись в это время не показываем. */
  busy: boolean;
  start: () => void;
  setBusy: (busy: boolean) => void;
  next: () => void;
  prev: () => void;
  stop: () => void;
  registerActions: (actions: TourActions) => void;
  requestFiltersExpand: () => void;
  requestFiltersCollapse: () => void;
}

export const useTourStore = create<TourState>(set => ({
  status: 'idle',
  index: 0,
  actions: null,
  filtersExpand: 0,
  filtersCollapse: 0,
  busy: false,

  start: () => set({ status: 'running', index: 0 }),
  setBusy: busy => set({ busy }),
  next: () => set(state => ({ index: state.index + 1 })),
  prev: () => set(state => ({ index: Math.max(state.index - 1, 0) })),
  stop: () => set({ status: 'idle', index: 0 }),

  registerActions: actions => set({ actions }),
  requestFiltersExpand: () =>
    set(state => ({ filtersExpand: state.filtersExpand + 1 })),
  requestFiltersCollapse: () =>
    set(state => ({ filtersCollapse: state.filtersCollapse + 1 })),
}));
