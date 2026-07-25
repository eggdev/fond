import Foundation

enum HealthMetricStatus: Equatable, Sendable {
    case available
    case noData
    case unavailable(HealthDataError)
}

enum HealthProfileStatus: Equatable, Sendable {
    case available(HealthProfile)
    case unavailable(HealthDataError)
}

struct HealthSyncSnapshot: Equatable, Sendable {
    let profileStatus: HealthProfileStatus
    let metricStatuses: [HealthMetric: HealthMetricStatus]
    let dailyAggregates: [DailyHealthAggregate]
    let baseline: HealthBaseline?
}

actor HealthSyncService {
    private let client: any HealthDataClient
    private let store: HealthStore
    private let aggregator: HealthAggregator
    private let calendar: Calendar
    private let now: @Sendable () -> Date
    private var profileStatus: HealthProfileStatus = .unavailable(.profileUnavailable)
    private var observerRefreshRunning = false
    private var observerRefreshRequested = false

    init(
        client: any HealthDataClient,
        store: HealthStore,
        aggregator: HealthAggregator = HealthAggregator(),
        calendar: Calendar = .current,
        now: @escaping @Sendable () -> Date = Date.init
    ) {
        self.client = client
        self.store = store
        self.aggregator = aggregator
        self.calendar = calendar
        self.now = now
    }

    func requestAuthorization() async throws {
        try await client.requestAuthorization()
    }

    func initialImport(now: Date) async throws -> HealthSyncSnapshot {
        try await client.requestAuthorization()
        try await refreshProfile()
        guard let start = calendar.date(byAdding: .day, value: -56, to: now) else {
            preconditionFailure("Gregorian calendar must support a 56-day subtraction")
        }
        return try await synchronize(since: start, now: now)
    }

    func refresh() async throws -> HealthSyncSnapshot {
        try await refreshProfile()
        return try await synchronize(since: nil, now: now())
    }

    func startObserving(
        _ didRefresh: @escaping @Sendable (HealthSyncSnapshot) -> Void
    ) async throws {
        try await client.observeChanges { [weak self] _ in
            Task { [weak self] in
                await self?.refreshFromObserver(didRefresh)
            }
        }
    }

    private func refreshFromObserver(
        _ didRefresh: @escaping @Sendable (HealthSyncSnapshot) -> Void
    ) async {
        observerRefreshRequested = true
        guard !observerRefreshRunning else { return }
        observerRefreshRunning = true
        defer { observerRefreshRunning = false }
        while observerRefreshRequested {
            try? await Task.sleep(for: .milliseconds(50))
            observerRefreshRequested = false
            if let snapshot = try? await refresh() {
                didRefresh(snapshot)
            }
        }
    }

    private func refreshProfile() async throws {
        do {
            profileStatus = .available(try await client.profile())
        } catch let error as HealthDataError {
            profileStatus = .unavailable(error)
        }
    }

    private func synchronize(since: Date?, now: Date) async throws -> HealthSyncSnapshot {
        guard let historyStart = calendar.date(byAdding: .day, value: -56, to: now) else {
            preconditionFailure("Gregorian calendar must support a 56-day subtraction")
        }
        var statuses: [HealthMetric: HealthMetricStatus] = [:]
        for metric in HealthMetric.independentlySynced {
            let anchor = try store.anchor(for: metric)
            let querySince = since ?? (anchor == nil ? historyStart : nil)
            let batch: HealthChangeBatch
            do {
                batch = try await changesRecoveringInvalidAnchor(
                    for: metric,
                    anchor: anchor,
                    since: querySince,
                    historyStart: historyStart
                )
            } catch let error as HealthDataError {
                statuses[metric] = .unavailable(error)
                continue
            }

            do {
                try store.apply(metric: metric, batch: batch)
            } catch is HealthStoreError {
                statuses[metric] = .unavailable(.malformedData(metric))
                continue
            }
            statuses[metric] = try store.hasObservations(metric: metric)
                ? .available
                : .noData
        }

        let observations = try recentObservations(from: historyStart, through: now)
        let dailyAggregates = aggregator.dailyAggregates(from: observations)
        let baseline = aggregator.baseline(
            from: dailyAggregates,
            currentLocalDay: LocalDay.identifier(for: now, calendar: calendar)
        )
        return HealthSyncSnapshot(
            profileStatus: profileStatus,
            metricStatuses: statuses,
            dailyAggregates: dailyAggregates,
            baseline: baseline
        )
    }

    private func recentObservations(
        from start: Date,
        through end: Date
    ) throws -> [HealthObservation] {
        var observations: [HealthObservation] = []
        for metric in HealthMetric.allCases {
            observations.append(contentsOf: try store.observations(
                metric: metric,
                from: start,
                through: end
            ))
        }
        return observations
    }

    private func changesRecoveringInvalidAnchor(
        for metric: HealthMetric,
        anchor: Data?,
        since: Date?,
        historyStart: Date
    ) async throws -> HealthChangeBatch {
        do {
            return try await client.changes(for: metric, anchor: anchor, since: since)
        } catch let error as HealthDataError {
            guard error == .invalidAnchor, anchor != nil else {
                throw error
            }
            try store.clearAnchor(for: metric)
            return try await client.changes(
                for: metric,
                anchor: nil,
                since: historyStart
            )
        }
    }

}
