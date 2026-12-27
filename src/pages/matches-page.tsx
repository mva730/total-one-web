import { AccuracyReport } from '../components/accuracy-report/accuracy-report';
import { AppHeader } from '../components/app-header/app-header';
import { BootScreen } from '../components/boot-screen/boot-screen';
import { BootStateView } from '../components/boot-state/boot-state';
import { BottomControls } from '../components/bottom-controls/bottom-controls';
import { DateSelector } from '../components/date-selector/date-selector';
import { MatchesList } from '../components/matches-list/matches-list';
import { MatchRow } from '../components/match-row/match-row';
import { NoticePopup } from '../components/notice-popup/notice-popup';
import { EmptyState, LoadingState } from '../components/states/states';
import { TopControls } from '../components/top-controls/top-controls';
import type { IFixtureData } from '../shared/types';
import { useMatchesPage } from './use-matches-page';
import styles from './matches-page.module.css';

export const MatchesPage = () => {
	const {
		t,
		bootPhase,
		currentMode,
		filteredMatches,
		today,
		selectedDate,
		isInitialLoadComplete,
		error,
		bottomViewKey,
		filters,
		availableDates,
		handleDateChange,
		showAccuracyReport,
		matchesToDisplay,
		handlePredictionFilter,
		predictionFilter,
		sl,
		effectiveSortType,
		filtersExpand,
		filtersCollapse,
		toggleFirstHalfFilter,
		toggleProbabilityFilter,
		toggleTotal3Filter,
		toggleScoreFilter,
		toggleFirstHalfInProgressFilter,
		toggleSecondHalfInProgressFilter,
		toggleHideFinishedMatches,
		toggleHandicapMatches,
		setSortWithOrder,
		resetFilters,
		isAppLoading,
		isWaiting,
		bootFailed,
		loading,
		emptyState,
		handleSelectMatch,
		handleToggleFavourite,
		isFavourite,
		topLeagueIds,
		sortOrder,
		tourAllExpanded,
		tourExpandedLeagues,
		handleToggleLeague,
		scrollResetKey,
		handleToggleAllExpanded,
		handleShowLive,
		handleShowFavourites,
		handleShowSchedule,
		handleShowAccuracy,
		bootLoading,
		matchNotice,
		dismissMatchNotice,
	} = useMatchesPage();

	const renderMatchRow = (match: IFixtureData) => (
		<MatchRow
			key={`match_${match.fixture.id}`}
			match={match}
			onSelectMatch={handleSelectMatch}
			onToggleFavourite={handleToggleFavourite}
			isFavourite={isFavourite(match.fixture.id)}
			isTopLeague={topLeagueIds.includes(match.league.id)}
			sortType={effectiveSortType}
			sl={sl}
		/>
	);

	if (bootPhase !== 'ready') {
		return <BootScreen />;
	}

	return (
		<div className={styles.page}>
			<AppHeader
				mode={currentMode}
				count={filteredMatches.length}
				selectedDate={filters.showLiveOnly ? today : selectedDate}
			/>

			{isInitialLoadComplete && error && (
				<div className={styles.errorBanner} role="status">
					<span className={styles.errorDot} aria-hidden="true" />
					{t('matches.restoringConnection')}
				</div>
			)}

			<div key={bottomViewKey} className={styles.stage}>
				{isInitialLoadComplete &&
					(filters.showSchedule || filters.showAccuracy) && (
						<DateSelector
							currentMode={currentMode}
							today={today}
							availableDates={availableDates}
							selectedDate={selectedDate}
							onSelectDate={(date) => void handleDateChange(date)}
						/>
					)}

				{showAccuracyReport && (
					<AccuracyReport
						matches={matchesToDisplay}
						selectedDate={selectedDate}
						onFilterByPrediction={handlePredictionFilter}
						predictionFilter={predictionFilter}
						sl={sl}
					/>
				)}

				{isInitialLoadComplete &&
					!filters.showAccuracy &&
					!filters.showFavourites && (
						<TopControls
							sortType={effectiveSortType}
							timeSortOrder={filters.timeSortOrder}
							prob1hSortOrder={filters.prob1hSortOrder}
							probFtSortOrder={filters.probFtSortOrder}
							probTotal3SortOrder={filters.probTotal3SortOrder}
							firstHalfTotal1Threshold={filters.firstHalfTotal1Threshold}
							fullTimeTotal2Threshold={filters.fullTimeTotal2Threshold}
							fullTimeTotal3Threshold={filters.fullTimeTotal3Threshold}
							showLiveOnly={filters.showLiveOnly}
							showZeroZeroOnly={filters.showZeroZeroOnly}
							showFirstHalfInProgress={filters.showFirstHalfInProgress}
							showSecondHalfInProgress={filters.showSecondHalfInProgress}
							hideFinishedMatches={filters.hideFinishedMatches}
							isHandicapMatch={filters.isHandicapMatch}
							onToggleFirstHalfFilter={toggleFirstHalfFilter}
							onToggleProbabilityFilter={toggleProbabilityFilter}
							onToggleTotal3Filter={toggleTotal3Filter}
							onToggleScoreFilter={toggleScoreFilter}
							onToggleFirstHalfInProgressFilter={
								toggleFirstHalfInProgressFilter
							}
							onToggleSecondHalfInProgressFilter={
								toggleSecondHalfInProgressFilter
							}
							onToggleHideFinishedMatches={toggleHideFinishedMatches}
							onToggleHandicapMatches={toggleHandicapMatches}
							onSetSortWithOrder={setSortWithOrder}
							onResetFilters={resetFilters}
							loading={isAppLoading}
							expandSignal={filtersExpand}
							collapseSignal={filtersCollapse}
						/>
					)}

				{(isWaiting || (bootFailed && !loading)) && <BootStateView />}

				{!isWaiting && !bootFailed && isInitialLoadComplete && emptyState && (
					<EmptyState
						message={emptyState.message}
						buttonText={emptyState.buttonText}
						onAction={emptyState.onAction}
					/>
				)}

				{!isWaiting && !bootFailed && !emptyState && isInitialLoadComplete && (
					<MatchesList
						matches={filteredMatches}
						sortType={effectiveSortType}
						sortOrder={sortOrder}
						renderMatchRow={renderMatchRow}
						showLiveOnly={filters.showLiveOnly}
						isAllExpanded={tourAllExpanded}
						expandedLeagues={tourExpandedLeagues}
						onToggleLeague={handleToggleLeague}
						scrollResetKey={scrollResetKey}
					/>
				)}
			</div>

			{isInitialLoadComplete && (
				<BottomControls
					showLiveOnly={filters.showLiveOnly}
					showFavourites={filters.showFavourites}
					showAccuracy={filters.showAccuracy}
					showSchedule={filters.showSchedule}
					isAllExpanded={tourAllExpanded}
					onToggleAllExpanded={handleToggleAllExpanded}
					onShowLive={handleShowLive}
					onShowFavourites={handleShowFavourites}
					onShowAllMatches={handleShowSchedule}
					onShowAccuracy={() => void handleShowAccuracy()}
				/>
			)}

			{loading && <LoadingState label={t('common.processingData')} />}
			{bootLoading && <LoadingState label={t('common.processingData')} />}

			{matchNotice && (
				<NoticePopup
					message={t(
						matchNotice === 'detailsUnavailable'
							? 'matchDetails.detailsUnavailable'
							: 'matchDetails.requestFailed',
					)}
					onClose={dismissMatchNotice}
				/>
			)}
		</div>
	);
};
