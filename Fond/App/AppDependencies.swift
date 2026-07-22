import Foundation
import GRDB
import Observation


enum CaptureSource: Equatable, Sendable {
    case system
    case deterministic
}

@MainActor
@Observable
final class AppDependencies {
    let database: AppDatabase
    let healthClient: any HealthDataClient
    let healthSync: HealthSyncService
    let onboardingHealthSync: any OnboardingHealthSyncing
    let analyzer: any MealAnalyzing
    let mealImageDirectory: URL
    let captureSource: CaptureSource
    let dataExporter: any DataExporting
    let resetService: any LocalDataResetting
    let healthDataAvailable: Bool

    init(
        database: AppDatabase,
        healthClient: any HealthDataClient,
        healthSync: HealthSyncService,
        onboardingHealthSync: (any OnboardingHealthSyncing)? = nil,
        analyzer: any MealAnalyzing,
        mealImageDirectory: URL,
        captureSource: CaptureSource = .system,
        healthDataAvailable: Bool = HealthKitClient.isHealthDataAvailable
    ) {
        self.database = database
        self.healthClient = healthClient
        self.healthSync = healthSync
        self.onboardingHealthSync = onboardingHealthSync ?? healthSync
        self.analyzer = analyzer
        self.mealImageDirectory = mealImageDirectory
        self.captureSource = captureSource
        dataExporter = DataExporter(database: database)
        if let databaseURL = database.databaseURL {
            resetService = ResetService(
                database: database,
                databaseURL: databaseURL,
                imageDirectory: mealImageDirectory,
                settingsCleaner: UserDefaultsSettingsCleaner(
                    bundleIdentifier: Bundle.main.bundleIdentifier ?? "com.blockmengroup.fond"
                ),
                appAttestKeyStore: KeychainAppAttestKeyStore()
            )
        } else {
            resetService = UnavailableLocalDataResetter()
        }
        self.healthDataAvailable = healthDataAvailable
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
        let analyzer = makeAnalyzer(
            baseURLString: Bundle.main.object(forInfoDictionaryKey: "ANALYZER_BASE_URL") as? String
        )
        return AppDependencies(
            database: database,
            healthClient: client,
            healthSync: sync,
            analyzer: analyzer,
            mealImageDirectory: try makeMealImageDirectory()
        )
    }

    static func makeAnalyzer(baseURLString: String?) -> any MealAnalyzing {
        guard let value = baseURLString,
              !value.isEmpty,
              let baseURL = URL(string: value),
              let scheme = baseURL.scheme,
              ["http", "https"].contains(scheme),
              baseURL.host != nil else {
            return UnavailableMealAnalyzer()
        }
        return AnalyzerClient(appAttestClient: AppAttestClient(baseURL: baseURL))
    }

    static func uiTest(arguments: [String] = ProcessInfo.processInfo.arguments) throws -> AppDependencies {
        let database = try AppDatabase.live()
        let settings = SettingsStore(database: database)
        let imageDirectory = try makeMealImageDirectory()
        let shouldReset = arguments.contains("-ui-reset") && !arguments.contains("-ui-keep-state")
        if shouldReset {
            try settings.removeValue(for: OnboardingViewModel.stateKey)
            try settings.removeValue(for: OnboardingViewModel.goalsKey)
            try settings.removeValue(for: UITestMealAnalyzer.offlineFailureKey)
            try database.writer.write { db in
                try db.execute(sql: "DELETE FROM pendingAnalyses")
                try db.execute(sql: "DELETE FROM mealItems")
                try db.execute(sql: "DELETE FROM meals")
                try db.execute(sql: "DELETE FROM recipeItems")
                try db.execute(sql: "DELETE FROM recipes")
                try db.execute(sql: "DELETE FROM dayCompleteness")
                try db.execute(sql: "DELETE FROM dailyTargets")
                try db.execute(sql: "DELETE FROM calibrationDecisions")
                try db.execute(sql: "DELETE FROM healthObservations")
                try db.execute(sql: "DELETE FROM healthSyncAnchors")
            }
            try? FileManager.default.removeItem(at: imageDirectory)
            try FileManager.default.createDirectory(at: imageDirectory, withIntermediateDirectories: true)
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
        let analyzer: any MealAnalyzing = arguments.contains("-ui-analysis-unavailable")
            ? UnavailableMealAnalyzer()
            : UITestMealAnalyzer(arguments: arguments, settings: settings)

        return AppDependencies(
            database: database,
            healthClient: client,
            healthSync: sync,
            onboardingHealthSync: onboardingSync,
            analyzer: analyzer,
            mealImageDirectory: imageDirectory,
            captureSource: .deterministic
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

    private static func makeMealImageDirectory() throws -> URL {
        let support = try FileManager.default.url(
            for: .applicationSupportDirectory,
            in: .userDomainMask,
            appropriateFor: nil,
            create: true
        )
        let directory = support
            .appending(path: "Fond", directoryHint: .isDirectory)
            .appending(path: "MealImages", directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory
    }

    func refreshHealthInForeground() async throws -> HealthSyncSnapshot {
        try await healthSync.refresh()
    }
}

private actor UITestMealAnalyzer: MealAnalyzing {
    static let offlineFailureKey = "ui.analysis.offline.failed"

    private let arguments: Set<String>
    private let settings: SettingsStore

    init(arguments: [String], settings: SettingsStore) {
        self.arguments = Set(arguments)
        self.settings = settings
    }

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data,
        hints: String?
    ) async throws -> AnalyzerResult {
        if arguments.contains("-ui-analysis-offline") {
            let hasFailed = try settings.value(for: Self.offlineFailureKey, as: Bool.self) ?? false
            if !hasFailed {
                try settings.set(true, for: Self.offlineFailureKey)
                throw AnalyzerClientError.network(code: .notConnectedToInternet)
            }
        }
        if mode == .nutritionLabel {
            return AnalyzerResult(
                schemaVersion: 1,
                model: "gpt-4.1-mini",
                items: [],
                nutritionLabel: NutritionLabelAnalysis(
                    servingSizeAmount: 30,
                    servingSizeUnit: "g",
                    servingsPerContainer: 4,
                    caloriesPerServing: 160,
                    proteinGramsPerServing: 5,
                    carbohydrateGramsPerServing: 24,
                    fatGramsPerServing: 6,
                    confidence: .high
                ),
                calorieRange: CalorieRange(lower: 160, upper: 160),
                clarificationPrompts: []
            )
        }
        return AnalyzerResult(
            schemaVersion: 1,
            model: "gpt-4.1-mini",
            items: [AnalyzerMealItem(
                name: "Chicken grain bowl",
                amount: 1,
                unit: "bowl",
                calories: 510,
                proteinGrams: 36,
                carbohydrateGrams: 58,
                fatGrams: 16,
                confidence: .low
            )],
            nutritionLabel: nil,
            calorieRange: CalorieRange(lower: 430, upper: 620),
            clarificationPrompts: [
                AnalyzerClarificationPrompt(
                    code: .oil,
                    question: "Was oil or butter used in cooking?"
                ),
                AnalyzerClarificationPrompt(
                    code: .sauce,
                    question: "Was there a sauce that is hard to see?"
                ),
            ]
        )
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

private actor UnavailableLocalDataResetter: LocalDataResetting {
    func resetAllLocalData() async throws {
        throw SettingsViewModelError.missingExportFile
    }
}
