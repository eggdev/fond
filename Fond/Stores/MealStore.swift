import Foundation
import GRDB

enum MealStoreError: Error, Equatable, Sendable {
    case invalidAmount
    case invalidCalories
    case invalidStoredMeal
}

struct MealImageFileSystem: Sendable {
    private let remove: @Sendable (URL) throws -> Void

    init(removeItem: @escaping @Sendable (URL) throws -> Void) {
        remove = removeItem
    }

    func removeItem(at url: URL) throws {
        try remove(url)
    }

    static let live = Self { url in
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        try FileManager.default.removeItem(at: url)
    }
}

struct DailyMealSnapshot: Equatable, Sendable {
    let localDay: String
    let target: DailyTarget?
    let meals: [Meal]
    let confirmedCalories: Double
    let macroSummary: MacroSummary
    let isComplete: Bool
    let lastCalibrationDecision: CalibrationDecision?
    let trackingCompleteDays: Int
    let sleepSecondsLastNight: Double?
    let sleepBaselineSeconds: Double?
}

struct MealHistoryDay: Identifiable, Equatable, Sendable {
    var id: String { localDay }

    let localDay: String
    let meals: [Meal]
    let confirmedCalories: Double
    let macroSummary: MacroSummary
    let isComplete: Bool
}

/// A single day as the date rail needs it: enough to draw a state dot and a
/// total, without loading the day's meals.
struct DaySummary: Identifiable, Equatable, Sendable, FetchableRecord, Decodable {
    var id: String { localDay }

    let localDay: String
    let confirmedCalories: Double
    let proteinGrams: Double
    let entryCount: Int
    let isComplete: Bool
}

struct CalibrationDay: Equatable, Sendable {
    let localDay: String
    let confirmedCalories: Double
}

struct MealHistorySnapshot: Equatable, Sendable {
    let days: [MealHistoryDay]
    let completeDaysForCalibration: [CalibrationDay]
}

struct MealStore: Sendable {
    let database: AppDatabase

    func saveConfirmed(_ meal: Meal) throws {
        try save(meal)
    }

    @discardableResult
    func saveConfirmed(
        _ meal: Meal,
        imagePolicy: ImageRetentionPolicy,
        imageDirectory: URL,
        fileSystem: MealImageFileSystem = .live
    ) throws -> Meal {
        guard meal.state == .confirmed else {
            throw MealStoreError.invalidStoredMeal
        }

        let pendingStatus = try database.writer.read { db in
            try String.fetchOne(
                db,
                sql: "SELECT status FROM pendingAnalyses WHERE mealId = ?",
                arguments: [meal.id.uuidString]
            )
        }
        let analysisStillNeedsImage = pendingStatus.map {
            $0 != PendingAnalysisStatus.completed.rawValue
        } ?? false
        let shouldDelete = imagePolicy == .deleteAfterConfirmation
            && !analysisStillNeedsImage
            && meal.imageRelativePath != nil
        var storedMeal = meal
        let imageURL: URL?
        if shouldDelete, let relativePath = meal.imageRelativePath,
           let safeURL = Self.safeImageURL(relativePath: relativePath, directory: imageDirectory) {
            storedMeal.imageRelativePath = nil
            imageURL = safeURL
        } else {
            imageURL = nil
        }

        try database.writer.write { db in
            try validateItems(in: storedMeal)
            try MealRecord(meal: storedMeal).save(db)
            try MealItemRecord
                .filter(Column("mealId") == storedMeal.id.uuidString)
                .deleteAll(db)
            for (position, item) in storedMeal.items.enumerated() {
                try MealItemRecord(item: item, mealID: storedMeal.id, position: position).insert(db)
            }
            if imageURL != nil {
                try db.execute(
                    sql: "DELETE FROM pendingAnalyses WHERE mealId = ? AND status = ?",
                    arguments: [storedMeal.id.uuidString, PendingAnalysisStatus.completed.rawValue]
                )
            }
        }

        if let imageURL {
            // The database transaction deliberately commits first. A failed removal leaves
            // an unreferenced file for PendingAnalysisQueue.reconcileOrphanedImages to retry.
            try? fileSystem.removeItem(at: imageURL)
        }
        return storedMeal
    }

