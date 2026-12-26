import type { Page } from '@playwright/test';
import { DISCLAIMER_VERSION } from '../../../../src/services/unified-cache';
import {
	DISCLAIMER_ACCEPT,
	DISCLAIMER_DIALOG,
} from '../../../common/constants/testids';
import { MatchPage } from '../pages/match.page';
import { MatchesPage } from '../pages/matches.page';
import { MenuPopup } from '../pages/menu.popup';
import { TourPage } from '../pages/tour.page';

/** Флаги первого запуска: без дисклеймера и без автостарта онбординга. */
const FIRST_RUN_FLAGS = {
	'totalone:user_settings_disclaimer': {
		hasSeenDisclaimer: true,
		disclaimerVersion: DISCLAIMER_VERSION,
	},
	'totalone:user_settings_onboarding': { hasSeenOnboarding: true },
};

/** Тестовый логин: сервер открывает сессию без кода и без лимита запросов. */
const TEST_LOGIN = '110';

/**
 * Контекст онбординга: собирает page object'ы и бизнес-шаги сценария тура,
 * чтобы тест не работал с локаторами и не собирал объекты руками.
 */
export class TourContext {
	readonly matches: MatchesPage;
	readonly match: MatchPage;
	readonly menu: MenuPopup;
	readonly tour: TourPage;

	constructor(page: Page) {
		this.matches = new MatchesPage(page);
		this.match = new MatchPage(page);
		this.menu = new MenuPopup(page);
		this.tour = new TourPage(page);
	}

	/**
	 * Открывает приложение в состоянии «пользователь уже видел дисклеймер и
	 * онбординг» и раскрывает лиги. По умолчанию входит тестовым логином ещё
	 * до загрузки, чтобы первый же запрос к API шёл без лимитов.
	 */
	async openApp(options: { login?: boolean } = {}): Promise<void> {
		if (options.login ?? true) {
			await this.loginViaApi();
		}

		await this.matches.page.addInitScript((flags) => {
			for (const [key, value] of Object.entries(flags)) {
				localStorage.setItem(
					key,
					JSON.stringify({ ...value, timestamp: Date.now() }),
				);
			}
		}, FIRST_RUN_FLAGS);

		await this.matches.open('/');

		// Страховка: если флаг дисклеймера не сработал, закрываем его сами.
		const disclaimer = this.matches.page.getByTestId(DISCLAIMER_DIALOG);

		if (await disclaimer.isVisible()) {
			await this.matches.page.getByTestId(DISCLAIMER_ACCEPT).click();
			await disclaimer.waitFor({ state: 'hidden' });
		}

		await this.matches.waitForMatches();
		await this.matches.expandLeagues();
	}

	/** Вход тестовым логином через меню: проверяет и форму, и согласие. */
	async loginFromMenu(): Promise<void> {
		await this.matches.menuButton.click();
		await this.menu.waitForOpen();
		await this.menu.login(TEST_LOGIN);
	}

	/** Запускает онбординг из меню (кнопка «Запустить онбординг»). */
	async startTourFromMenu(): Promise<void> {
		await this.matches.menuButton.click();
		await this.menu.waitForOpen();
		await this.menu.startTourButton.click();
		await this.tour.waitForCard();
	}

	/** Best-effort очистка: закрывает меню и тур, если они ещё открыты. */
	async cleanup(): Promise<void> {
		try {
			if (await this.menu.dialog.isVisible()) {
				await this.menu.closeButton.click({ timeout: 2000 });
			}
		} catch {
			// Меню могло закрыться раньше — очистка не должна валить тест.
		}

		try {
			if (await this.tour.card.isVisible()) {
				await this.tour.exitButton.click({ timeout: 2000 });
			}
		} catch {
			// Экран мог закрыться раньше — очистка не должна валить тест.
		}
	}

	/** Проходит указанное число шагов вперёд и ждёт каждый шаг. */
	async passSteps(count: number): Promise<void> {
		const start = await this.tour.stepNumber();

		for (let index = 1; index <= count; index += 1) {
			await this.tour.next();
			await this.tour.waitForStep(start + index);
		}
	}

	/**
	 * Открывает сессию тестового логина прямо через API: cookie остаются в
	 * контексте браузера, поэтому приложение сразу грузит данные без лимитов.
	 */
	private async loginViaApi(): Promise<void> {
		const response = await this.matches.page
			.context()
			.request.post('/auth/request-code', {
				data: { email: TEST_LOGIN, locale: 'ru', pd_consent: true },
			});

		if (!response.ok()) {
			throw new Error(
				`Тестовый логин ${TEST_LOGIN} недоступен: ${response.status()}`,
			);
		}
	}
}
