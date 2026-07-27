import XCTest
import GRDB
@testable import Fond

@MainActor
final class QuickLogViewModelTests: XCTestCase {
    func testSendClearsOnlySubmittedDraftAndPreservesCharactersTypedWhileAcceptanceIsInFlight() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)
        model.draft = "lentil soup"

        let send = Task { await model.send() }
        await lifecycle.waitForSubmission()
        XCTAssertFalse(model.canSend)

        model.draft += " and toast"
        let acceptance = QuickLogAcceptance(mealID: UUID(), requestID: UUID())
        lifecycle.completeSubmission(with: .success(acceptance))
        await send.value

        XCTAssertEqual(model.draft, "lentil soup and toast")
        XCTAssertTrue(model.canSend)
        XCTAssertNil(model.sendError)
        XCTAssertEqual(lifecycle.submittedDrafts, ["lentil soup"])
    }

    func testSendPreservesADraftEditedAwayAndBackWhileAcceptanceIsInFlight() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)
        model.draft = "soup"

        let send = Task { await model.send() }
        await lifecycle.waitForSubmission()
        model.draft = "salad"
        model.draft = "soup"

        lifecycle.completeSubmission(with: .success(.init(mealID: UUID(), requestID: UUID())))
        await send.value

        XCTAssertEqual(model.draft, "soup")
    }

    func testInvalidAndLocalFailurePreserveDraftAndRestoreSend() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)

        model.draft = "   \n"
        await model.send()
        XCTAssertEqual(model.validationError, .empty)
        XCTAssertTrue(lifecycle.submittedDrafts.isEmpty)

        model.draft = "rice bowl"
        let send = Task { await model.send() }
        await lifecycle.waitForSubmission()
        lifecycle.completeSubmission(with: .failure(TestFailure.localWrite))
        await send.value

        XCTAssertEqual(model.draft, "rice bowl")
        XCTAssertEqual(model.sendError, .durableAcceptanceFailed)
        XCTAssertTrue(model.canSend)
    }

    func testRepeatedSendIsSingleFlightForExactDraft() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)
        model.draft = "oatmeal"

        async let first: Void = model.send()
        async let second: Void = model.send()
        await lifecycle.waitForSubmission()
        XCTAssertEqual(lifecycle.submittedDrafts, ["oatmeal"])
        lifecycle.completeSubmission(with: .success(.init(mealID: UUID(), requestID: UUID())))
        _ = await (first, second)

        XCTAssertEqual(lifecycle.submittedDrafts, ["oatmeal"])
    }

    func testRealLifecycleObservationPublishesOneMealBoundCompletion() async throws {
        let database = try AppDatabase.inMemory()
        let directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        let lifecycle = MealCaptureLifecycle(
            database: database,
            analyzer: QuickLogImmediateAnalyzer(),
            barcodeLookup: UnavailableBarcodeLookup(),
            imageDirectory: directory,
            fixedNow: Date(timeIntervalSince1970: 500)
        )
        let model = lifecycle.makeQuickLogViewModel()
        lifecycle.activate()
        defer { lifecycle.deactivate() }
        model.draft = "rice and beans"

        await model.send()
        let requestID = try await database.writer.read { db in
            try XCTUnwrap(
                String.fetchOne(db, sql: "SELECT requestId FROM pendingAnalyses")
                    .flatMap(UUID.init(uuidString:))
            )
        }
        await lifecycle.retryNow(requestID: requestID)
        for _ in 0..<100 where model.pendingCompletions.isEmpty {
            try await Task.sleep(for: .milliseconds(10))
        }
        let durableRecord = try await lifecycle.quickLogLifecycleRecord(requestID: requestID)
        XCTAssertEqual(durableRecord?.status, .completed)
        XCTAssertEqual(model.pendingCompletions.count, 1)
        let completions = model.drainCompletions()

        XCTAssertEqual(completions.count, 1)
        let completion = try XCTUnwrap(completions.first)
        XCTAssertEqual(completion.mealID, completion.meal.id)
        XCTAssertEqual(completion.requestID, completion.id)
        XCTAssertEqual(completion.displayName, "Rice and beans")
        XCTAssertEqual(completion.confirmedCalories, 480)
        XCTAssertEqual(
            try MealStore(database: database).daySnapshot(on: completion.localDay).confirmedCalories,
            480
        )
        XCTAssertTrue(model.drainCompletions().isEmpty)
    }

    func testAcceptedRequestReconcilesCompletionEvenIfObserverNeverDeliveredPending() async {
        let requestID = UUID()
        let mealID = UUID()
        let completed = completionRecord(
            requestID: requestID,
            mealID: mealID,
            confirmedAt: Date(timeIntervalSince1970: 200)
        )
        let lifecycle = QuickLogLifecycleStub(initialRecords: [completed])
        let model = QuickLogViewModel(lifecycle: lifecycle)
        model.draft = "fast soup"
        let send = Task { await model.send() }
        await lifecycle.waitForSubmission()

        lifecycle.completeSubmission(with: .success(QuickLogAcceptance(
            mealID: mealID,
            requestID: requestID
        )))
        await send.value

        XCTAssertEqual(model.drainCompletions().map(\.requestID), [requestID])
        XCTAssertEqual(model.draft, "")
    }

    func testHistoricalCompletionIsBaselineOnlyButTrackedAndFastCompletionsEmitOnce() async {
        let historical = completionRecord(
            requestID: UUID(),
            mealID: UUID(),
            confirmedAt: Date(timeIntervalSince1970: 100)
        )
        let lifecycle = QuickLogLifecycleStub(initialRecords: [historical])
        let model = QuickLogViewModel(lifecycle: lifecycle)
        await lifecycle.waitForObserver()
        await Task.yield()
        XCTAssertTrue(model.drainCompletions().isEmpty)

        let trackedRequest = UUID()
        let trackedMeal = UUID()
        lifecycle.yield([pendingRecord(requestID: trackedRequest, mealID: trackedMeal)])
        lifecycle.yield([
            historical,
            completionRecord(
                requestID: trackedRequest,
                mealID: trackedMeal,
                confirmedAt: Date(timeIntervalSince1970: 200)
            ),
        ])
        await eventually { model.pendingCompletions.count == 1 }

        XCTAssertEqual(model.drainCompletions().map(\.requestID), [trackedRequest])
        XCTAssertTrue(model.drainCompletions().isEmpty)

        model.restartObservation()
        await lifecycle.waitForObserver(count: 2)
        lifecycle.yield([
            historical,
            completionRecord(
                requestID: trackedRequest,
                mealID: trackedMeal,
                confirmedAt: Date(timeIntervalSince1970: 200)
            ),
        ])
        await Task.yield()
        XCTAssertTrue(model.drainCompletions().isEmpty)
    }

    func testCoalescedEqualTimeCompletionsUseConfirmedAtThenMealIDOrdering() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)
        await lifecycle.waitForObserver()

        let earlierMeal = UUID(uuidString: "00000000-0000-0000-0000-000000000001")!

        let laterMeal = UUID(uuidString: "00000000-0000-0000-0000-000000000002")!
        let firstRequest = UUID()
        let secondRequest = UUID()
        lifecycle.yield([
            pendingRecord(requestID: secondRequest, mealID: laterMeal),
            pendingRecord(requestID: firstRequest, mealID: earlierMeal),
        ])
        lifecycle.yield([
            completionRecord(requestID: secondRequest, mealID: laterMeal, confirmedAt: .init(timeIntervalSince1970: 300)),
            completionRecord(requestID: firstRequest, mealID: earlierMeal, confirmedAt: .init(timeIntervalSince1970: 300)),
        ])
        await eventually { model.pendingCompletions.count == 2 }

        XCTAssertEqual(model.drainCompletions().map(\.mealID), [earlierMeal, laterMeal])
    }

    func testLifecycleObservationResubscribesAfterTransientFailure() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)
        await lifecycle.waitForObserver()

        lifecycle.finishObservation(throwing: TestFailure.localWrite)
        try? await Task.sleep(for: .milliseconds(400))

        XCTAssertGreaterThanOrEqual(lifecycle.observedStreamCount, 2)
        withExtendedLifetime(model) {}
    }

    func testObservationRetryReconcilesACompletionThatLandedWhileDisconnected() async {
        let requestID = UUID()
        let mealID = UUID()
        let lifecycle = QuickLogLifecycleStub(initialRecords: [
            pendingRecord(requestID: requestID, mealID: mealID),
        ])
        let model = QuickLogViewModel(lifecycle: lifecycle)
        await lifecycle.waitForObserver()

        lifecycle.setDurableRecord(completionRecord(
            requestID: requestID,
            mealID: mealID,
            confirmedAt: Date(timeIntervalSince1970: 300)
        ))
        lifecycle.failNextDurableRead()
        lifecycle.finishObservation(throwing: TestFailure.localWrite)

        await lifecycle.waitForObserver(count: 2)
        await eventually { model.pendingCompletions.count == 1 }
        XCTAssertEqual(model.drainCompletions().map(\.requestID), [requestID])
    }

    func testObservationTaskDoesNotRetainTheViewModel() async {
        let lifecycle = QuickLogLifecycleStub()
        weak var releasedModel: QuickLogViewModel?
        do {
            let model = QuickLogViewModel(lifecycle: lifecycle)
            releasedModel = model
            await lifecycle.waitForObserver()
        }

        await Task.yield()
        XCTAssertNil(releasedModel)
    }

    func testRetryAndCancelRemainSingleFlightAndPublishFailureWithoutDroppingTracking() async {
        let lifecycle = QuickLogLifecycleStub()
        let model = QuickLogViewModel(lifecycle: lifecycle)
        await lifecycle.waitForObserver()
        let requestID = UUID()
        let mealID = UUID()
        lifecycle.yield([pendingRecord(requestID: requestID, mealID: mealID)])

        let retry = Task { await model.retry(requestID: requestID, mealID: mealID) }
        await lifecycle.waitForRetry()
        async let duplicateRetry: Void = model.retry(requestID: requestID, mealID: mealID)
        XCTAssertEqual(model.commandState(for: requestID), .retrying)
        lifecycle.completeRetry(with: .failure(TestFailure.localWrite))
        await retry.value
        _ = await duplicateRetry
        XCTAssertEqual(model.commandState(for: requestID), .failed(action: .retry))
        XCTAssertEqual(lifecycle.retryCalls, 1)

        let cancel = Task { await model.cancel(requestID: requestID, mealID: mealID) }
        await lifecycle.waitForCancel()
        XCTAssertEqual(model.commandState(for: requestID), .cancelling)
        lifecycle.completeCancel(with: .failure(TestFailure.localWrite))
        await cancel.value
        XCTAssertEqual(model.commandState(for: requestID), .failed(action: .cancel))
        XCTAssertEqual(lifecycle.cancelCalls, 1)
    }

    private func eventually(
        _ predicate: @escaping @MainActor () -> Bool,
        file: StaticString = #filePath,
        line: UInt = #line
    ) async {
        for _ in 0..<200 {
            if predicate() { return }
            await Task.yield()
        }

        XCTFail("Condition was not satisfied", file: file, line: line)
    }
}

