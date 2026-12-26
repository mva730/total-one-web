/**
 * `data-testid` приложения. Один источник для компонентов и автотестов:
 * тесты берут значения отсюда, а не пишут строки руками.
 *
 * Справочник «ключ → значение» здесь объект с `as const`, а не enum:
 * в проекте включён `erasableSyntaxOnly`, enum-ы запрещены.
 */

// Оболочка и шапка
export const APP_SHELL = 'app-shell';
export const HEADER = 'header';
export const HEADER_TITLE = 'header-title';
export const HEADER_COUNT = 'header-count';
export const HEADER_BACK = 'header-back';

// Меню пользователя
export const MENU_BUTTON = 'menu-button';
export const MENU_DIALOG = 'menu-dialog';
export const MENU_CLOSE = 'menu-close';
export const MENU_START_TOUR = 'menu-start-tour';
export const MENU_EMAIL_INPUT = 'menu-email-input';
export const MENU_SEND_CODE = 'menu-send-code';
export const MENU_PD_CONSENT = 'menu-pd-consent';
export const MENU_SIGNED_IN = 'menu-signed-in';
export const MENU_LOCALE_RU = 'menu-locale-ru';
export const MENU_LOCALE_EN = 'menu-locale-en';
export const MENU_THEME_LIGHT = 'menu-theme-light';
export const MENU_THEME_DARK = 'menu-theme-dark';

// Нижнее меню режимов и полоса дат
export const BOTTOM_NAV = 'bottom-nav';
export const BOTTOM_NAV_ACCURACY = 'bottom-nav-accuracy';
export const BOTTOM_NAV_LIVE = 'bottom-nav-live';
export const BOTTOM_NAV_SCHEDULE = 'bottom-nav-schedule';
export const BOTTOM_NAV_FAVOURITES = 'bottom-nav-favourites';
export const BOTTOM_NAV_EXPAND = 'bottom-nav-expand';
export const DATE_STRIP = 'date-strip';
export const DATE_ITEM = 'date-item';

// Список матчей
export const MATCH_ROW = 'match-row';
export const MATCH_FAVOURITE = 'match-favourite';
export const PROB_CELL = 'prob-cell';
export const LEAGUE_HEADER = 'league-header';

// Фильтры
export const FILTERS_PANEL = 'filters-panel';
export const FILTERS_TOGGLE = 'filters-toggle';
export const FILTERS_THRESHOLD = 'filters-threshold';

// Экран матча
export const MATCH_PAGE = 'match-page';
export const MATCH_TABS = 'match-tabs';
export const MATCH_TAB = 'match-tab';
export const MATCH_STATS = 'match-stats';
export const MATCH_STATS_TOGGLE = 'match-stats-toggle';
export const MATCH_HISTORY_ROW = 'match-history-row';

// Отчёт точности
export const ACCURACY_REPORT = 'accuracy-report';
export const ACCURACY_REPORT_TOGGLE = 'accuracy-report-toggle';
export const ACCURACY_TAB = 'accuracy-tab';

// Дисклеймер первого запуска
export const DISCLAIMER_DIALOG = 'disclaimer-dialog';
export const DISCLAIMER_ACCEPT = 'disclaimer-accept';

// Онбординг
export const TOUR_CARD = 'tour-card';
export const TOUR_BADGE = 'tour-badge';
export const TOUR_TITLE = 'tour-title';
export const TOUR_TEXT = 'tour-text';
export const TOUR_RING = 'tour-ring';
export const TOUR_EXIT = 'tour-exit';
export const TOUR_BACK = 'tour-back';
export const TOUR_NEXT = 'tour-next';