    /// Writes a draft, refusing to overwrite a meal that has since been
    /// confirmed.
    ///
    /// Catalogue resolution runs in the background and can land after the user
    /// has already tapped Confirm. Without this guard its stale, still-draft
    /// copy upserts over the confirmed row, flipping `state` back to
    /// `awaitingConfirmation` and clearing `confirmedAt` — which drops the meal
    /// out of every confirmed-only read (today's total, history, calibration)
    /// with nothing surfaced to the user.
    func saveDraft(_ meal: Meal) throws {
        try database.writer.write { db in
            let storedState = try String.fetchOne(
                db,
                sql: "SELECT state FROM meals WHERE id = ?",
                arguments: [meal.id.uuidString]
            )
            guard storedState != MealState.confirmed.rawValue else { return }
            try writeMeal(meal, in: db)
        }
    }

    func fetchMeal(id: UUID) throws -> Meal? {
        try database.writer.read { db in
            guard let mealRecord = try MealRecord.fetchOne(db, key: id.uuidString) else {
                return nil
            }
            let itemRecords = try MealItemRecord
                .filter(Column("mealId") == id.uuidString)
                .order(Column("position"))
                .fetchAll(db)
            return try mealRecord.domainMeal(items: itemRecords)
        }
    }

    func totalConfirmedCalories(on localDay: String) throws -> Double {
        try database.writer.read { db in
            try Double.fetchOne(
                db,
                sql: """
                SELECT SUM(mealItems.calories)
                FROM mealItems
                JOIN meals ON meals.id = mealItems.mealId
                WHERE meals.localDay = ? AND meals.state = ?
                """,
                arguments: [localDay, MealState.confirmed.rawValue]
            ) ?? 0
        }
    }


    func daySnapshot(on localDay: String) throws -> DailyMealSnapshot {
        try database.writer.read { db in
            try Self.fetchDailySnapshot(in: db, localDay: localDay)
        }
    }

    func historySnapshot() throws -> MealHistorySnapshot {
        try database.writer.read { db in
            try Self.fetchHistorySnapshot(in: db)
        }
    }

    /// Day-level totals for a bounded date window, for the Today date rail.
    ///
    /// Deliberately not `historySnapshot()`: that one loads every day that has
    /// ever had a meal, then every meal within each, which the rail would pay
    /// for on each render and which grows without limit. This aggregates in SQL
    /// over a fixed range and returns one small row per day.
    ///
    /// Days with no meals are omitted rather than returned empty — the rail
    /// treats an absent day as "nothing logged", and materialising a row per
    /// blank calendar day would defeat the point of bounding the query.
    func daySummaries(fromLocalDay: String, throughLocalDay: String) throws -> [DaySummary] {
        try database.writer.read { db in
            try DaySummary.fetchAll(
                db,
                sql: """
                SELECT
                    days.localDay AS localDay,
                    COALESCE(SUM(mealItems.calories), 0) AS confirmedCalories,
                    COALESCE(SUM(mealItems.proteinGrams), 0) AS proteinGrams,
                    COUNT(DISTINCT meals.id) AS entryCount,
                    COALESCE(MAX(dayCompleteness.isComplete), 0) AS isComplete
                FROM (
                    SELECT DISTINCT localDay FROM meals WHERE state = ? AND localDay BETWEEN ? AND ?
                    UNION
                    SELECT DISTINCT localDay FROM dayCompleteness WHERE localDay BETWEEN ? AND ?
                ) AS days
                LEFT JOIN meals
                    ON meals.localDay = days.localDay AND meals.state = ?
                LEFT JOIN mealItems ON mealItems.mealId = meals.id
                LEFT JOIN dayCompleteness ON dayCompleteness.localDay = days.localDay
                GROUP BY days.localDay
                ORDER BY days.localDay
                """,
                arguments: [
                    MealState.confirmed.rawValue, fromLocalDay, throughLocalDay,
                    fromLocalDay, throughLocalDay,
                    MealState.confirmed.rawValue
                ]
            )
        }
    }

    func deleteMeal(id: UUID) throws {
        _ = try database.writer.write { db in
            try MealRecord.deleteOne(db, key: id.uuidString)
        }
    }

