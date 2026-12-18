import { useBootState } from '../../hooks/use-boot-state';
import { useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/settings-store';
import { BootStateView } from '../boot-state/boot-state';
import { SettingsButton } from '../settings-button/settings-button';
import { SettingsPopup } from '../settings-popup/settings-popup';
import { LoadingState } from '../states/states';
import styles from './boot-screen.module.css';

/**
 * Стартовый экран приложения (и прямой ссылки): только кнопка настроек,
 * а по центру — спиннер, ожидание подключения или ошибка с «Повторить».
 * Никаких дат, фильтров и списка, пока старт не готов.
 */
export const BootScreen = ({ loading = false }: { loading?: boolean }) => {
  const { t } = useI18n();
  const { phase } = useBootState();
  const isSettingsOpen = useSettingsStore(s => s.isSettingsOpen);
  const closeSettings = useSettingsStore(s => s.closeSettings);

  return (
    <div className={styles.page}>
      <div className={styles.settings}>
        <SettingsButton />
      </div>

      <div className={styles.content}>
        {loading || phase === 'loading' ? (
          <LoadingState label={t('common.processingData')} />
        ) : (
          <BootStateView />
        )}
      </div>

      {isSettingsOpen && <SettingsPopup onClose={closeSettings} />}
    </div>
  );
};
