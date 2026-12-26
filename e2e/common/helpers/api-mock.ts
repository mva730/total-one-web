import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

/** Сохранённые ответы API: тесты не зависят от сети. */
const FIXTURES_DIR = path.resolve(process.cwd(), 'e2e/support/fixtures');

type TeamName = { name: string };

type TeamsNode = { home: TeamName; away: TeamName };

const readFixture = (name: string): string =>
	readFileSync(path.join(FIXTURES_DIR, name), 'utf8');

/** Имена команд матча из списка: экран матча фильтрует статистику по ним. */
const matchTeamNames = (
	listJson: string,
	fixtureId: number,
): { home: string; away: string } | null => {
	const list = JSON.parse(listJson) as {
		fixturesByDate: Record<
			string,
			Array<{ i: number; t: { h: { n: string }; a: { n: string } } }>
		>;
	};

	for (const matches of Object.values(list.fixturesByDate)) {
		const match = matches.find((item) => item.i === fixtureId);

		if (match) {
			return { home: match.t.h.n, away: match.t.a.n };
		}
	}

	return null;
};

/** Подставляет имена команд во все матчи ответа (H2H, дома, в гостях, последние). */
const renameTeams = (node: unknown, home: string, away: string): unknown => {
	if (Array.isArray(node)) {
		return node.map((item) => renameTeams(item, home, away));
	}

	if (!node || typeof node !== 'object') {
		return node;
	}

	const record = node as Record<string, unknown>;
	const teams = record.teams as TeamsNode | undefined;

	if (teams?.home && teams?.away) {
		teams.home.name = home;
		teams.away.name = away;
	}

	for (const value of Object.values(record)) {
		renameTeams(value, home, away);
	}

	return record;
};

/**
 * Подменяет ответы API фикстурами: список матчей на дни тура и детали матча.
 * Без этого тесты упираются в живой API и плавают на сетевых ошибках.
 */
export const mockApi = async (page: Page): Promise<void> => {
	const list = readFixture('fixtures-by-dates.json');
	const enrichedTemplate = readFixture('enriched-fixture.json');

	await page.route('**/fixtures/by-dates**', (route) =>
		route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: list,
		}),
	);

	await page.route('**/fixtures/enriched/**', (route) => {
		const requested = new URL(route.request().url()).pathname.split('/').pop();
		const fixtureId = Number(requested);
		const teams = matchTeamNames(list, fixtureId);
		const payload = JSON.parse(enrichedTemplate) as {
			fixture: { id: number };
		};

		payload.fixture.id = fixtureId;

		if (teams) {
			renameTeams(payload, teams.home, teams.away);
		}

		return route.fulfill({
			status: 200,
			contentType: 'application/json',
			body: JSON.stringify(payload),
		});
	});
};
