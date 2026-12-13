// shared/footballConfig.ts
export const FootballConfig = {
  SEASON: '2025',
  // TIMEZONE: 'Pacific/Midway',
  // TIMEZONE: 'America/Los_Angeles',
  TEAM_LAST_MATCHES: 30, // last: 30 для матчей команды
  HEAD_TO_HEAD_LAST: 6, // last: 6 для H2H
  TEAM_FILTERED_MATCHES: 6, // slice(0, 6) после фильтрации
  CACHE_DURATION: 7 * 24 * 60 * 60 * 1000, // 7 дней
  DEFAULT_TOP_LEAGUES_IDS: [
    ...new Set([
      // Главные мировые турниры
      2, // UEFA Champions League
      3, // UEFA Europa League
      848, // "UEFA Europa Conference League"
      10,
      13, // CONMEBOL Libertadores
      1, // World Cup
      4, // Euro Championship
      9, // Copa America
      6, // Africa Cup of Nations
      7, // Asian Cup
      22, // CONCACAF Gold Cup

      // Главные лиги по странам
      39, // England - Premier League
      140, // Spain - La Liga
      135, // Italy - Serie A
      78, // Germany - Bundesliga
      61, // France - Ligue 1
      88, // Netherlands - Eredivisie
      94, // Portugal - Primeira Liga
      144, // Belgium - Jupiler Pro League
      // 218, // Austria - Bundesliga
      // 207, // Switzerland - Super League
      // 106, // Poland - Ekstraklasa
      // 283, // Romania - Liga I
      // 235, // Russia - Premier League
      // 333, // Ukraine - Premier League
      // 203, // Turkey - Süper Lig
      // 197, // Greece - Super League 1
      // 345, // Czech Republic - Czech Liga
      // 210, // Croatia - HNL
      // 373, // Slovenia - 1. SNL
      // 332, // Slovakia - Super Liga
      // 179, // Scotland - Premiership
      // 357, // Ireland - Premier Division
      // 119, // Denmark - Superliga
      // 103, // Norway - Eliteserien
      // 113, // Sweden - Allsvenskan
      // 244, // Finland - Veikkausliiga
      // 164, // Iceland - Úrvalsdeild
      // 329, // Estonia - Meistriliiga

      // Северная и Южная Америка
      // 253, // USA - MLS
      // 71, // Brazil - Serie A
      // 128, // Argentina - Liga Profesional
      // 265, // Chile - Primera División
      // 239, // Colombia - Primera A
      // 262, // Mexico - Liga MX
      // 281, // Peru - Primera División
      // 242, // Ecuador - Liga Pro
      // 250, // Paraguay - Division Profesional
      // 268, // Uruguay - Primera División

      // Азия
      // 98, // Japan - J1 League
      // 169, // China - Super League
      // 292, // South Korea - K League 1
      // 296, // Thailand - Thai League 1
      // 274, // Indonesia - Liga 1
      // 323, // India - Indian Super League
      // 307, // Saudi Arabia - Pro League
      // 301, // UAE - Pro League
      // 188, // Australia - A-League

      // Африка
      // 233, // Egypt - Premier League
      // 186, // Algeria - Ligue 1
      // 288, // South Africa - Premier Soccer League
    ]),
  ],
};

// Константы для группировки лиг
export const MAIN_WORLD_LEAGUES = [
  1, // World Cup
  2, // UEFA Champions League
  3, // UEFA Europa League
  4, // Euro Championship
  5, // UEFA Nations League
  6, // Africa Cup of Nations
  7, // Asian Cup
  8, // World Cup - Women
  9, // Copa America
  10, // Friendlies
  11, // CONMEBOL Sudamericana
  12, // CAF Champions League
  13, // CONMEBOL Libertadores
  14, // UEFA Youth League
  15, // FIFA Club World Cup
  16, // CONCACAF Champions League
  17, // AFC Champions League
  18, // AFC Cup
  19, // African Nations Championship
  20, // CAF Confederation Cup
  21, // Confederations Cup
  22, // CONCACAF Gold Cup
  23, // EAFF E-1 Football Championship
  24, // AFF Championship
  25, // Gulf Cup of Nations
  26, // International Champions Cup
  27, // OFC Champions League
  28, // SAFF Championship
  29, // World Cup - Qualification Africa
  30, // World Cup - Qualification Asia
  31, // World Cup - Qualification CONCACAF
  32, // World Cup - Qualification Europe
  33, // World Cup - Qualification Oceania
  34, // World Cup - Qualification South America
  35, // Asian Cup - Qualification
  36, // Africa Cup of Nations - Qualification
  37, // World Cup - Qualification Intercontinental Play-offs
  38, // UEFA U21 Championship
  39, // England - Premier League
  61, // France - Ligue 1
  78, // Germany - Bundesliga
  135, // Italy - Serie A
  140, // Spain - La Liga
  667, // Friendlies Clubs
  848, // "UEFA Europa Conference League"
];

