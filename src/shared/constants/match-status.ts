/** In-play (and stoppage) short statuses from API-Football. */
export const LIVE_STATUSES: readonly string[] = [
  '1H',
  '2H',
  'HT',
  'ET',
  'BT',
  'P',
  'LIVE',
];

/** Full-time / decided. */
export const FINISHED_STATUSES: readonly string[] = ['FT', 'AET', 'PEN'];

/** Finished + abandoned / walkover — show status chip on details history. */
export const SPECIAL_STATUSES: readonly string[] = [
  'FT',
  'AET',
  'PEN',
  'INT',
  'PST',
  'CANC',
  'ABD',
  'AWD',
  'WO',
];

/** Match ended or interrupted — used for score / winner display rules. */
export const INTERRUPTION_STATUSES: readonly string[] = [
  'FT',
  'AET',
  'PEN',
  'INT',
  'PST',
  'CANC',
  'ABD',
  'AWD',
  'WO',
];

export const NOT_STARTED_STATUSES: readonly string[] = [
  'NS',
  'TBD',
  'SUSP',
  'PST',
  'CANC',
];
