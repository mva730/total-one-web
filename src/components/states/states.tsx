import emptyGoals from '../../assets/icons/active/empty.png';
import styles from './states.module.css';
import type { EmptyStateProps } from './states.types';

export type { EmptyStateProps } from './states.types';

/**
 * Спиннер поверх контента — как в RN: тёмная карточка по центру со спиннером
 * и подписью «Processing data…». Фон не затемняем, но тапы блокируем.
 */
export const LoadingState = ({
  label = 'Processing data…',
}: {
  label?: string;
}) => (
  <div className={styles.overlay} role="status" aria-live="polite">
    <div className={styles.card}>
      <span className={styles.spinner} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  </div>
);

/**
 * Загрузка на стартовом экране: та же картинка, что у пустого списка, чтобы
 * при переходе к ошибке/ожиданию она не появлялась «морганием».
 */
export const BootLoadingState = ({ label }: { label: string }) => (
  <div className={styles.empty} role="status" aria-live="polite">
    <img
      className={styles.emptyImage}
      src={emptyGoals}
      alt=""
      width={120}
      height={120}
      decoding="async"
    />
    <div className={styles.copy}>
      <span className={styles.bootSpinner} aria-hidden="true" />
      <p className={styles.message}>{label}</p>
    </div>
  </div>
);

export const EmptyState = ({
  message,
  reason,
  buttonText,
  onAction,
}: EmptyStateProps) => (
  <div className={styles.empty}>
    <img
      className={styles.emptyImage}
      src={emptyGoals}
      alt=""
      width={120}
      height={120}
      decoding="async"
    />
    <div className={styles.copy}>
      <p className={styles.message}>{message}</p>
      {reason && <p className={styles.reason}>{reason}</p>}
    </div>
    {onAction && buttonText && (
      <button type="button" className={styles.action} onClick={onAction}>
        {buttonText}
      </button>
    )}
  </div>
);
