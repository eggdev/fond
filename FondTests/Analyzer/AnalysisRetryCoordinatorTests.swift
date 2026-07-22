import Foundation
import XCTest
@testable import Fond

@MainActor
final class AnalysisRetryCoordinatorTests: XCTestCase {
    func testActiveCoordinatorReconcilesProcessesAndSleepsUntilExactNextAttempt() async {
        let now = Date(timeIntervalSince1970: 1_700_000_000)
        let retryAt = now.addingTimeInterval(300)
        let queue = RetryCoordinatorQueue(nextDates: [retryAt, nil])
        let sleeper = RetrySleepRecorder()
        let coordinator = AnalysisRetryCoordinator(
            queue: queue,
            now: { now },
            sleepUntil: { date in await sleeper.sleep(until: date) }
        )

        coordinator.activate()
        for _ in 0..<100 where await queue.processCount() < 2 {
            await Task.yield()
        }

        let reconciliationCount = await queue.reconcileCount()
        let processedDates = await queue.processedDates()
        let sleepDates = await sleeper.dates()
        XCTAssertEqual(reconciliationCount, 1)
        XCTAssertEqual(processedDates, [now, now])
        XCTAssertEqual(sleepDates, [retryAt])
        coordinator.deactivate()
    }

    func testUnavailableAnalyzerFailsCaptureWithConfigurationSpecificError() async {
        for value in [nil, "", "not a URL", "ftp://example.com"] as [String?] {
            let analyzer = AppDependencies.makeAnalyzer(baseURLString: value)
            do {
                _ = try await analyzer.analyze(
                    requestID: UUID(),
                    mode: .meal,
                    imageData: Data([0xff, 0xd8, 0xff, 0xd9]),
                    hints: nil
                )
                XCTFail("Expected configuration failure for \(value ?? "nil")")
            } catch {
                XCTAssertEqual(error as? AnalyzerClientError, .configurationUnavailable)
            }
        }
    }
}

private actor RetryCoordinatorQueue: AnalysisQueueCoordinating {
    private var nextDates: [Date?]
    private var processCalls: [Date] = []
    private var reconciliations = 0

    init(nextDates: [Date?]) {
        self.nextDates = nextDates
    }

    func processEligible(now: Date) async {
        processCalls.append(now)
    }

    func nextAutomaticAttemptDate() async -> Date? {
        guard !nextDates.isEmpty else { return nil }
        return nextDates.removeFirst()
    }

    func reconcileOrphanedImages(now: Date, gracePeriod: TimeInterval) async {
        reconciliations += 1
    }

    func processCount() -> Int { processCalls.count }
    func processedDates() -> [Date] { processCalls }
    func reconcileCount() -> Int { reconciliations }
}

private actor RetrySleepRecorder {
    private var recorded: [Date] = []

    func sleep(until date: Date) {
        recorded.append(date)
    }

    func dates() -> [Date] { recorded }
}
