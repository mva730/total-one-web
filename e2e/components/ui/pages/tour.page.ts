import type { Locator, Page } from '@playwright/test';
import {
	TOUR_BACK,
	TOUR_BADGE,
	TOUR_CARD,
	TOUR_EXIT,
	TOUR_NEXT,
	TOUR_RING,
	TOUR_TEXT,
	TOUR_TITLE,
} from '../../../common/constants/testids';
import { BasePage } from './base.page';

/** Карточка онбординга: текст шага, счётчик, кнопки и рамки подсветки. */
export class TourPage extends BasePage {
	readonly card: Locator;
	readonly badge: Locator;
	readonly title: Locator;
	readonly text: Locator;
	readonly rings: Locator;
	readonly exitButton: Locator;
	readonly backButton: Locator;
	readonly nextButton: Locator;

	constructor(page: Page) {
		super(page);

		this.card = this.page.getByTestId(TOUR_CARD);
		this.badge = this.page.getByTestId(TOUR_BADGE);
		this.title = this.page.getByTestId(TOUR_TITLE);
		this.text = this.page.getByTestId(TOUR_TEXT);
		this.rings = this.page.getByTestId(TOUR_RING);
		this.exitButton = this.page.getByTestId(TOUR_EXIT);
		this.backButton = this.page.getByTestId(TOUR_BACK);
		this.nextButton = this.page.getByTestId(TOUR_NEXT);
	}

	/** Ждёт появления карточки шага. */
	async waitForCard(): Promise<void> {
		await this.card.waitFor({ state: 'visible' });
	}

	/** Ждёт, что карточки на экране нет (тур закрыт). */
	async waitForHidden(): Promise<void> {
		await this.card.waitFor({ state: 'hidden' });
	}

	/** Нажимает «Далее» (на последнем шаге кнопка называется «Готово»). */
	async next(): Promise<void> {
		await this.clickAction(this.nextButton);
	}

	/** Возвращается на предыдущий шаг. */
	async back(): Promise<void> {
		await this.clickAction(this.backButton);
	}

	/** Выходит из онбординга. */
	async exit(): Promise<void> {
		await this.clickAction(this.exitButton);
	}

	/** Ждёт, что карточка показывает указанный номер шага. */
	async waitForStep(number: number): Promise<void> {
		await this.badge
			.filter({ hasText: `Шаг ${number} из` })
			.waitFor({ state: 'visible' });
	}

	/** Номер шага из счётчика («Шаг 3 из 7» → 3). */
	async stepNumber(): Promise<number> {
		const badge = (await this.badge.textContent()) ?? '';
		const match = badge.match(/\d+/);

		return match ? Number(match[0]) : 0;
	}

	/** Геометрия карточки — для проверок раскладки. */
	async cardBox() {
		return this.card.boundingBox();
	}
}
