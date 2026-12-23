import { useI18n } from '../../i18n';
import styles from './confirm-popup.module.css';

interface ConfirmPopupProps {
  message: string;
  confirmText?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Модальное подтверждение с двумя кнопками (аналог RN Alert с Отмена/ОК). */
export const ConfirmPopup = ({
  message,
  confirmText,
  onConfirm,
  onCancel,
}: ConfirmPopupProps) => {
  const { t } = useI18n();

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={message}
      onClick={onCancel}
    >
      <div className={styles.dialog} onClick={e => e.stopPropagation()}>
        <p className={styles.message}>{message}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={styles.confirm}
            onClick={onConfirm}
            autoFocus
          >
            {confirmText ?? t('common.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};