@MainActor
private final class QuickLogLifecycleStub: QuickLogLifecycleServing {
    private var observerContinuation: AsyncThrowingStream<[QuickLogLifecycleRecord], Error>.Continuation?
    private var submissionContinuation: CheckedContinuation<QuickLogAcceptance, Error>?
    private var retryContinuation: CheckedContinuation<Void, Error>?
    private var cancelContinuation: CheckedContinuation<QuickLogCancellationOutcome, Error>?
    private var observerCount = 0
    private let initialRecords: [QuickLogLifecycleRecord]
    private var durableRecords: [UUID: QuickLogLifecycleRecord]
    private var durableReadFailuresRemaining = 0

    private(set) var submittedDrafts: [String] = []
    private(set) var retryCalls = 0
    private(set) var cancelCalls = 0
    var observedStreamCount: Int { observerCount }

    init(initialRecords: [QuickLogLifecycleRecord] = []) {
        self.initialRecords = initialRecords
        durableRecords = Dictionary(
            uniqueKeysWithValues: initialRecords.map { ($0.requestID, $0) }
        )
    }

    func submitQuickLog(hints: String) async throws -> QuickLogAcceptance {
        submittedDrafts.append(hints)
        return try await withCheckedThrowingContinuation { submissionContinuation = $0 }
    }

