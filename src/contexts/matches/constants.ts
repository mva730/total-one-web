/** Сколько последних дат храним в снапшоте сессии (квота sessionStorage). */
export const SESSION_DATES_LIMIT = 7;

/** Автоповтор неудачной загрузки: раз в 20 с, пока показан экран ошибки. */
export const BOOT_RETRY_MS = 20000;

/** Live poll cadence for today/yesterday fixtures. */
export const LIVE_UPDATE_INTERVAL_MS = 20000;

/** Watchdog cadence: how often a visible page checks that polling is alive. */
export const WATCHDOG_INTERVAL_MS = 10000;

/** Visible but no poll for this long means polling is stuck — kick it. */
export const WATCHDOG_STALE_MS = 45000;

/** Статусы, при которых матч считается идущим (для live-режима). */
export const LIVE_STATUS_SET = new Set([
  '1H',
  '2H',
  'HT',
  'ET',
  'BT',
  'LIVE',
]);
