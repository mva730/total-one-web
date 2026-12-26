import { useState } from 'react';
import { useI18n } from '../../i18n';
import { usePremium } from '../../stores/premium';
import { useTourStore } from '../../stores/tour';
import { AccountPopup } from '../account-popup/account-popup';
import styles from './account-button.module.css';

/** Иконка меню (аккаунт, настройки, поддержка) в шапке. */
export const AccountButton = () => {
  const { t } = useI18n();
  const isPremium = usePremium(s => s.isPremium);
  // На время онбординга меню не открываем: оно перекроет подпись шага.
  const tourRunning = useTourStore(s => s.status === 'running');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`${styles.accountButton} ${
          isPremium ? styles.accountButtonPremium : ''
        }`}
        data-tour="account-button"
        onClick={() => setIsOpen(true)}
        disabled={tourRunning}
        aria-label={t('account.menuTitle')}
        aria-haspopup="dialog"
      >
        <svg
          className={styles.accountIcon}
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden
        >
          <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.28 0-7.75 2.14-7.75 5.25 0 .41.34.75.75.75h14c.41 0 .75-.34.75-.75C19.75 16.14 16.28 14 12 14Z" />
        </svg>
      </button>

      {isOpen && <AccountPopup onClose={() => setIsOpen(false)} />}
    </>
  );
};
