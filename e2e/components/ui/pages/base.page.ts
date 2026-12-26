import type { Locator, Page } from '@playwright/test';

/** Пауза после каждого действия: интерфейс успевает отрисовать новое состояние. */
const ACTION_DELAY_MS = 500;

/**
 * Базовая страница приложения: хранит `page`, общие действия и единую паузу
 * после действий (вместо повторов и ручных ожиданий в тестах).
 */
export class BasePage {
	readonly page: Page;

	protected readonly root: Locator;

	constructor(page: Page) {
		this.page = page;
		this.root = page.locator('.app-shell');
	}

	/** Открывает путь приложения относительно базового URL. */
	async open(path = '/'): Promise<void> {
		await this.page.goto(path);
		await this.afterAction();
	}

	/** Текущий путь без базового URL. */
	currentPath(): string {
		return new URL(this.page.url()).pathname;
	}

	/** Пауза после действия: одно место, где задан общий темп тестов. */
	protected async afterAction(): Promise<void> {
		await this.page.waitForTimeout(ACTION_DELAY_MS);
	}

	/** Клик с паузой после него. */
	protected async clickAction(locator: Locator): Promise<void> {
		await locator.click();
		await this.afterAction();
	}

	/** Ввод текста с паузой после него. */
	protected async fillAction(locator: Locator, value: string): Promise<void> {
		await locator.fill(value);
		await this.afterAction();
	}
}
