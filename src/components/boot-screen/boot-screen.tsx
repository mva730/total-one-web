import { useBootState } from '../../hooks/use-boot-state';
import { useI18n } from '../../i18n';
import { AccountButton } from '../account-button/account-button';
import { BootStateView } from '../boot-state/boot-state';
import { LoadingState } from '../states/states';
import styles from './boot-screen.module.css';

/**
 * Стартовый экран приложения (и прямой ссылки): кнопка меню аккаунта,
 * а по центру — спиннер, ожидание подключения или ошибка с «Повторить».
 * Никаких дат, фильтров и списка, пока старт не готов.
 */
export const BootScreen = ({ loading = false }: { loading?: boolean }) => {
  const { t } = useI18n();
  const { phase } = useBootState();

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <AccountButton />
      </div>

      <div className={styles.content}>
        {loading || phase === 'loading' ? (
          <LoadingState label={t('common.processingData')} />
        ) : (
          <BootStateView />
        )}
      </div>
    </div>
  );
};