    func setDayComplete(_ isComplete: Bool, on localDay: String, markedAt: Date = .now) throws {
        try database.writer.write { db in
            try DayCompletenessRecord(
                localDay: localDay,
                isComplete: isComplete,
                markedAt: markedAt
            ).save(db)
        }
    }

    private func save(_ meal: Meal) throws {
        try database.writer.write { db in
            try writeMeal(meal, in: db)
        }
    }

    private func writeMeal(_ meal: Meal, in db: Database) throws {
        try validateItems(in: meal)
        try MealRecord(meal: meal).save(db)
        try MealItemRecord
            .filter(Column("mealId") == meal.id.uuidString)
            .deleteAll(db)
        for (position, item) in meal.items.enumerated() {
            try MealItemRecord(item: item, mealID: meal.id, position: position).insert(db)
        }
    }

    private static func safeImageURL(relativePath: String, directory: URL) -> URL? {
        guard !relativePath.isEmpty,
              !relativePath.hasPrefix("/"),
              !relativePath.split(separator: "/").contains("..") else {
            return nil
        }
        let root = directory.standardizedFileURL
        let candidate = directory.appending(path: relativePath).standardizedFileURL
        guard candidate.path.hasPrefix(root.path + "/") else { return nil }
        return candidate
    }

    private func validateItems(in meal: Meal) throws {
        for item in meal.items {
            guard item.amount.isFinite, item.amount >= 0 else {
                throw MealStoreError.invalidAmount
            }
            guard item.calories.isFinite, item.calories >= 0 else {
                throw MealStoreError.invalidCalories
            }
        }
    }

    static func fetchDailySnapshot(
        in db: Database,
        localDay: String
    ) throws -> DailyMealSnapshot {
        let meals = try fetchConfirmedMeals(in: db, localDay: localDay)
        let targetPayload = try Data.fetchOne(
            db,
            sql: "SELECT payload FROM dailyTargets WHERE localDay = ?",
            arguments: [localDay]
        )
        let target = try targetPayload.map { try JSONDecoder().decode(DailyTarget.self, from: $0) }
        let calibrationPayload = try Data.fetchOne(
            db,
            sql: """
            SELECT payload
            FROM calibrationDecisions
            ORDER BY decidedAt DESC, id DESC
            LIMIT 1
            """
        )
        let lastCalibrationDecision = try calibrationPayload.map {
            try JSONDecoder().decode(CalibrationDecision.self, from: $0)
        }
        let isComplete = try Bool.fetchOne(
            db,
            sql: "SELECT isComplete FROM dayCompleteness WHERE localDay = ?",
            arguments: [localDay]
        ) ?? false
        let trackingCompleteDays = try Int.fetchOne(
            db,
            sql: """
            SELECT COUNT(*)
            FROM dayCompleteness
            WHERE isComplete = 1 AND localDay <= ?
            """,
            arguments: [localDay]
        ) ?? 0
        let previousLocalDay = try String.fetchOne(
            db,
            sql: "SELECT date(?, '-1 day')",
            arguments: [localDay]
        )
        let sleepEvidence: (lastNight: Double?, baseline: Double?)
        if let previousLocalDay,
           let firstLocalDay = try String.fetchOne(
               db,
               sql: "SELECT date(?, '-29 days')",
               arguments: [localDay]
           ) {
            let observations = try HealthStore.observations(
                in: db,
                metric: .sleep,
                fromLocalDay: firstLocalDay,
                throughLocalDay: previousLocalDay
            )
            let aggregates = HealthAggregator(
                preferredSourceBundles: HealthSource.preferredBundles
            ).dailyAggregates(from: observations)
            let lastNight = aggregates.first {
                $0.localDay == previousLocalDay
            }?.sleepSeconds
            let baselineValues = aggregates
                .filter { $0.localDay < previousLocalDay }
                .compactMap(\.sleepSeconds)
                .suffix(28)
            let baseline = baselineValues.isEmpty
                ? nil
                : baselineValues.reduce(0, +) / Double(baselineValues.count)
            sleepEvidence = (lastNight, baseline)
        } else {
            sleepEvidence = (nil, nil)
        }
        return DailyMealSnapshot(
            localDay: localDay,
            target: target,
            meals: meals,
            confirmedCalories: meals.reduce(0) { $0 + $1.confirmedCalories },
            macroSummary: MacroSummary.calculate(items: meals.flatMap(\.items)),
            isComplete: isComplete,
            lastCalibrationDecision: lastCalibrationDecision,
            trackingCompleteDays: trackingCompleteDays,
            sleepSecondsLastNight: sleepEvidence.lastNight,
            sleepBaselineSeconds: sleepEvidence.baseline
        )
    }

