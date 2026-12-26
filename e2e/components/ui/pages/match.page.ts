import type { Locator, Page } from '@playwright/test';
import { MATCH_TABS } from '../../../common/constants/testids';
import { BasePage } from './base.page';

/** Экран матча: вкладки анализа и таблица показателей. */
export class MatchPage extends BasePage {
	readonly tabs: Locator;

	constructor(page: Page) {
		super(page);

		this.tabs = this.page.getByTestId(MATCH_TABS);
	}

	/** Ждёт загрузку экрана матча (вкладки анализа). */
	async waitForLoaded(): Promise<void> {
		await this.tabs.waitFor({ state: 'visible' });
	}
}
