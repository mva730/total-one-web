/** Минимальное время показа спиннера: короткие загрузки не должны «мигать». */
export const MIN_LOADING_MS = 200;

/**
 * Досыпает до минимального времени показа индикатора. Вызывается между
 * получением ответа и применением данных: контент меняется ровно в тот момент,
 * когда спиннер исчезает, а не раньше и не позже.
 */
export const waitForMinLoading = async (
  startedAt: number,
  minMs: number = MIN_LOADING_MS,
): Promise<void> => {
  const left = minMs - (performance.now() - startedAt);
  if (left <= 0) return;
  await new Promise(resolve => setTimeout(resolve, left));
};
