import type { Locator, Page } from '@playwright/test';
import {
	BOTTOM_NAV,
	BOTTOM_NAV_ACCURACY,
	BOTTOM_NAV_EXPAND,
	BOTTOM_NAV_FAVOURITES,
	BOTTOM_NAV_LIVE,
	BOTTOM_NAV_SCHEDULE,
	DATE_ITEM,
	DATE_STRIP,
	FILTERS_PANEL,
	FILTERS_TOGGLE,
	HEADER_COUNT,
	LEAGUE_HEADER,
	MATCH_ROW,
	MENU_BUTTON,
	PROB_CELL,
} from '../../../common/constants/testids';
import { BasePage } from './base.page';

/** Главный экран: список матчей, фильтры, полоса дат и нижнее меню. */
export class MatchesPage extends BasePage {
	readonly nav: Locator;
	readonly navAccuracy: Locator;
	readonly navLive: Locator;
	readonly navSchedule: Locator;
	readonly navFavourites: Locator;
	readonly navExpand: Locator;

	readonly dateStrip: Locator;
	readonly dateItems: Locator;

	readonly filtersPanel: Locator;
	readonly filtersToggle: Locator;

	readonly leagueHeaders: Locator;
	readonly matchRows: Locator;
	readonly probCells: Locator;
	readonly menuButton: Locator;
	readonly matchCount: Locator;

	constructor(page: Page) {
		super(page);

		this.nav = this.page.getByTestId(BOTTOM_NAV);
		this.navAccuracy = this.page.getByTestId(BOTTOM_NAV_ACCURACY);
		this.navLive = this.page.getByTestId(BOTTOM_NAV_LIVE);
		this.navSchedule = this.page.getByTestId(BOTTOM_NAV_SCHEDULE);
		this.navFavourites = this.page.getByTestId(BOTTOM_NAV_FAVOURITES);
		this.navExpand = this.page.getByTestId(BOTTOM_NAV_EXPAND);

		this.dateStrip = this.page.getByTestId(DATE_STRIP);
		this.dateItems = this.dateStrip.getByTestId(DATE_ITEM);

		this.filtersPanel = this.page.getByTestId(FILTERS_PANEL);
		this.filtersToggle = this.page.getByTestId(FILTERS_TOGGLE);

		this.leagueHeaders = this.page.getByTestId(LEAGUE_HEADER);
		this.matchRows = this.page.getByTestId(MATCH_ROW);
		this.probCells = this.page.getByTestId(PROB_CELL);
		this.menuButton = this.page.getByTestId(MENU_BUTTON);
		this.matchCount = this.page.getByTestId(HEADER_COUNT);
	}

	/** Ждёт загрузку списка: лиги приходят свёрнутыми, строк ещё нет. */
	async waitForMatches(): Promise<void> {
		await this.leagueHeaders.first().waitFor({ state: 'visible' });
	}

	/** Раскрывает все лиги, чтобы в списке появились строки матчей. */
	async expandLeagues(): Promise<void> {
		await this.clickAction(this.navExpand);
		await this.matchRows.first().waitFor({ state: 'visible' });
	}

	/** Раскрывает или сворачивает панель фильтров. */
	async toggleFilters(): Promise<void> {
		await this.clickAction(this.filtersToggle);
	}

	/** Геометрия строк матчей, которые сейчас отрисованы. */
	async rowBoxes(): Promise<Array<{ y: number; height: number }>> {
		const count = await this.matchRows.count();
		const boxes: Array<{ y: number; height: number }> = [];

		for (let index = 0; index < count; index += 1) {
			const box = await this.matchRows.nth(index).boundingBox();

			if (box) {
				boxes.push({ y: box.y, height: box.height });
			}
		}

		return boxes;
	}

	/**
	 * Раскладка списка вокруг карточки подсказки: где заканчивается карточка
	 * и где начинается третий видимый матч.
	 */
	async layoutAroundCard(card: { y: number; height: number }): Promise<{
		cardBottom: number;
		thirdRowY: number | null;
		thirdRowCenterY: number | null;
	}> {
		const boxes = (await this.rowBoxes()).filter(
			(box) => box.y + box.height > 0,
		);
		const thirdRow = boxes[2];

		return {
			cardBottom: Math.round(card.y + card.height),
			thirdRowY: thirdRow ? Math.round(thirdRow.y) : null,
			thirdRowCenterY: thirdRow
				? Math.round(thirdRow.y + thirdRow.height / 2)
				: null,
		};
	}

	/** Открывает матч по порядковому номеру строки в списке. */
	async openMatch(index = 0): Promise<void> {
		await this.clickAction(this.matchRows.nth(index));
	}
}
