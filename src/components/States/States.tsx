import styles from './States.module.css';

export const LoadingState = ({ label = 'Loading…' }: { label?: string }) => (
  <div className={styles.overlay} role="status" aria-live="polite">
    <span className={styles.spinner} aria-hidden="true" />
    <span className={styles.visuallyHidden}>{label}</span>
  </div>
);

export interface EmptyStateProps {
  message: string;
  buttonText?: string;
  onAction?: () => void;
}

export const EmptyState = ({ message, buttonText, onAction }: EmptyStateProps) => (
  <div className={styles.empty}>
    <p className={styles.message}>{message}</p>
    {onAction && buttonText && (
      <button type="button" className={styles.action} onClick={onAction}>
        {buttonText}
      </button>
    )}
  </div>
);
