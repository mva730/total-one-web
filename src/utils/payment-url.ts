/**
 * Ссылка на оплату должна вести только на страницу ЮKassa.
 * Перед редиректом проверяем URL: чужой адрес не открываем.
 */
export const isYooKassaConfirmationUrl = (
	value: string | null | undefined,
): boolean => {
	if (!value) {
		return false;
	}

	try {
		const url = new URL(value);
		if (url.protocol !== 'https:') {
			return false;
		}
		if (url.username || url.password) {
			return false;
		}

		const host = url.hostname.toLowerCase();
		return (
			host === 'yoomoney.ru' ||
			host.endsWith('.yoomoney.ru') ||
			host === 'yookassa.ru' ||
			host.endsWith('.yookassa.ru')
		);
	} catch {
		return false;
	}
};
