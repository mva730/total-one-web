import { useState } from 'react';
import styles from './team-logo.module.css';

interface TeamLogoProps {
  name: string;
  logo?: string;
  /** When false, logos are not shown and the letter fallback is used. */
  showImage?: boolean;
  size?: number;
}

/** Team/league logo with graceful fallback to the first letter. */
export const TeamLogo = ({
  name,
  logo,
  showImage = true,
  size = 24,
}: TeamLogoProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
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
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(logo ?? null)}
        />
      ) : (
        letter
      )}
    </span>
  );
};
