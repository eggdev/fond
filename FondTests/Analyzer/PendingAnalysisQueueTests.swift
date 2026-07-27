import Foundation
import GRDB
import XCTest
@testable import Fond

private let testModelProvenance = "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4"

final class PendingAnalysisQueueTests: XCTestCase {
    func testPersistsDraftAndReplayFieldsBeforeFirstNetworkCall() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let analyzer = ScriptedMealAnalyzer(steps: [.success(mealResult())])
        await analyzer.setInspection {
            let evidence = try fixture.database.writer.read { db in
                (
                    try String.fetchOne(db, sql: "SELECT state FROM meals WHERE id = ?", arguments: [mealID.uuidString]),
                    try Row.fetchOne(db, sql: "SELECT * FROM pendingAnalyses WHERE mealId = ?", arguments: [mealID.uuidString])
                )
            }
            XCTAssertEqual(evidence.0, MealState.pendingAnalysis.rawValue)
            let row = try XCTUnwrap(evidence.1)
            XCTAssertEqual(row["imageRelativePath"], imageURL.lastPathComponent)
            XCTAssertEqual(row["mode"], MealCaptureMode.meal.rawValue)
            XCTAssertEqual(row["hints"], "olive oil used")
            XCTAssertEqual(row["status"], PendingAnalysisStatus.processing.rawValue)
            XCTAssertEqual(
                row["confirmationPolicy"],
                PendingAnalysisConfirmationPolicy.confirmationRequired.rawValue
            )
        }
        let queue = fixture.queue(analyzer: analyzer)

        let requestID = try await queue.enqueue(
            mealID: mealID,
            imageURL: imageURL,
            mode: .meal,
            hints: "olive oil used"
        )

