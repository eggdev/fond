import Foundation
import GRDB
import Observation

@MainActor
@Observable
final class AppDependencies {
    let database: AppDatabase
    let storage: AppStoragePaths
    let healthClient: any HealthDataClient
    let healthSync: HealthSyncService
    let healthRefresh: HealthRefreshCoordinator
    let onboardingHealthSync: any OnboardingHealthSyncing
    let mealCaptureLifecycle: MealCaptureLifecycle
    let captureCamera: any CaptureCameraProviding
    let dataExporter: any DataExporting
    let resetService: any LocalDataResetting
    let healthDataAvailable: Bool
    let foodSearch: any FoodSearching

    init(
        database: AppDatabase,
        storage: AppStoragePaths,
        healthClient: any HealthDataClient,
        healthSync: HealthSyncService,
        onboardingHealthSync: (any OnboardingHealthSyncing)? = nil,
        analyzer: any MealAnalyzing,
        barcodeLookup: any BarcodeLookingUp = UnavailableBarcodeLookup(),
        foodSearch: any FoodSearching = UnavailableFoodSearch(),
        captureCamera: any CaptureCameraProviding = SystemCaptureCamera(),
        healthDataAvailable: Bool = HealthKitClient.isHealthDataAvailable,
        appAttestKeyStore: any AppAttestKeyStoring = KeychainAppAttestKeyStore()
    ) {
        self.database = database
        self.storage = storage
        self.healthClient = healthClient
        self.healthSync = healthSync
        self.healthRefresh = HealthRefreshCoordinator(
            healthSync: healthSync,
            targetRefresh: DailyTargetRefreshService(
                targetStore: TargetStore(database: database),
                settingsStore: SettingsStore(database: database)
            )
        )
        self.onboardingHealthSync = onboardingHealthSync ?? healthSync
        self.foodSearch = foodSearch
        mealCaptureLifecycle = MealCaptureLifecycle(
            database: database,
            analyzer: analyzer,
            barcodeLookup: barcodeLookup,
            foodSearch: foodSearch,
            imageDirectory: storage.mealImageDirectory
        )
        self.captureCamera = captureCamera
        dataExporter = DataExporter(database: database)
        if let databaseURL = database.databaseURL {
            let settingsCleaner: any LocalSettingsClearing = storage.identity.isVerification
                ? VerificationSettingsCleaner()
                : UserDefaultsSettingsCleaner(
                    bundleIdentifier: Bundle.main.bundleIdentifier ?? "com.blockmengroup.fond"
                )
            let resetKeyStore: any AppAttestKeyStoring = storage.identity.isVerification
                ? VerificationResetKeyStore()
                : appAttestKeyStore
            resetService = ResetService(
                database: database,
                databaseURL: databaseURL,
                imageDirectory: storage.mealImageDirectory,
                settingsCleaner: settingsCleaner,
                appAttestKeyStore: resetKeyStore
            )
        } else {
            resetService = UnavailableLocalDataResetter()
        }
        self.healthDataAvailable = healthDataAvailable
    }

    static func live() throws -> AppDependencies {
        try live(storage: AppStoragePaths.make(identity: .personal))
    }

    static func physicalAcceptance(
        identifier: String,
        seedInitialState: Bool = true,
        applicationSupportDirectory: URL? = nil
    ) throws -> AppDependencies {
        let storage = try AppStoragePaths.make(
            identity: .verification(identifier),
            applicationSupportDirectory: applicationSupportDirectory
        )
        let dependencies = try live(storage: storage)
        if seedInitialState {
            try seedPhysicalAcceptanceState(in: dependencies.database)
        }
        return dependencies
    }

    private static func live(storage: AppStoragePaths) throws -> AppDependencies {
        let database = try AppDatabase.live(storage: storage)
        let client = HealthKitClient()
        let aggregator = HealthAggregator(
            preferredSourceBundles: HealthSource.preferredBundles
        )
        let sync = HealthSyncService(
            client: client,
            store: HealthStore(database: database),
            aggregator: aggregator
        )
        let baseURLString = Bundle.main.object(
            forInfoDictionaryKey: "ANALYZER_BASE_URL"
        ) as? String
        let analyzer: any MealAnalyzing
        let barcodeLookup: any BarcodeLookingUp
        let foodSearch: any FoodSearching
        if let baseURL = configuredAnalyzerBaseURL(baseURLString) {
            let appAttestClient = AppAttestClient(baseURL: baseURL)
            analyzer = AnalyzerClient(appAttestClient: appAttestClient)
            barcodeLookup = BarcodeClient(appAttestClient: appAttestClient)
            foodSearch = FoodSearchClient(appAttestClient: appAttestClient)
        } else {
            analyzer = UnavailableMealAnalyzer()
            barcodeLookup = UnavailableBarcodeLookup()
            foodSearch = UnavailableFoodSearch()
        }
        return AppDependencies(
            database: database,
            storage: storage,
            healthClient: client,
            healthSync: sync,
            analyzer: analyzer,
            barcodeLookup: barcodeLookup,
            foodSearch: foodSearch
        )
    }

