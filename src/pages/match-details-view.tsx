import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { CombinedStatsTable } from '../components/combined-stats-table/combined-stats-table';
import { EmptyState, LoadingState } from '../components/states/states';
import { Crown } from '../components/crown/crown';
import { TeamLogo } from '../components/team-logo/team-logo';
import { useMatchDetails } from '../hooks/use-match-details';
import type { IFixtureData } from '../shared/types';
import { SPECIAL_STATUSES } from '../shared/constants';
import { getTeamForm } from '../utils/match-form-utils';
import { useI18n } from '../i18n';
import { usePremium } from '../stores/premium';
import { getMatchStatusInfo } from '../utils/match-row-utils';
import {
	calculateH2HStats,
	calculateTeamStats,
} from '../utils/match-stats-calculator';
import {
	MATCH_STATS_TOGGLE,
	MATCH_TAB,
	MATCH_TABS,
} from '../shared/constants/testids';
import styles from './match-details-page.module.css';

type TabType = 'home' | 'away' | 'h2h' | 'homeLast5' | 'awayLast5';

// ---------- small presentational pieces ----------

const FormLetters = ({ form }: { form: string }) => (
	<div className={styles.form}>
		{form.split('').map((letter, i) => (
			<span
				key={i}
				className={`${styles.formLetter} ${
					letter === 'W'
						? styles.formWin
						: letter === 'D'
							? styles.formDraw
							: letter === 'L'
								? styles.formLoss
								: styles.formMissing
				}`}
			>
				{letter}
			</span>
		))}
	</div>
);

const PredictionRow = ({
	match,
	homeLast5,
	awayLast5,
	sl,
	isFavourite,
	onToggleFavourite,
}: {
	match: IFixtureData;
	homeLast5: IFixtureData[];
	awayLast5: IFixtureData[];
	sl: boolean;
	isFavourite: boolean;
	onToggleFavourite: () => void;
}) => {
	const { t, matchStatus, country } = useI18n();
	const isPremium = usePremium((s) => s.isPremium);
	const {
		isMatchLive,
		isMatchNotStarted,
		shouldShow1HScore,
		statusDisplayText,
		home1HScore,
		away1HScore,
		homeFTScore,
		awayFTScore,
		winner,
	} = getMatchStatusInfo(match);

	const { home, away } = match.teams;

	// World-соревнования (значок мира): страну пишем всегда, даже если лиги
	// нет (сборные). В остальных случаях — только когда команды из разных лиг,
	// а страны лиг различаются.
	const isWorld = match.league.country === 'World';
	const hasAnyLabel = Boolean(
		home.mainLeague ||
		away.mainLeague ||
		home.mainLeagueCountry ||
		away.mainLeagueCountry,
	);
	const showLeagues = isWorld
		? hasAnyLabel
		: Boolean(match.isDifferentLeagues && (home.mainLeague || away.mainLeague));
	const showCountry = isWorld
		? true
		: Boolean(
				showLeagues &&
				home.mainLeagueCountry &&
				away.mainLeagueCountry &&
				home.mainLeagueCountry !== away.mainLeagueCountry,
			);

	const leagueLabel = (team: typeof home) => {
		if (!showLeagues) {
			return null;
		}

		const countryName = team.mainLeagueCountry
			? country(team.mainLeagueCountry)
			: null;

		if (team.mainLeague) {
			return showCountry && countryName
				? `${team.mainLeague} (${countryName})`
				: team.mainLeague;
		}

		// Только страна (например, матч сборных).
		return countryName;
	};

	return (
		<div className={styles.prediction}>
			<button
				type="button"
				className={`${styles.star} ${isFavourite ? styles.starActive : ''}`}
				onClick={onToggleFavourite}
				aria-label={
					isFavourite ? t('matchRow.removeFav') : t('matchRow.addFav')
				}
				aria-pressed={isFavourite}
			>
				{isFavourite ? '★' : '☆'}
			</button>

			<div className={styles.predTeams}>
				{[
					{ team: home, side: 'home' as const },
					{ team: away, side: 'away' as const },
				].map(({ team, side }) => (
					<div
						key={side}
						className={`${styles.predTeam} ${
							showLeagues ? styles.predTeamWithLeague : ''
						}`}
					>
						<TeamLogo name={team.name} logo={team.logo} showImage={sl} />
						<div className={styles.predTeamText}>
							<span className={styles.predTeamHeader}>
								<span
									className={`${styles.predTeamName} ${
										winner === side ? styles.bold : ''
									}`}
								>
									{team.name}
								</span>
								{isPremium && match.favorite === side && (
									<Crown
										label={t('matchRow.favorite')}
										count={match.favoriteCrowns ?? 1}
									/>
								)}
							</span>
							{leagueLabel(team) && (
								<span className={styles.predTeamLeague}>
									{leagueLabel(team)}
								</span>
							)}
						</div>
					</div>
				))}
			</div>

			{!isMatchNotStarted && shouldShow1HScore && (
				<div className={styles.scoreCol}>
					<span className={styles.score1H}>{home1HScore}</span>
					<span className={styles.score1H}>{away1HScore}</span>
				</div>
			)}
			{!isMatchNotStarted && (
				<div className={styles.scoreCol}>
					<span
						className={`${styles.scoreFT} ${isMatchLive ? styles.live : ''}`}
					>
						{homeFTScore}
					</span>
					<span
						className={`${styles.scoreFT} ${isMatchLive ? styles.live : ''}`}
					>
						{awayFTScore}
					</span>
				</div>
			)}

			<div className={`${styles.statusCol} ${isMatchLive ? styles.live : ''}`}>
				{matchStatus(statusDisplayText)}
			</div>

			<div className={styles.formCol}>
				<FormLetters form={getTeamForm(homeLast5, home.name)} />
				<FormLetters form={getTeamForm(awayLast5, away.name)} />
			</div>
		</div>
	);
};

