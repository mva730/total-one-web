import type { Locator, Page } from '@playwright/test';
import {
	MATCH_STATS,
	MATCH_STATS_TOGGLE,
	MATCH_TAB,
	MATCH_TABS,
} from '../../../common/constants/testids';
import { BasePage } from './base.page';

/** Экран матча: вкладки анализа и таблица показателей. */
export class MatchPage extends BasePage {
	readonly tabs: Locator;
	readonly tabItems: Locator;
	readonly statsBlock: Locator;
	readonly statsToggle: Locator;

	constructor(page: Page) {
		super(page);

		this.tabs = this.page.getByTestId(MATCH_TABS);
		this.tabItems = this.page.getByTestId(MATCH_TAB);
		this.statsBlock = this.page.getByTestId(MATCH_STATS);
		this.statsToggle = this.page.getByTestId(MATCH_STATS_TOGGLE);
	}

	/** Ждёт загрузку экрана матча (вкладки анализа). */
	async waitForLoaded(): Promise<void> {
		await this.tabs.waitFor({ state: 'visible' });
	}
}
