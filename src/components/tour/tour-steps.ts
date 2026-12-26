import type { MessagePath } from '../../i18n';
import type { TourActions } from '../../stores/tour';

export type TourStepId =
  | 'welcome'
  | 'prob'
  | 'filters'
  | 'matchTabs'
  | 'matchStats'
  | 'accuracy'
  | 'menu';

export type TourStep = {
  id: TourStepId;
  /** Селектор по data-tour: элемент ищется уже после действий предыдущего шага. */
  target?: string;
  /** Карточка по центру экрана, без привязки к элементу и без скрытия. */
  centered?: boolean;
  title: MessagePath;
  text: MessagePath;
  /** Что страница должна сделать перед показом подсказки. */
  prepare?: Array<keyof TourActions>;
  /** Подсветить все видимые элементы по селектору (false — без рамок). */
  ring?: string | false;
  /** Круглая подсветка (для круглых кнопок вроде меню). */
  ringCircle?: boolean;
  /** Одна общая рамка вокруг всех найденных элементов, а не по каждой. */
  ringUnion?: boolean;
  /** Якорь — третий сверху матч, который виден на экране. */
  dynamic?: 'thirdVisible';
  /** Где ставить карточку: строго над или под якорем. */
  place?: 'above' | 'below';
};

/**
 * Сценарий тура: те же темы, что в текстовом онбординге, но на живом
 * приложении. Шаг без цели (элемент не появился, нет матчей, нет сети)
 * автоматически пропускается.
 */
export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'tour.welcomeTitle',
    text: 'tour.welcomeText',
    // Первый шаг — знакомство: карточка по центру, ни к чему не привязана,
    // не прячется при прокрутке и нажатиях.
    centered: true,
    ring: false,
    prepare: ['backToList', 'closeFilters', 'goToTourDay'],
  },
  {
    id: 'prob',
    target: '[data-tour="prob-column"]',
    title: 'tour.probTitle',
    text: 'tour.probText',
    // Подсвечиваем все проценты; карточка стоит над третьим матчем и
    // стрелкой показывает на его проценты.
    ring: '[data-tour="prob-cell"]',
    dynamic: 'thirdVisible',
    place: 'above',
    // Список уже на дне тура — переключаем режим и сворачиваем фильтры.
    prepare: ['closeFilters', 'ensureSchedule'],
  },
  {
    id: 'filters',
    target: '[data-tour="filter-thresholds"]',
    title: 'tour.filtersTitle',
    text: 'tour.filtersText',
    // Подсвечиваем и счётчик матчей в шапке: видно, как фильтр меняет выборку.
    ring: '[data-tour="filter-thresholds"], [data-tour="match-count"]',
    // Возврат с шага матча/точности: закрываем матч, возвращаем расписание
    // (панель фильтров есть только там) и раскрываем фильтры.
    prepare: ['backToList', 'ensureSchedule', 'openFilters'],
  },
  {
    id: 'matchTabs',
    // Первый шаг анализа: верхние вкладки вместе с таблицей показателей
    // (якорь — таблица, чтобы она раскрылась, если была свёрнута).
    target: '[data-tour="match-stats"]',
    ring: '[data-tour="match-tabs"], [data-tour="match-stats"]',
    ringUnion: true,
    title: 'tour.matchTabsTitle',
    text: 'tour.matchTabsText',
    // Сначала открываем матч — переход сразу на экран матча. Расписание
    // (режим и фильтры) приводим в порядок уже под ним, чтобы не мелькал
    // список — например, при возврате со шага точности.
    prepare: ['openExampleMatch', 'closeFilters', 'ensureSchedule'],
  },
  {
    id: 'matchStats',
    // Та же таблица целиком, с заголовками — второй шаг про показатели.
    target: '[data-tour="match-stats"]',
    title: 'tour.matchStatsTitle',
    text: 'tour.matchStatsText',
    // Возврат со шага точности: сразу матч, расписание — под ним.
    prepare: ['openExampleMatch', 'ensureSchedule'],
  },
  {
    id: 'accuracy',
    target: '[data-tour="accuracy-report"]',
    title: 'tour.accuracyTitle',
    text: 'tour.accuracyText',
    prepare: ['backToList', 'closeFilters', 'openAccuracy'],
  },
  {
    id: 'menu',
    target: '[data-tour="account-button"]',
    title: 'tour.menuTitle',
    text: 'tour.menuText',
    // Кнопка меню круглая — и подсветка круглая.
    ringCircle: true,
    // Отчёт точности закрываем: меню ищем на обычном расписании дня тура.
    prepare: ['backToList', 'goToTourDay'],
  },
];