        XCTAssertNotNil(try fixture.mealStore.fetchMeal(id: mealID))
        let storedSnapshot = await queue.snapshot(requestID: requestID)
        let snapshot = try XCTUnwrap(storedSnapshot)
        XCTAssertEqual(snapshot.status, .completed)
        XCTAssertEqual(snapshot.confirmationPolicy, .confirmationRequired)
        XCTAssertEqual(try fixture.mealStore.fetchMeal(id: mealID)?.state, .awaitingConfirmation)
    }

    func testTextOnlyMealPersistsDescriptionAndAnalyzesWithoutAnImage() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let analyzer = ScriptedMealAnalyzer(steps: [.success(mealResult())])
        let queue = fixture.queue(analyzer: analyzer)

        let requestID = try fixture.insertLegacyTextRequest(
            mealID: mealID,
            hints: "Lunch: turkey sandwich, apple, and sparkling water"
        )
        await queue.process(requestID: requestID)

        let storedSnapshot = await queue.snapshot(requestID: requestID)
        let snapshot = try XCTUnwrap(storedSnapshot)
        XCTAssertNil(snapshot.imageRelativePath)
        XCTAssertEqual(snapshot.mode, .meal)
        XCTAssertEqual(snapshot.hints, "Lunch: turkey sandwich, apple, and sparkling water")
        XCTAssertEqual(snapshot.confirmationPolicy, .confirmationRequired)
        XCTAssertNil(try fixture.mealStore.fetchMeal(id: mealID)?.imageRelativePath)
        let imagePresence = await analyzer.observedImagePresence()
        let observedHints = await analyzer.observedHints()
        XCTAssertEqual(imagePresence, [false])
        XCTAssertEqual(
            observedHints,
            ["Lunch: turkey sandwich, apple, and sparkling water"]
        )
    }

    func testRelaunchRecoveryUsesOneFiveThirtyMinuteRetriesThenManualOnly() async throws {
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        let fixture = try QueueFixture(now: start)
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let analyzer = ScriptedMealAnalyzer(steps: [
            .failure(.networkUnavailable),
            .failure(.networkUnavailable),
            .failure(.server(statusCode: 503)),
            .failure(.server(statusCode: 503)),
        ])

        let requestID = try await fixture.queue(analyzer: analyzer).enqueue(
            mealID: mealID,
            imageURL: imageURL,
            mode: .meal,
            hints: nil
        )
        let initialSnapshot = await fixture.queue(analyzer: analyzer).snapshot(requestID: requestID)
        var snapshot = try XCTUnwrap(initialSnapshot)
        XCTAssertEqual(snapshot.attemptCount, 1)
        XCTAssertEqual(snapshot.nextAttemptAt, start.addingTimeInterval(60))
        XCTAssertEqual(snapshot.status, .pending)

        let afterOneMinute = fixture.queue(analyzer: analyzer, now: start.addingTimeInterval(60))
        await afterOneMinute.processEligible(now: start.addingTimeInterval(60))
        let oneMinuteSnapshot = await afterOneMinute.snapshot(requestID: requestID)
        snapshot = try XCTUnwrap(oneMinuteSnapshot)
        XCTAssertEqual(snapshot.attemptCount, 2)
        XCTAssertEqual(snapshot.nextAttemptAt, start.addingTimeInterval(60 + 5 * 60))

        let afterFiveMinutes = fixture.queue(analyzer: analyzer, now: start.addingTimeInterval(360))
        await afterFiveMinutes.processEligible(now: start.addingTimeInterval(360))
        let fiveMinuteSnapshot = await afterFiveMinutes.snapshot(requestID: requestID)
        snapshot = try XCTUnwrap(fiveMinuteSnapshot)
        XCTAssertEqual(snapshot.attemptCount, 3)
        XCTAssertEqual(snapshot.nextAttemptAt, start.addingTimeInterval(360 + 30 * 60))

        let afterThirtyMinutes = fixture.queue(analyzer: analyzer, now: start.addingTimeInterval(2_160))
        await afterThirtyMinutes.processEligible(now: start.addingTimeInterval(2_160))
        let thirtyMinuteSnapshot = await afterThirtyMinutes.snapshot(requestID: requestID)
        snapshot = try XCTUnwrap(thirtyMinuteSnapshot)
        XCTAssertEqual(snapshot.attemptCount, 4)
        XCTAssertNil(snapshot.nextAttemptAt)
        XCTAssertEqual(snapshot.status, .manualRetry)
        let automaticCallCount = await analyzer.callCount()
        XCTAssertEqual(automaticCallCount, 4)
        XCTAssertTrue(FileManager.default.fileExists(atPath: imageURL.path))
        let transportRequestIDs = await analyzer.observedRequestIDs()
        XCTAssertEqual(transportRequestIDs.count, 4)
        XCTAssertEqual(Set(transportRequestIDs).count, 4)
        XCTAssertFalse(transportRequestIDs.contains(requestID))
    }

    func testManualRetryIsRequiredAfterScheduleIsExhausted() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let analyzer = ScriptedMealAnalyzer(steps: [
            .failure(.networkUnavailable), .failure(.networkUnavailable),
            .failure(.networkUnavailable), .failure(.networkUnavailable),
            .success(mealResult()),
        ])
        let queue = fixture.queue(analyzer: analyzer)
        let requestID = try await queue.enqueue(mealID: mealID, imageURL: imageURL, mode: .meal, hints: nil)
        for offset in [60.0, 360.0, 2_160.0] {
            await fixture.queue(analyzer: analyzer, now: fixture.now.addingTimeInterval(offset))
                .processEligible(now: fixture.now.addingTimeInterval(offset))
        }

        await fixture.queue(analyzer: analyzer, now: fixture.now.addingTimeInterval(99_000))
            .processEligible(now: fixture.now.addingTimeInterval(99_000))
        let exhaustedCallCount = await analyzer.callCount()
        XCTAssertEqual(exhaustedCallCount, 4)

        await queue.retryNow(requestID: requestID)
        let manualCallCount = await analyzer.callCount()
        XCTAssertEqual(manualCallCount, 5)
        XCTAssertEqual(try fixture.mealStore.fetchMeal(id: mealID)?.state, .awaitingConfirmation)
    }

    func testProcessEligibleClaimsRequestOnceAcrossConcurrentQueueActors() async throws {
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        let fixture = try QueueFixture(now: start)
        let mealID = UUID()
        let analyzer = ScriptedMealAnalyzer(steps: [
            .failure(.networkUnavailable),
            .success(mealResult()),
            .success(mealResult()),
        ], delayNanoseconds: 100_000_000)
        let requestID = try await fixture.queue(analyzer: analyzer).enqueue(
            mealID: mealID,
            imageURL: try fixture.writeJPEG(mealID: mealID),
            mode: .meal,
            hints: nil
        )
        let now = start.addingTimeInterval(60)
        let first = fixture.queue(analyzer: analyzer, now: now)
        let second = fixture.queue(analyzer: analyzer, now: now)

        async let firstRun: Void = first.processEligible(now: now)
        async let secondRun: Void = second.processEligible(now: now)
        _ = await (firstRun, secondRun)

        let concurrentCallCount = await analyzer.callCount()
        let concurrentSnapshot = await first.snapshot(requestID: requestID)
        XCTAssertEqual(concurrentCallCount, 2)
        XCTAssertEqual(try XCTUnwrap(concurrentSnapshot).status, .completed)
    }

    func testSuccessAndResultApplicationAreIdempotent() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let analyzer = ScriptedMealAnalyzer(steps: [
            .success(mealResult(calories: 540)),
            .success(mealResult(calories: 999)),
        ])
        let queue = fixture.queue(analyzer: analyzer)
        let requestID = try await queue.enqueue(
            mealID: mealID,
            imageURL: try fixture.writeJPEG(mealID: mealID),
            mode: .meal,
            hints: nil
        )

        await queue.process(requestID: requestID)
        await queue.retryNow(requestID: requestID)

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: mealID))
        XCTAssertEqual(meal.items.first?.calories, 540)
        XCTAssertEqual(meal.state, .awaitingConfirmation)
        let idempotentCallCount = await analyzer.callCount()
        XCTAssertEqual(idempotentCallCount, 1)
    }

    func testMalformedResponseRetainsDraftAndImageForRetry() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let analyzer = ScriptedMealAnalyzer(steps: [.failure(.invalidResponse)])
        let queue = fixture.queue(analyzer: analyzer)

        let requestID = try await queue.enqueue(
            mealID: mealID,
            imageURL: imageURL,
            mode: .meal,
            hints: nil
        )

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: mealID))
        XCTAssertEqual(meal.state, .pendingAnalysis)
        XCTAssertTrue(meal.items.isEmpty)
        let failedSnapshot = await queue.snapshot(requestID: requestID)
        XCTAssertEqual(try XCTUnwrap(failedSnapshot).status, .pending)
        XCTAssertTrue(FileManager.default.fileExists(atPath: imageURL.path))
    }

    func testLatestRecoverableRequestFindsDurableDraftForRelaunch() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let queue = fixture.queue(
            analyzer: ScriptedMealAnalyzer(steps: [.failure(.networkUnavailable)])
        )

        let requestID = try await queue.enqueue(
            mealID: mealID,
            imageURL: imageURL,
            mode: .meal,
            hints: nil
        )

        let recoverableRequestID = await queue.latestRecoverableRequestID()
        XCTAssertEqual(recoverableRequestID, requestID)
    }
    func testLatestRecoverableRequestFindsCompletedUnconfirmedCandidate() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let queue = fixture.queue(analyzer: ScriptedMealAnalyzer(steps: [.success(mealResult())]))
        let requestID = try await queue.enqueue(
            mealID: mealID,
            imageURL: try fixture.writeJPEG(mealID: mealID),
            mode: .meal,
            hints: nil
        )

        let recoverableRequestID = await queue.latestRecoverableRequestID()

        XCTAssertEqual(recoverableRequestID, requestID)
        let completedSnapshot = await queue.snapshot(requestID: requestID)
        XCTAssertEqual(completedSnapshot?.status, .completed)
        XCTAssertEqual(try fixture.mealStore.fetchMeal(id: mealID)?.state, .awaitingConfirmation)
    }

    func testDatabaseInsertFailureRemovesNewUnreferencedImageImmediately() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        try await fixture.database.writer.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (id, consumedAt, localDay, mode, state)
                VALUES (?, ?, '2026-07-21', 'manual', 'confirmed')
                """,
                arguments: [mealID.uuidString, fixture.now]
            )
        }
        let queue = fixture.queue(analyzer: ScriptedMealAnalyzer(steps: []))
        let jpeg = Data([0xff, 0xd8, 0xff, 0xd9])
        let imageURL = fixture.directory.appending(
            path: "\(mealID.uuidString.lowercased()).jpg",
            directoryHint: .notDirectory
        )

        do {
            _ = try await queue.enqueue(
                mealID: mealID,
                processedJPEG: jpeg,
                mode: .meal,
                hints: nil
            )
            XCTFail("Expected duplicate meal failure")
        } catch PendingAnalysisQueueError.duplicateMeal {
            // Expected.
        }

        XCTAssertFalse(FileManager.default.fileExists(atPath: imageURL.path))
    }

    func testOrphanReconciliationDeletesOnlyOldUnreferencedAppOwnedJPEGs() async throws {
        let fixture = try QueueFixture()
        let referencedMealID = UUID()
        let referencedURL = try fixture.writeJPEG(mealID: referencedMealID)
        try await fixture.database.writer.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (
                    id, consumedAt, localDay, mode, state, imageRelativePath
                ) VALUES (?, ?, '2026-07-21', 'meal', 'pendingAnalysis', ?)
                """,
                arguments: [referencedMealID.uuidString, fixture.now, referencedURL.lastPathComponent]
            )
        }
        let oldOrphan = try fixture.writeJPEG(mealID: UUID())
        let newOrphan = try fixture.writeJPEG(mealID: UUID())
        let unrelated = fixture.directory.appending(path: "export.jpg")
        try Data([0xff, 0xd8, 0xff, 0xd9]).write(to: unrelated)
        let oldDate = fixture.now.addingTimeInterval(-7_200)
        try FileManager.default.setAttributes(
            [.modificationDate: oldDate],
            ofItemAtPath: oldOrphan.path
        )
        try FileManager.default.setAttributes(
            [.modificationDate: oldDate],
            ofItemAtPath: referencedURL.path
        )
        try FileManager.default.setAttributes(
            [.modificationDate: oldDate],
            ofItemAtPath: unrelated.path
        )

        await fixture.queue(analyzer: ScriptedMealAnalyzer(steps: []))
            .reconcileOrphanedImages(now: fixture.now, gracePeriod: 3_600)

        XCTAssertFalse(FileManager.default.fileExists(atPath: oldOrphan.path))
        XCTAssertTrue(FileManager.default.fileExists(atPath: newOrphan.path))
        XCTAssertTrue(FileManager.default.fileExists(atPath: referencedURL.path))
        XCTAssertTrue(FileManager.default.fileExists(atPath: unrelated.path))
    }

    func testActiveRequestIsNotReclaimedDuringAuthorizedTransportWindow() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let analyzer = LeaseReplacementAnalyzer()
        let queue = fixture.queue(analyzer: analyzer)
        let enqueueTask = Task {
            try await queue.enqueue(
                mealID: mealID,
                imageURL: imageURL,
                mode: .meal,
                hints: nil
            )
        }
        while await analyzer.callCount() == 0 {
            await Task.yield()
        }

        await queue.processEligible(now: fixture.now.addingTimeInterval(5 * 60))

        let callCount = await analyzer.callCount()
        XCTAssertEqual(callCount, 1)
        await analyzer.releaseFirstCall()
        _ = try await enqueueTask.value
    }

    func testRetryNowReplacesActiveLeaseAndStaleWorkerCannotApply() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let imageURL = try fixture.writeJPEG(mealID: mealID)
        let analyzer = LeaseReplacementAnalyzer()
        let queue = fixture.queue(analyzer: analyzer)
        let enqueueTask = Task {
            try await queue.enqueue(
                mealID: mealID,
                imageURL: imageURL,
                mode: .meal,
                hints: nil
            )
        }
        while await analyzer.callCount() == 0 {
            await Task.yield()
        }
        let requestID = try await fixture.database.writer.read { db in
            try XCTUnwrap(
                String.fetchOne(db, sql: "SELECT requestId FROM pendingAnalyses")
                    .flatMap(UUID.init(uuidString:))
            )
        }

        await queue.retryNow(requestID: requestID)
        let retryCallCount = await analyzer.callCount()
        XCTAssertEqual(retryCallCount, 2)
        await analyzer.releaseFirstCall()
        let enqueuedRequestID = try await enqueueTask.value
        XCTAssertEqual(enqueuedRequestID, requestID)

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: mealID))
        XCTAssertEqual(meal.items.first?.calories, 680)
        let snapshot = await queue.snapshot(requestID: requestID)
        XCTAssertEqual(snapshot?.status, .completed)
    }

    func testQuickLogAcceptanceCommitsCanonicalIntentBeforeAnalysis() async throws {
        let acceptedAt = Date(timeIntervalSince1970: 1_700_000_000)
        let confirmedAt = acceptedAt.addingTimeInterval(90)
        let fixture = try QueueFixture(now: acceptedAt)
        let analyzer = ScriptedMealAnalyzer(steps: [.success(multiItemMealResult())])
        let mealID = UUID()
        let acceptance = try await fixture.queue(analyzer: analyzer).acceptQuickLog(
            mealID: mealID,
            hints: "  turkey sandwich and an apple  ",
            consumedAt: acceptedAt,
            localDay: "2023-11-14"
        )

        XCTAssertEqual(acceptance.mealID, mealID)
        let preAnalysisCallCount = await analyzer.callCount()
        XCTAssertEqual(preAnalysisCallCount, 0)
        let storedPending = await fixture.queue(analyzer: analyzer)
            .snapshot(requestID: acceptance.requestID)
        let pending = try XCTUnwrap(storedPending)
        XCTAssertEqual(pending.mealID, mealID)
        XCTAssertEqual(pending.hints, "turkey sandwich and an apple")
        XCTAssertEqual(pending.confirmationPolicy, .autoConfirm)
        XCTAssertEqual(pending.status, .pending)
        let shell = try XCTUnwrap(fixture.mealStore.fetchMeal(id: mealID))
        XCTAssertEqual(shell.consumedAt, acceptedAt)
        XCTAssertEqual(shell.localDay, "2023-11-14")
        XCTAssertEqual(shell.state, .pendingAnalysis)
        XCTAssertTrue(shell.items.isEmpty)

        let completingQueue = fixture.queue(analyzer: analyzer, now: confirmedAt)
        await completingQueue.process(requestID: acceptance.requestID)

        let confirmed = try XCTUnwrap(fixture.mealStore.fetchMeal(id: mealID))
        XCTAssertEqual(confirmed.id, mealID)
        XCTAssertEqual(confirmed.consumedAt, acceptedAt)
        XCTAssertEqual(confirmed.localDay, "2023-11-14")
        XCTAssertEqual(confirmed.state, .confirmed)
        XCTAssertEqual(confirmed.items.map(\.name), ["Turkey sandwich", "Apple"])
        XCTAssertEqual(confirmed.items.map(\.calories), [410, 95])
        XCTAssertEqual(confirmed.macroSummary.protein.knownGrams, 31.5)
        XCTAssertEqual(confirmed.macroSummary.carbohydrate.knownGrams, 67)
        XCTAssertEqual(confirmed.macroSummary.fat.knownGrams, 13.3)
        XCTAssertEqual(confirmed.calorieRange, CalorieRange(lower: 505, upper: 505))
        XCTAssertEqual(confirmed.confirmedAt, confirmedAt)
        XCTAssertEqual(confirmed.analysisSchemaVersion, 3)
        let completedStatus = await completingQueue
            .snapshot(requestID: acceptance.requestID)?.status
        XCTAssertEqual(completedStatus, .completed)
    }

    func testQuickLogAcceptanceRejectsInvalidTextWithoutWritingEitherRow() async throws {
        for hints in ["   \n\t", String(repeating: "a", count: 2_001)] {
            let fixture = try QueueFixture()
            let analyzer = ScriptedMealAnalyzer(steps: [])

            do {
                _ = try await fixture.queue(analyzer: analyzer).acceptQuickLog(hints: hints)
                XCTFail("Expected invalid quick-log text")
            } catch {
                XCTAssertEqual(error as? PendingAnalysisQueueError, .invalidHints)
            }

            let counts = try await fixture.database.writer.read { db in
                (
                    try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM meals") ?? -1,
                    try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM pendingAnalyses") ?? -1
                )
            }
            XCTAssertEqual(counts.0, 0)
            XCTAssertEqual(counts.1, 0)
        }
    }

    func testQuickLogAcceptanceRollsBackMealWhenRequestInsertFails() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [])
        try await fixture.database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_quick_log_request
                BEFORE INSERT ON pendingAnalyses
                BEGIN
                    SELECT RAISE(ABORT, 'injected request failure');
                END
                """)
        }

        await XCTAssertThrowsErrorAsync {
            _ = try await fixture.queue(analyzer: analyzer).acceptQuickLog(hints: "lentil soup")
        }
        let counts = try await fixture.database.writer.read { db in
            (
                try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM meals") ?? -1,
                try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM pendingAnalyses") ?? -1
            )
        }
        XCTAssertEqual(counts.0, 0)
        XCTAssertEqual(counts.1, 0)
    }

    func testQuickLogMealIdentityMakesRepeatedAcceptanceAtomicWithoutTapIdempotency() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [])
        let mealID = UUID()
        let first = try await fixture.queue(analyzer: analyzer).acceptQuickLog(
            mealID: mealID,
            hints: "lentil soup"
        )

        do {
            _ = try await fixture.queue(analyzer: analyzer).acceptQuickLog(
                mealID: mealID,
                hints: "lentil soup"
            )
            XCTFail("Expected duplicate identity to be rejected")
        } catch {
            XCTAssertEqual(error as? PendingAnalysisQueueError, .duplicateMeal)
        }

        let identities = try fixture.database.writer.read { db in
            try Row.fetchOne(
                db,
                sql: """
                SELECT
                    COUNT(DISTINCT meals.id) AS mealCount,
                    COUNT(DISTINCT pendingAnalyses.requestId) AS requestCount,
                    MIN(pendingAnalyses.requestId) AS requestId
                FROM meals
                JOIN pendingAnalyses ON pendingAnalyses.mealId = meals.id
                """
            )
        }
        let row = try XCTUnwrap(identities)
        XCTAssertEqual(row["mealCount"] as Int, 1)
        XCTAssertEqual(row["requestCount"] as Int, 1)
        XCTAssertEqual(row["requestId"] as String, first.requestID.uuidString)
    }

    func testInvalidQuickLogNutritionRollsBackTerminalWrites() async throws {
        let invalidResults = [
            mealResult(calories: -1),
            mealResult(proteinGrams: -.infinity),
            mealResult(carbohydrateGrams: .greatestFiniteMagnitude, secondCarbohydrateGrams: .greatestFiniteMagnitude),
        ]

        for result in invalidResults {
            let fixture = try QueueFixture()
            let analyzer = ScriptedMealAnalyzer(steps: [.success(result)])
            let queue = fixture.queue(analyzer: analyzer)
            let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")

            await queue.process(requestID: acceptance.requestID)

            let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
            XCTAssertEqual(meal.state, .pendingAnalysis)
            XCTAssertTrue(meal.items.isEmpty)
            let storedRequest = await queue.snapshot(requestID: acceptance.requestID)
            let request = try XCTUnwrap(storedRequest)
            XCTAssertNotEqual(request.status, .completed)
            XCTAssertNil(request.result)
        }
    }

    func testAutoConfirmMealCompareAndSwapFailureRollsBackItemsAndCompletion() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [.success(multiItemMealResult())])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "sandwich and apple")
        try await fixture.database.writer.write { db in
            try db.execute(
                sql: "UPDATE meals SET state = ? WHERE id = ?",
                arguments: [MealState.draft.rawValue, acceptance.mealID.uuidString]
            )
        }

        await queue.process(requestID: acceptance.requestID)

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(meal.state, .draft)
        XCTAssertTrue(meal.items.isEmpty)
        XCTAssertNil(meal.confirmedAt)
        let storedRequest = await queue.snapshot(requestID: acceptance.requestID)
        let request = try XCTUnwrap(storedRequest)
        XCTAssertNotEqual(request.status, .completed)
        XCTAssertNil(request.result)
    }

    func testAutoConfirmWriterFailureRollsBackItemsMealAndCompletion() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [.success(multiItemMealResult())])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "sandwich and apple")
        try await fixture.database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_quick_log_confirmation
                BEFORE UPDATE OF state ON meals
                WHEN NEW.state = 'confirmed'
                BEGIN
                    SELECT RAISE(ABORT, 'injected confirmation failure');
                END
                """)
        }

        await queue.process(requestID: acceptance.requestID)

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(meal.state, .pendingAnalysis)
        XCTAssertTrue(meal.items.isEmpty)
        XCTAssertNil(meal.confirmedAt)
        let storedRequest = await queue.snapshot(requestID: acceptance.requestID)
        let request = try XCTUnwrap(storedRequest)
        XCTAssertNotEqual(request.status, .completed)
        XCTAssertNil(request.result)
    }

    func testRequestCompletionFailureRollsBackConfirmedMealAndItems() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [.success(multiItemMealResult())])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "sandwich and apple")
        try await fixture.database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_quick_log_request_completion
                BEFORE UPDATE OF status ON pendingAnalyses
                WHEN NEW.status = 'completed'
                BEGIN
                    SELECT RAISE(ABORT, 'injected completion failure');
                END
                """)
        }

        await queue.process(requestID: acceptance.requestID)

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(meal.state, .pendingAnalysis)
        XCTAssertTrue(meal.items.isEmpty)
        XCTAssertNil(meal.confirmedAt)
        let storedRequest = await queue.snapshot(requestID: acceptance.requestID)
        let request = try XCTUnwrap(storedRequest)
        XCTAssertNotEqual(request.status, .completed)
        XCTAssertNil(request.result)
    }

    func testUnknownOrMalformedPolicyFailsClosedForDecodeRecoveryAndApply() async throws {
        for rawPolicy in ["futurePolicy", " autoConfirm", "AUTOConfirm"] {
            let fixture = try QueueFixture()
            let analyzer = ScriptedMealAnalyzer(steps: [.success(mealResult())])
            let queue = fixture.queue(analyzer: analyzer)
            let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
            try await fixture.database.writer.write { db in
                try db.execute(sql: "PRAGMA ignore_check_constraints = ON")
                try db.execute(
                    sql: "UPDATE pendingAnalyses SET confirmationPolicy = ? WHERE requestId = ?",
                    arguments: [rawPolicy, acceptance.requestID.uuidString]
                )
                try db.execute(sql: "PRAGMA ignore_check_constraints = OFF")
            }

            let decodedPolicy = await queue
                .snapshot(requestID: acceptance.requestID)?.confirmationPolicy
            XCTAssertEqual(decodedPolicy, .confirmationRequired)
            await queue.process(requestID: acceptance.requestID)

            let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
            XCTAssertEqual(meal.state, .awaitingConfirmation)
            XCTAssertNil(meal.confirmedAt)
            let recoverableRequestID = await queue.latestRecoverableRequestID()
            XCTAssertEqual(recoverableRequestID, acceptance.requestID)
        }
    }

    func testNullPolicyFailsClosedForDecodeRecoveryAndApplyInLowLevelCorruption() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [.success(mealResult())])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
        try await fixture.database.writer.write { db in
            try db.execute(sql: """
                CREATE TABLE pendingAnalyses_unchecked
                AS SELECT * FROM pendingAnalyses
                """)
            try db.execute(sql: "DROP TABLE pendingAnalyses")
            try db.execute(sql: """
                ALTER TABLE pendingAnalyses_unchecked
                RENAME TO pendingAnalyses
                """)
            try db.execute(
                sql: "UPDATE pendingAnalyses SET confirmationPolicy = NULL WHERE requestId = ?",
                arguments: [acceptance.requestID.uuidString]
            )
        }

        let decodedPolicy = await queue
            .snapshot(requestID: acceptance.requestID)?.confirmationPolicy
        let recoverableRequestID = await queue.latestRecoverableRequestID()
        XCTAssertEqual(decodedPolicy, .confirmationRequired)
        XCTAssertEqual(recoverableRequestID, acceptance.requestID)

        await queue.process(requestID: acceptance.requestID)

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(meal.state, .awaitingConfirmation)
        XCTAssertNil(meal.confirmedAt)
    }

    func testQuickLogResultAndCancellationAreIdempotentAndMealBound() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [
            .success(mealResult(calories: 540)),
            .success(mealResult(calories: 999)),
        ])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
        await queue.process(requestID: acceptance.requestID)
        await queue.process(requestID: acceptance.requestID)

        let analysisCallCount = await analyzer.callCount()
        XCTAssertEqual(analysisCallCount, 1)
        XCTAssertEqual(
            try fixture.mealStore.fetchMeal(id: acceptance.mealID)?.items.first?.calories,
            540
        )
        await XCTAssertThrowsErrorAsync {
            _ = try await queue.cancelQuickLog(
                requestID: acceptance.requestID,
                mealID: UUID()
            )
        }
        XCTAssertNotNil(try fixture.mealStore.fetchMeal(id: acceptance.mealID))

        let deleted = try await queue.cancelQuickLog(
            requestID: acceptance.requestID,
            mealID: acceptance.mealID
        )
        XCTAssertEqual(deleted, .deleted)
        let alreadyAbsent = try await queue.cancelQuickLog(
            requestID: acceptance.requestID,
            mealID: acceptance.mealID
        )
        XCTAssertEqual(alreadyAbsent, .alreadyAbsent)
        XCTAssertNil(try fixture.mealStore.fetchMeal(id: acceptance.mealID))
        let deletedSnapshot = await queue.snapshot(requestID: acceptance.requestID)
        XCTAssertNil(deletedSnapshot)
    }

    func testCancelFirstPreventsLeasedWorkerFromRecreatingQuickLog() async throws {
        let fixture = try QueueFixture()
        let analyzer = LeaseReplacementAnalyzer()
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
        let processing = Task {
            await queue.process(requestID: acceptance.requestID)
        }
        while await analyzer.callCount() == 0 {
            await Task.yield()
        }

        let cancellation = try await queue.cancelQuickLog(
            requestID: acceptance.requestID,
            mealID: acceptance.mealID
        )
        XCTAssertEqual(cancellation, .deleted)
        await analyzer.releaseFirstCall()
        await processing.value

        XCTAssertNil(try fixture.mealStore.fetchMeal(id: acceptance.mealID))
        let cancelledSnapshot = await queue.snapshot(requestID: acceptance.requestID)
        XCTAssertNil(cancelledSnapshot)
    }

    func testCancellationFailureRetainsMealAndRequest() async throws {
        let fixture = try QueueFixture()
        let analyzer = ScriptedMealAnalyzer(steps: [])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
        try await fixture.database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_quick_log_delete
                BEFORE DELETE ON meals
                BEGIN
                    SELECT RAISE(ABORT, 'injected deletion failure');
                END
                """)
        }

        await XCTAssertThrowsErrorAsync {
            _ = try await queue.cancelQuickLog(
                requestID: acceptance.requestID,
                mealID: acceptance.mealID
            )
        }

        XCTAssertNotNil(try fixture.mealStore.fetchMeal(id: acceptance.mealID))
        let retainedSnapshot = await queue.snapshot(requestID: acceptance.requestID)
        XCTAssertNotNil(retainedSnapshot)
    }

    func testQuickLogRetriesPreserveIntentPolicyAndIdentity() async throws {
        let start = Date(timeIntervalSince1970: 1_700_000_000)
        let fixture = try QueueFixture(now: start)
        let analyzer = ScriptedMealAnalyzer(steps: [
            .failure(.networkUnavailable),
            .failure(.networkUnavailable),
            .failure(.networkUnavailable),
            .failure(.networkUnavailable),
            .success(mealResult()),
        ])
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(
            hints: "  lentil soup  ",
            consumedAt: start,
            localDay: "2023-11-14"
        )
        await queue.process(requestID: acceptance.requestID)
        for offset in [60.0, 360.0, 2_160.0] {
            let retryQueue = fixture.queue(analyzer: analyzer, now: start.addingTimeInterval(offset))
            await retryQueue.processEligible(now: start.addingTimeInterval(offset))
        }

        let storedManual = await queue.snapshot(requestID: acceptance.requestID)
        let manual = try XCTUnwrap(storedManual)
        XCTAssertEqual(manual.status, .manualRetry)
        XCTAssertEqual(manual.mealID, acceptance.mealID)
        XCTAssertEqual(manual.hints, "lentil soup")
        XCTAssertEqual(manual.confirmationPolicy, .autoConfirm)
        let pendingMeal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(pendingMeal.consumedAt, start)
        XCTAssertEqual(pendingMeal.localDay, "2023-11-14")

        await queue.retryNow(requestID: acceptance.requestID)

        let storedCompleted = await queue.snapshot(requestID: acceptance.requestID)
        let completed = try XCTUnwrap(storedCompleted)
        XCTAssertEqual(completed.requestID, acceptance.requestID)
        XCTAssertEqual(completed.mealID, acceptance.mealID)
        XCTAssertEqual(completed.hints, "lentil soup")
        XCTAssertEqual(completed.confirmationPolicy, .autoConfirm)
        let confirmedMeal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(confirmedMeal.consumedAt, start)
        XCTAssertEqual(confirmedMeal.localDay, "2023-11-14")
        XCTAssertEqual(confirmedMeal.state, .confirmed)
    }

    func testConcurrentManualRetryCallsAreSingleFlightForTheRequest() async throws {
        let fixture = try QueueFixture()
        let analyzer = BlockingRetryAnalyzer()
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
        try await fixture.database.writer.write { db in
            try db.execute(
                sql: """
                UPDATE pendingAnalyses
                SET status = ?, nextAttemptAt = NULL, lastErrorCode = ?,
                    leaseToken = NULL, leaseExpiresAt = NULL
                WHERE requestId = ?
                """,
                arguments: [
                    PendingAnalysisStatus.manualRetry.rawValue,
                    "network",
                    acceptance.requestID.uuidString,
                ]
            )
        }

        async let firstRetry: Void = queue.retryNow(requestID: acceptance.requestID)
        while await analyzer.callCount() == 0 {
            await Task.yield()
        }
        async let repeatedRetry: Void = queue.retryNow(requestID: acceptance.requestID)
        for _ in 0..<50 { await Task.yield() }
        let callCountWhileBlocked = await analyzer.callCount()
        XCTAssertEqual(callCountWhileBlocked, 1)

        await analyzer.release()
        _ = await (firstRetry, repeatedRetry)
        let snapshot = await queue.snapshot(requestID: acceptance.requestID)
        XCTAssertEqual(snapshot?.status, .completed)
        XCTAssertEqual(
            try fixture.mealStore.fetchMeal(id: acceptance.mealID)?.state,
            .confirmed
        )
    }

    func testQuickLogRetryReplacementRejectsTheStaleLeaseResult() async throws {
        let fixture = try QueueFixture()
        let analyzer = LeaseReplacementAnalyzer()
        let queue = fixture.queue(analyzer: analyzer)
        let acceptance = try await queue.acceptQuickLog(hints: "grain bowl")
        let staleWorker = Task {
            await queue.process(requestID: acceptance.requestID)
        }
        while await analyzer.callCount() == 0 {
            await Task.yield()
        }

        await queue.retryNow(requestID: acceptance.requestID)
        await analyzer.releaseFirstCall()
        await staleWorker.value

        let meal = try XCTUnwrap(fixture.mealStore.fetchMeal(id: acceptance.mealID))
        XCTAssertEqual(meal.state, .confirmed)
        XCTAssertEqual(meal.items.first?.calories, 680)
        XCTAssertEqual(meal.calorieRange, CalorieRange(lower: 680, upper: 680))
        let snapshot = await queue.snapshot(requestID: acceptance.requestID)
        XCTAssertEqual(snapshot?.status, .completed)
    }

    @MainActor
    func testCoordinatorDeactivationLetsInFlightProcessingFinishWithoutRestarting() async {
        let queue = WakeObservingQueue(blockFirstProcess: true)
        let coordinator = AnalysisRetryCoordinator(queue: queue)
        coordinator.activate()
        while await queue.processCount() == 0 {
            await Task.yield()
        }

        coordinator.deactivate()
        coordinator.queueDidChange()
        await queue.releaseFirstProcess()
        for _ in 0..<50 { await Task.yield() }

        let deactivatedCount = await queue.processCount()
        let cancellationObserved = await queue.firstProcessObservedCancellation()
        XCTAssertEqual(deactivatedCount, 1)
        XCTAssertFalse(cancellationObserved)

        coordinator.activate()
        for _ in 0..<100 where await queue.processCount() < 2 {
            await Task.yield()
        }
        let reactivatedCount = await queue.processCount()
        XCTAssertEqual(reactivatedCount, 2)
        coordinator.deactivate()
    }

    @MainActor
    func testCoordinatorIgnoresQueueChangesWhileDeactivatedUntilActivation() async {
        let queue = WakeObservingQueue()
        let coordinator = AnalysisRetryCoordinator(queue: queue)

        coordinator.queueDidChange()
        for _ in 0..<20 { await Task.yield() }
        let deactivatedProcessCount = await queue.processCount()
        XCTAssertEqual(deactivatedProcessCount, 0)

        coordinator.activate()
        for _ in 0..<100 where await queue.processCount() == 0 {
            await Task.yield()
        }
        let activatedProcessCount = await queue.processCount()
        XCTAssertEqual(activatedProcessCount, 1)
        coordinator.deactivate()
    }

    @MainActor
    func testCoordinatorWakeDoesNotCancelOrOverlapInFlightProcessing() async {
        let queue = WakeObservingQueue(blockFirstProcess: true)
        let coordinator = AnalysisRetryCoordinator(queue: queue)
        coordinator.activate()
        while await queue.processCount() == 0 {
            await Task.yield()
        }

        coordinator.queueDidChange()
        for _ in 0..<20 { await Task.yield() }
        let processCountBeforeRelease = await queue.processCount()
        let concurrentCountBeforeRelease = await queue.maximumConcurrentProcessCount()
        let cancellationObserved = await queue.firstProcessObservedCancellation()
        XCTAssertEqual(processCountBeforeRelease, 1)
        XCTAssertEqual(concurrentCountBeforeRelease, 1)
        XCTAssertFalse(cancellationObserved)

        await queue.releaseFirstProcess()
        for _ in 0..<100 where await queue.processCount() < 2 {
            await Task.yield()
        }
        let finalProcessCount = await queue.processCount()
        let finalConcurrentCount = await queue.maximumConcurrentProcessCount()
        XCTAssertEqual(finalProcessCount, 2)
        XCTAssertEqual(finalConcurrentCount, 1)
        coordinator.deactivate()
    }
}

