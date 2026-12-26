import { expect, test } from '@playwright/test';
import { step } from 'allure-js-commons';
import { TourContext } from '../../../components/ui/contexts/tour.context';

test.describe('Позитивные E2E-тесты входа', () => {
	// Сессия нужна анонимная: вход проверяем сами.
	test.use({ storageState: { cookies: [], origins: [] } });

	let ctx: TourContext;

	test.beforeEach(async ({ page }) => {
		ctx = new TourContext(page);
		await ctx.openApp();
	});

	test.afterEach(async () => {
		await ctx.cleanup();
	});

	test('Вход тестовым логином через меню открывает сессию', async () => {
		await step('Открываем меню и входим тестовым логином', async () => {
			await ctx.loginFromMenu();
		});

		await step('В меню показан блок аккаунта', async () => {
			await expect(
				ctx.menu.signedInBlock,
				'Блок аккаунта после входа',
			).toBeVisible();
			await expect(ctx.menu.emailInput, 'Форма входа скрыта').toHaveCount(0);
		});
	});
});