interface HistoryRowProps {
	match: IFixtureData;
	focusTeamName?: string;
	/** H2H идёт без колонки результата — ей нужен чуть больший отступ справа. */
	isH2h?: boolean;
	sl: boolean;
}

const HistoryRow = memo(
	({ match, focusTeamName, isH2h, sl }: HistoryRowProps) => {
		const { formatMatchDayMonth, matchStatus } = useI18n();
		const {
			shouldShow1HScore,
			statusDisplayText,
			home1HScore,
			away1HScore,
			homeFTScore,
			awayFTScore,
			winner,
		} = getMatchStatusInfo(match);

		const showStatus = SPECIAL_STATUSES.includes(
			match.fixture.status?.short ?? '',
		);

		let result: 'W' | 'D' | 'L' | null = null;
		if (focusTeamName) {
			const isHome = match.teams.home.name === focusTeamName;
			const isAway = match.teams.away.name === focusTeamName;
			if (isHome || isAway) {
				if (winner === 'home') {
					result = isHome ? 'W' : 'L';
				} else if (winner === 'away') {
					result = isAway ? 'W' : 'L';
				} else {
					result = 'D';
				}
			}
		}

		return (
			<div
				className={`${styles.historyRow} ${isH2h ? styles.historyRowH2h : ''}`}
			>
				<div className={styles.historyDate}>
					<span>{formatMatchDayMonth(match.fixture.date)}</span>
					<small>{new Date(match.fixture.date).getFullYear()}</small>
				</div>

				<div className={styles.historyTeams}>
					{(['home', 'away'] as const).map((side) => {
						const team = match.teams[side];
						return (
							<div key={side} className={styles.historyTeam}>
								<TeamLogo
									name={team.name}
									logo={team.logo}
									showImage={sl}
									size={20}
								/>
								<span
									className={`${styles.historyTeamName} ${winner === side ? styles.bold : ''}`}
								>
									{team.name}
								</span>
							</div>
						);
					})}
				</div>

				<div className={styles.historyStatus}>
					{showStatus ? matchStatus(statusDisplayText) : ''}
				</div>

				{shouldShow1HScore && (
					<div className={styles.scoreCol}>
						<span className={styles.score1H}>{home1HScore}</span>
						<span className={styles.score1H}>{away1HScore}</span>
					</div>
				)}
				<div className={styles.scoreCol}>
					<span className={styles.scoreFT}>{homeFTScore}</span>
					<span className={styles.scoreFT}>{awayFTScore}</span>
				</div>

				{/* H2H идёт без фокусной команды: результата нет, поэтому колонку под
				 *  значок W/D/L не рендерим — иначе справа остаётся пустой отступ. */}
				{result && (
					<div className={styles.historyResult}>
						<span
							className={`${styles.formLetter} ${
								result === 'W'
									? styles.formWin
									: result === 'D'
										? styles.formDraw
										: styles.formLoss
							}`}
						>
							{result}
						</span>
					</div>
				)}
			</div>
		);
	},
);

