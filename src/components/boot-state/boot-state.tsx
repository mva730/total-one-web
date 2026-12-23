import { useMatchesContext } from '../../contexts/matches-context';
import { useI18n } from '../../i18n';
import { useBootState } from '../../hooks/use-boot-state';
import { EmptyState } from '../states/states';

/**
 * Единый экран стартовых состояний: ожидание сети и ошибка с повтором.
 * Используется и списком матчей, и экраном матча по прямой ссылке.
 * Для `loading`/`ready` не рендерит ничего — там свой лоадер/контент.
 */
export const BootStateView = () => {
  const { t } = useI18n();
  const { reloadMatchesOnAppStart } = useMatchesContext();
  const { phase, error } = useBootState();

  if (phase === 'waiting') {
    return (
      <EmptyState
        message={t('matches.waitingInternet')}
        buttonText={t('common.tryAgain')}
        onAction={() => void reloadMatchesOnAppStart()}
      />
    );
  }

  if (phase === 'error') {
    return (
      <EmptyState
        message={t('matches.checkInternet')}
        reason={error?.reason}
        buttonText={t('common.tryAgain')}
        onAction={() => void reloadMatchesOnAppStart()}
      />
    );
  }

  return null;
};
