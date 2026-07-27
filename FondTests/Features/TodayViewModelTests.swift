import XCTest
import GRDB
@testable import Fond

@MainActor
final class TodayViewModelTests: XCTestCase {
    func testLedgerDeliveryRejectsRefreshesSupersededByNewerReadsOrObservations() {
        var delivery = TodayLedgerDeliveryState()
        let first = delivery.beginRefresh()
        let second = delivery.beginRefresh()

        XCTAssertFalse(delivery.acceptsRefresh(first))
        XCTAssertTrue(delivery.acceptsRefresh(second))

        let third = delivery.beginRefresh()
        delivery.didObserveSnapshot()
        XCTAssertFalse(delivery.acceptsRefresh(third))
    }

    func testSavingManualMealUpdatesTodayAtomically() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let target = makeTarget(kilocalories: 2_100)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: store, localDay: target.localDay)

        let saved = try LoggedMealFixture.save(
            into: database,
            name: "Dinner",
            calories: 650,
            localDay: target.localDay,
            consumedAt: Date(timeIntervalSince1970: 1_753_056_000)
        )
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
        let original = try LoggedMealFixture.save(
            into: database,
            name: "Lunch",
            calories: 650,
            localDay: day,
            consumedAt: Date(timeIntervalSince1970: 1_753_056_000)
        )

        let updated = try LoggedMealFixture.resave(original, into: database, calories: 700)
        let today = TodayViewModel(mealStore: store, localDay: day)
        await today.refresh()

        XCTAssertEqual(updated.id, original.id)
        XCTAssertEqual(updated.items.map(\.id), original.items.map(\.id))
        XCTAssertEqual(today.meals.count, 1)
        XCTAssertEqual(today.confirmedCalories, 700)
        XCTAssertEqual(try store.totalConfirmedCalories(on: day), 700)
    }

    func testSavingFailureDoesNotCreateMeal() async throws {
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

        do {
            _ = try LoggedMealFixture.save(
                into: database,
                name: "Dinner",
                calories: 650,
                localDay: "2026-07-21"
            )
            XCTFail("Expected the injected database failure")
        } catch {}

        XCTAssertTrue(try store.daySnapshot(on: "2026-07-21").meals.isEmpty)
    }

    /// The logged-meal editor guards against a double commit by returning the
    /// meal it already holds instead of starting a second write. Counting
    /// `mealItems` inserts is what makes that observable: drop the guard and
    /// the in-flight save is joined by a second one, and the count reads two.
    func testASecondSaveWhileTheFirstIsInFlightDoesNotWriteTheMealTwice() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let day = "2026-07-21"
        let logged = try LoggedMealFixture.save(
            into: database,
            name: "Dinner",
            calories: 650,
            localDay: day
        )
        try await database.writer.write { db in
            try db.execute(sql: "CREATE TABLE mealItemWrites (n INTEGER)")
            try db.execute(sql: """
                CREATE TRIGGER count_meal_item_writes
                AFTER INSERT ON mealItems
                BEGIN
                    INSERT INTO mealItemWrites (n) VALUES (1);
                END
                """)
        }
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
        let editor = LoggedMealEditorViewModel(
            meal: logged,
            lifecycle: makeLifecycle(database: database)
        )
        let item = try XCTUnwrap(logged.items.first)
        editor.changeAmount(of: item, to: 2)
        XCTAssertNil(editor.errorMessage)

        let firstSave = Task { try await editor.save() }
        while !editor.isSaving {
            await Task.yield()
        }
        // A concurrent save must report failure rather than returning the
        // in-memory meal: the caller dismisses on a returned value, and would
        // close the editor while the real save is still in flight.
        var rejectedError: (any Error)?
        do {
            _ = try await editor.save()
            XCTFail("A save while another is in flight should not report success")
        } catch {
            rejectedError = error
        }
        releaseWrite.signal()

        let saved = try await firstSave.value
        try await blockedWriter.value
        XCTAssertEqual(rejectedError as? LoggedMealEditorError, .saveInProgress)
        XCTAssertEqual(saved.id, logged.id)
        let itemWrites = try await database.writer.write { db in
            try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM mealItemWrites") ?? 0
        }
        XCTAssertEqual(itemWrites, 1, "The rejected commit must not write the meal a second time.")
        XCTAssertEqual(try store.daySnapshot(on: day).meals.map(\.id), [logged.id])
        XCTAssertEqual(try store.totalConfirmedCalories(on: day), 1_300)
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
        try LoggedMealFixture.save(
            into: database,
            name: "Breakfast",
            calories: 600,
            localDay: target.localDay,
            consumedAt: Date(timeIntervalSince1970: 1_768_867_200)
        )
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

    func testLedgerSnapshotCombinesUnresolvedAndConfirmedRowsWithConfirmedOnlyTotals() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let day = "2026-07-21"
        let sharedTime = Date(timeIntervalSince1970: 1_753_056_000)
        let confirmedID = UUID(uuidString: "00000000-0000-0000-0000-000000000001")!
        let pendingID = UUID(uuidString: "00000000-0000-0000-0000-000000000002")!
        try store.saveConfirmed(Meal(
            id: confirmedID,
            consumedAt: sharedTime,
            localDay: day,
            mode: .manual,
            state: .confirmed,
            items: [MealItem(
                id: UUID(),
                name: "Breakfast",
                amount: 1,
                unit: "meal",
                calories: 420,
                proteinGrams: 20,
                carbohydrateGrams: 40,
                fatGrams: 12,
                confidence: .high
            )],
            calorieRange: CalorieRange(lower: 420, upper: 420),
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: sharedTime
        ))
        let queue = try makeQuickLogQueue(database: database, now: sharedTime)
        let acceptance = try await queue.acceptQuickLog(
            mealID: pendingID,
            hints: "turkey sandwich",
            consumedAt: sharedTime,
            localDay: day
        )

        let snapshot = try store.daySnapshot(on: day)

        XCTAssertEqual(snapshot.entries.map(\.id), [pendingID, confirmedID])
        XCTAssertEqual(snapshot.meals.map(\.id), [confirmedID])
        XCTAssertEqual(snapshot.confirmedCalories, 420)
        XCTAssertEqual(snapshot.macroSummary.protein.knownGrams, 20)
        guard case .unresolved(let unresolved) = snapshot.entries.first else {
            return XCTFail("Expected unresolved quick log first")
        }
        XCTAssertEqual(unresolved.requestID, acceptance.requestID)
        XCTAssertEqual(unresolved.description, "turkey sandwich")
        XCTAssertEqual(unresolved.presentationState, .analyzing)
    }

    func testLedgerMapsAutomaticAndManualRetryWithoutAddingTotals() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let day = "2026-07-21"
        let now = Date(timeIntervalSince1970: 1_753_056_000)
        let queue = try makeQuickLogQueue(database: database, now: now)
        let automatic = try await queue.acceptQuickLog(
            hints: "automatic retry",
            consumedAt: now.addingTimeInterval(1),
            localDay: day
        )
        let manual = try await queue.acceptQuickLog(
            hints: "manual retry",
            consumedAt: now,
            localDay: day
        )
        let retryAt = now.addingTimeInterval(60)
        try await database.writer.write { db in
            try db.execute(
                sql: """
                UPDATE pendingAnalyses
                SET attemptCount = 1, nextAttemptAt = ?, lastErrorCode = ?, status = ?
                WHERE requestId = ?
                """,
                arguments: [
                    retryAt,
                    "network_-1009",
                    PendingAnalysisStatus.pending.rawValue,
                    automatic.requestID.uuidString,
                ]
            )
            try db.execute(
                sql: """
                UPDATE pendingAnalyses
                SET attemptCount = 4, nextAttemptAt = NULL, lastErrorCode = ?, status = ?
                WHERE requestId = ?
                """,
                arguments: [
                    "server_500",
                    PendingAnalysisStatus.manualRetry.rawValue,
                    manual.requestID.uuidString,
                ]
            )
        }

        let snapshot = try store.daySnapshot(on: day)
        let unresolved = snapshot.entries.compactMap { entry -> QuickLogLedgerEntry? in
            guard case .unresolved(let quickLog) = entry else { return nil }
            return quickLog
        }

        XCTAssertEqual(snapshot.confirmedCalories, 0)
        XCTAssertEqual(
            unresolved.first { $0.requestID == automatic.requestID }?.presentationState,
            .automaticRetry(nextAttemptAt: retryAt)
        )
        XCTAssertEqual(
            unresolved.first { $0.requestID == manual.requestID }?.presentationState,
            .manualRetryRequired
        )
    }

    func testPriorDayPendingHandoffKeepsIdentityUpdatesTotalsOnceAndRefreshesRailMarker() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let day = "2026-07-20"
        let consumedAt = Date(timeIntervalSince1970: 1_752_969_600)
        let confirmedAt = consumedAt.addingTimeInterval(86_400)
        let queue = try makeQuickLogQueue(
            database: database,
            now: confirmedAt,
            analyzer: TodayQuickLogAnalyzer()
        )
        let acceptance = try await queue.acceptQuickLog(
            hints: "late soup",
            consumedAt: consumedAt,
            localDay: day
        )
        let model = TodayViewModel(mealStore: store, localDay: day)
        await model.start()
        await model.loadRail(around: day, daysBack: 1, daysForward: 1)
        await eventually {
            model.daySummaries.first { $0.localDay == day }?.unresolvedQuickLogCount == 1
        }
        XCTAssertEqual(model.ledgerEntries.map(\.id), [acceptance.mealID])
        XCTAssertEqual(model.confirmedCalories, 0)

        await queue.process(requestID: acceptance.requestID)
        await eventually {
            model.meals.first?.id == acceptance.mealID
                && model.confirmedCalories == 510
                && model.daySummaries.first { $0.localDay == day }?.unresolvedQuickLogCount == 0
        }

        XCTAssertEqual(model.ledgerEntries.map(\.id), [acceptance.mealID])
        XCTAssertEqual(model.meals.first?.localDay, day)
        XCTAssertEqual(model.meals.first?.consumedAt, consumedAt)
        XCTAssertEqual(model.confirmedCalories, 510)
        let summary = try XCTUnwrap(model.daySummaries.first { $0.localDay == day })
        XCTAssertEqual(summary.entryCount, 1)
        XCTAssertEqual(summary.confirmedCalories, 510)
    }

    private func makeQuickLogQueue(
        database: AppDatabase,
        now: Date,
        analyzer: any MealAnalyzing = UnavailableMealAnalyzer()
    ) throws -> PendingAnalysisQueue {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return PendingAnalysisQueue(
            database: database,
            analyzer: analyzer,
            imageDirectory: directory,
            fixedNow: now
        )
    }

    private func eventually(
        _ predicate: @escaping @MainActor () -> Bool,
        file: StaticString = #filePath,
        line: UInt = #line
    ) async {
        for _ in 0..<300 {
            if predicate() { return }
            await Task.yield()
        }
        XCTFail("Condition was not satisfied", file: file, line: line)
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
        try logMeal(in: database, on: target.localDay, calories: 1_340)

        await today.refresh()

        XCTAssertEqual(today.calorieBalance, .remaining(1_160))
        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log · 1,160 left")
    }

    func testBalanceReportsTheOvershootOnceTheTargetIsPassed() async throws {
        let database = try AppDatabase.inMemory()
        let target = makeTarget(kilocalories: 2_320)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: MealStore(database: database), localDay: target.localDay)
        try logMeal(in: database, on: target.localDay, calories: 2_500)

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
        try logMeal(in: database, on: target.localDay, calories: 2_000)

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

        try logMeal(in: database, on: target.localDay, calories: 650)
        await today.refresh()

        XCTAssertEqual(LogPill(balance: today.calorieBalance, action: {}).label, "Log · 1,350 left")
    }

    @discardableResult
    private func logMeal(
        in database: AppDatabase,
        on localDay: String,
        calories: Double
    ) throws -> Meal {
        try LoggedMealFixture.save(
            into: database,
            name: "Meal",
            calories: calories,
            localDay: localDay,
            consumedAt: Date(timeIntervalSince1970: 1_753_056_000)
        )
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

private actor TodayQuickLogAnalyzer: MealAnalyzing {
    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        AnalyzerResult(
            schemaVersion: 3,
            model: "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4",
            items: [AnalyzerMealItem(
                name: "Late soup",
                amount: 1,
                unit: "bowl",
                calories: 510,
                proteinGrams: 24,
                carbohydrateGrams: 62,
                fatGrams: 18,
                confidence: .medium
            )],
            nutritionLabel: nil,
            calorieRange: CalorieRange(lower: 510, upper: 510),
            clarificationPrompts: []
        )
    }
}