    func quickLogLifecycleRecords() -> AsyncThrowingStream<[QuickLogLifecycleRecord], Error> {
        observerCount += 1
        let initialRecords = initialRecords
        return AsyncThrowingStream { continuation in
            observerContinuation = continuation
            continuation.yield(initialRecords)
        }
    }

    func quickLogLifecycleRecord(requestID: UUID) async throws -> QuickLogLifecycleRecord? {
        if durableReadFailuresRemaining > 0 {
            durableReadFailuresRemaining -= 1
            throw TestFailure.localWrite
        }
        return durableRecords[requestID]
    }

    func retryQuickLog(requestID: UUID, mealID: UUID) async throws {
        retryCalls += 1
        try await withCheckedThrowingContinuation { retryContinuation = $0 }
    }

    func cancelQuickLog(requestID: UUID, mealID: UUID) async throws -> QuickLogCancellationOutcome {
        cancelCalls += 1
        return try await withCheckedThrowingContinuation { cancelContinuation = $0 }
    }

    func waitForSubmission() async {
        while submissionContinuation == nil { await Task.yield() }
    }

    func waitForObserver(count: Int = 1) async {
        while observerCount < count { await Task.yield() }
    }

    func waitForRetry() async {
        while retryContinuation == nil { await Task.yield() }
    }

