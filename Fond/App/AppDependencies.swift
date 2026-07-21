import Foundation
import Observation

@MainActor
@Observable
final class AppDependencies {
    let database: AppDatabase
    let healthClient: any HealthDataClient
    let healthSync: HealthSyncService
    let onboardingHealthSync: any OnboardingHealthSyncing

    init(
        database: AppDatabase,
        healthClient: any HealthDataClient,
        healthSync: HealthSyncService,
        onboardingHealthSync: (any OnboardingHealthSyncing)? = nil
    ) {
        self.database = database
        self.healthClient = healthClient
        self.healthSync = healthSync
        self.onboardingHealthSync = onboardingHealthSync ?? healthSync
    }

    static func live() throws -> AppDependencies {
        let database = try AppDatabase.live()
        let client = HealthKitClient()
        let aggregator = HealthAggregator(preferredSourceBundles: [
            .activeEnergy: HealthSource.appleHealthBundleIdentifier,
            .basalEnergy: HealthSource.appleHealthBundleIdentifier,
            .sleep: "com.ouraring.oura"
        ])
        let sync = HealthSyncService(
            client: client,
            store: HealthStore(database: database),
            aggregator: aggregator
        )
        return AppDependencies(database: database, healthClient: client, healthSync: sync)
    }

    static func uiTest(arguments: [String] = ProcessInfo.processInfo.arguments) throws -> AppDependencies {
        let database = try AppDatabase.live()
        let settings = SettingsStore(database: database)
        if arguments.contains("-ui-reset") && !arguments.contains("-ui-keep-state") {
            try settings.removeValue(for: OnboardingViewModel.stateKey)
            try settings.removeValue(for: OnboardingViewModel.goalsKey)
        }

        let client = UITestHealthDataClient()
        let sync = HealthSyncService(
            client: client,
            store: HealthStore(database: database)
        )
        let onboardingSync: any OnboardingHealthSyncing
        if arguments.contains("-ui-health-denied") {
            onboardingSync = UITestOnboardingHealthSync(error: .authorizationDenied)
        } else if arguments.contains("-ui-health-available")
                    || arguments.contains("-ui-health-below-resting")
                    || arguments.contains("-ui-health-min-rate-below-resting") {
            let belowResting = arguments.contains("-ui-health-below-resting")
            let minimumRateBelowResting = arguments.contains("-ui-health-min-rate-below-resting")
            let profile = HealthProfile(
                birthDate: Date(timeIntervalSince1970: 347_155_200),
                biologicalSex: .female,
                heightMeters: 1.68,
                weightKilograms: 68
            )
            let baseline = HealthBaseline(
                validDayCount: 28,
                activeEnergyKilocalories: minimumRateBelowResting ? 50 : (belowResting ? 400 : 800),
                basalEnergyKilocalories: 1_600,
                maintenanceEnergyKilocalories: minimumRateBelowResting
                    ? 1_650
                    : (belowResting ? 2_000 : 2_800)
            )
            onboardingSync = UITestOnboardingHealthSync(snapshot: HealthSyncSnapshot(
                profileStatus: .available(profile),
                metricStatuses: Dictionary(
                    uniqueKeysWithValues: HealthMetric.allCases.map { ($0, .available) }
                ),
                dailyAggregates: [],
                baseline: baseline
            ))
        } else {
            onboardingSync = UITestOnboardingHealthSync(error: .authorizationDenied)
        }
        return AppDependencies(
            database: database,
            healthClient: client,
            healthSync: sync,
            onboardingHealthSync: onboardingSync
        )
    }

    func refreshHealthInForeground() async throws -> HealthSyncSnapshot {
        try await healthSync.refresh()
    }
}

private actor UITestOnboardingHealthSync: OnboardingHealthSyncing {
    private let result: Result<HealthSyncSnapshot, HealthDataError>

    init(snapshot: HealthSyncSnapshot) {
        result = .success(snapshot)
    }

    init(error: HealthDataError) {
        result = .failure(error)
    }

    func initialImport(now: Date) async throws -> HealthSyncSnapshot {
        try result.get()
    }
}

private actor UITestHealthDataClient: HealthDataClient {
    func requestAuthorization() async throws {}

    func profile() async throws -> HealthProfile {
        throw HealthDataError.profileUnavailable
    }

    func changes(for metric: HealthMetric, anchor: Data?, since: Date?) async throws -> HealthChangeBatch {
        HealthChangeBatch(added: [], deletedIDs: [], nextAnchor: Data(metric.rawValue.utf8))
    }

    func observeChanges(_ handler: @escaping @Sendable (HealthMetric) -> Void) async throws {}
}
