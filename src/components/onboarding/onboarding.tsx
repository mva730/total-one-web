import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import step1 from '../../assets/onboarding/step-1.jpg';
import step2 from '../../assets/onboarding/step-2.jpg';
import step3 from '../../assets/onboarding/step-3.jpg';
import step4 from '../../assets/onboarding/step-4.jpg';
import step5 from '../../assets/onboarding/step-5.jpg';
import step6 from '../../assets/onboarding/step-6.jpg';
import step7 from '../../assets/onboarding/step-7.jpg';
import { useI18n, type MessagePath } from '../../i18n';
import { useOnboardingStore } from '../../stores/onboarding';
import styles from './onboarding.module.css';

/** Структура шага одинаковая для всех экранов: заголовок, описание, картинка. */
type SlideSpec = {
  image: string;
  title: MessagePath;
  /** Абзацы между заголовком и списком. */
  paragraphs: MessagePath[];
  /** Пункты списка. */
  items: MessagePath[];
  /** Абзац после списка. */
  outro?: MessagePath;
};

const SLIDES: SlideSpec[] = [
  {
    image: step1,
    title: 'onboarding.step1Title',
    paragraphs: ['onboarding.step1Text'],
    items: [
      'onboarding.step1Item1',
      'onboarding.step1Item2',
      'onboarding.step1Item3',
    ],
  },
  {
    image: step2,
    title: 'onboarding.step2Title',
    paragraphs: ['onboarding.step2Text1', 'onboarding.step2Text2'],
    items: [],
  },
  {
    image: step3,
    title: 'onboarding.step3Title',
    paragraphs: ['onboarding.step3Text'],
    items: [
      'onboarding.step3Item1',
      'onboarding.step3Item2',
      'onboarding.step3Item3',
      'onboarding.step3Item4',
      'onboarding.step3Item5',
    ],
    outro: 'onboarding.step3Outro',
  },
  {
    image: step4,
    title: 'onboarding.step4Title',
    paragraphs: ['onboarding.step4Text'],
    items: [
      'onboarding.step4Item1',
      'onboarding.step4Item2',
      'onboarding.step4Item3',
      'onboarding.step4Item4',
    ],
  },
  {
    image: step5,
    title: 'onboarding.step5Title',
    paragraphs: ['onboarding.step5Text1', 'onboarding.step5Text2'],
    items: [],
  },
  {
    image: step6,
    title: 'onboarding.step6Title',
    paragraphs: ['onboarding.step6Text'],
    items: [
      'onboarding.step6Item1',
      'onboarding.step6Item2',
      'onboarding.step6Item3',
    ],
  },
  {
    image: step7,
    title: 'onboarding.step7Title',
    paragraphs: [],
    items: [
      'onboarding.step7Item1',
      'onboarding.step7Item2',
      'onboarding.step7Item3',
    ],
  },
];

/** Порог свайпа: короче — считаем обычным тапом по половине экрана. */
const SWIPE_THRESHOLD = 40;

const Onboarding = () => {
  const { t } = useI18n();
  const close = useOnboardingStore(s => s.close);

  const [index, setIndex] = useState(0);
  const frameRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const slides = useMemo(
    () =>
      SLIDES.map(slide => ({
        image: slide.image,
        title: t(slide.title),
        paragraphs: slide.paragraphs.map(path => t(path)),
        items: slide.items.map(path => t(path)),
        outro: slide.outro ? t(slide.outro) : null,
      })),
    [t],
  );

  const total = slides.length;
  const isLast = index === total - 1;

  const goTo = useCallback(
    (next: number) => {
      setIndex(Math.min(Math.max(next, 0), total - 1));
    },
    [total],
  );

  const goNext = useCallback(() => {
    if (isLast) {
      close();
      return;
    }
    setIndex(previous => Math.min(previous + 1, total - 1));
  }, [close, isLast, total]);

  const goPrev = useCallback(() => {
    setIndex(previous => Math.max(previous - 1, 0));
  }, []);

  // Слой модальный: фокус сразу в него, клавиши работают без наведения.
  useEffect(() => {
    frameRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [close, goNext, goPrev]);

  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null) return;

    const delta = (event.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(delta) < SWIPE_THRESHOLD) return;

    if (delta < 0) goNext();
    else goPrev();
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-label={t('onboarding.aria')}
    >
      <div
        ref={frameRef}
        className={styles.frame}
        tabIndex={-1}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className={styles.viewport}>
          <div
            className={styles.track}
            style={{ transform: `translateX(-${index * 100}%)` }}
          >
            {slides.map((slide, slideIndex) => (
              <section
                key={slide.image}
                className={`${styles.slide} ${
                  slideIndex === index ? styles.slideActive : ''
                }`}
                aria-hidden={slideIndex !== index}
              >
                <div className={styles.card}>
                  <h2 className={styles.title}>{slide.title}</h2>

                  {slide.paragraphs.map(paragraph => (
                    <p key={paragraph} className={styles.text}>
                      {paragraph}
                    </p>
                  ))}

                  {slide.items.length > 0 && (
                    <ul className={styles.list}>
                      {slide.items.map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}

                  {slide.outro && (
                    <p className={styles.text}>{slide.outro}</p>
                  )}

                  <div className={styles.figure}>
                    <img
                      className={styles.image}
                      src={slide.image}
                      alt=""
                      draggable={false}
                    />
                  </div>
                </div>
              </section>
            ))}
          </div>
        </div>

        <div className={styles.dots}>
          {slides.map((slide, dotIndex) => (
            <button
              key={slide.image}
              type="button"
              className={styles.dot}
              aria-label={t('onboarding.dotAria', {
                n: dotIndex + 1,
                total,
              })}
              aria-current={dotIndex === index}
              onClick={() => goTo(dotIndex)}
            >
              <span
                className={
                  dotIndex === index ? styles.dotMarkActive : styles.dotMark
                }
              />
            </button>
          ))}
        </div>

        <button type="button" className={styles.skip} onClick={close}>
          {t('onboarding.skip')}
        </button>

        {/* Левая половина — назад, правая — вперёд. Прозрачные зоны лежат под
         *  «Пропустить» и точками, поэтому они остаются кликабельными. */}
        <button
          type="button"
          className={`${styles.zone} ${styles.zonePrev}`}
          onClick={goPrev}
          aria-label={t('common.back')}
          tabIndex={-1}
        />
        <button
          type="button"
          className={`${styles.zone} ${styles.zoneNext}`}
          onClick={goNext}
          aria-label={isLast ? t('onboarding.finish') : t('onboarding.next')}
          tabIndex={-1}
        />
      </div>
    </div>
  );
};

/** Хост слоя: рендерит онбординг только когда он открыт.
 *
 *  Сейчас слой не подключён к приложению: показ на старте и пункт меню убраны,
 *  его заменит интерактивный тур по реальному экрану. Компонент и тексты
 *  оставлены в репозитории как «полное описание возможностей» на будущее. */
export const OnboardingHost = () => {
  const isOpen = useOnboardingStore(s => s.isOpen);
  return isOpen ? <Onboarding /> : null;
};
