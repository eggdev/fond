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

    func initialImport(now: Date) async throws -> HealthSyncSnapshot {
        try await client.requestAuthorization()
        do {
            profileStatus = .available(try await client.profile())
        } catch let error as HealthDataError {
            profileStatus = .unavailable(error)
        }
        guard let start = calendar.date(byAdding: .day, value: -56, to: now) else {
            preconditionFailure("Gregorian calendar must support a 56-day subtraction")
        }
        return try await synchronize(since: start, now: now)
    }

    func refresh() async throws -> HealthSyncSnapshot {
        try await synchronize(since: nil, now: now())
    }

    func startObserving() async throws {
        try await client.observeChanges { [weak self] _ in
            Task { [weak self] in
                _ = try? await self?.refresh()
            }
        }
    }

    private func synchronize(since: Date?, now: Date) async throws -> HealthSyncSnapshot {
        guard let historyStart = calendar.date(byAdding: .day, value: -56, to: now) else {
            preconditionFailure("Gregorian calendar must support a 56-day subtraction")
        }
        var statuses: [HealthMetric: HealthMetricStatus] = [:]
        for metric in HealthMetric.allCases {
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
            let hasStoredData = try !store.observations(
                metric: metric,
                from: .distantPast,
                through: .distantFuture
            ).isEmpty
            statuses[metric] = hasStoredData ? .available : .noData
        }

        var observations: [HealthObservation] = []
        for metric in HealthMetric.allCases {
            observations.append(contentsOf: try store.observations(
                metric: metric,
                from: historyStart,
                through: now
            ))
        }
        let dailyAggregates = aggregator.dailyAggregates(from: observations)
        let baseline = aggregator.baseline(
            from: dailyAggregates,
            currentLocalDay: Self.localDay(for: now, calendar: calendar)
        )
        return HealthSyncSnapshot(
            profileStatus: profileStatus,
            metricStatuses: statuses,
            dailyAggregates: dailyAggregates,
            baseline: baseline
        )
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

    private static func localDay(for date: Date, calendar: Calendar) -> String {
        let components = calendar.dateComponents([.year, .month, .day], from: date)
        return String(
            format: "%04d-%02d-%02d",
            components.year ?? 0,
            components.month ?? 0,
            components.day ?? 0
        )
    }
}
