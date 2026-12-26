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
  /** Якорь «первый видимый»: при прокрутке подпись переезжает на следующий. */
  dynamic?: 'firstVisible';
  /** Не прятать подпись при нажатиях: на этом шаге фильтры как раз и трогают. */
  keepOnClick?: boolean;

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
    prepare: ['backToList', 'closeFilters', 'goToToday'],
  },
  {
    id: 'prob',
    target: '[data-tour="prob-column"]',
    title: 'tour.probTitle',
    text: 'tour.probText',
    // Подсвечиваем все проценты; подпись висит над ближайшим матчем и
    // прячется, пока список прокручивают.
    ring: '[data-tour="prob-cell"]',
    dynamic: 'firstVisible',
    // На этом шаге как раз переключают даты — подпись при нажатиях не убираем,
    // она пересчитается, когда список обновится.
    keepOnClick: true,
    // Список уже на сегодня после приветствия — только режим расписания.
    prepare: ['ensureSchedule'],
  },
  {
    id: 'filters',
    target: '[data-tour="filter-thresholds"]',
    title: 'tour.filtersTitle',
    text: 'tour.filtersText',
    // Подсвечиваем и счётчик матчей в шапке: видно, как фильтр меняет выборку.
    ring: '[data-tour="filter-thresholds"], [data-tour="match-count"]',
    // Пороги — единственное действие на шаге, подпись при нём не убираем.
    keepOnClick: true,
    // Возврат с шага матча/точности: закрываем матч, возвращаем расписание
    // (панель фильтров есть только там) и раскрываем фильтры.
    prepare: ['backToList', 'ensureSchedule', 'openFilters'],
  },
  {
    id: 'matchTabs',
    target: '[data-tour="match-tabs"]',
    title: 'tour.matchTabsTitle',
    text: 'tour.matchTabsText',
    // Вкладки на экране матча — часть шага: при нажатиях подпись не убираем.
    keepOnClick: true,
    // Перед матчем закрываем раскрытые фильтры и возвращаем расписание:
    // после шага точности список матчей другой, а пример должен быть тем же.
    prepare: ['closeFilters', 'ensureSchedule', 'openExampleMatch'],
  },
  {
    id: 'matchStats',
    target: '[data-tour="match-stats"]',
    title: 'tour.matchStatsTitle',
    text: 'tour.matchStatsText',
    // Здесь единственное нажатие — свернуть/раскрыть таблицу: на время
    // анимации подпись прячем, потом она возвращается на новое место.
    // Возврат с шага точности: расписание и тот же пример матча.
    prepare: ['ensureSchedule', 'openExampleMatch'],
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
    // Отчёт точности закрываем: меню ищем на обычном расписании.
    prepare: ['backToList', 'ensureSchedule'],
  },
];
