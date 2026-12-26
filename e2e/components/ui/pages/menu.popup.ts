import type { Locator, Page } from '@playwright/test';
import {
	MENU_CLOSE,
	MENU_DIALOG,
	MENU_EMAIL_INPUT,
	MENU_PD_CONSENT,
	MENU_SEND_CODE,
	MENU_SIGNED_IN,
	MENU_START_TOUR,
} from '../../../common/constants/testids';

/** Пауза после действий внутри попапа: интерфейс успевает отрисоваться. */
const ACTION_DELAY_MS = 500;

/** Попап меню пользователя: вход, настройки, «О приложении» и тур. */
export class MenuPopup {
	readonly page: Page;

	readonly dialog: Locator;
	readonly closeButton: Locator;
	readonly startTourButton: Locator;
	readonly emailInput: Locator;
	readonly pdConsentCheckbox: Locator;
	readonly sendCodeButton: Locator;
	readonly signedInBlock: Locator;

	constructor(page: Page) {
		this.page = page;

		this.dialog = this.page.getByTestId(MENU_DIALOG);
		this.closeButton = this.page.getByTestId(MENU_CLOSE);
		this.startTourButton = this.page.getByTestId(MENU_START_TOUR);
		this.emailInput = this.page.getByTestId(MENU_EMAIL_INPUT);
		this.pdConsentCheckbox = this.page.getByTestId(MENU_PD_CONSENT);
		this.sendCodeButton = this.page.getByTestId(MENU_SEND_CODE);
		this.signedInBlock = this.page.getByTestId(MENU_SIGNED_IN);
	}

	/** Ждёт открытия попапа. */
	async waitForOpen(): Promise<void> {
		await this.dialog.waitFor({ state: 'visible' });
	}

	/**
	 * Входит тестовым логином: сервер открывает сессию без кода, и для такой
	 * сессии не применяется ограничение частоты запросов.
	 */
	async login(login: string): Promise<void> {
		await this.emailInput.fill(login);
		await this.pdConsentCheckbox.check();
		await this.sendCodeButton.click();
		await this.signedInBlock.waitFor({ state: 'visible' });
		await this.page.waitForTimeout(ACTION_DELAY_MS);
	}
}