private struct QueueFixture {
    let database: AppDatabase
    let mealStore: MealStore
    let directory: URL
    let now: Date

    init(now: Date = Date(timeIntervalSince1970: 1_700_000_000)) throws {
        database = try AppDatabase.inMemory()
        mealStore = MealStore(database: database)
        directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        self.now = now
    }

    func queue(analyzer: any MealAnalyzing, now: Date? = nil) -> PendingAnalysisQueue {
        PendingAnalysisQueue(
            database: database,
            analyzer: analyzer,
            imageDirectory: directory,
            fixedNow: now ?? self.now
        )
    }

    func writeJPEG(mealID: UUID) throws -> URL {
        let url = directory.appending(path: "\(mealID.uuidString.lowercased()).jpg")
        try Data([0xff, 0xd8, 0xff, 0xd9]).write(to: url, options: .atomic)
        return url
    }

    func insertLegacyTextRequest(mealID: UUID, hints: String) throws -> UUID {
        let requestID = UUID()
        try database.writer.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (id, consumedAt, localDay, mode, state)
                VALUES (?, ?, ?, ?, ?)
                """,
                arguments: [
                    mealID.uuidString,
                    now,
                    LocalDay.identifier(for: now),
                    MealCaptureMode.meal.rawValue,
                    MealState.pendingAnalysis.rawValue,
                ]
            )
            try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, mode, hints, createdAt, updatedAt, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    requestID.uuidString,
                    mealID.uuidString,
                    MealCaptureMode.meal.rawValue,
                    hints,
                    now,
                    now,
                    PendingAnalysisStatus.pending.rawValue,
                ]
            )
        }
        return requestID
    }
}

private enum AnalyzerTestFailure: Error, Sendable {
    case networkUnavailable
    case server(statusCode: Int)
    case invalidResponse
}

private actor ScriptedMealAnalyzer: MealAnalyzing {
    enum Step: Sendable {
        case success(AnalyzerResult)
        case failure(AnalyzerTestFailure)
    }

    private var steps: [Step]

    private var calls = 0
    private var requestIDs: [UUID] = []
    private var inspection: (@Sendable () async throws -> Void)?
    private var imagePresence: [Bool] = []
    private var receivedHints: [String?] = []
    private let delayNanoseconds: UInt64

    init(steps: [Step], delayNanoseconds: UInt64 = 0) {
        self.steps = steps
        self.delayNanoseconds = delayNanoseconds
    }

    func setInspection(_ inspection: @escaping @Sendable () async throws -> Void) {
        self.inspection = inspection
    }

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        calls += 1
        requestIDs.append(requestID)
        imagePresence.append(imageData != nil)
        receivedHints.append(hints)
        try await inspection?()
        if delayNanoseconds > 0 {
            try await Task.sleep(nanoseconds: delayNanoseconds)
        }
        guard !steps.isEmpty else { throw AnalyzerTestFailure.server(statusCode: 500) }
        switch steps.removeFirst() {
        case .success(let result): return result
        case .failure(let failure): throw failure
        }
    }

    func callCount() -> Int { calls }
    func observedRequestIDs() -> [UUID] { requestIDs }
    func observedImagePresence() -> [Bool] { imagePresence }
    func observedHints() -> [String?] { receivedHints }
}

private actor BlockingRetryAnalyzer: MealAnalyzing {
    private var calls = 0
    private var continuation: CheckedContinuation<Void, Never>?

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        calls += 1
        await withCheckedContinuation { continuation in
            self.continuation = continuation
        }
        return mealResult()
    }

    func callCount() -> Int {
        calls
    }

    func release() {
        continuation?.resume()
        continuation = nil
    }
}

private actor LeaseReplacementAnalyzer: MealAnalyzing {
    private var calls = 0
    private var firstContinuation: CheckedContinuation<Void, Never>?

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        calls += 1
        if calls == 1 {
            await withCheckedContinuation { continuation in
                firstContinuation = continuation
            }
            return mealResult(calories: 111)
        }
        return mealResult(calories: 680)
    }

    func callCount() -> Int { calls }

    func releaseFirstCall() {
        firstContinuation?.resume()
        firstContinuation = nil
    }
}

private func mealResult(
    calories: Double = 540,
    proteinGrams: Double? = 22,
    carbohydrateGrams: Double? = 68,
    secondCarbohydrateGrams: Double? = nil
) -> AnalyzerResult {
    var items = [AnalyzerMealItem(
        name: "Grain bowl",
        amount: 1,
        unit: "bowl",
        calories: calories,
        proteinGrams: proteinGrams,
        carbohydrateGrams: carbohydrateGrams,
        fatGrams: 18,
        confidence: .medium
    )]
    if let secondCarbohydrateGrams {
        items.append(AnalyzerMealItem(
            name: "Side",
            amount: 1,
            unit: "serving",
            calories: 1,
            proteinGrams: 1,
            carbohydrateGrams: secondCarbohydrateGrams,
            fatGrams: 1,
            confidence: .medium
        ))
    }
    let lower = calories.isFinite && calories >= 60 ? calories - 60 : 0
    let upper = calories.isFinite && calories >= 0 ? calories + 80 : 80
    return AnalyzerResult(
        schemaVersion: 3,
        model: testModelProvenance,
        items: items,
        nutritionLabel: nil,
        calorieRange: CalorieRange(lower: lower, upper: upper),
        clarificationPrompts: [AnalyzerClarificationPrompt(
            code: .dressing,
            question: "Was dressing included?"
        )]
    )
}

private func multiItemMealResult() -> AnalyzerResult {
    AnalyzerResult(
        schemaVersion: 3,
        model: testModelProvenance,
        items: [
            AnalyzerMealItem(
                name: "Turkey sandwich",
                amount: 1,
                unit: "sandwich",
                calories: 410,
                proteinGrams: 31,
                carbohydrateGrams: 42,
                fatGrams: 13,
                confidence: .high
            ),
            AnalyzerMealItem(
                name: "Apple",
                amount: 1,
                unit: "apple",
                calories: 95,
                proteinGrams: 0.5,
                carbohydrateGrams: 25,
                fatGrams: 0.3,
                confidence: .high
            ),
        ],
        nutritionLabel: nil,
        calorieRange: CalorieRange(lower: 450, upper: 620),
        clarificationPrompts: []
    )
}

private actor WakeObservingQueue: AnalysisQueueCoordinating {
    private let blockFirstProcess: Bool
    private var processCalls = 0
    private var activeProcesses = 0
    private var maximumActiveProcesses = 0
    private var firstCancellationObserved = false
    private var firstContinuation: CheckedContinuation<Void, Never>?

    init(blockFirstProcess: Bool = false) {
        self.blockFirstProcess = blockFirstProcess
    }

    func processEligible(now: Date) async {
        processCalls += 1
        activeProcesses += 1
        maximumActiveProcesses = max(maximumActiveProcesses, activeProcesses)
        if blockFirstProcess, processCalls == 1 {
            await withCheckedContinuation { continuation in
                firstContinuation = continuation
            }
            firstCancellationObserved = Task.isCancelled
        }
        activeProcesses -= 1
    }

    func nextAutomaticAttemptDate() async -> Date? {
        nil
    }

    func reconcileOrphanedImages(now: Date, gracePeriod: TimeInterval) async {}

    func processCount() -> Int {
        processCalls
    }

    func maximumConcurrentProcessCount() -> Int {
        maximumActiveProcesses
    }

    func firstProcessObservedCancellation() -> Bool {
        firstCancellationObserved
    }

    func releaseFirstProcess() {
        firstContinuation?.resume()
        firstContinuation = nil
    }
}

private func XCTAssertThrowsErrorAsync(
    _ expression: () async throws -> Void,
    file: StaticString = #filePath,
    line: UInt = #line
) async {
    do {
        try await expression()
        XCTFail("Expected expression to throw", file: file, line: line)
    } catch {}
}
