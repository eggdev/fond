import Foundation
import GRDB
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
        let aggregator = HealthAggregator(
            preferredSourceBundles: HealthSource.preferredBundles
        )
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
        let shouldReset = arguments.contains("-ui-reset") && !arguments.contains("-ui-keep-state")
        if shouldReset {
            try settings.removeValue(for: OnboardingViewModel.stateKey)
            try settings.removeValue(for: OnboardingViewModel.goalsKey)
            try database.writer.write { db in
                try db.execute(sql: "DELETE FROM pendingAnalyses")
                try db.execute(sql: "DELETE FROM mealItems")
                try db.execute(sql: "DELETE FROM meals")
                try db.execute(sql: "DELETE FROM dayCompleteness")
                try db.execute(sql: "DELETE FROM dailyTargets")
                try db.execute(sql: "DELETE FROM calibrationDecisions")
                try db.execute(sql: "DELETE FROM healthObservations")
                try db.execute(sql: "DELETE FROM healthSyncAnchors")
            }
        }

        if arguments.contains("-ui-completed") {
            let localDay = LocalDay.identifier()
            let target = DailyTarget(
                localDay: localDay,
                maintenanceKcal: 2_500,
                restingFloorKcal: 1_600,
                desiredDeficitKcal: 300,
                activeEnergyBaselineKcal: 450,
                activityCreditKcal: 0,
                targetKcal: 2_200,
                weeklyBodyWeightPercent: 0.5,
                safety: .recommended,
                calculationVersion: 1
            )
            try TargetStore(database: database).save(target)
            var state = try settings.value(
                for: OnboardingViewModel.stateKey,
                as: OnboardingPersistedState.self
            ) ?? OnboardingPersistedState()
            state.step = .complete
            state.selectedTarget = target
            try settings.set(state, for: OnboardingViewModel.stateKey)
        }
        if arguments.contains("-ui-legacy-target") {
            try seedLegacyTarget(in: database, localDay: LocalDay.identifier())
        }
        if arguments.contains("-ui-poor-sleep") {
            try seedPoorSleepCoachEvidence(in: database)
        }
        if arguments.contains("-ui-trends-eligible") {
            try seedTrendEvidence(in: database, completeDayCount: 15)
        } else if arguments.contains("-ui-trends-hold") {
            try seedTrendEvidence(in: database, completeDayCount: 8)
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

    private static func seedLegacyTarget(
        in database: AppDatabase,
        localDay: String
    ) throws {
        let payload = Data(
            """
            {
              "localDay": "\(localDay)",
              "maintenanceKcal": 2500,
              "desiredDeficitKcal": 300,
              "activityCreditKcal": 0,
              "targetKcal": 2200,
              "weeklyBodyWeightPercent": 0.5,
              "safety": "recommended",
              "calculationVersion": 1
            }
            """.utf8
        )
        try database.writer.write { db in
            try db.execute(
                sql: """
                UPDATE dailyTargets
                SET payload = ?, calculationVersion = 1
                WHERE localDay = ?
                """,
                arguments: [payload, localDay]
            )
        }
    }

    private static func seedPoorSleepCoachEvidence(in database: AppDatabase) throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        let today = calendar.startOfDay(for: .now)
        let mealStore = MealStore(database: database)
        for offset in 1...14 {
            let date = calendar.date(byAdding: .day, value: -offset, to: today) ?? today
            try mealStore.setDayComplete(
                true,
                on: LocalDay.identifier(for: date, calendar: calendar)
            )
        }
        let sleep: [HealthObservation] = [3, 2, 1].map { offset in
            let date = calendar.date(byAdding: .day, value: -offset, to: today) ?? today
            let hours = offset == 1 ? 5.0 : 8.0
            return HealthObservation(
                id: UUID(),
                metric: .sleep,
                startAt: date,
                endAt: date.addingTimeInterval(hours * 3_600),
                value: hours * 3_600,
                canonicalUnit: HealthMetric.sleep.canonicalUnit,
                sourceBundle: "com.ouraring.oura",
                localDay: LocalDay.identifier(for: date, calendar: calendar)
            )
        }
        try HealthStore(database: database).apply(
            metric: .sleep,
            batch: HealthChangeBatch(
                added: sleep,
                deletedIDs: [],
                nextAnchor: Data("ui-poor-sleep".utf8)
            )
        )
    }

    private static func seedTrendEvidence(
        in database: AppDatabase,
        completeDayCount: Int
    ) throws {
        let mealStore = MealStore(database: database)
        let targetStore = TargetStore(database: database)
        let healthStore = HealthStore(database: database)
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        let start = calendar.startOfDay(for: .now)
        var weights: [HealthObservation] = []

        for index in 0..<15 {
            let date = calendar.date(byAdding: .day, value: index - 14, to: start) ?? start
            let localDay = LocalDay.identifier(for: date, calendar: calendar)
            let target = DailyTarget(
                localDay: localDay,
                maintenanceKcal: 2_500,
                restingFloorKcal: 1_600,
                desiredDeficitKcal: 300,
                activeEnergyBaselineKcal: 450,
                activityCreditKcal: 0,
                targetKcal: 2_200,
                weeklyBodyWeightPercent: 0.5,
                safety: .recommended,
                calculationVersion: 1
            )
            try targetStore.save(target)

            if index < completeDayCount {
                try mealStore.saveConfirmed(Meal(
                    id: UUID(),
                    consumedAt: date.addingTimeInterval(12 * 60 * 60),
                    localDay: localDay,
                    mode: .manual,
                    state: .confirmed,
                    items: [MealItem(
                        id: UUID(),
                        name: "Complete day",
                        amount: 1,
                        unit: "day",
                        calories: 2_000,
                        proteinGrams: nil,
                        carbohydrateGrams: nil,
                        fatGrams: nil,
                        confidence: .high
                    )],
                    calorieRange: nil,
                    imageRelativePath: nil,
                    analysisSchemaVersion: nil,
                    confirmedAt: date.addingTimeInterval(12 * 60 * 60)
                ))
                try mealStore.setDayComplete(true, on: localDay)
            }

            let pounds = 200 - 1.7 * Double(index) / 7
            weights.append(HealthObservation(
                id: UUID(),
                metric: .bodyMass,
                startAt: date.addingTimeInterval(7 * 60 * 60),
                endAt: date.addingTimeInterval(7 * 60 * 60),
                value: pounds / 2.204_622_621_8,
                canonicalUnit: HealthMetric.bodyMass.canonicalUnit,
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay
            ))
        }

        try healthStore.apply(metric: .bodyMass, batch: HealthChangeBatch(
            added: weights,
            deletedIDs: [],
            nextAnchor: Data("ui-trend-weights".utf8)
        ))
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
