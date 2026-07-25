import Foundation
import XCTest
@testable import Fond

private actor FakeHealthDataClient: HealthDataClient {
    struct Request: Equatable, Sendable {
        let metric: HealthMetric
        let anchor: Data?
        let since: Date?
    }

    private var profileValue: HealthProfile
    private let profileError: HealthDataError?
    private var queuedBatches: [HealthMetric: [HealthChangeBatch]]
    private let errors: [HealthMetric: HealthDataError]
    private let authorizationError: HealthDataError?
    private let rejectedAnchors: [HealthMetric: Data]
    private let changeDelay: Duration?
    private(set) var authorizationRequestCount = 0
    private(set) var profileRequestCount = 0
    private(set) var requests: [Request] = []
    private(set) var observerRegistrationCount = 0
    private var observer: (@Sendable (HealthMetric) -> Void)?

    init(
        profile: HealthProfile = HealthProfile(
            birthDate: Date(timeIntervalSince1970: 0),
            biologicalSex: .notSet,
            heightMeters: 1.75,
            weightKilograms: 75
        ),
        batches: [HealthMetric: [HealthChangeBatch]] = [:],
        errors: [HealthMetric: HealthDataError] = [:],
        authorizationError: HealthDataError? = nil,
        profileError: HealthDataError? = nil,
        rejectedAnchors: [HealthMetric: Data] = [:],
        changeDelay: Duration? = nil
    ) {
        profileValue = profile
        queuedBatches = batches
        self.errors = errors
        self.authorizationError = authorizationError
        self.profileError = profileError
        self.rejectedAnchors = rejectedAnchors
        self.changeDelay = changeDelay
    }

    func requestAuthorization() async throws {
        authorizationRequestCount += 1
        if let authorizationError {
            throw authorizationError
        }
    }

    func profile() async throws -> HealthProfile {
        profileRequestCount += 1
        if let profileError {
            throw profileError
        }
        return profileValue
    }

    func changes(for metric: HealthMetric, anchor: Data?, since: Date?) async throws -> HealthChangeBatch {
        requests.append(Request(metric: metric, anchor: anchor, since: since))
        if let changeDelay {
            try await Task.sleep(for: changeDelay)
        }
        if let rejectedAnchor = rejectedAnchors[metric], rejectedAnchor == anchor {
            throw HealthDataError.invalidAnchor
        }
        if let error = errors[metric] {
            throw error
        }
        guard var batches = queuedBatches[metric], !batches.isEmpty else {
            return HealthChangeBatch(added: [], deletedIDs: [], nextAnchor: Data(metric.rawValue.utf8))
        }
        let next = batches.removeFirst()
        queuedBatches[metric] = batches
        return next
    }

    func observeChanges(_ handler: @escaping @Sendable (HealthMetric) -> Void) async throws {
        observerRegistrationCount += 1
        observer = handler
    }

    func emitChange(for metric: HealthMetric) {
        observer?(metric)
    }

    func updateProfile(_ profile: HealthProfile) {
        profileValue = profile
    }

    func recordedRequests() -> [Request] { requests }
    func authorizationRequests() -> Int { authorizationRequestCount }
    func profileRequests() -> Int { profileRequestCount }
    func observerRegistrations() -> Int { observerRegistrationCount }
}

private actor HealthSnapshotRecorder {
    private var recordedCount = 0

    func record(_ snapshot: HealthSyncSnapshot) {
        recordedCount += 1
    }

    func count() -> Int {
        recordedCount
    }
}

final class HealthSyncServiceTests: XCTestCase {
    func testEveryHealthMetricHasAPublicHealthKitSampleType() {
        for metric in HealthMetric.independentlySynced {
            XCTAssertNoThrow(try HealthKitClient.sampleType(for: metric), "\(metric)")
        }
    }

