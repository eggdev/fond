import Foundation
import GRDB
import XCTest
@testable import Fond

/// Day selection, the rail's bounded window, hero mode persistence, and the
/// workout feed. Every test drives a real in-memory database through the real
/// stores — the only injected inputs are the calendar and the local day.
@MainActor
final class TodayDaySelectionTests: XCTestCase {
    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }

    private func makeModel(
        database: AppDatabase,
        localDay: String,
        withHealth: Bool = false
    ) -> TodayViewModel {
        TodayViewModel(
            mealStore: MealStore(database: database),
            localDay: localDay,
            settingsStore: SettingsStore(database: database),
            healthStore: withHealth ? HealthStore(database: database) : nil,
            calendar: calendar
        )
    }

    @discardableResult
    private func logMeal(
        in database: AppDatabase,
        on localDay: String,
        name: String = "Meal",
        calories: Double
    ) async throws -> Meal {
        let editor = MealEditorViewModel(
            lifecycle: MealCaptureLifecycle(
                database: database,
                analyzer: UnavailableMealAnalyzer(),
                barcodeLookup: UnavailableBarcodeLookup(),
                imageDirectory: FileManager.default.temporaryDirectory
            ),
            localDay: localDay,
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        editor.mealName = name
        editor.caloriesText = "\(Int(calories))"
        return try await editor.save()
    }

    // MARK: - Selecting a day

    func testSelectingAPastDayLoadsThatDaysMeals() async throws {
        let database = try AppDatabase.inMemory()
        try await logMeal(in: database, on: "2026-07-20", name: "Old lunch", calories: 500)
        try await logMeal(in: database, on: "2026-07-24", name: "Today lunch", calories: 700)
        let model = makeModel(database: database, localDay: "2026-07-24")
        await model.refresh()
        XCTAssertEqual(model.confirmedCalories, 700)

        await model.select(day: "2026-07-20", todayLocalDay: "2026-07-24")

        XCTAssertEqual(model.localDay, "2026-07-20")
        XCTAssertEqual(model.confirmedCalories, 500)
        XCTAssertEqual(model.meals.first?.items.first?.name, "Old lunch")
    }

    func testSelectingADayWithNoMealsShowsAnEmptyDayRatherThanStaleTotals() async throws {
        let database = try AppDatabase.inMemory()
        try await logMeal(in: database, on: "2026-07-24", calories: 700)
        let model = makeModel(database: database, localDay: "2026-07-24")
        await model.refresh()

        await model.select(day: "2026-07-22", todayLocalDay: "2026-07-24")

        XCTAssertTrue(model.meals.isEmpty, "A day with no meals must not keep the previous day's list.")
        XCTAssertEqual(model.confirmedCalories, 0)
    }

    // MARK: - Rollover guard

    /// Midnight must not yank someone off a day they deliberately opened.
    func testMidnightRolloverDoesNotMoveAChosenDay() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24")
        await model.select(day: "2026-07-20", todayLocalDay: "2026-07-24")

        await model.rollover(to: "2026-07-25")

        XCTAssertEqual(model.localDay, "2026-07-20", "Rollover overrode a deliberate selection.")
    }

    func testMidnightRolloverStillAdvancesWhenViewingToday() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24")

        await model.rollover(to: "2026-07-25")

        XCTAssertEqual(model.localDay, "2026-07-25")
    }

    /// Returning to today re-arms the rollover, so the screen resumes tracking
    /// the live day instead of staying frozen forever.
    func testReturningToTodayReArmsRollover() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24")
        await model.select(day: "2026-07-20", todayLocalDay: "2026-07-24")

        await model.select(day: "2026-07-24", todayLocalDay: "2026-07-24")
        await model.rollover(to: "2026-07-25")

        XCTAssertEqual(model.localDay, "2026-07-25")
    }

    // MARK: - The rail

    func testRailSummarisesOnlyDaysInsideItsWindow() async throws {
        let database = try AppDatabase.inMemory()
        try await logMeal(in: database, on: "2026-07-24", calories: 700)
        try await logMeal(in: database, on: "2026-07-20", calories: 500)
        try await logMeal(in: database, on: "2026-01-01", calories: 900)
        let model = makeModel(database: database, localDay: "2026-07-24")

        await model.loadRail(around: "2026-07-24", daysBack: 10, daysForward: 3)

        let days = model.daySummaries.map(\.localDay)
        XCTAssertEqual(days, ["2026-07-20", "2026-07-24"])
        XCTAssertFalse(days.contains("2026-01-01"), "The rail loaded a day outside its window.")
    }

    func testRailSummaryCarriesTotalsAndEntryCounts() async throws {
        let database = try AppDatabase.inMemory()
        try await logMeal(in: database, on: "2026-07-24", name: "Breakfast", calories: 400)
        try await logMeal(in: database, on: "2026-07-24", name: "Lunch", calories: 600)
        let model = makeModel(database: database, localDay: "2026-07-24")

        await model.loadRail(around: "2026-07-24", daysBack: 5, daysForward: 3)

        let summary = try XCTUnwrap(model.daySummaries.first { $0.localDay == "2026-07-24" })
        XCTAssertEqual(summary.entryCount, 2)
        XCTAssertEqual(summary.confirmedCalories, 1_000)
        XCTAssertFalse(summary.isComplete)
    }

    /// The rail is bounded specifically so it does not degrade as history grows.
    func testRailWindowIsBoundedOnBothSides() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24")

        await model.loadRail(around: "2026-07-24", daysBack: 7, daysForward: 3)

        let window = try XCTUnwrap(model.railWindow)
        XCTAssertEqual(window.from, "2026-07-17")
        XCTAssertEqual(window.through, "2026-07-27")
    }

    func testMarkingADayCompleteIsReflectedInTheRailAndFeedsCalibration() async throws {
        let database = try AppDatabase.inMemory()
        try await logMeal(in: database, on: "2026-07-24", calories: 700)
        let model = makeModel(database: database, localDay: "2026-07-24")
        await model.refresh()

        await model.setSelectedDayComplete(true)

        XCTAssertTrue(model.isComplete)
        let summary = try XCTUnwrap(model.daySummaries.first { $0.localDay == "2026-07-24" })
        XCTAssertTrue(summary.isComplete, "The rail did not pick up the completion.")

        let history = try MealStore(database: database).historySnapshot()
        XCTAssertEqual(
            history.completeDaysForCalibration.map(\.localDay),
            ["2026-07-24"],
            "A completed day must still reach the calibration path."
        )
    }

    // MARK: - Deleting

    func testDeletingAMealUpdatesTheDayAndTheRailTogether() async throws {
        let database = try AppDatabase.inMemory()
        let doomed = try await logMeal(in: database, on: "2026-07-24", name: "Snack", calories: 300)
        try await logMeal(in: database, on: "2026-07-24", name: "Lunch", calories: 700)
        let model = makeModel(database: database, localDay: "2026-07-24")
        await model.refresh()
        await model.loadRail(around: "2026-07-24", daysBack: 5, daysForward: 3)

        await model.deleteMeal(id: doomed.id)

        XCTAssertEqual(model.confirmedCalories, 700)
        XCTAssertEqual(model.meals.count, 1)
        let summary = try XCTUnwrap(model.daySummaries.first { $0.localDay == "2026-07-24" })
        XCTAssertEqual(summary.confirmedCalories, 700, "The rail total drifted from the list it describes.")
        XCTAssertEqual(summary.entryCount, 1)
    }

    // MARK: - Hero mode

    func testHeroModeTogglesAndPersistsAcrossModelInstances() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24")
        model.restoreHeroMode()
        XCTAssertEqual(model.heroMode, .remaining, "Remaining is the documented default.")

        model.toggleHeroMode()
        XCTAssertEqual(model.heroMode, .consumed)

        let reopened = makeModel(database: database, localDay: "2026-07-24")
        reopened.restoreHeroMode()
        XCTAssertEqual(reopened.heroMode, .consumed, "The hero mode did not survive a relaunch.")
    }

    func testTogglingTwiceReturnsToRemaining() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24")
        model.restoreHeroMode()

        model.toggleHeroMode()
        model.toggleHeroMode()

        XCTAssertEqual(model.heroMode, .remaining)
    }

    // MARK: - Workouts

    func testWorkoutsLoadForTheSelectedDayOnly() async throws {
        let database = try AppDatabase.inMemory()
        let healthStore = HealthStore(database: database)
        try saveWorkout(in: healthStore, localDay: "2026-07-24", activity: "Run", energy: 415)
        try saveWorkout(in: healthStore, localDay: "2026-07-20", activity: "Yoga", energy: 96)
        let model = makeModel(database: database, localDay: "2026-07-24", withHealth: true)

        await model.loadWorkouts()

        XCTAssertEqual(model.recordedWorkouts.map(\.activityName), ["Run"])
        XCTAssertEqual(model.recordedWorkouts.first?.energyKilocalories, 415)
    }

    func testADayWithNoWorkoutsReportsNone() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24", withHealth: true)

        await model.loadWorkouts()

        XCTAssertTrue(model.recordedWorkouts.isEmpty)
    }

    /// Without Health access the card simply does not appear; it must not error.
    func testWorkoutsAreEmptyWhenHealthIsUnavailable() async throws {
        let database = try AppDatabase.inMemory()
        let model = makeModel(database: database, localDay: "2026-07-24", withHealth: false)

        await model.loadWorkouts()

        XCTAssertTrue(model.recordedWorkouts.isEmpty)
        XCTAssertNil(model.errorMessage)
    }

    private func saveWorkout(
        in store: HealthStore,
        localDay: String,
        activity: String,
        energy: Double?
    ) throws {
        let start = try XCTUnwrap(LocalDay.date(for: localDay, calendar: calendar))
            .addingTimeInterval(9 * 3_600)
        let end = start.addingTimeInterval(2_700)
        try store.save(HealthObservation(
            id: UUID(), metric: .workout, startAt: start, endAt: end,
            value: 2_700, canonicalUnit: HealthMetric.workout.canonicalUnit,
            sourceBundle: HealthSource.appleHealthBundleIdentifier,
            localDay: localDay, subtype: activity
        ))
        if let energy {
            try store.save(HealthObservation(
                id: UUID(), metric: .workoutEnergy, startAt: start, endAt: end,
                value: energy, canonicalUnit: HealthMetric.workoutEnergy.canonicalUnit,
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay, subtype: activity
            ))
        }
    }
}
