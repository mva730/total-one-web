import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './toast.module.css';
import { toastBus, type ToastPayload } from './toast-bus';

const DEFAULT_DURATION = 2500;

/** Listens to toastBus and renders a 2-line bottom banner inside .app-shell. */
export const ToastHost = () => {
  const [toast, setToast] = useState<
    (ToastPayload & { id: number }) | null
  >(null);
  const [host] = useState(
    () => document.querySelector('.app-shell') ?? document.body,
  );

  useEffect(
    () =>
      toastBus.subscribe(payload => {
        setToast({ id: Date.now(), ...payload });
      }),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), DEFAULT_DURATION);
    return () => window.clearTimeout(id);
  }, [toast]);

  if (!toast) return null;

  return createPortal(
    <div
      key={toast.id}
      className={styles.toast}
      role="status"
      aria-live="polite"
    >
      <div className={styles.title}>{toast.title}</div>
      <div className={styles.detail}>{toast.detail}</div>
    </div>,
    host,
  );
};