    func testForegroundActivationRerequestsAuthorizationWithoutReregisteringObserver() async throws {
        let now = Date(timeIntervalSince1970: 1_769_126_400)
        let database = try AppDatabase.inMemory()
        let client = FakeHealthDataClient()
        let healthSync = HealthSyncService(
            client: client,
            store: HealthStore(database: database),
            calendar: utcCalendar(),
            now: { now }
        )
        let coordinator = HealthRefreshCoordinator(
            healthSync: healthSync,
            targetRefresh: DailyTargetRefreshService(
                targetStore: TargetStore(database: database),
                settingsStore: SettingsStore(database: database),
                calendar: utcCalendar()
            )
        )

        await coordinator.activate()
        await coordinator.activate()

        let authorizationRequestCount = await client.authorizationRequests()
        let profileRequestCount = await client.profileRequests()
        let observerRegistrationCount = await client.observerRegistrations()
        XCTAssertEqual(authorizationRequestCount, 2)
        XCTAssertEqual(profileRequestCount, 2)
        XCTAssertEqual(observerRegistrationCount, 1)
    }

    func testForegroundActivationContinuesSyncWhenAuthorizationRequestFails() async throws {
        let now = Date(timeIntervalSince1970: 1_769_126_400)
        let database = try AppDatabase.inMemory()
        let client = FakeHealthDataClient(authorizationError: .authorizationDenied)
        let healthSync = HealthSyncService(
            client: client,
            store: HealthStore(database: database),
            calendar: utcCalendar(),
            now: { now }
        )
        let coordinator = HealthRefreshCoordinator(
            healthSync: healthSync,
            targetRefresh: DailyTargetRefreshService(
                targetStore: TargetStore(database: database),
                settingsStore: SettingsStore(database: database),
                calendar: utcCalendar()
            )
        )

        await coordinator.activate()

        let authorizationRequestCount = await client.authorizationRequests()
        let profileRequestCount = await client.profileRequests()
        let observerRegistrationCount = await client.observerRegistrations()
        XCTAssertEqual(authorizationRequestCount, 1)
        XCTAssertEqual(profileRequestCount, 1)
        XCTAssertEqual(observerRegistrationCount, 1)
    }

