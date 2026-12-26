import { expect, test } from '@playwright/test';
import { step } from 'allure-js-commons';
import { TourContext } from '../../../components/ui/contexts/tour.context';

test.describe('Позитивные E2E-тесты онбординга', () => {
	let ctx: TourContext;

	test.beforeEach(async ({ page }) => {
		ctx = new TourContext(page);
		await ctx.openApp();
	});

	test.afterEach(async () => {
		await ctx.cleanup();
	});

	test('Проходит онбординг вперёд по всем шагам @allure.id=', async () => {
		const titles = [
			'Добро пожаловать в TotalOne!',
			'Вероятности рассчитаны для каждого матча',
			'Поиск результативных матчей',
			'Анализ матча',
			'Форма и показатели',
			'Отчёт точности вероятностей',
			'Меню пользователя',
		];

		await step('Запускаем онбординг из меню', async () => {
			await ctx.startTourFromMenu();
		});

		for (const [index, title] of titles.entries()) {
			await step(`Шаг ${index + 1}: «${title}»`, async () => {
				const expectedBadge = `Шаг ${index + 1} из ${titles.length}`;
				const stepNumber = await ctx.tour.stepNumber();

				await expect(ctx.tour.badge, 'Счётчик шага').toHaveText(expectedBadge);
				await expect(ctx.tour.title, 'Заголовок шага').toHaveText(title);
				expect(stepNumber, 'Номер шага из счётчика').toBe(index + 1);

				if (index < titles.length - 1) {
					await ctx.tour.next();
					await ctx.tour.waitForCard();
				}
			});
		}

		await step('Закрываем онбординг кнопкой «Готово»', async () => {
			await ctx.tour.next();
			await ctx.tour.waitForHidden();
		});

		await step('После выхода навигация снова доступна', async () => {
			await expect(ctx.matches.navLive, 'Кнопка LIVE доступна').toBeEnabled();
			await expect(
				ctx.matches.navSchedule,
				'Кнопка «Расписание» доступна',
			).toBeEnabled();
		});
	});

	test('Возврат с шага точности ведёт сразу в матч @allure.id=', async () => {
		await step('Запускаем онбординг и доходим до шага точности', async () => {
			await ctx.startTourFromMenu();
			await ctx.passSteps(5);
		});

		await step('Возвращаемся на предыдущий шаг', async () => {
			await ctx.tour.back();
			await ctx.match.waitForLoaded();
		});

		await step('Открылся экран матча, а не список', async () => {
			const stepNumber = await ctx.tour.stepNumber();

			expect(ctx.match.currentPath(), 'Путь экрана матча').toContain('/match/');
			await expect(ctx.tour.badge, 'Счётчик шага').toContainText('Шаг 5 из 7');
			expect(stepNumber, 'Номер шага из счётчика').toBe(5);
		});
	});

	test('Шаг «Вероятности» стоит над третьим матчем @allure.id=', async () => {
		await step('Открываем второй шаг онбординга', async () => {
			await ctx.startTourFromMenu();
			await ctx.passSteps(1);
		});

		await step(
			'Карточка стоит над третьим матчем и есть подсветка',
			async () => {
				const cardBox = await ctx.tour.cardBox();
				const rings = await ctx.tour.rings.count();
				const layout = await ctx.matches.layoutAroundCard(cardBox!);

				expect(cardBox, 'Карточка шага найдена').not.toBeNull();
				expect(rings, 'Подсветка процентов есть').toBeGreaterThan(0);
				expect(layout.thirdRowY, 'Третий матч на экране').not.toBeNull();
				expect(
					layout.cardBottom,
					'Карточка заканчивается выше середины третьего матча',
				).toBeLessThanOrEqual(layout.thirdRowCenterY!);
				expect(
					layout.cardBottom,
					'Карточка стоит рядом с третьим матчем, а не выше списка',
				).toBeGreaterThanOrEqual(layout.thirdRowY! - 40);
			},
		);
	});
});
