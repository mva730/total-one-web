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

/** Откуда берём якорь шага. */
export type TourAnchor =
	/** Элемент по селектору `target`. */
	| 'element'
	/** Третий сверху матч, который сейчас виден на экране. */
	| 'thirdVisible';

/** С какой стороны от якоря стоит карточка. */
export type TourPlacement =
	/** Где больше места (по умолчанию). */
	'auto' | 'above' | 'below';

/** Форма подсветки. */
export type TourOutline =
	/** Прямоугольник по каждому элементу (по умолчанию). */
	| 'rect'
	/** Круг — для круглых кнопок. */
	| 'circle'
	/** Один общий прямоугольник вокруг всех элементов. */
	| 'union';

export type TourStep = {
	id: TourStepId;
	/**
	 * Что подсвечиваем: селектор по data-tour. Нет `target` — карточка по
	 * центру экрана, без якоря и подсветки.
	 */
	target?: string;
	/** Как найти якорь по `target` (по умолчанию — сам элемент). */
	anchor?: TourAnchor;
	/** Где поставить карточку (по умолчанию — где больше места). */
	placement?: TourPlacement;
	/** Форма подсветки (по умолчанию — прямоугольник). */
	outline?: TourOutline;
	/**
	 * Какие элементы подсветить: селектор (по умолчанию — сам якорь),
	 * `false` — без подсветки.
	 */
	ring?: string | false;
	title: MessagePath;
	text: MessagePath;
	/** Что страница должна сделать перед показом подсказки. */
	prepare?: Array<keyof TourActions>;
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
		// Первый шаг — знакомство: карточка по центру, не привязана к элементу,
		// не прячется при прокрутке и нажатиях.
		ring: false,
		prepare: ['backToList', 'closeFilters', 'goToTourDay'],
	},
	{
		id: 'prob',
		target: '[data-tour="prob-column"]',
		// Якорь — третий видимый матч: карточка над ним и не зависит от того,
		// где именно список (прокрутка, раскрытые фильтры).
		anchor: 'thirdVisible',
		placement: 'above',
		// Подсвечиваем все проценты, а не только у якорной строки.
		ring: '[data-tour="prob-cell"]',
		title: 'tour.probTitle',
		text: 'tour.probText',
		// Список уже на дне тура — переключаем режим и сворачиваем фильтры.
		prepare: ['closeFilters', 'ensureSchedule'],
	},
	{
		id: 'filters',
		target: '[data-tour="filter-thresholds"]',
		// Карточка под панелью: иначе она чуть закрывает нижний край фильтров.
		placement: 'below',
		// Подсвечиваем панель и счётчик матчей в шапке: видно, как фильтр меняет
		// выборку.
		ring: '[data-tour="filter-thresholds"], [data-tour="match-count"]',
		title: 'tour.filtersTitle',
		text: 'tour.filtersText',
		// Возврат с шага матча/точности: закрываем матч, возвращаем расписание
		// (панель фильтров есть только там) и раскрываем фильтры.
		prepare: ['backToList', 'ensureSchedule', 'openFilters'],
	},
	{
		id: 'matchTabs',
		// Якорь — таблица показателей, чтобы она раскрылась, если была свёрнута.
		target: '[data-tour="match-stats"]',
		// Карточка всегда под таблицей: иначе она закрывает сами показатели.
		placement: 'below',
		// Подсветка одна и общая: вкладки сверху плюс сама таблица.
		ring: '[data-tour="match-tabs"], [data-tour="match-stats"]',
		outline: 'union',
		title: 'tour.matchTabsTitle',
		text: 'tour.matchTabsText',
		// Только открываем матч: любые действия со списком (режим, фильтры)
		// снимают текущий экран и успевают мелькнуть до оверлея. Режим и фильтры
		// приводят в порядок следующие шаги, когда экран возвращается к списку.
		prepare: ['openExampleMatch'],
	},
	{
		id: 'matchStats',
		// Та же таблица целиком, с заголовками — второй шаг про показатели.
		target: '[data-tour="match-stats"]',
		// Карточка всегда под таблицей, таблица остаётся открытой.
		placement: 'below',
		title: 'tour.matchStatsTitle',
		text: 'tour.matchStatsText',
		// Возврат со шага точности: сразу матч, без переключения списка.
		prepare: ['openExampleMatch'],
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
		// Кнопка меню круглая — и подсветка круглая.
		outline: 'circle',
		title: 'tour.menuTitle',
		text: 'tour.menuText',
		// Отчёт точности закрываем: меню ищем на обычном расписании дня тура.
		prepare: ['backToList', 'goToTourDay'],
	},
];
