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

	test('Нажатие по матчу во время тура не открывает экран матча', async () => {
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

	test('Нижнее меню заблокировано во время тура', async () => {
		await step('Нажимаем LIVE', async () => {
			await ctx.matches.pressNavLive();
		});

		await step(
			'Режим не сменился, навигация помечена заблокированной',
			async () => {
				const locked = await ctx.matches.isNavLocked();

				expect(ctx.matches.currentPath(), 'Остались на расписании').toBe('/');
				expect(locked, 'Навигация помечена как заблокированная').toBe(true);
				await expect(
					ctx.tour.badge,
					'Шаг онбординга не изменился',
				).toContainText('Шаг 2 из 7');
			},
		);
	});

	test('Меню доступно во время тура', async () => {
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
