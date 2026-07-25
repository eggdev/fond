import XCTest
import GRDB
@testable import Fond

@MainActor
final class TodayViewModelTests: XCTestCase {
    func testSavingManualMealUpdatesTodayAtomically() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let target = makeTarget(kilocalories: 2_100)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: store, localDay: target.localDay)
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: target.localDay,
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        editor.mealName = "Dinner"
        editor.caloriesText = "650"

        let saved = try await editor.save()
        await today.refresh()

        XCTAssertEqual(saved.state, .confirmed)
        XCTAssertEqual(today.meals.map(\.id), [saved.id])
        XCTAssertEqual(today.confirmedCalories, 650)
        XCTAssertEqual(today.caloriesRemaining, 1_450)
        XCTAssertNil(today.errorMessage)
    }

    func testEditingMealByIdentifierReplacesItsItemsWithoutDuplicatingTotal() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let day = "2026-07-21"
        let create = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: day,
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        create.mealName = "Lunch"
        create.caloriesText = "650"
        let original = try await create.save()
        let edit = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            meal: original,
            now: { Date(timeIntervalSince1970: 1_753_056_100) }
        )
        edit.caloriesText = "700"

        let updated = try await edit.save()
        let today = TodayViewModel(mealStore: store, localDay: day)
        await today.refresh()

        XCTAssertEqual(updated.id, original.id)
        XCTAssertEqual(updated.items.map(\.id), original.items.map(\.id))
        XCTAssertEqual(today.meals.count, 1)
        XCTAssertEqual(today.confirmedCalories, 700)
        XCTAssertEqual(try store.totalConfirmedCalories(on: day), 700)
    }

    func testSavingFailurePublishesRetryMessageAndDoesNotCreateMeal() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        try await database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_meal_insert
                BEFORE INSERT ON meals
                BEGIN
                    SELECT RAISE(FAIL, 'blocked for test');
                END
                """)
        }
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: "2026-07-21"
        )
        editor.mealName = "Dinner"
        editor.caloriesText = "650"

        do {
            _ = try await editor.save()
            XCTFail("Expected the injected database failure")
        } catch {}

        XCTAssertEqual(
            editor.errorMessage,
            "Fond couldn’t save that meal. Nothing was added. Try again."
        )
        XCTAssertTrue(try store.daySnapshot(on: "2026-07-21").meals.isEmpty)
    }

    func testManualSaveRejectsASecondCommitWhileTheFirstIsInFlight() async throws {
        let database = try AppDatabase.inMemory()
        let writeStarted = AsyncStream<Void>.makeStream()
        let releaseWrite = DispatchSemaphore(value: 0)
        let blockedWriter = Task.detached {
            try database.writer.write { _ in
                writeStarted.continuation.yield()
                writeStarted.continuation.finish()
                releaseWrite.wait()
            }
        }
        var writeStartedIterator = writeStarted.stream.makeAsyncIterator()
        guard await writeStartedIterator.next() != nil else {
            releaseWrite.signal()
            _ = try? await blockedWriter.value
            XCTFail("The database writer closed before the save test started")
            return
        }
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: "2026-07-21"
        )
        editor.mealName = "Dinner"
        editor.caloriesText = "650"

        let firstSave = Task { try await editor.save() }
        while !editor.isSaving {
            await Task.yield()
        }
        do {
            _ = try await editor.save()
            XCTFail("Expected the in-flight save to reject a duplicate commit")
        } catch {
            XCTAssertEqual(
                error as? MealEditorError,
                .saveInProgress
            )
        }
        releaseWrite.signal()

        let saved = try await firstSave.value
        try await blockedWriter.value
        XCTAssertEqual(
            try MealStore(database: database).daySnapshot(on: saved.localDay).meals.map(\.id),
            [saved.id]
        )
    }

    func testLiveCoachGuidanceUsesStoredMealsCompletenessAndSleepWithoutChangingTarget() async throws {
        let database = try AppDatabase.inMemory()
        let mealStore = MealStore(database: database)
        let target = makeTarget(kilocalories: 2_100)
        try TargetStore(database: database).save(target)
        try await database.writer.write { db in
            for day in 7...20 {
                try db.execute(
                    sql: "INSERT INTO dayCompleteness (localDay, isComplete, markedAt) VALUES (?, 1, ?)",
                    arguments: [
                        String(format: "2026-07-%02d", day),
                        Date(timeIntervalSince1970: 1_768_000_000 + Double(day)),
                    ]
                )
            }
        }
        let sleep = [
            sleepObservation(day: "2026-07-18", hours: 8, timestamp: 1_768_608_000),
            sleepObservation(day: "2026-07-19", hours: 8, timestamp: 1_768_694_400),
            sleepObservation(day: "2026-07-20", hours: 5, timestamp: 1_768_780_800),
        ]
        try HealthStore(database: database).apply(metric: .sleep, batch: HealthChangeBatch(
            added: sleep,
            deletedIDs: [],
            nextAnchor: Data("today-coach-sleep".utf8)
        ))
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: target.localDay,
            now: { Date(timeIntervalSince1970: 1_768_867_200) }
        )
        editor.mealName = "Breakfast"
        editor.caloriesText = "600"
        _ = try await editor.save()
        let today = TodayViewModel(mealStore: mealStore, localDay: target.localDay)

        await today.refresh()

        let guidance = try XCTUnwrap(today.coachGuidance)
        XCTAssertEqual(guidance.target, target)
        XCTAssertEqual(guidance.messages.map(\.code), [.onTrack, .expectMoreHunger])
        XCTAssertEqual(
            guidance.messages.first?.facts.first(where: { $0.key == .caloriesLogged })?.value,
            600
        )
        XCTAssertEqual(
            guidance.messages.last?.facts,
            [
                CoachFact(key: .sleepHours, value: 5, unit: .hours),
                CoachFact(key: .sleepBaselineHours, value: 8, unit: .hours),
            ]
        )
    }

    func testNewManualMealUsesTheLocalDayAtSaveTime() async throws {
        let database = try AppDatabase.inMemory()
        let saveDate = Date(timeIntervalSince1970: 1_753_142_400)
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: "2026-07-21",
            now: { saveDate },
            localDayAtSave: { date in
                XCTAssertEqual(date, saveDate)
                return "2026-07-22"
            }
        )
        editor.mealName = "Midnight snack"
        editor.caloriesText = "250"

        let meal = try await editor.save()

        XCTAssertEqual(meal.localDay, "2026-07-22")
    }

    func testRolloverRestartsTodayOnTheNewLocalDay() async throws {
        let database = try AppDatabase.inMemory()
        let targetStore = TargetStore(database: database)
        let mealStore = MealStore(database: database)
        try targetStore.save(makeTarget(kilocalories: 2_100, localDay: "2026-07-21"))
        let nextTarget = makeTarget(kilocalories: 2_250, localDay: "2026-07-22")
        try targetStore.save(nextTarget)
        let model = TodayViewModel(mealStore: mealStore, localDay: "2026-07-21")
        await model.start()

        await model.rollover(to: "2026-07-22")

        XCTAssertEqual(model.localDay, "2026-07-22")
        XCTAssertEqual(model.target, nextTarget)
        XCTAssertEqual(model.confirmedCalories, 0)
    }

    func testNextLocalDayStartHandlesDaylightSavingBoundary() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "America/Los_Angeles"))
        let noonBeforeSpringForward = try XCTUnwrap(calendar.date(from: DateComponents(
            year: 2026,
            month: 3,
            day: 8,
            hour: 12
        )))

        let nextStart = LocalDay.startOfNextDay(
            after: noonBeforeSpringForward,
            calendar: calendar
        )

        let components = calendar.dateComponents([.year, .month, .day, .hour], from: nextStart)
        XCTAssertEqual(components.year, 2026)
        XCTAssertEqual(components.month, 3)
        XCTAssertEqual(components.day, 9)
        XCTAssertEqual(components.hour, 0)
    }

    private func sleepObservation(day: String, hours: Double, timestamp: TimeInterval) -> HealthObservation {
        HealthObservation(
            id: UUID(),
            metric: .sleep,
            startAt: Date(timeIntervalSince1970: timestamp),
            endAt: Date(timeIntervalSince1970: timestamp + hours * 3_600),
            value: hours * 3_600,
            canonicalUnit: HealthMetric.sleep.canonicalUnit,
            sourceBundle: "com.ouraring.oura",
            localDay: day
        )
    }

    private func makeLifecycle(database: AppDatabase) -> MealCaptureLifecycle {
        MealCaptureLifecycle(
            database: database,
            analyzer: UnavailableMealAnalyzer(),
            barcodeLookup: UnavailableBarcodeLookup(),
            imageDirectory: FileManager.default.temporaryDirectory.appending(
                path: UUID().uuidString,
                directoryHint: .isDirectory
            )
        )
    }

    // MARK: - Calorie balance

    /// `caloriesRemaining` clamps at zero, so the pill and hero read
    /// `calorieBalance` instead. These pin the three states it distinguishes.
    func testBalanceReportsWhatIsLeftBeforeTheTargetIsReached() async throws {
        let database = try AppDatabase.inMemory()
        let target = makeTarget(kilocalories: 2_500)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: MealStore(database: database), localDay: target.localDay)
        try await logMeal(in: database, on: target.localDay, calories: 1_340)

        await today.refresh()

        XCTAssertEqual(today.calorieBalance, .remaining(1_160))
        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log · 1,160 left")
    }

    func testBalanceReportsTheOvershootOnceTheTargetIsPassed() async throws {
        let database = try AppDatabase.inMemory()
        let target = makeTarget(kilocalories: 2_320)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: MealStore(database: database), localDay: target.localDay)
        try await logMeal(in: database, on: target.localDay, calories: 2_500)

        await today.refresh()

        XCTAssertEqual(today.calorieBalance, .over(180))
        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log · 180 over")
        XCTAssertEqual(today.caloriesRemaining, 0, "The clamped countdown should still read zero.")
    }

    /// Exactly on target is not over. The boundary decides whether the hero
    /// flips to coral, so it is worth pinning.
    func testLandingExactlyOnTargetIsNotOverTarget() async throws {
        let database = try AppDatabase.inMemory()
        let target = makeTarget(kilocalories: 2_000)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: MealStore(database: database), localDay: target.localDay)
        try await logMeal(in: database, on: target.localDay, calories: 2_000)

        await today.refresh()

        XCTAssertEqual(today.calorieBalance, .remaining(0))
    }

    /// Before a target exists the pill must not imply a full day's allowance.
    func testBalanceIsUnknownWithoutATarget() async throws {
        let database = try AppDatabase.inMemory()
        let today = TodayViewModel(mealStore: MealStore(database: database), localDay: "2026-07-24")

        await today.refresh()

        XCTAssertEqual(today.calorieBalance, .unknown)
        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log")
    }

    func testLoggingMovesTheBalanceAndThePillLabelTogether() async throws {
        let database = try AppDatabase.inMemory()
        let target = makeTarget(kilocalories: 2_000)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: MealStore(database: database), localDay: target.localDay)
        await today.refresh()
        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log · 2,000 left")

        try await logMeal(in: database, on: target.localDay, calories: 650)
        await today.refresh()

        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log · 1,350 left")
    }

    @discardableResult
    private func logMeal(
        in database: AppDatabase,
        on localDay: String,
        calories: Double
    ) async throws -> Meal {
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: localDay,
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        editor.mealName = "Meal"
        editor.caloriesText = "\(Int(calories))"
        return try await editor.save()
    }

    private func makeTarget(
        kilocalories: Double,
        localDay: String = "2026-07-21"
    ) -> DailyTarget {
        DailyTarget(
            localDay: localDay,
            maintenanceKcal: 2_400,
            restingFloorKcal: 1_500,
            desiredDeficitKcal: 300,
            activeEnergyBaselineKcal: 400,
            activityCreditKcal: 0,
            targetKcal: kilocalories,
            weeklyBodyWeightPercent: 0.5,
            safety: .recommended,
            calculationVersion: 1
        )
    }
}