    private static func seedPhysicalAcceptanceState(in database: AppDatabase) throws {
        let localDay = LocalDay.identifier()
        let target = verificationTarget(localDay: localDay)
        try TargetStore(database: database).save(target)
        var state = OnboardingPersistedState()
        state.step = .complete
        state.selectedTarget = target
        try SettingsStore(database: database).set(
            state,
            for: OnboardingViewModel.stateKey
        )
    }

    private static func verificationTarget(localDay: String) -> DailyTarget {
        DailyTarget(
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
    }

    static func verificationIdentifier(in arguments: [String]) throws -> String {
        guard let flagIndex = arguments.firstIndex(of: "-verification-storage-id"),
              arguments.indices.contains(flagIndex + 1) else {
            throw AppStorageError.invalidVerificationIdentifier
        }
        return arguments[flagIndex + 1]
    }

    static func makeAnalyzer(baseURLString: String?) -> any MealAnalyzing {
        guard let baseURL = configuredAnalyzerBaseURL(baseURLString) else {
            return UnavailableMealAnalyzer()
        }
        return AnalyzerClient(appAttestClient: AppAttestClient(baseURL: baseURL))
    }

    private static func configuredAnalyzerBaseURL(_ value: String?) -> URL? {
        guard let value,
              !value.isEmpty,
              let baseURL = URL(string: value),
              let scheme = baseURL.scheme,
              ["http", "https"].contains(scheme),
              baseURL.host != nil else {
            return nil
        }
        return baseURL
    }

#if DEBUG
    static func uiTest(arguments: [String] = ProcessInfo.processInfo.arguments) throws -> AppDependencies {
        let shouldReset = arguments.contains("-ui-reset") && !arguments.contains("-ui-keep-state")
        let storage = try AppStoragePaths.make(
            identity: .verification(try verificationIdentifier(in: arguments)),
            resetVerification: shouldReset
        )
        let database = try AppDatabase.live(storage: storage)
        let settings = SettingsStore(database: database)

        if arguments.contains("-ui-completed") {
            let localDay = LocalDay.identifier()
            let target = verificationTarget(localDay: localDay)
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

        let client = UITestHealthDataClient(arguments: arguments)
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
        let foodSearch: any FoodSearching = arguments.contains("-ui-food-search-unavailable")
            ? UnavailableFoodSearch()
            : UITestFoodSearch(arguments: arguments)
        let captureCamera: any CaptureCameraProviding = arguments.contains("-ui-camera-unavailable")
            ? UITestUnavailableCaptureCamera()
            : UITestCaptureCamera()

        return AppDependencies(
            database: database,
            storage: storage,
            healthClient: client,
            healthSync: sync,
            onboardingHealthSync: onboardingSync,
            analyzer: analyzer,
            foodSearch: foodSearch,
            captureCamera: captureCamera,
            appAttestKeyStore: UITestAppAttestKeyStore()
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
            let target = verificationTarget(localDay: localDay)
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
#endif

}
private struct VerificationSettingsCleaner: LocalSettingsClearing {
    func clearAll() async throws {}
}

private actor VerificationResetKeyStore: AppAttestKeyStoring {
    func loadKeyId() -> String? { nil }
    func saveKeyId(_ keyId: String) {}
    func deleteKeyId() {}
}

#if DEBUG
private actor UITestAppAttestKeyStore: AppAttestKeyStoring {
    private var keyID: String?

    func loadKeyId() -> String? {
        keyID
    }

    func saveKeyId(_ keyId: String) {
        keyID = keyId
    }

    func deleteKeyId() {
        keyID = nil
    }
}

/// A deterministic food catalogue for UI tests.
///
/// Returns one well-formed per-100g candidate for any query, so the search and
/// portion journeys run without a network. `-ui-food-search-empty` exercises
/// the no-match branch and `-ui-food-search-offline` the retry branch.
private actor UITestFoodSearch: FoodSearching {
    private let arguments: Set<String>

    init(arguments: [String]) {
        self.arguments = Set(arguments)
    }

    func search(query: String, requestID: UUID) async throws -> FoodSearchResult {
        if arguments.contains("-ui-food-search-offline") {
            throw FoodSearchClientError.network(code: .notConnectedToInternet)
        }
        if arguments.contains("-ui-food-search-empty") {
            throw FoodSearchClientError.notFound
        }
        let candidate = FoodCandidate(
            name: "Chicken thigh, cooked",
            calories: 209,
            proteinGrams: 26,
            carbohydrateGrams: 0,
            fatGrams: 11,
            provider: .usdaFoodDataCentral,
            externalFoodID: "ui-test-food",
            retrievedAt: Date(timeIntervalSince1970: 1_753_056_000),
            nutrientBasis: .per100Grams,
            servingMassGrams: 100,
            servingVolumeMilliliters: nil,
            servingDescription: "100 g",
            attribution: "USDA FoodData Central",
            license: "Public domain",
            licenseURL: "https://fdc.nal.usda.gov"
        )
        return FoodSearchResult(query: query, candidates: [candidate])
    }
}

private actor UITestMealAnalyzer: MealAnalyzing {
    static let offlineFailureKey = "ui.analysis.offline.failed"
    private static let modelProvenance = "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4"

    private let arguments: Set<String>
    private let settings: SettingsStore

    init(arguments: [String], settings: SettingsStore) {
        self.arguments = Set(arguments)
        self.settings = settings
    }

    func analyze(
        requestID: UUID,
        mode: MealCaptureMode,
        imageData: Data?,
        hints: String?
    ) async throws -> AnalyzerResult {
        if arguments.contains("-ui-analysis-delay") {
            try await Task.sleep(for: .seconds(1.5))
        }
        if arguments.contains("-ui-analysis-offline") {
            let hasFailed = try settings.value(for: Self.offlineFailureKey, as: Bool.self) ?? false
            if !hasFailed {
                try settings.set(true, for: Self.offlineFailureKey)
                throw AnalyzerClientError.network(code: .notConnectedToInternet)
            }
        }
        if mode == .nutritionLabel {
            return AnalyzerResult(
                schemaVersion: 3,
                model: Self.modelProvenance,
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
            schemaVersion: 3,
            model: Self.modelProvenance,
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
    private let profileValue: HealthProfile?
    private var queuedBatches: [HealthMetric: [HealthChangeBatch]]

    init(arguments: [String]) {
        guard arguments.contains("-ui-live-health") else {
            profileValue = nil
            queuedBatches = [:]
            return
        }
        let now = Date.now
        let activeEnergy = HealthObservation(
            id: UUID(),
            metric: .activeEnergy,
            startAt: now.addingTimeInterval(-3_600),
            endAt: now,
            value: 750,
            canonicalUnit: HealthMetric.activeEnergy.canonicalUnit,
            sourceBundle: HealthSource.appleHealthBundleIdentifier,
            localDay: LocalDay.identifier(for: now)
        )
        let yesterday = Calendar.current.date(byAdding: .day, value: -1, to: now)!
        let yesterdayActiveEnergy = HealthObservation(
            id: UUID(),
            metric: .activeEnergy,
            startAt: yesterday.addingTimeInterval(-3_600),
            endAt: yesterday,
            value: 620,
            canonicalUnit: HealthMetric.activeEnergy.canonicalUnit,
            sourceBundle: HealthSource.appleHealthBundleIdentifier,
            localDay: LocalDay.identifier(for: yesterday)
        )
        let sleepStart = now.addingTimeInterval(-12 * 3_600)
        let sleep = HealthObservation(
            id: UUID(),
            metric: .sleep,
            startAt: sleepStart,
            endAt: sleepStart.addingTimeInterval(7.5 * 3_600),
            value: 7.5 * 3_600,
            canonicalUnit: HealthMetric.sleep.canonicalUnit,
            sourceBundle: "com.ouraring.oura",
            localDay: LocalDay.identifier(for: sleepStart)
        )
        let bodyMass = HealthObservation(
            id: UUID(),
            metric: .bodyMass,
            startAt: now.addingTimeInterval(-900),
            endAt: now.addingTimeInterval(-900),
            value: 68,
            canonicalUnit: HealthMetric.bodyMass.canonicalUnit,
            sourceBundle: "com.withings.wiScaleNG",
            localDay: LocalDay.identifier(for: now)
        )
        profileValue = HealthProfile(
            birthDate: Date(timeIntervalSince1970: 347_155_200),
            biologicalSex: .female,
            heightMeters: 1.68,
            weightKilograms: 68
        )
        queuedBatches = [
            .activeEnergy: [HealthChangeBatch(
                added: [yesterdayActiveEnergy, activeEnergy],
                deletedIDs: [],
                nextAnchor: Data("ui-live-active-energy".utf8)
            )],
            .sleep: [HealthChangeBatch(
                added: [sleep],
                deletedIDs: [],
                nextAnchor: Data("ui-live-sleep".utf8)
            )],
            .bodyMass: [HealthChangeBatch(
                added: [bodyMass],
                deletedIDs: [],
                nextAnchor: Data("ui-live-body-mass".utf8)
            )]
        ]
    }

    func requestAuthorization() async throws {}

    func profile() async throws -> HealthProfile {
        guard let profileValue else {
            throw HealthDataError.profileUnavailable
        }
        return profileValue
    }

    func changes(for metric: HealthMetric, anchor: Data?, since: Date?) async throws -> HealthChangeBatch {
        guard var batches = queuedBatches[metric], !batches.isEmpty else {
            return HealthChangeBatch(
                added: [],
                deletedIDs: [],
                nextAnchor: anchor ?? Data(metric.rawValue.utf8)
            )
        }
        let next = batches.removeFirst()
        queuedBatches[metric] = batches
        return next
    }

    func observeChanges(_ handler: @escaping @Sendable (HealthMetric) -> Void) async throws {}
}
#endif

private actor UnavailableLocalDataResetter: LocalDataResetting {
    func resetAllLocalData() async throws {
        throw SettingsViewModelError.missingExportFile
    }
}
