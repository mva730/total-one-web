import { defineConfig, devices } from '@playwright/test';

/**
 * Конфигурация E2E: тесты гоняем на локальном dev-сервере (localhost:5173)
 * перед деплоем. Сервер поднимается сам, если он не запущен.
 */
export default defineConfig({
	testDir: './e2e/tests',
	// Один вход тестовым логином на прогон, дальше сессия из storageState.
	globalSetup: './e2e/support/global-setup.ts',
	timeout: 60_000,
	expect: { timeout: 10_000 },
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	// API подменяется фикстурами, поэтому повторы не нужны: падение — это баг.
	retries: 0,
	workers: 1,
	reporter: [
		['list'],
		['html', { outputFolder: 'playwright-report', open: 'never' }],
		['allure-playwright', { outputFolder: 'allure-results' }],
	],
	use: {
		...devices['Pixel 7'],
		// Тесты гоняем только локально и с открытым браузером: на сервере их
		// быть не должно.
		headless: false,
		baseURL: 'http://localhost:5173',
		storageState: 'e2e/.auth/test-user.json',
		// Русская локаль: тексты шагов и меню проверяем на русском.
		locale: 'ru-RU',
		timezoneId: 'Europe/Moscow',
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
	webServer: {
		command: 'yarn dev --host 127.0.0.1 --port 5173',
		url: 'http://localhost:5173',
		reuseExistingServer: !process.env.CI,
		timeout: 60_000,
	},
});