    func testInitialImportRequestsAuthorizationProfileAndPrior56LocalDays() async throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(identifier: "America/Los_Angeles"))
        let now = try XCTUnwrap(calendar.date(from: DateComponents(
            year: 2026,
            month: 3,
            day: 15,
            hour: 9
        )))
        let expectedSince = try XCTUnwrap(calendar.date(byAdding: .day, value: -56, to: now))
        let client = FakeHealthDataClient(profile: HealthProfile(
            birthDate: Date(timeIntervalSince1970: 0),
            biologicalSex: .female,
            heightMeters: 1.68,
            weightKilograms: 65
        ))
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let snapshot = try await service.initialImport(now: now)

        let authorizationRequestCount = await client.authorizationRequests()
        let profileRequestCount = await client.profileRequests()
        XCTAssertEqual(authorizationRequestCount, 1)
        XCTAssertEqual(profileRequestCount, 1)
        XCTAssertEqual(snapshot.profileStatus, .available(HealthProfile(
            birthDate: Date(timeIntervalSince1970: 0),
            biologicalSex: .female,
            heightMeters: 1.68,
            weightKilograms: 65
        )))
        let requests = await client.recordedRequests()
        XCTAssertEqual(requests.map(\.metric), HealthMetric.independentlySynced)
        XCTAssertTrue(requests.allSatisfy { $0.anchor == nil })
        XCTAssertTrue(requests.allSatisfy { $0.since == expectedSince })
    }

    func testRefreshUsesPersistedAnchorsAndNoStartDate() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let firstAnchors = Dictionary(uniqueKeysWithValues: HealthMetric.independentlySynced.map { metric in
            (metric, [HealthChangeBatch(added: [], deletedIDs: [], nextAnchor: Data("first-\(metric.rawValue)".utf8))])
        })
        let client = FakeHealthDataClient(batches: firstAnchors)
        let database = try AppDatabase.inMemory()
        let calendar = utcCalendar()
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: database),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )
        _ = try await service.initialImport(now: now)

        let replacementClient = FakeHealthDataClient()
        let replacementService = HealthSyncService(
            client: replacementClient,
            store: HealthStore(database: database),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )
        _ = try await replacementService.refresh()

        let requests = await replacementClient.recordedRequests()
        XCTAssertEqual(requests.count, HealthMetric.independentlySynced.count)
        for request in requests {
            XCTAssertEqual(request.anchor, Data("first-\(request.metric.rawValue)".utf8))
            XCTAssertNil(request.since)
        }
        let authorizationRequestCount = await replacementClient.authorizationRequests()
        XCTAssertEqual(authorizationRequestCount, 0)
    }

    func testRefreshReloadsLatestProfileValues() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let original = HealthProfile(
            birthDate: Date(timeIntervalSince1970: 0),
            biologicalSex: .male,
            heightMeters: 1.8,
            weightKilograms: 80
        )
        let updated = HealthProfile(
            birthDate: original.birthDate,
            biologicalSex: original.biologicalSex,
            heightMeters: original.heightMeters,
            weightKilograms: 79
        )
        let client = FakeHealthDataClient(profile: original)
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            now: { now }
        )
        _ = try await service.initialImport(now: now)
        await client.updateProfile(updated)

        let snapshot = try await service.refresh()

        XCTAssertEqual(snapshot.profileStatus, .available(updated))
        let profileRequestCount = await client.profileRequests()
        XCTAssertEqual(profileRequestCount, 2)
    }

    func testAdditionDeletionAndAnchorCommitTogether() async throws {
        let old = observation(id: UUID(), metric: .bodyMass, day: "2026-01-01", value: 81)
        let replacement = observation(id: UUID(), metric: .bodyMass, day: "2026-01-02", value: 80)
        let database = try AppDatabase.inMemory()
        let store = HealthStore(database: database)
        try store.apply(metric: .bodyMass, batch: HealthChangeBatch(
            added: [old],
            deletedIDs: [],
            nextAnchor: Data("old-anchor".utf8)
        ))
        let client = FakeHealthDataClient(batches: [
            .bodyMass: [HealthChangeBatch(
                added: [replacement],
                deletedIDs: [old.id],
                nextAnchor: Data("new-anchor".utf8)
            )]
        ])
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let service = HealthSyncService(
            client: client,
            store: store,
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        _ = try await service.refresh()

        let stored = try store.observations(
            metric: .bodyMass,
            from: .distantPast,
            through: .distantFuture
        )
        XCTAssertEqual(stored, [replacement])
        XCTAssertEqual(try store.anchor(for: .bodyMass), Data("new-anchor".utf8))
    }

    func testInvalidAnchorRollsBackAdditionsAndDeletions() throws {
        let old = observation(id: UUID(), metric: .activeEnergy, day: "2026-01-01", value: 400)
        let replacement = observation(id: UUID(), metric: .activeEnergy, day: "2026-01-02", value: 450)
        let store = HealthStore(database: try AppDatabase.inMemory())
        try store.apply(metric: .activeEnergy, batch: HealthChangeBatch(
            added: [old],
            deletedIDs: [],
            nextAnchor: Data("old-anchor".utf8)
        ))

        XCTAssertThrowsError(try store.apply(metric: .activeEnergy, batch: HealthChangeBatch(
            added: [replacement],
            deletedIDs: [old.id],
            nextAnchor: Data()
        ))) { error in
            XCTAssertEqual(error as? HealthStoreError, .invalidAnchor)
        }

        XCTAssertEqual(
            try store.observations(metric: .activeEnergy, from: .distantPast, through: .distantFuture),
            [old]
        )
        XCTAssertEqual(try store.anchor(for: .activeEnergy), Data("old-anchor".utf8))
    }

    func testDeletionOnlyBatchPersistsDeletionAndNewAnchor() throws {
        let deleted = observation(id: UUID(), metric: .sleep, day: "2026-01-01", value: 3_600)
        let store = HealthStore(database: try AppDatabase.inMemory())
        try store.apply(metric: .sleep, batch: HealthChangeBatch(
            added: [deleted],
            deletedIDs: [],
            nextAnchor: Data("one".utf8)
        ))

        try store.apply(metric: .sleep, batch: HealthChangeBatch(
            added: [],
            deletedIDs: [deleted.id],
            nextAnchor: Data("two".utf8)
        ))

        XCTAssertEqual(
            try store.observations(metric: .sleep, from: .distantPast, through: .distantFuture),
            []
        )
        XCTAssertEqual(try store.anchor(for: .sleep), Data("two".utf8))
    }

    func testMetricMismatchFailsWithoutAdvancingAnchor() throws {
        let store = HealthStore(database: try AppDatabase.inMemory())
        let wrongMetric = observation(id: UUID(), metric: .basalEnergy, day: "2026-01-01", value: 1_700)

        XCTAssertThrowsError(try store.apply(metric: .activeEnergy, batch: HealthChangeBatch(
            added: [wrongMetric],
            deletedIDs: [],
            nextAnchor: Data("anchor".utf8)
        ))) { error in
            XCTAssertEqual(error as? HealthStoreError, .metricMismatch)
        }
        XCTAssertNil(try store.anchor(for: .activeEnergy))
    }

    func testUnsupportedMetricIsExplicitAndDoesNotBlockOtherMetrics() async throws {
        let active = observation(id: UUID(), metric: .activeEnergy, day: "2025-12-31", value: 500)
        let client = FakeHealthDataClient(
            batches: [.activeEnergy: [HealthChangeBatch(
                added: [active],
                deletedIDs: [],
                nextAnchor: Data("active".utf8)
            )]],
            errors: [.basalEnergy: .metricUnavailable(.basalEnergy)]
        )
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let snapshot = try await service.initialImport(now: now)

        XCTAssertEqual(snapshot.metricStatuses[.basalEnergy], .unavailable(.metricUnavailable(.basalEnergy)))
        XCTAssertEqual(snapshot.metricStatuses[.activeEnergy], .available)
        XCTAssertNil(snapshot.baseline)
    }

    func testMalformedMetricBatchDoesNotBlockLaterMetrics() async throws {
        let invalidBodyMass = HealthObservation(
            id: UUID(),
            metric: .bodyMass,
            startAt: Date(timeIntervalSince1970: 1_767_139_200),
            endAt: Date(timeIntervalSince1970: 1_767_139_200),
            value: 180,
            canonicalUnit: "lb",
            sourceBundle: HealthSource.appleHealthBundleIdentifier,
            localDay: "2025-12-31"
        )
        let active = observation(id: UUID(), metric: .activeEnergy, day: "2025-12-31", value: 500)
        let client = FakeHealthDataClient(batches: [
            .bodyMass: [HealthChangeBatch(
                added: [invalidBodyMass],
                deletedIDs: [],
                nextAnchor: Data("body-mass".utf8)
            )],
            .activeEnergy: [HealthChangeBatch(
                added: [active],
                deletedIDs: [],
                nextAnchor: Data("active".utf8)
            )]
        ])
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let store = HealthStore(database: try AppDatabase.inMemory())
        let service = HealthSyncService(
            client: client,
            store: store,
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let snapshot = try await service.initialImport(now: now)

        XCTAssertEqual(snapshot.metricStatuses[.bodyMass], .unavailable(.malformedData(.bodyMass)))
        XCTAssertEqual(snapshot.metricStatuses[.activeEnergy], .available)
        XCTAssertNil(try store.anchor(for: .bodyMass))
        XCTAssertEqual(try store.anchor(for: .activeEnergy), Data("active".utf8))
    }

    func testRefreshWithoutAnchorUsesBounded56DayHistoryWindow() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let expectedSince = try XCTUnwrap(calendar.date(byAdding: .day, value: -56, to: now))
        let client = FakeHealthDataClient()
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        _ = try await service.refresh()

        let requests = await client.recordedRequests()
        XCTAssertEqual(requests.count, HealthMetric.independentlySynced.count)
        XCTAssertTrue(requests.allSatisfy { $0.anchor == nil && $0.since == expectedSince })
    }

    func testInvalidPersistedAnchorClearsOnlyThatMetricAndRetriesHistoricalFetchOnce() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let expectedSince = try XCTUnwrap(calendar.date(byAdding: .day, value: -56, to: now))
        let corruptAnchor = Data("not-a-healthkit-anchor".utf8)
        let activeAnchor = Data("active-anchor".utf8)
        let recoveredAnchor = Data("recovered-anchor".utf8)
        let recovered = observation(id: UUID(), metric: .bodyMass, day: "2025-12-31", value: 80)
        let store = HealthStore(database: try AppDatabase.inMemory())
        try store.apply(metric: .bodyMass, batch: HealthChangeBatch(
            added: [],
            deletedIDs: [],
            nextAnchor: corruptAnchor
        ))
        try store.apply(metric: .activeEnergy, batch: HealthChangeBatch(
            added: [],
            deletedIDs: [],
            nextAnchor: activeAnchor
        ))
        let client = FakeHealthDataClient(
            batches: [.bodyMass: [HealthChangeBatch(
                added: [recovered],
                deletedIDs: [],
                nextAnchor: recoveredAnchor
            )]],
            errors: [.activeEnergy: .metricUnavailable(.activeEnergy)],
            rejectedAnchors: [.bodyMass: corruptAnchor]
        )
        let service = HealthSyncService(
            client: client,
            store: store,
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let snapshot = try await service.refresh()

        let requests = await client.recordedRequests()
        let bodyMassRequests = requests.filter { $0.metric == .bodyMass }
        XCTAssertEqual(bodyMassRequests, [
            FakeHealthDataClient.Request(metric: .bodyMass, anchor: corruptAnchor, since: nil),
            FakeHealthDataClient.Request(metric: .bodyMass, anchor: nil, since: expectedSince)
        ])
        XCTAssertEqual(
            requests.first { $0.metric == .activeEnergy },
            FakeHealthDataClient.Request(metric: .activeEnergy, anchor: activeAnchor, since: nil)
        )
        XCTAssertEqual(try store.anchor(for: .bodyMass), recoveredAnchor)
        XCTAssertEqual(try store.anchor(for: .activeEnergy), activeAnchor)
        XCTAssertEqual(snapshot.metricStatuses[.bodyMass], .available)
        XCTAssertEqual(snapshot.metricStatuses[.activeEnergy], .unavailable(.metricUnavailable(.activeEnergy)))
    }

    func testEmptyResultsAreNoDataNotInferredAuthorizationDenial() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let service = HealthSyncService(
            client: FakeHealthDataClient(),
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let snapshot = try await service.initialImport(now: now)

        XCTAssertEqual(snapshot.metricStatuses[.basalEnergy], .noData)
        XCTAssertNil(snapshot.baseline)
    }

    func testProfileReadDenialIsExplicitWithoutBlockingMetricImport() async throws {
        let active = observation(id: UUID(), metric: .activeEnergy, day: "2025-12-31", value: 500)
        let client = FakeHealthDataClient(
            batches: [.activeEnergy: [HealthChangeBatch(
                added: [active],
                deletedIDs: [],
                nextAnchor: Data("active".utf8)
            )]],
            profileError: .authorizationDenied
        )
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let snapshot = try await service.initialImport(now: now)

        XCTAssertEqual(snapshot.profileStatus, .unavailable(.authorizationDenied))
        XCTAssertEqual(snapshot.metricStatuses[.activeEnergy], .available)
        let requests = await client.recordedRequests()
        XCTAssertEqual(requests.count, HealthMetric.independentlySynced.count)
    }

    func testAuthorizationDenialIsExplicitAndStopsBeforeQueries() async throws {
        let client = FakeHealthDataClient(authorizationError: .authorizationDenied)
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        do {
            _ = try await service.initialImport(now: now)
            XCTFail("Expected explicit authorization denial")
        } catch {
            XCTAssertEqual(error as? HealthDataError, .authorizationDenied)
        }
        let requests = await client.recordedRequests()
        XCTAssertEqual(requests, [])
    }

    func testObserverRegistrationIsOnlyAFreshnessHint() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let client = FakeHealthDataClient()
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )

        let recorder = HealthSnapshotRecorder()
        try await service.startObserving { snapshot in
            Task { await recorder.record(snapshot) }
        }

        let observerRegistrationCount = await client.observerRegistrations()
        XCTAssertEqual(observerRegistrationCount, 1)
        for metric in HealthMetric.independentlySynced {
            await client.emitChange(for: metric)
        }
        try await eventually {
            await recorder.count() >= 1
        }
        try await Task.sleep(for: .milliseconds(100))
        let requests = await client.recordedRequests()
        XCTAssertEqual(requests.count, HealthMetric.independentlySynced.count)
        let snapshotCount = await recorder.count()
        XCTAssertEqual(snapshotCount, 1)
        let expectedSince = try XCTUnwrap(calendar.date(byAdding: .day, value: -56, to: now))
        XCTAssertTrue(requests.allSatisfy { $0.since == expectedSince })
    }

    func testObserverRunsTrailingRefreshWhenChangeArrivesDuringRefresh() async throws {
        let now = Date(timeIntervalSince1970: 1_767_225_600)
        let calendar = utcCalendar()
        let client = FakeHealthDataClient(changeDelay: .milliseconds(20))
        let service = HealthSyncService(
            client: client,
            store: HealthStore(database: try AppDatabase.inMemory()),
            aggregator: HealthAggregator(calendar: calendar),
            calendar: calendar,
            now: { now }
        )
        let recorder = HealthSnapshotRecorder()
        try await service.startObserving { snapshot in
            Task { await recorder.record(snapshot) }
        }

        await client.emitChange(for: .bodyMass)
        try await eventually {
            await client.recordedRequests().count >= 1
        }
        await client.emitChange(for: .sleep)

        try await eventually {
            await recorder.count() == 2
        }
        let requests = await client.recordedRequests()
        XCTAssertEqual(requests.count, HealthMetric.independentlySynced.count * 2)
    }

}

private func observation(
    id: UUID,
    metric: HealthMetric,
    day: String,
    value: Double,
    start: Date = Date(timeIntervalSince1970: 1_767_139_200),
    end: Date = Date(timeIntervalSince1970: 1_767_142_800),
    source: String = "com.apple.Health"
) -> HealthObservation {
    HealthObservation(
        id: id,
        metric: metric,
        startAt: start,
        endAt: end,
        value: value,
        canonicalUnit: metric.canonicalUnit,
        sourceBundle: source,
        localDay: day
    )
}

private func utcCalendar() -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(secondsFromGMT: 0)!
    return calendar
}

private func eventually(
    timeout: Duration = .seconds(1),
    condition: @escaping @Sendable () async throws -> Bool
) async throws {
    let clock = ContinuousClock()
    let deadline = clock.now + timeout
    while try await !condition() {
        if clock.now >= deadline {
            XCTFail("Condition did not become true before timeout")
            return
        }
        try await Task.sleep(for: .milliseconds(10))
    }
}
