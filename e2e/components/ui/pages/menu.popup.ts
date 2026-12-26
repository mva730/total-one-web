import type { Locator, Page } from '@playwright/test';
import {
	MENU_CLOSE,
	MENU_DIALOG,
	MENU_START_TOUR,
} from '../../../common/constants/testids';

/** Попап меню пользователя: настройки, поддержка, «О приложении» и тур. */
export class MenuPopup {
	readonly page: Page;

	readonly dialog: Locator;
	readonly closeButton: Locator;
	readonly startTourButton: Locator;

	constructor(page: Page) {
		this.page = page;

		this.dialog = this.page.getByTestId(MENU_DIALOG);
		this.closeButton = this.page.getByTestId(MENU_CLOSE);
		this.startTourButton = this.page.getByTestId(MENU_START_TOUR);
	}

	/** Ждёт открытия попапа. */
	async waitForOpen(): Promise<void> {
		await this.dialog.waitFor({ state: 'visible' });
	}

	/** Закрывает попап крестиком. */
	async close(): Promise<void> {
		await this.closeButton.click();
	}
}
