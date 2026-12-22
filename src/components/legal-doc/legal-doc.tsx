import { useEffect } from 'react';
import { useI18n } from '../../i18n';
import { useLegalDoc } from '../../stores/legal-doc';
import styles from './legal-doc.module.css';

/** Признак режима «внутри приложения»: страница прячет свою кнопку «назад». */
const embedHref = (href: string): string =>
  `${href}${href.includes('?') ? '&' : '?'}embed=1`;

/**
 * Документ поверх приложения в iframe.
 *
 * Приложение остаётся смонтированным, поэтому нет перезагрузки и заставки.
 * Открытие кладёт запись в history, «назад» закрывает оверлей, а не уводит
 * со страницы.
 */
export const LegalDoc = () => {
  const href = useLegalDoc(s => s.href);
  const close = useLegalDoc(s => s.close);
  const { t } = useI18n();

  useEffect(() => {
    if (!href) return;

    window.history.pushState({ legalDoc: true }, '');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handlePopState = () => close();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') window.history.back();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [href, close]);

  if (!href) return null;

  // Закрываем через history.back(): так запись из истории не остаётся висеть.
  const handleClose = () => window.history.back();

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.bar}>
        <button
          type="button"
          className={styles.close}
          onClick={handleClose}
          aria-label={t('common.close')}
        >
          ✕
        </button>
      </div>
      <iframe
        className={styles.frame}
        src={embedHref(href)}
        title={t('account.legalTitle')}
      />
    </div>
  );
};