    static func fetchHistorySnapshot(in db: Database) throws -> MealHistorySnapshot {
        let localDays = try String.fetchAll(
            db,
            sql: """
            SELECT localDay
            FROM meals
            WHERE state = ?
            UNION
            SELECT localDay
            FROM dayCompleteness
            ORDER BY localDay DESC
            """,
            arguments: [MealState.confirmed.rawValue]
        )
        let days = try localDays.map { localDay in
            let meals = try fetchConfirmedMeals(in: db, localDay: localDay)
            let isComplete = try Bool.fetchOne(
                db,
                sql: "SELECT isComplete FROM dayCompleteness WHERE localDay = ?",
                arguments: [localDay]
            ) ?? false
            return MealHistoryDay(
                localDay: localDay,
                meals: meals,
                confirmedCalories: meals.reduce(0) { $0 + $1.confirmedCalories },
                macroSummary: MacroSummary.calculate(items: meals.flatMap(\.items)),
                isComplete: isComplete
            )
        }
        return MealHistorySnapshot(
            days: days,
            completeDaysForCalibration: days.compactMap { day in
                guard day.isComplete else { return nil }
                return CalibrationDay(
                    localDay: day.localDay,
                    confirmedCalories: day.confirmedCalories
                )
            }
        )
    }

    private static func fetchConfirmedMeals(
        in db: Database,
        localDay: String
    ) throws -> [Meal] {
        let records = try MealRecord
            .filter(Column("localDay") == localDay)
            .filter(Column("state") == MealState.confirmed.rawValue)
            .order(Column("consumedAt").desc, Column("id").desc)
            .fetchAll(db)
        return try records.map { record in
            let items = try MealItemRecord
                .filter(Column("mealId") == record.id)
                .order(Column("position"))
                .fetchAll(db)
            return try record.domainMeal(items: items)
        }
    }
}

private struct DayCompletenessRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "dayCompleteness"

    let localDay: String
    let isComplete: Bool
    let markedAt: Date
}

private struct MealRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "meals"

    let id: String
    let consumedAt: Date
    let localDay: String
    let mode: String
    let state: String
    let rangeLower: Double?
    let rangeUpper: Double?
    let imageRelativePath: String?
    let analysisSchemaVersion: Int?
    let confirmedAt: Date?

    init(meal: Meal) {
        id = meal.id.uuidString
        consumedAt = meal.consumedAt
        localDay = meal.localDay
        mode = meal.mode.rawValue
        state = meal.state.rawValue
        rangeLower = meal.calorieRange?.lower
        rangeUpper = meal.calorieRange?.upper
        imageRelativePath = meal.imageRelativePath
        analysisSchemaVersion = meal.analysisSchemaVersion
        confirmedAt = meal.confirmedAt
    }

    func domainMeal(items: [MealItemRecord]) throws -> Meal {
        guard
            let id = UUID(uuidString: id),
            let mode = MealCaptureMode(rawValue: mode),
            let state = MealState(rawValue: state)
        else {
            throw MealStoreError.invalidStoredMeal
        }

        let calorieRange: CalorieRange?
        switch (rangeLower, rangeUpper) {
        case (nil, nil):
            calorieRange = nil
        case let (lower?, upper?) where lower >= 0 && upper >= lower:
            calorieRange = CalorieRange(lower: lower, upper: upper)
        default:
            throw MealStoreError.invalidStoredMeal
        }

        return Meal(
            id: id,
            consumedAt: consumedAt,
            localDay: localDay,
            mode: mode,
            state: state,
            items: try items.map { try $0.domainItem() },
            calorieRange: calorieRange,
            imageRelativePath: imageRelativePath,
            analysisSchemaVersion: analysisSchemaVersion,
            confirmedAt: confirmedAt
        )
    }
}

