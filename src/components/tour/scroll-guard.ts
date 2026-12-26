/**
 * Программная прокрутка под карточкой онбординга не должна считаться
 * пользовательской: иначе тур спрячет подпись, которую сам же и подвинул.
 */
let guardedUntil = 0;

export const guardScroll = (ms = 500): void => {
  guardedUntil = performance.now() + ms;
};

export const isScrollGuarded = (): boolean =>
  performance.now() < guardedUntil;
