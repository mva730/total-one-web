const DAY_MS = 24 * 60 * 60 * 1000;

/** Сколько полных дней осталось до даты (0, если даты нет или она в прошлом). */
export const daysUntil = (isoDate: string | null): number => {
	if (!isoDate) {
		return 0;
	}
	const expires = new Date(isoDate).getTime();
	if (!Number.isFinite(expires)) {
		return 0;
	}
	return Math.max(0, Math.ceil((expires - Date.now()) / DAY_MS));
};
