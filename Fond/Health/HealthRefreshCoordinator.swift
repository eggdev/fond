import Foundation

actor HealthRefreshCoordinator {
    private let healthSync: HealthSyncService
    private let targetRefresh: DailyTargetRefreshService
    private var isObserving = false

    init(
        healthSync: HealthSyncService,
        targetRefresh: DailyTargetRefreshService
    ) {
        self.healthSync = healthSync
        self.targetRefresh = targetRefresh
    }

    func activate() async {
        do {
            try await healthSync.requestAuthorization()
        } catch {
            // Existing grants can still refresh when a newly requested category is declined.
        }
        if !isObserving {
            do {
                try await healthSync.startObserving { [weak self] snapshot in
                    Task { [weak self] in
                        await self?.persistTarget(from: snapshot)
                    }
                }
                isObserving = true
            } catch {
                // Foreground refresh remains authoritative and retries observer setup next activation.
            }
        }
        await refresh()
    }

    func refresh() async {
        do {
            let snapshot = try await healthSync.refresh()
            try targetRefresh.refresh(from: snapshot, now: .now)
        } catch {
            // Health data is optional; stale local data remains available when a refresh fails.
        }
    }

    private func persistTarget(from snapshot: HealthSyncSnapshot) {
        _ = try? targetRefresh.refresh(from: snapshot, now: .now)
    }
}
