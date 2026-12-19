/** Минимальное время показа спиннера: короткие загрузки не должны «мигать». */
export const MIN_LOADING_MS = 200;

/**
 * Ждёт, пока браузер отрисует кадр с уже применённым DOM.
 *
 * Нужно перед сменой маршрута: снимок экрана для жеста «назад» (свайп)
 * берётся из последнего отрисованного кадра, поэтому индикатор, снятый в том
 * же кадре, что и переход, попадёт на снимок. Ждём три кадра: к этому моменту
 * без индикатора отрисованы уже два, и запас перекрывает разницу в том, какой
 * именно кадр браузер запомнит.
 *
 * Предохранитель: в фоновой вкладке requestAnimationFrame не вызывается,
 * поэтому переход не должен ждать его бесконечно.
 */
export const waitForNextPaint = (timeoutMs = 120): Promise<void> =>
  new Promise(resolve => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };

    requestAnimationFrame(() =>
      requestAnimationFrame(() => requestAnimationFrame(finish)),
    );
    setTimeout(finish, timeoutMs);
  });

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
