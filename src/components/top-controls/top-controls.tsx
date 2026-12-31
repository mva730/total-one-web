import { memo, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../i18n';
import { usePremium } from '../../stores/premium';
import { FILTERS_PANEL } from '../../shared/constants/testids';
import styles from './top-controls.module.css';
import type { TopControlsProps } from './top-controls.types';
import { TOP_CONTROL_THRESHOLDS } from './top-controls.types';

export type { TopControlsProps } from './top-controls.types';

const Cell = ({
	children,
	active = false,
	onClick,
	disabled,
	title,
}: {
	children?: React.ReactNode;
	active?: boolean;
	onClick?: () => void;
	disabled?: boolean;
	title?: string;
}) =>
	onClick ? (
		<button
			type="button"
			className={`${styles.cell} ${active ? styles.cellActive : ''}`}
			onClick={onClick}
			disabled={disabled}
			aria-pressed={active}
			title={title}
		>
			{children}
		</button>
	) : (
		<span className={`${styles.cell} ${styles.cellEmpty}`} />
	);

interface ProbColumnProps {
	title: string;
	threshold: number | null;
	thresholds: readonly number[];
	onThreshold: (t: number | null) => void;
}

const ProbColumn = ({
	title,
	threshold,
	thresholds,
	onThreshold,
}: ProbColumnProps) => (
	<div className={styles.column}>
		<div className={styles.columnTitle}>{title}</div>
		{thresholds.map((value) => (
			<Cell
				key={value}
				active={threshold === value}
				onClick={() => onThreshold(threshold === value ? null : value)}
			>
				{value}
			</Cell>
		))}
	</div>
);

const TopControlsComponent = ({
	firstHalfTotal1Threshold,
	fullTimeTotal2Threshold,
	fullTimeTotal3Threshold,
	showLiveOnly = false,
	showZeroZeroOnly = false,
	showFirstHalfInProgress = false,
	showSecondHalfInProgress = false,
	hideFinishedMatches = false,
	isHandicapMatch = false,
	onToggleFirstHalfFilter,
	onToggleProbabilityFilter,
	onToggleTotal3Filter,
	onToggleScoreFilter,
	onToggleFirstHalfInProgressFilter,
	onToggleSecondHalfInProgressFilter,
	onToggleHideFinishedMatches,
	onToggleHandicapMatches,
	onResetFilters,
	expandSignal,
	collapseSignal,
}: TopControlsProps) => {
	const [isExpanded, setIsExpanded] = useState(false);

	// Тур просит развернуть панель: сигнал приходит счётчиком, чтобы повторный
	// запуск снова раскрывал её, даже если человек её свернул.
	useEffect(() => {
		if (expandSignal) {
			setIsExpanded(true);
		}
	}, [expandSignal]);

	useEffect(() => {
		if (collapseSignal) {
			setIsExpanded(false);
		}
	}, [collapseSignal]);
	const { t } = useI18n();
	const isPremium = usePremium((s) => s.isPremium);
	const thresholds = isPremium
		? TOP_CONTROL_THRESHOLDS
		: TOP_CONTROL_THRESHOLDS.filter((value) => value !== 90);
	const visibleThreshold = (value: number | null) =>
		value === 90 && !isPremium ? null : value;
	const firstHalfThreshold = visibleThreshold(firstHalfTotal1Threshold);
	const fullTimeThreshold = visibleThreshold(fullTimeTotal2Threshold);
	const total3Threshold = isPremium
		? visibleThreshold(fullTimeTotal3Threshold)
		: null;

	const hasActiveFilters =
		firstHalfThreshold !== null ||
		fullTimeThreshold !== null ||
		total3Threshold !== null ||
		showZeroZeroOnly ||
		showFirstHalfInProgress ||
		showSecondHalfInProgress ||
		hideFinishedMatches ||
		(isPremium && isHandicapMatch);

	const labels = useMemo(() => {
		const out: string[] = [];

		if (firstHalfThreshold !== null) {
			out.push(
				`${t('filters.over05FirstHalf').replace('\n', ' ')}, ${firstHalfThreshold}%`,
			);
		}
		if (fullTimeThreshold !== null) {
			out.push(
				`${t('filters.over15FullTime').replace('\n', ' ')}, ${fullTimeThreshold}%`,
			);
		}
		if (total3Threshold !== null) {
			out.push(
				`${t('filters.over25FullTime').replace('\n', ' ')}, ${total3Threshold}%`,
			);
		}
		if (showLiveOnly) {
			if (showZeroZeroOnly) {
				out.push('0:0');
			}
			if (showFirstHalfInProgress) {
				out.push(t('filters.chip1hOnly'));
			}
			if (showSecondHalfInProgress) {
				out.push(t('filters.chip2hOnly'));
			}
		} else if (hideFinishedMatches) {
			out.push(t('filters.chipHideFinished'));
		}
		if (isPremium && isHandicapMatch) {
			out.push(t('filters.chipHandicap'));
		}
		return out;
	}, [
		isPremium,
		firstHalfThreshold,
		fullTimeThreshold,
		total3Threshold,
		showLiveOnly,
		showZeroZeroOnly,
		showFirstHalfInProgress,
		showSecondHalfInProgress,
		hideFinishedMatches,
		isHandicapMatch,
		t,
	]);

	return (
		// data-tour — якорь шага «фильтры»: подсвечиваем блок целиком вместе с
		// шапкой, где написано «Фильтры» и активные чипы.
		<section
			className={styles.container}
			data-tour="filter-thresholds"
			data-testid={FILTERS_PANEL}
		>
			<button
				type="button"
				className={styles.header}
				onClick={() => setIsExpanded((v) => !v)}
				aria-expanded={isExpanded}
				// Тур: после такого нажатия экран перекладывается — подпись прячется.
				data-tour-reflow
			>
				<span className={styles.headerTitle}>{t('filters.title')}</span>
				<span className={styles.labels}>
					{labels.map((l) => (
						<span key={l} className={styles.label}>
							{l}
						</span>
					))}
				</span>
				<span className={styles.arrow}>
					{isExpanded ? t('common.collapse') : t('common.expand')}
				</span>
			</button>

			<div
				className={`${styles.panel} ${isExpanded ? styles.panelOpen : ''}`}
				aria-hidden={!isExpanded}
				inert={!isExpanded ? true : undefined}
			>
				<div className={styles.panelInner}>
					<div className={styles.table}>
						<ProbColumn
							title={t('filters.over05FirstHalf')}
							threshold={firstHalfThreshold}
							thresholds={thresholds}
							onThreshold={onToggleFirstHalfFilter}
						/>
						<ProbColumn
							title={t('filters.over15FullTime')}
							threshold={fullTimeThreshold}
							thresholds={thresholds}
							onThreshold={onToggleProbabilityFilter}
						/>
						{isPremium && (
							<ProbColumn
								title={t('filters.over25FullTime')}
								threshold={total3Threshold}
								thresholds={thresholds}
								onThreshold={onToggleTotal3Filter}
							/>
						)}

						<div className={styles.column}>
							<div className={styles.columnTitle}>
								{showLiveOnly
									? t('filters.liveFilters')
									: t('filters.finishedMatches')}
							</div>
							{showLiveOnly ? (
								<>
									<Cell active={showZeroZeroOnly} onClick={onToggleScoreFilter}>
										0:0
									</Cell>
									<Cell
										active={showFirstHalfInProgress}
										onClick={onToggleFirstHalfInProgressFilter}
									>
										{t('filters.half1Only')}
									</Cell>
									<Cell
										active={showSecondHalfInProgress}
										onClick={onToggleSecondHalfInProgressFilter}
									>
										{t('filters.half2Only')}
									</Cell>
								</>
							) : (
								<>
									<Cell
										active={!hideFinishedMatches}
										onClick={() => onToggleHideFinishedMatches(false)}
									>
										{t('common.show')}
									</Cell>
									<Cell
										active={hideFinishedMatches}
										onClick={() => onToggleHideFinishedMatches(true)}
									>
										{t('common.hide')}
									</Cell>
								</>
							)}
							{isPremium && (
								<Cell
									active={isHandicapMatch}
									onClick={onToggleHandicapMatches}
									title={t('filters.chipHandicap')}
								>
									<span className={styles.cellHandicap}>
										{t('filters.handicap')}
									</span>
								</Cell>
							)}
							<button
								type="button"
								className={styles.reset}
								disabled={!hasActiveFilters}
								onClick={onResetFilters}
							>
								{t('filters.reset')}
							</button>
						</div>
					</div>
				</div>
			</div>
		</section>
	);
};

export const TopControls = memo(TopControlsComponent);
