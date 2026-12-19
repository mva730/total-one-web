import styles from './crown.module.css';

/** Корона у команды-фаворита (TIER 1/2) в матчах с форой. */
export const Crown = ({ label }: { label?: string }) => (
  <svg
    className={styles.crown}
    viewBox="0 0 16 16"
    width="20"
    height="20"
    role="img"
    aria-label={label}
    aria-hidden={label ? undefined : true}
  >
    <path d="M2 12h12L12.8 5l-3 2.4L8 4 6.2 7.4l-3-2.4L2 12Z" fill="currentColor" />
  </svg>
);
