import { useI18n } from '../../i18n';
import { LoadingState } from '../states/states';
import styles from './match-loading-screen.module.css';

/**
 * Экран ожидания матча до появления данных: только карточка «Обработка
 * данных…» на фоне страницы. Без шапки и кнопок — чтобы при загрузке не
 * мелькали лишние элементы.
 */
export const MatchLoadingScreen = () => {
  const { t } = useI18n();

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <LoadingState label={t('common.processingData')} />
      </div>
    </div>
  );
};
