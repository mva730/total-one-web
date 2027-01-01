const STORAGE_KEY = 'totalone:utm';
const UTM_VALUE_RE = /^[a-z0-9][a-z0-9._-]{0,39}$/;

export interface UtmMarks {
	source: string | null;
	campaign: string | null;
}

const normalizeUtmValue = (value: string | null): string | null => {
	if (!value) {
		return null;
	}

	const normalized = value.trim().toLowerCase();
	return UTM_VALUE_RE.test(normalized) ? normalized : null;
};

const readStoredUtm = (): UtmMarks | null => {
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) {
			return null;
		}

		const parsed = JSON.parse(raw) as Partial<UtmMarks>;
		const source = normalizeUtmValue(parsed.source ?? null);
		const campaign = normalizeUtmValue(parsed.campaign ?? null);
		if (!source && !campaign) {
			return null;
		}

		return { source, campaign };
	} catch {
		return null;
	}
};

const writeStoredUtm = (marks: UtmMarks): void => {
	try {
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(marks));
	} catch {
		/* приватный режим */
	}
};

const stripUtmFromUrl = (): void => {
	const url = new URL(window.location.href);
	if (
		!url.searchParams.has('utm_source') &&
		!url.searchParams.has('utm_campaign')
	) {
		return;
	}

	url.searchParams.delete('utm_source');
	url.searchParams.delete('utm_campaign');
	const next = `${url.pathname}${url.search}${url.hash}`;
	window.history.replaceState(window.history.state, '', next);
};

/**
 * First-touch: первая валидная пара меток с рекламной ссылки остаётся
 * на устройстве до регистрации. Повторный заход с другой кампанией её не меняет.
 */
export const captureUtmFromLocation = (): void => {
	const params = new URLSearchParams(window.location.search);
	const source = normalizeUtmValue(params.get('utm_source'));
	const campaign = normalizeUtmValue(params.get('utm_campaign'));

	if ((source || campaign) && !readStoredUtm()) {
		writeStoredUtm({ source, campaign });
	}

	stripUtmFromUrl();
};

export const getStoredUtm = (): UtmMarks =>
	readStoredUtm() ?? { source: null, campaign: null };
