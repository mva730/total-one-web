import { useI18n } from '../../i18n';
import styles from './notice-popup.module.css';

interface NoticePopupProps {
  message: string;
  onClose: () => void;
}

/** Простое модальное уведомление с единственной кнопкой «ОК» (аналог RN Alert). */
export const NoticePopup = ({ message, onClose }: NoticePopupProps) => {
  const { t } = useI18n();

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={message}
      onClick={onClose}
    >
      <div className={styles.dialog} onClick={e => e.stopPropagation()}>
        <p className={styles.message}>{message}</p>
        <button type="button" className={styles.button} onClick={onClose} autoFocus>
          {t('common.ok')}
        </button>
      </div>
    </div>
  );
};
