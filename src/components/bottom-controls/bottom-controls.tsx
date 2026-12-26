import { useMemo } from 'react';
import accuracyActive from '../../assets/icons/active/accuracy-active.png';
import favouritesActive from '../../assets/icons/active/favourites-active.png';
import liveActive from '../../assets/icons/active/live-active.png';
import scheduleActive from '../../assets/icons/active/schedule-active.png';
import accuracyDark from '../../assets/icons/inactive-dark/accuracy.png';
import collapseDark from '../../assets/icons/inactive-dark/collapse.png';
import expandDark from '../../assets/icons/inactive-dark/expand.png';
import favouritesDark from '../../assets/icons/inactive-dark/favourites.png';
import liveDark from '../../assets/icons/inactive-dark/live.png';
import scheduleDark from '../../assets/icons/inactive-dark/schedule.png';
import accuracyLight from '../../assets/icons/inactive-light/accuracy.png';
import collapseLight from '../../assets/icons/inactive-light/collapse.png';
import expandLight from '../../assets/icons/inactive-light/expand.png';
import favouritesLight from '../../assets/icons/inactive-light/favourites.png';
import liveLight from '../../assets/icons/inactive-light/live.png';
import scheduleLight from '../../assets/icons/inactive-light/schedule.png';
import { useI18n } from '../../i18n';
import { useSettingsStore } from '../../stores/settings-store';
import styles from './bottom-controls.module.css';
import type {
  BottomButtonConfig as ButtonConfig,
  BottomControlsProps,
} from './bottom-controls.types';

export type { BottomControlsProps } from './bottom-controls.types';

export const BottomControls = ({
  showLiveOnly = false,
  showFavourites = false,
  showAccuracy = false,
  showSchedule = false,
  isAllExpanded,
  onToggleAllExpanded,
  onShowLive,
  onShowFavourites,
  onShowAllMatches,
  onShowAccuracy,
  error = false,
  tourActive = false,
}: BottomControlsProps) => {
  const { t } = useI18n();
  const theme = useSettingsStore(s => s.theme);
  const dark = theme === 'dark';

  const buttons = useMemo((): ButtonConfig[] => {
    const list: ButtonConfig[] = [
      {
        type: 'accuracy',
        label: t('bottomNav.accuracy'),
        icon: showAccuracy ? accuracyActive : dark ? accuracyDark : accuracyLight,
        active: showAccuracy,
        onClick: onShowAccuracy,
      },
      {
        type: 'live',
        label: t('bottomNav.live'),
        icon: showLiveOnly ? liveActive : dark ? liveDark : liveLight,
        active: showLiveOnly,
        onClick: onShowLive,
      },
      {
        type: 'schedule',
        label: t('bottomNav.schedule'),
        icon: showSchedule
          ? scheduleActive
          : dark
            ? scheduleDark
            : scheduleLight,
        active: showSchedule,
        onClick: onShowAllMatches,
      },
      {
        type: 'favourites',
        label: t('bottomNav.myGames'),
        icon: showFavourites
          ? favouritesActive
          : dark
            ? favouritesDark
            : favouritesLight,
        active: showFavourites,
        onClick: onShowFavourites,
      },
      {
        type: 'expand',
        label: isAllExpanded ? t('bottomNav.collapse') : t('bottomNav.expand'),
        icon: isAllExpanded
          ? dark
            ? collapseDark
            : collapseLight
          : dark
            ? expandDark
            : expandLight,
        active: false,
        onClick: onToggleAllExpanded,
      },
    ];
    return list;
  }, [
    dark,
    showAccuracy,
    showLiveOnly,
    showSchedule,
    showFavourites,
    isAllExpanded,
    onShowAccuracy,
    onShowLive,
    onShowAllMatches,
    onShowFavourites,
    onToggleAllExpanded,
    t,
  ]);

  return (
    <nav className={styles.bar} aria-label={t('bottomNav.aria')}>
      {buttons.map(({ type, label, icon, active, onClick }) => (
        <button
          key={type}
          type="button"
          className={`${styles.button} ${active ? styles.active : ''}`}
          // На время онбординга навигация заблокирована: активный режим
          // (мы уже здесь) остаётся доступным, остальные кнопки — нет.
          disabled={error || (tourActive && (type === 'expand' || !active))}
          aria-current={active ? 'page' : undefined}
          onClick={onClick}
        >
          <img className={styles.icon} src={icon} alt="" loading="lazy" />
          <span className={styles.label}>{label}</span>
        </button>
      ))}
    </nav>
  );
};
