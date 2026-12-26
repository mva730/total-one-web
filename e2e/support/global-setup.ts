import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { request } from '@playwright/test';
import type { FullConfig } from '@playwright/test';
import { TEST_LOGIN } from '../common/constants/test-login';

/** Куда сохраняем сессию тестового пользователя для всех тестов. */
export const AUTH_STATE_PATH = path.join('e2e', '.auth', 'test-user.json');

/**
 * Один вход на весь прогон: сессия тестового логина сохраняется и передаётся
 * тестам через storageState. Так на прогон приходится один запрос входа и
 * лимит на вход не достаётся.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
	const baseURL = config.projects[0]?.use?.baseURL ?? 'http://localhost:5173';
	const context = await request.newContext({ baseURL });

	const response = await context.post('/auth/request-code', {
		data: { email: TEST_LOGIN, locale: 'ru', pd_consent: true },
	});

	if (!response.ok()) {
		throw new Error(
			`Тестовый логин ${TEST_LOGIN} недоступен: ${response.status()}`,
		);
	}

	mkdirSync(path.dirname(AUTH_STATE_PATH), { recursive: true });
	await context.storageState({ path: AUTH_STATE_PATH });
	await context.dispose();
}
