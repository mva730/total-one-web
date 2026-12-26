import type { Locator, Page } from '@playwright/test';

/**
 * Базовая страница приложения: хранит `page` и общие действия.
 * Все page object'ы наследуются от неё.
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
	}

	/** Текущий путь без базового URL. */
	currentPath(): string {
		return new URL(this.page.url()).pathname;
	}
}
