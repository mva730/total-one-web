import { expect, test } from '@playwright/test';
import { step } from 'allure-js-commons';
import { TourContext } from '../../../components/ui/contexts/tour.context';

test.describe('Негативные E2E-тесты онбординга', () => {
	let ctx: TourContext;

	test.beforeEach(async ({ page }) => {
		ctx = new TourContext(page);
		await ctx.openApp();
		await ctx.startTourFromMenu();
		await ctx.passSteps(1);
	});

	test.afterEach(async () => {
		await ctx.cleanup();
	});

	test('Нажатие по матчу во время тура не открывает экран матча @allure.id=', async () => {
		await step('Нажимаем строку матча ниже карточки подсказки', async () => {
			// Берём строку ниже подсказки: по первым строкам попадает карточка.
			await ctx.matches.matchRows.nth(5).click({ timeout: 5000 });
		});

		await step('Остаёмся на списке матчей', async () => {
			expect(ctx.matches.currentPath(), 'Путь остался списком').toBe('/');
			await expect(ctx.tour.badge, 'Шаг онбординга не изменился').toContainText(
				'Шаг 2 из 7',
			);
		});
	});

	test('Нижнее меню заблокировано, кроме текущего режима @allure.id=', async () => {
		await step('Проверяем кнопки режимов', async () => {
			await expect(
				ctx.matches.navLive,
				'Кнопка LIVE недоступна',
			).toBeDisabled();
			await expect(
				ctx.matches.navAccuracy,
				'Кнопка «Точность» недоступна',
			).toBeDisabled();
			await expect(
				ctx.matches.navFavourites,
				'Кнопка «Мои игры» недоступна',
			).toBeDisabled();
			await expect(
				ctx.matches.navSchedule,
				'Текущий режим остаётся доступным',
			).toBeEnabled();
		});
	});

	test('Меню доступно во время тура @allure.id=', async () => {
		await step('Открываем меню кнопкой в шапке', async () => {
			await ctx.matches.menuButton.click();
			await ctx.menu.waitForOpen();
		});

		await step('В меню есть кнопка запуска тура', async () => {
			await expect(
				ctx.menu.startTourButton,
				'Кнопка «Запустить онбординг» видна',
			).toBeVisible();
		});
	});
});
