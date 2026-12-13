export interface EmptyStateProps {
  message: string;
  /** Technical detail shown under the friendly message. */
  reason?: string;
  buttonText?: string;
  onAction?: () => void;
}
