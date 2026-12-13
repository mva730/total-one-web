import styles from './disclaimer-popup.module.css';

export const DisclaimerPopup = ({ onClose }: { onClose: () => void }) => (
  <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="disclaimer-title">
    <div className={styles.dialog}>
      <h2 id="disclaimer-title" className={styles.title}>
        Important Disclaimer
      </h2>
      <div className={styles.content}>
        <p>
          <strong>Please be aware:</strong>
        </p>
        <ul>
          <li>
            This app is not affiliated with, endorsed by, or connected to any
            sports league, team, or organization. All team names, league names,
            any logos and any trademarks are the property of their respective
            owners and are used here for informational and identification
            purposes only.
          </li>
          <li>
            This app provides statistical football data for informational and
            analytical purposes only.
          </li>
          <li>
            This app does not facilitate, promote, or encourage real or
            simulated gambling, betting, or wagering of any kind.
          </li>
        </ul>
      </div>
      <button type="button" className={styles.button} onClick={onClose}>
        Understand and Agree
      </button>
    </div>
  </div>
);