// ---------- main view (match is known) ----------

export const MatchDetailsView = ({
	match,
	sl,
	isFavourite,
	onToggleFavourite,
	detailsLoading,
	detailsFailed,
	detailsOffline,
}: {
	match: IFixtureData;
	sl: boolean;
	isFavourite: boolean;
	onToggleFavourite: () => void;
	detailsLoading: boolean;
	detailsFailed: boolean;
	detailsOffline: boolean;
}) => {
	const { t } = useI18n();
	const [activeTab, setActiveTab] = useState<TabType>('home');
	const [showStats, setShowStats] = useState(true);
	const listRef = useRef<HTMLDivElement>(null);

	const {
		homeMatches,
		awayMatches,
		h2hMatches,
		homeMatchesLast5,
		awayMatchesLast5,
		prediction,
		error,
	} = useMatchDetails(match);

	const homeName = match.teams.home.name;
	const awayName = match.teams.away.name;

	const tabs: { id: TabType; title: string; label: string }[] = [
		{ id: 'home', title: t('matchDetails.tabHome'), label: homeName },
		{ id: 'away', title: t('matchDetails.tabAway'), label: awayName },
		{
			id: 'h2h',
			title: t('matchDetails.tabH2h'),
			label: t('matchDetails.tabMatches'),
		},
		{ id: 'homeLast5', title: t('matchDetails.tabLast'), label: homeName },
		{ id: 'awayLast5', title: t('matchDetails.tabLast'), label: awayName },
	];

	const data = useMemo(() => {
		switch (activeTab) {
			case 'h2h': {
				const forStats = h2hMatches.slice(0, 5);
				return {
					matches: h2hMatches,
					type: 'h2h' as const,
					stats5: calculateH2HStats(forStats),
					stats10: undefined,
					statsCount: forStats.length,
					focusTeam: undefined,
					empty: t('matchDetails.emptyH2h'),
				};
			}
			case 'home': {
				const list = homeMatches.filter((m) => m.teams.home.name === homeName);
				return {
					matches: list,
					type: 'team' as const,
					stats5: calculateTeamStats(list.slice(0, 5), homeName),
					stats10: calculateTeamStats(list.slice(0, 10), homeName),
					statsCount: list.length,
					focusTeam: homeName,
					empty: t('matchDetails.emptyHome'),
				};
			}
			case 'away': {
				const list = awayMatches.filter((m) => m.teams.away.name === awayName);
				return {
					matches: list,
					type: 'team' as const,
					stats5: calculateTeamStats(list.slice(0, 5), awayName),
					stats10: calculateTeamStats(list.slice(0, 10), awayName),
					statsCount: list.length,
					focusTeam: awayName,
					empty: t('matchDetails.emptyAway'),
				};
			}
			case 'homeLast5':
				return {
					matches: homeMatchesLast5,
					type: 'team' as const,
					stats5: calculateTeamStats(homeMatchesLast5.slice(0, 5), homeName),
					stats10: calculateTeamStats(homeMatchesLast5.slice(0, 10), homeName),
					statsCount: homeMatchesLast5.length,
					focusTeam: homeName,
					empty: t('matchDetails.emptyMatches'),
				};
			default:
				return {
					matches: awayMatchesLast5,
					type: 'team' as const,
					stats5: calculateTeamStats(awayMatchesLast5.slice(0, 5), awayName),
					stats10: calculateTeamStats(awayMatchesLast5.slice(0, 10), awayName),
					statsCount: awayMatchesLast5.length,
					focusTeam: awayName,
					empty: t('matchDetails.emptyMatches'),
				};
		}
	}, [
		activeTab,
		t,
		h2hMatches,
		homeMatches,
		awayMatches,
		homeMatchesLast5,
		awayMatchesLast5,
		homeName,
		awayName,
	]);

	useEffect(() => {
		listRef.current?.scrollTo({ top: 0 });
	}, [activeTab]);

	const tableTitle =
		activeTab === 'h2h'
			? t('matchDetails.tableH2h')
			: activeTab === 'home'
				? t('matchDetails.tableHome', { team: homeName })
				: activeTab === 'away'
					? t('matchDetails.tableAway', { team: awayName })
					: t('matchDetails.tableLast', {
							team: activeTab === 'homeLast5' ? homeName : awayName,
						});

	return (
		<>
			<PredictionRow
				match={match}
				homeLast5={homeMatchesLast5}
				awayLast5={awayMatchesLast5}
				sl={sl}
				isFavourite={isFavourite}
				onToggleFavourite={onToggleFavourite}
			/>

			{error && !detailsLoading && (
				<div className={styles.notice} role="status">
					{t('matchDetails.limitedData', { error })}
				</div>
			)}

			{/* data-tour — якорь шага «как анализируется матч». */}
			<div
				className={styles.tabs}
				role="tablist"
				data-tour="match-tabs"
				data-tour-reflow
				data-testid={MATCH_TABS}
			>
				{tabs.map((t) => (
					<button
						key={t.id}
						type="button"
						role="tab"
						aria-selected={activeTab === t.id}
						data-testid={MATCH_TAB}
						data-tab={t.id}
						className={`${styles.tab} ${activeTab === t.id ? styles.tabActive : ''}`}
						onClick={() => setActiveTab(t.id)}
					>
						<span className={styles.tabTitle}>{t.title}</span>
						<span className={styles.tabLabel}>{t.label}</span>
					</button>
				))}
			</div>

			{detailsLoading && data.matches.length === 0 ? (
				<div className={styles.contentLoading}>
					<LoadingState label={t('common.processingData')} />
				</div>
			) : detailsFailed && data.matches.length === 0 ? (
				<EmptyState
					message={
						detailsOffline
							? t('matches.waitingInternet')
							: t('matchDetails.requestFailed')
					}
				/>
			) : data.matches.length > 0 ? (
				<>
					{/* data-tour — якорь шага «форма и показатели»: подсвечиваем блок
              целиком вместе с раскрытой таблицей, а не одну строку заголовка. */}
					<div className={styles.statsBlock} data-tour="match-stats">
						<button
							type="button"
							className={styles.tableToggle}
							data-testid={MATCH_STATS_TOGGLE}
							aria-expanded={showStats}
							onClick={() => setShowStats((v) => !v)}
							// Тур: свёртывание таблицы меняет вёрстку — подпись прячется.
							data-tour-reflow
						>
							<span className={styles.tableTitle}>{tableTitle}</span>
							<span className={styles.tableAction}>
								{showStats ? t('common.collapse') : t('common.expand')}
							</span>
						</button>

						<div
							className={`${styles.panel} ${showStats ? styles.panelOpen : ''}`}
							aria-hidden={!showStats}
							inert={!showStats ? true : undefined}
						>
							<div className={styles.panelInner}>
								<CombinedStatsTable
									type={data.type}
									stats5={data.stats5}
									stats10={data.stats10}
									homeTeamName={homeName}
									awayTeamName={awayName}
									prediction={prediction}
									actualMatchCount={data.statsCount}
								/>
							</div>
						</div>
					</div>

					<div className={`${styles.history} list-scroll`} ref={listRef}>
						{data.matches.map((m) => (
							<HistoryRow
								key={`${m.fixture.id}-${activeTab}`}
								match={m}
								focusTeamName={data.focusTeam}
								isH2h={activeTab === 'h2h'}
								sl={sl}
							/>
						))}
					</div>
				</>
			) : (
				<EmptyState message={data.empty} />
			)}
		</>
	);
};