private struct MealItemRecord: Codable, FetchableRecord, PersistableRecord, Sendable {
    static let databaseTableName = "mealItems"

    let id: String
    let mealId: String
    let position: Int
    let name: String
    let amount: Double
    let unit: String
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let confidence: String
    let nutritionSourceKind: String?
    let nutritionProvider: String?
    let externalFoodID: String?
    let nutritionRetrievedAt: Date?
    let nutrientBasis: String?
    let servingMassGrams: Double?
    let servingVolumeMilliliters: Double?
    let nutritionAttribution: String?
    let nutritionLicense: String?
    let nutritionLicenseURL: String?
    let nutritionCorrectionFields: String
    let basisCalories: Double?
    let basisProteinGrams: Double?
    let basisCarbohydrateGrams: Double?
    let basisFatGrams: Double?

    init(item: MealItem, mealID: UUID, position: Int) {
        id = item.id.uuidString
        mealId = mealID.uuidString
        self.position = position
        name = item.name
        amount = item.amount
        unit = item.unit
        calories = item.calories
        proteinGrams = item.proteinGrams
        carbohydrateGrams = item.carbohydrateGrams
        fatGrams = item.fatGrams
        confidence = item.confidence.rawValue
        nutritionSourceKind = item.nutritionProvenance?.sourceKind.rawValue
        nutritionProvider = item.nutritionProvenance?.provider
        externalFoodID = item.nutritionProvenance?.externalFoodID
        nutritionRetrievedAt = item.nutritionProvenance?.retrievedAt
        nutrientBasis = item.nutritionProvenance?.nutrientBasis
        servingMassGrams = item.nutritionProvenance?.servingMassGrams
        servingVolumeMilliliters = item.nutritionProvenance?.servingVolumeMilliliters
        nutritionAttribution = item.nutritionProvenance?.attribution
        nutritionLicense = item.nutritionProvenance?.license
        nutritionLicenseURL = item.nutritionProvenance?.licenseURL
        nutritionCorrectionFields = item.nutritionProvenance?
            .correctionFields.map(\.rawValue).joined(separator: ",") ?? ""
        basisCalories = item.nutritionProvenance?.basisCalories
        basisProteinGrams = item.nutritionProvenance?.basisProteinGrams
        basisCarbohydrateGrams = item.nutritionProvenance?.basisCarbohydrateGrams
        basisFatGrams = item.nutritionProvenance?.basisFatGrams
    }

    func domainItem() throws -> MealItem {
        guard
            let id = UUID(uuidString: id),
            let confidence = EstimateConfidence(rawValue: confidence)
        else {
            throw MealStoreError.invalidStoredMeal
        }

        let provenance: NutritionProvenance?
        if let nutritionSourceKind {
            guard let sourceKind = NutritionSourceKind(rawValue: nutritionSourceKind) else {
                throw MealStoreError.invalidStoredMeal
            }
            let rawCorrections = nutritionCorrectionFields.split(separator: ",").map(String.init)
            let correctionFields = rawCorrections.compactMap(NutritionCorrectionField.init(rawValue:))
            guard correctionFields.count == rawCorrections.count else {
                throw MealStoreError.invalidStoredMeal
            }
            provenance = NutritionProvenance(
                sourceKind: sourceKind,
                provider: nutritionProvider,
                externalFoodID: externalFoodID,
                retrievedAt: nutritionRetrievedAt,
                nutrientBasis: nutrientBasis,
                servingMassGrams: servingMassGrams,
                servingVolumeMilliliters: servingVolumeMilliliters,
                attribution: nutritionAttribution,
                license: nutritionLicense,
                licenseURL: nutritionLicenseURL,
                correctionFields: correctionFields,
                basisCalories: basisCalories,
                basisProteinGrams: basisProteinGrams,
                basisCarbohydrateGrams: basisCarbohydrateGrams,
                basisFatGrams: basisFatGrams
            )
        } else {
            provenance = nil
        }

        return MealItem(
            id: id,
            name: name,
            amount: amount,
            unit: unit,
            calories: calories,
            proteinGrams: proteinGrams,
            carbohydrateGrams: carbohydrateGrams,
            fatGrams: fatGrams,
            confidence: confidence,
            nutritionProvenance: provenance
        )
    }
}