export const MAIN_COUNTRIES_LEAGUES = [
  // === ТОП-5 ЕВРОПЕЙСКИХ ЛИГ ===
  // England
  40, // Championship
  41, // League One
  45, // FA Cup
  46, // EFL Trophy
  47, // FA Trophy

  // Spain
  141, // Segunda División
  143, // Copa del Rey

  // Germany
  79, // 2. Bundesliga
  81, // DFB Pokal

  // Italy
  136, // Serie B
  137, // Coppa Italia

  // France
  62, // Ligue 2
  66, // Coupe de France

  // === ВАЖНЫЕ ЕВРОПЕЙСКИЕ ЛИГИ ===
  // Netherlands
  88, // Eredivisie
  89, // Eerste Divisie
  90, // KNVB Beker

  // Portugal
  94, // Primeira Liga
  96, // Taça de Portugal

  // Belgium
  144, // Jupiler Pro League
  145, // Challenger Pro League
  147, // Cup

  // Turkey
  203, // Süper Lig
  206, // Cup

  // Russia
  235, // Premier League
  236, // First League
  237, // Cup

  // Ukraine
  333, // Premier League
  334, // Persha Liga
  335, // Cup

  // Scotland
  179, // Premiership
  180, // Championship
  181, // FA Cup

  // Austria
  218, // Bundesliga
  220, // Cup

  // Switzerland
  207, // Super League
  208, // Challenge League
  209, // Schweizer Cup

  // Poland
  106, // Ekstraklasa
  107, // I Liga
  108, // Cup

  // Czech Republic
  345, // Czech Liga
  346, // FNL
  347, // Cup

  // Greece
  197, // Super League 1
  198, // Football League
  199, // Cup

  // Croatia
  210, // HNL
  211, // First NL
  212, // Cup

  // Romania
  283, // Liga I
  285, // Cupa României

  // Denmark
  119, // Superliga
  120, // 1. Division
  121, // DBU Pokalen

  // Sweden
  113, // Allsvenskan
  114, // Superettan
  115, // Svenska Cupen

  // Norway
  103, // Eliteserien
  104, // 1. Division
  105, // NM Cupen

  // Serbia
  286, // Super Liga
  287, // Prva Liga
  732, // Cup

  // === СЕВЕРНАЯ АМЕРИКА ===
  // USA
  253, // Major League Soccer
  255, // USL Championship
  257, // US Open Cup

  // Mexico
  262, // Liga MX
  264, // Copa MX

  // Canada
  479, // Canadian Premier League
  258, // Canadian Soccer League
  259, // Canadian Championship

  // === АЗИЯ ===
  // Japan
  98, // J1 League
  102, // Emperor Cup

  // South Korea
  292, // K League 1
  294, // FA Cup

  // China
  169, // Super League
  170, // League One
  171, // FA Cup

  // Saudi Arabia
  307, // Pro League
  504, // King's Cup

  // Iran
  290, // Persian Gulf Pro League
  291, // Azadegan League
  495, // Hazfi Cup

  // UAE
  301, // Pro League
  560, // Presidents Cup

  // Qatar
  305, // Stars League
  824, // Emir Cup

  // Australia
  188, // A-League
  874, // Australia Cup
  1202, // Australian Championship

  // === АФРИКА ===
  // Egypt
  233, // Premier League
  714, // Cup

  // Morocco
  200, // Botola Pro
  822, // Cup

  // Algeria
  186, // Ligue 1
  514, // Coupe Nationale

  // Tunisia
  202, // Ligue 1
  511, // Cup

  // South Africa
  288, // Premier Soccer League
  507, // Cup

  // Nigeria
  399, // NPFL
  966, // Cup

  // === ЮЖНАЯ АМЕРИКА ===
  // Brazil
  71, // Serie A
  73, // Copa Do Brasil

  // Argentina
  128, // Liga Profesional Argentina
  130, // Copa Argentina

  // Colombia
  239, // Primera A
  241, // Copa Colombia

  // Chile
  265, // Primera División
  267, // Copa Chile

  // Peru
  281, // Primera División
  502, // Copa Bicentenario

  // Uruguay
  268, // Primera División - Apertura
  930, // Copa Uruguay

  // Paraguay
  250, // Division Profesional - Apertura
  501, // Copa Paraguay

  // Ecuador
  242, // Liga Pro
  917, // Copa Ecuador

  // Bolivia
  344, // Primera División
  964, // Copa de la División Profesional

  // Venezuela
  299, // Primera División
  1113, // Copa Venezuela

  // === НОВЫЕ ДОБАВЛЕННЫЕ ЛИГИ ===
  // Northern Ireland
  408, // Premiership
  407, // Championship
  757, // Irish Cup

  // Wales
  110, // Premier League
  112, // Welsh Cup

  // Bulgaria
  172, // First League
  174, // Cup

  // Slovakia
  332, // Super Liga
  680, // Cup

  // Slovenia
  373, // 1. SNL
  375, // Cup

  // Bosnia
  315, // Premijer Liga
  314, // Cup

  // Montenegro
  355, // First League
  723, // Cup

  // Macedonia
  371, // First League
  756, // Cup

  // Albania
  310, // Superliga
  707, // Cup

  // Estonia
  329, // Meistriliiga
  657, // Cup

  // Latvia
  365, // Virsliga
  658, // Cup

  // Lithuania
  362, // A Lyga
  661, // Cup

  // Belarus
  116, // Premier League
  117, // 1. Division
  486, // Coppa

  // Kazakhstan
  389, // Premier League
  388, // 1. Division
  498, // Cup

  // Uzbekistan
  369, // Super League
  802, // Cup

  // Israel
  383, // Ligat Ha'al
  384, // State Cup

  // Cyprus
  318, // 1. Division
  321, // Cup

  // Georgia
  327, // Erovnuli Liga
  530, // Super Cup

  // Azerbaijan
  419, // Premyer Liqa
  420, // Cup

  // Armenia
  342, // Premier League
  343, // First League
  709, // Cup

  // Malaysia
  278, // Super League
  500, // FA Cup

  // Thailand
  296, // Thai League 1
  298, // FA Cup

  // Vietnam
  340, // V.League 1
  341, // Cup

  // Indonesia
  274, // Liga 1
  718, // Piala Indonesia

  // Singapore
  368, // Premier League
  959, // Cup

  // Philippines
  765, // PFL
  867, // Copa Paulino Alcantara

  // New Zealand
  280, // Premiership
  1127, // Chatham Cup
];
