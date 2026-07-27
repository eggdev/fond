import Foundation

protocol AnalysisQueueCoordinating: Sendable {
    func processEligible(now: Date) async
    func nextAutomaticAttemptDate() async -> Date?
    func reconcileOrphanedImages(now: Date, gracePeriod: TimeInterval) async
}

extension PendingAnalysisQueue: AnalysisQueueCoordinating {}

@MainActor
final class AnalysisRetryCoordinator {
    static let orphanGracePeriod: TimeInterval = 60 * 60

    private let queue: any AnalysisQueueCoordinating
    private let now: @Sendable () -> Date
    private let sleepUntil: @Sendable (Date) async throws -> Void
    private var workerTask: Task<Void, Never>?
    private var sleepTask: Task<Void, Error>?
    private var isActive = false
    private var generation: UInt = 0
    private var reconciliationRequested = false

    init(
        queue: any AnalysisQueueCoordinating,
        now: @escaping @Sendable () -> Date = { .now },
        sleepUntil: @escaping @Sendable (Date) async throws -> Void = AnalysisRetryCoordinator.sleepUntil
    ) {
        self.queue = queue
        self.now = now
        self.sleepUntil = sleepUntil
    }

    func activate() {
        if !isActive {
            isActive = true
            reconciliationRequested = true
        }
        signalQueueChange()
    }

    func queueDidChange() {
        guard isActive else { return }
        signalQueueChange()
    }

    func deactivate() {
        guard isActive else { return }
        isActive = false
        generation &+= 1
        sleepTask?.cancel()
        sleepTask = nil
    }

    private func signalQueueChange() {
        generation &+= 1
        sleepTask?.cancel()
        guard workerTask == nil else { return }
        workerTask = Task { [weak self] in
            await self?.runSchedule()
        }
    }

    private func runSchedule() async {
        while isActive {
            if reconciliationRequested {
                reconciliationRequested = false
                await queue.reconcileOrphanedImages(
                    now: now(),
                    gracePeriod: Self.orphanGracePeriod
                )
                guard isActive else { break }
            }

            let processingGeneration = generation
            await queue.processEligible(now: now())
            guard isActive else { break }
            guard generation == processingGeneration else { continue }

            let nextAttempt = await queue.nextAutomaticAttemptDate()
            guard isActive else { break }
            guard generation == processingGeneration else { continue }
            guard let nextAttempt else { break }

            if nextAttempt > now() {
                let task = Task {
                    try await sleepUntil(nextAttempt)
                }
                sleepTask = task
                do {
                    try await task.value
                } catch {
                    // A queue change or deactivation wakes the loop. Neither
                    // cancellation path is an analysis attempt.
                }
                sleepTask = nil
                guard isActive else { break }
                guard generation == processingGeneration else { continue }
            }
        }
        workerTask = nil
    }

    static func sleepUntil(_ date: Date) async throws {
        let delay = date.timeIntervalSinceNow
        guard delay > 0 else { return }
        try await Task.sleep(for: .seconds(delay))
    }

    deinit {
        sleepTask?.cancel()
        workerTask?.cancel()
    }
}
