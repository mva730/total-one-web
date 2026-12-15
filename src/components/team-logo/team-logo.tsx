import { useEffect, useRef, useState } from 'react';
import styles from './team-logo.module.css';

/** Сколько ждём картинку, прежде чем показать букву. */
const LOGO_LOAD_TIMEOUT_MS = 6000;

interface TeamLogoProps {
  name: string;
  logo?: string;
  /** When false, logos are not shown and the letter fallback is used. */
  showImage?: boolean;
  size?: number;
}

/**
 * Team/league logo with graceful fallback to the first letter.
 *
 * Загрузка логотипа не должна висеть бесконечно: если картинка не ответила за
 * LOGO_LOAD_TIMEOUT_MS, <img> размонтируется (вместе с запросом) и показывается
 * буква. Ошибку сети ловит onError — как и раньше.
 */
export const TeamLogo = ({
  name,
  logo,
  showImage = true,
  size = 24,
}: TeamLogoProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const loadedUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!logo) return;

    const timer = window.setTimeout(() => {
      if (loadedUrlRef.current !== logo) setFailedUrl(logo);
    }, LOGO_LOAD_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [logo]);

  const broken = !logo || failedUrl === logo;
  const letter = (name?.[0] || 'T').toUpperCase();

  return (
    <span
      className={`${styles.box} ${showImage && !broken ? styles.boxImage : ''}`}
      style={{ width: size, height: size, fontSize: Math.round(size / 2) }}
      aria-hidden="true"
    >
      {showImage && !broken ? (
        <img
          className={styles.img}
          src={logo}
          alt=""
          decoding="async"
          onLoad={() => {
            loadedUrlRef.current = logo ?? null;
          }}
          onError={() => setFailedUrl(logo ?? null)}
        />
      ) : (
        letter
      )}
    </span>
  );
};
