import Observation

@MainActor
@Observable
final class AppDependencies {
    let database: AppDatabase
    let healthClient: any HealthDataClient
    let healthSync: HealthSyncService

    init(
        database: AppDatabase,
        healthClient: any HealthDataClient,
        healthSync: HealthSyncService
    ) {
        self.database = database
        self.healthClient = healthClient
        self.healthSync = healthSync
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

    func refreshHealthInForeground() async throws -> HealthSyncSnapshot {
        try await healthSync.refresh()
    }
}