    func waitForCancel() async {
        while cancelContinuation == nil { await Task.yield() }
    }

    func completeSubmission(with result: Result<QuickLogAcceptance, Error>) {
        submissionContinuation?.resume(with: result)
        submissionContinuation = nil
    }

    func finishObservation(throwing error: any Error) {
        observerContinuation?.finish(throwing: error)
        observerContinuation = nil
    }

    func completeRetry(with result: Result<Void, Error>) {
        retryContinuation?.resume(with: result)
        retryContinuation = nil
    }

    func completeCancel(with result: Result<QuickLogCancellationOutcome, Error>) {
        cancelContinuation?.resume(with: result)
        cancelContinuation = nil
    }

    func yield(_ records: [QuickLogLifecycleRecord]) {
        for record in records {
            durableRecords[record.requestID] = record
        }
        observerContinuation?.yield(records)
    }

    func setDurableRecord(_ record: QuickLogLifecycleRecord) {
        durableRecords[record.requestID] = record
    }

    func failNextDurableRead() {
        durableReadFailuresRemaining += 1
    }
}

private enum TestFailure: Error {
    case localWrite
}

private func pendingRecord(requestID: UUID, mealID: UUID) -> QuickLogLifecycleRecord {
    QuickLogLifecycleRecord(
        requestID: requestID,
        status: .pending,
        meal: Meal(
            id: mealID,
            consumedAt: Date(timeIntervalSince1970: 40),
            localDay: "1970-01-01",
            mode: .meal,
            state: .pendingAnalysis,
            items: [],
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: nil
        )
    )
}

private func completionRecord(
    requestID: UUID,
    mealID: UUID,
    confirmedAt: Date
) -> QuickLogLifecycleRecord {
    QuickLogLifecycleRecord(
        requestID: requestID,
        status: .completed,
        meal: Meal(
            id: mealID,
            consumedAt: Date(timeIntervalSince1970: 40),
            localDay: "1970-01-01",
            mode: .meal,
            state: .confirmed,
            items: [MealItem(
                id: UUID(),
                name: "Soup",
                amount: 1,
                unit: "bowl",
                calories: 350,
                proteinGrams: 12,
                carbohydrateGrams: 50,
                fatGrams: 8,
                confidence: .medium
            )],
            calorieRange: CalorieRange(lower: 350, upper: 350),
            imageRelativePath: nil,
            analysisSchemaVersion: 3,
            confirmedAt: confirmedAt
        )
    )
}

private actor QuickLogImmediateAnalyzer: MealAnalyzing {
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
                name: "Rice and beans",
                amount: 1,
                unit: "bowl",
                calories: 480,
                proteinGrams: 22,
                carbohydrateGrams: 72,
                fatGrams: 12,
                confidence: .medium
            )],
            nutritionLabel: nil,
            calorieRange: CalorieRange(lower: 480, upper: 480),
            clarificationPrompts: []
        )
    }
}
