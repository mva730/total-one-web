import emptyGoals from '../../assets/icons/active/empty.png';
import styles from './States.module.css';

export const LoadingState = ({ label = 'Loading…' }: { label?: string }) => (
  <div className={styles.overlay} role="status" aria-live="polite">
    <span className={styles.spinner} aria-hidden="true" />
    <span className={styles.visuallyHidden}>{label}</span>
  </div>
);

export interface EmptyStateProps {
  message: string;
  /** Technical detail shown under the friendly message. */
  reason?: string;
  buttonText?: string;
  onAction?: () => void;
}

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
