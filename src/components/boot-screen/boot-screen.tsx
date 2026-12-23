import { useBootState } from '../../hooks/use-boot-state';
import { useI18n } from '../../i18n';
import { BootStateView } from '../boot-state/boot-state';
import { BootLoadingState } from '../states/states';
import styles from './boot-screen.module.css';

/**
 * Стартовый экран приложения (и прямой ссылки): картинка пустого списка и под
 * ней спиннер, ожидание подключения или ошибка с «Повторить». Меню аккаунта
 * здесь не нужно ни в одном состоянии. Никаких дат, фильтров и списка, пока
 * старт не готов.
 */
export const BootScreen = ({ loading = false }: { loading?: boolean }) => {
  const { t } = useI18n();
  const { phase } = useBootState();

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        {loading || phase === 'loading' ? (
          <BootLoadingState label={t('common.processingData')} />
        ) : (
          <BootStateView />
        )}
      </div>
    </div>
  );
};
