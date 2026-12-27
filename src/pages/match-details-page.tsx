import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import worldLight from '../assets/icons/world-light.png';
import { AppHeader } from '../components/app-header/app-header';
import {
	matchLoadingShownAt,
	resetMatchLoadingAnchor,
} from '../common/match-loading-anchor';
import { hideSplashWhenReady } from '../common/splash';
import { BootScreen } from '../components/boot-screen/boot-screen';
import { NoticePopup } from '../components/notice-popup/notice-popup';
import { EmptyState } from '../components/states/states';
import { TeamLogo } from '../components/team-logo/team-logo';
import { useMatchesContext } from '../contexts/matches-context';
import { useBootState } from '../hooks/use-boot-state';
import { UnifiedMatchesCache } from '../services/unified-cache';
import type { IFixtureData } from '../shared/types';
import { useI18n } from '../i18n';
import { waitForMinLoading } from '../utils/time-utils';
import { MatchDetailsView } from './match-details-view';
import styles from './match-details-page.module.css';

export const MatchDetailsPage = () => {
	const { t, country, league: leagueName, formatKickoff } = useI18n();
	const { id } = useParams<{ id: string }>();
	const location = useLocation();
	const navigate = useNavigate();
	const {
		getSingleMatch,
		loadMatchDetails,
		isFavourite,
		toggleFavourite,
		reportConnectionError,
		clearConnectionError,
		showMatchNotice,
		sl,
	} = useMatchesContext();

	const fixtureId = Number(id);
	const cachedDetails = useMemo(
		() =>
			Number.isFinite(fixtureId)
				? UnifiedMatchesCache.getInstance().getMatchDetailsCacheByMatchIdSync(
						fixtureId,
					)
				: undefined,
		[fixtureId],
	);

	// Данные матча — из enriched-ответа (matchByDirectLink). Единственное, что
	// берём из списка, — свежий счёт/статус для сегодня/вчера: live-поллинг
	// обновляет его раз в 20 с, а enriched — застывший снимок на момент ответа.
	// Идентичность одна и та же (fixture.id), поэтому подмена безопасна.
	const [matchByDirectLink, setMatchByDirectLink] = useState<
		IFixtureData | undefined
	>(cachedDetails?.fixture);
	const matchFromLivePolling = getSingleMatch(fixtureId);

	// Live-поллинг отдаёт light-фикстуру: в ней нет подписей лиг. Берём из неё
	// свежий счёт/статус, а лиги и признак разнолиговости — из enriched-снимка.
	const match = useMemo(() => {
		if (!matchFromLivePolling) {
			return matchByDirectLink;
		}
		if (!matchByDirectLink) {
			return matchFromLivePolling;
		}

		return {
			...matchFromLivePolling,
			isHandicapMatch: matchByDirectLink.isHandicapMatch,
			isDifferentLeagues: matchByDirectLink.isDifferentLeagues,
			favorite: matchByDirectLink.favorite ?? matchFromLivePolling.favorite,
			teams: {
				home: {
					...matchFromLivePolling.teams.home,
					mainLeague: matchByDirectLink.teams.home.mainLeague,
					mainLeagueCountry: matchByDirectLink.teams.home.mainLeagueCountry,
				},
				away: {
					...matchFromLivePolling.teams.away,
					mainLeague: matchByDirectLink.teams.away.mainLeague,
					mainLeagueCountry: matchByDirectLink.teams.away.mainLeagueCountry,
				},
			},
		};
	}, [matchFromLivePolling, matchByDirectLink]);
	const showLogos = sl;

	// Direct link / reload: details are not cached yet -> fetch them right away,
	// не дожидаясь загрузки списка матчей.
	const [detailsKey, setDetailsKey] = useState(0);
	const [detailsLoading, setDetailsLoading] = useState(
		() => Number.isFinite(fixtureId) && !cachedDetails,
	);
	// Одна причина вместо трёх флагов: сеть или отсутствующий матч.
	const [failure, setFailure] = useState<
		'network' | 'offline' | 'not-found' | null
	>(null);
	const [failurePopup, setFailurePopup] = useState(false);
	// Отсчёт минимального времени — от первого показа карточки «Обработка данных…».
	const [loadingStartedAt] = useState(() => matchLoadingShownAt());
	const [loadAttempt, setLoadAttempt] = useState(0);
	const loadRef = useRef(loadMatchDetails);
	loadRef.current = loadMatchDetails;

	useEffect(() => {
		if (!Number.isFinite(fixtureId)) {
			return;
		}
		const cache = UnifiedMatchesCache.getInstance();
		if (cache.getMatchDetailsCacheByMatchIdSync(fixtureId)) {
			setDetailsLoading(false);
			setFailure(null);
			resetMatchLoadingAnchor();
			return;
		}

		// Нет сети — не крутим спиннер и не бьёмся в запрос.
		if (typeof navigator !== 'undefined' && !navigator.onLine) {
			resetMatchLoadingAnchor();
			setDetailsLoading(false);
			setFailure('offline');
			setFailurePopup(false);
			reportConnectionError(new Error('offline'));
			return;
		}

		let cancelled = false;
		setDetailsLoading(true);
		setFailurePopup(false);
		void loadRef.current(fixtureId).then(async (result) => {
			if (cancelled) {
				return;
			}
			// Данные/ошибку показываем только после минимального времени спиннера:
			// контент меняется ровно в момент, когда индикатор исчезает.
			await waitForMinLoading(loadingStartedAt);
			if (cancelled) {
				return;
			}
			resetMatchLoadingAnchor();
			setDetailsLoading(false);
			if (result.success) {
				setFailure(null);
				clearConnectionError();
				if (result.details?.fixture) {
					setMatchByDirectLink(result.details.fixture);
				}
				setDetailsKey((k) => k + 1);
			} else if (result.unavailable || result.notFound) {
				// Карточку без данных не открываем: список и тот же попап с ОК.
				showMatchNotice('detailsUnavailable');
				navigate('/', { replace: true });
			} else if (result.offline) {
				// Ответа не было — это потеря связи, а не ошибка запроса.
				setFailure('offline');
				setFailurePopup(false);
			} else {
				setFailure('network');
				setFailurePopup(true);
			}
		});
		return () => {
			cancelled = true;
		};
	}, [
		fixtureId,
		loadAttempt,
		loadingStartedAt,
		reportConnectionError,
		clearConnectionError,
		showMatchNotice,
		navigate,
	]);

	const favourite = isFavourite(fixtureId);
	const handleToggleFavourite = () => {
		const label = match
			? `${match.teams.home.name} – ${match.teams.away.name}`
			: undefined;
		toggleFavourite(fixtureId, label);
	};

	// Соединение вернулось — догружаем данные сами, без кнопки «Повторить».
	// Для несуществующего матча повторять нечего.
	useEffect(() => {
		if (failure !== 'network' && failure !== 'offline') {
			return;
		}
		const retry = () => setLoadAttempt((attempt) => attempt + 1);
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	}, [failure]);

	/** День матча в формате списка ('YYYY-MM-DD'). */
	const matchCalendarDate = (fixture?: IFixtureData): string | null => {
		const value = fixture?.localDate ?? fixture?.fixture.date;
		if (!value) {
			return null;
		}
		const date = new Date(value);
		return Number.isNaN(date.getTime())
			? null
			: date.toLocaleDateString('en-CA');
	};

	const handleBack = () => {
		// Пришли из списка — возвращаемся туда же (он не размонтировался).
		if (location.key !== 'default') {
			navigate(-1);
			return;
		}

		// Прямая ссылка: возвращаемся в список на день матча.
		const date = matchCalendarDate(match);
		navigate('/', { replace: true, state: date ? { date } : null });
	};

	// Старт (бут) не готов — показываем «скромный пустой экран»: карточку,
	// ожидание сети или ошибку с «Повторить». Тот же алгоритм, что у списка.
	const { phase: bootPhase } = useBootState();

	// Крутилка на экране, пока нет ни матча, ни enriched-данных — и исчезает
	// сразу, как только данные пришли (искусственной задержки здесь нет).
	// При повторной попытке после ошибки страницу не прячем.
	const hasValidId = Number.isFinite(fixtureId);
	const showPageSpinner =
		bootPhase === 'ready' &&
		hasValidId &&
		!failure &&
		(!match || detailsLoading);

	// Заставку держим, пока не готов первый полезный экран — САМА страница матча:
	// сначала бут, затем детали. Если показалось ожидание сети/ошибка — уступаем
	// им сразу (их видно после минимума заставки). Дольше MAX_SPLASH_MS не держим.
	const detailsPending = hasValidId && !failure && (!match || detailsLoading);
	const keepSplash =
		bootPhase === 'loading' || (bootPhase === 'ready' && detailsPending);

	useEffect(() => {
		if (!keepSplash) {
			hideSplashWhenReady();
		}
	}, [keepSplash]);

	// Пока старт не готов или не пришли детали — один и тот же стартовый экран
	// (кнопка настроек + спиннер/ожидание/ошибка). Отдельной заглушки нет.
	if (bootPhase !== 'ready' || showPageSpinner) {
		return <BootScreen loading={showPageSpinner} />;
	}

	if (!match) {
		return (
			<div className={styles.page}>
				<AppHeader
					title={t('matchDetails.match')}
					onBack={handleBack}
					hideAccount
				/>
				<EmptyState
					message={
						failure === 'offline'
							? t('matches.waitingInternet')
							: failure === 'network'
								? t('matchDetails.requestFailed')
								: t('matchDetails.notFound')
					}
					buttonText={t('matchDetails.backToMatches')}
					onAction={() => navigate('/', { replace: true })}
				/>
			</div>
		);
	}

	const kickoff = formatKickoff(match.fixture.date);

	return (
		<div className={styles.page}>
			<div className={styles.pageBody}>
				<AppHeader
					title={leagueName(match.league.name)}
					subtitle={`${country(match.league.country)} — ${kickoff}`}
					onBack={handleBack}
					hideAccount
					leading={
						<TeamLogo
							name={match.league.name}
							logo={
								match.league.country === 'World'
									? worldLight
									: match.league.flag || match.league.logo
							}
							size={28}
						/>
					}
					trailing={
						showLogos && match.league.logo ? (
							<TeamLogo
								name={match.league.name}
								logo={match.league.logo}
								size={40}
							/>
						) : undefined
					}
				/>
				<MatchDetailsView
					key={detailsKey}
					match={match}
					sl={showLogos}
					isFavourite={favourite}
					onToggleFavourite={handleToggleFavourite}
					detailsLoading={detailsLoading}
					detailsFailed={!!failure}
					detailsOffline={failure === 'offline'}
				/>
			</div>

			{failurePopup && (
				<NoticePopup
					message={t('matchDetails.requestFailed')}
					onClose={() => setFailurePopup(false)}
				/>
			)}
		</div>
	);
};
