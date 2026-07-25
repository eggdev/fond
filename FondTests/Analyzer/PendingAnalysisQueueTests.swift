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
        XCTAssertEqual(try fixture.mealStore.fetchMeal(id: mealID)?.state, .awaitingConfirmation)
    }

    func testTextOnlyMealPersistsDescriptionAndAnalyzesWithoutAnImage() async throws {
        let fixture = try QueueFixture()
        let mealID = UUID()
        let analyzer = ScriptedMealAnalyzer(steps: [.success(mealResult())])
        let queue = fixture.queue(analyzer: analyzer)

        let requestID = try await queue.enqueueText(
            mealID: mealID,
            hints: "Lunch: turkey sandwich, apple, and sparkling water"
        )

        let storedSnapshot = await queue.snapshot(requestID: requestID)
        let snapshot = try XCTUnwrap(storedSnapshot)
        XCTAssertNil(snapshot.imageRelativePath)
        XCTAssertEqual(snapshot.mode, .meal)
        XCTAssertEqual(snapshot.hints, "Lunch: turkey sandwich, apple, and sparkling water")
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

private func mealResult(calories: Double = 540) -> AnalyzerResult {
    AnalyzerResult(
        schemaVersion: 3,
        model: testModelProvenance,
        items: [AnalyzerMealItem(
            name: "Grain bowl",
            amount: 1,
            unit: "bowl",
            calories: calories,
            proteinGrams: 22,
            carbohydrateGrams: 68,
            fatGrams: 18,
            confidence: .medium
        )],
        nutritionLabel: nil,
        calorieRange: CalorieRange(lower: calories - 60, upper: calories + 80),
        clarificationPrompts: [AnalyzerClarificationPrompt(
            code: .dressing,
            question: "Was dressing included?"
        )]
    )
}
