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
    private var scheduleTask: Task<Void, Never>?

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
        restart(reconcileOrphans: true)
    }

    func queueDidChange() {
        restart(reconcileOrphans: false)
    }

    func deactivate() {
        scheduleTask?.cancel()
        scheduleTask = nil
    }

    private func restart(reconcileOrphans: Bool) {
        scheduleTask?.cancel()
        scheduleTask = Task { [weak self] in
            guard let self else { return }
            if reconcileOrphans {
                await queue.reconcileOrphanedImages(
                    now: now(),
                    gracePeriod: Self.orphanGracePeriod
                )
            }
            await runSchedule()
        }
    }

    private func runSchedule() async {
        await queue.processEligible(now: now())
        while !Task.isCancelled,
              let nextAttempt = await queue.nextAutomaticAttemptDate() {
            if nextAttempt > now() {
                do {
                    try await sleepUntil(nextAttempt)
                } catch {
                    return
                }
            }
            guard !Task.isCancelled else { return }
            await queue.processEligible(now: now())
        }
    }

    private static func sleepUntil(_ date: Date) async throws {
        let delay = date.timeIntervalSinceNow
        guard delay > 0 else { return }
        try await Task.sleep(for: .seconds(delay))
    }

    deinit {
        scheduleTask?.cancel()
    }
}
