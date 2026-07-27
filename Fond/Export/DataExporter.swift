import Foundation
import GRDB

struct DataExporter: Sendable {
    static let schemaVersion = 3

    let database: AppDatabase
    private let now: @Sendable () -> Date

    init(database: AppDatabase, now: @escaping @Sendable () -> Date = Date.init) {
        self.database = database
        self.now = now
    }

    func exportJSON(to directory: URL) async throws -> URL {
        let document = try snapshot()
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        let data = try encoder.encode(document)
        let url = try destination(named: "fond-export.json", in: directory)
        try data.write(to: url, options: .atomic)
        return url
    }

    func exportCSV(to directory: URL) async throws -> [URL] {
        let document = try snapshot()
        let files: [(String, String)] = [
            ("calibration-decisions.csv", csv(
                header: ["id", "decided_at", "reason", "observed_maintenance_kilocalories", "applied_change_kilocalories", "calculation_version", "evidence_snapshot_id", "evidence_through_local_day"],
                rows: document.calibrationDecisions.map { [$0.id, $0.decidedAt, $0.reason, value($0.observedMaintenanceKilocalories), value($0.appliedChangeKilocalories), String($0.calculationVersion), $0.evidenceSnapshotID ?? "", $0.evidenceThroughLocalDay ?? ""] }
            )),
            ("daily-targets.csv", csv(
                header: ["local_day", "maintenance_kilocalories", "resting_floor_kilocalories", "desired_deficit_kilocalories", "active_energy_baseline_kilocalories", "activity_credit_kilocalories", "target_kilocalories", "weekly_body_weight_percent", "safety", "calculation_version", "calibration_decision_id", "calibrated_at"],
                rows: document.dailyTargets.map { [$0.localDay, value($0.maintenanceKilocalories), value($0.restingFloorKilocalories), value($0.desiredDeficitKilocalories), value($0.activeEnergyBaselineKilocalories), value($0.activityCreditKilocalories), value($0.targetKilocalories), value($0.weeklyBodyWeightPercent), $0.safety, String($0.calculationVersion), $0.calibrationDecisionID ?? "", $0.calibratedAt ?? ""] }
            )),
            ("day-completeness.csv", csv(
                header: ["local_day", "is_complete", "marked_at"],
                rows: document.dayCompleteness.map { [$0.localDay, String($0.isComplete), $0.markedAt] }
            )),
            ("health-observations.csv", csv(
                header: ["id", "metric", "start_at", "end_at", "value", "unit", "source_bundle", "source_device", "local_day", "evidence_kind"],
                rows: document.healthObservations.map { [$0.id, $0.metric, $0.startAt, $0.endAt, value($0.value), $0.unit, $0.sourceBundle, $0.sourceDevice, $0.localDay, $0.evidenceKind] },
                freeTextColumns: [6, 7]
            )),
            ("meal-items.csv", csv(
                header: ["id", "meal_id", "position", "name", "amount", "unit", "kilocalories", "protein_grams", "carbohydrate_grams", "fat_grams", "confidence", "nutrition_source_kind", "nutrition_provider", "external_food_id", "nutrition_retrieved_at", "nutrient_basis", "serving_mass_grams", "serving_volume_milliliters", "nutrition_attribution", "nutrition_license", "nutrition_license_url", "nutrition_correction_fields"],
                rows: document.mealItems.map { [$0.id, $0.mealID, String($0.position), $0.name, value($0.amount), $0.unit, value($0.kilocalories), value($0.proteinGrams), value($0.carbohydrateGrams), value($0.fatGrams), $0.confidence, $0.nutritionSourceKind ?? "", $0.nutritionProvider ?? "", $0.externalFoodID ?? "", $0.nutritionRetrievedAt ?? "", $0.nutrientBasis ?? "", value($0.servingMassGrams), value($0.servingVolumeMilliliters), $0.nutritionAttribution ?? "", $0.nutritionLicense ?? "", $0.nutritionLicenseURL ?? "", $0.nutritionCorrectionFields.joined(separator: ";")] },
                freeTextColumns: [3, 5, 12, 15, 18, 19, 20]
            )),
            ("meals.csv", csv(
                header: ["id", "consumed_at", "local_day", "mode", "confirmed_at", "total_kilocalories", "analysis_schema_version"],
                rows: document.meals.map { [$0.id, $0.consumedAt, $0.localDay, $0.mode, $0.confirmedAt, value($0.totalKilocalories), $0.analysisSchemaVersion.map(String.init) ?? ""] }
            )),
            ("preferences.csv", csv(
                header: ["display_units", "loss_rate_pounds_per_week", "image_retention_policy", "target_weight_minimum_pounds", "target_weight_preferred_pounds", "target_weight_maximum_pounds", "protein_minimum_grams", "protein_maximum_grams"],
                rows: [[document.preferences.displayUnits, value(document.preferences.lossRatePoundsPerWeek), document.preferences.imageRetentionPolicy, value(document.preferences.targetWeightMinimumPounds), value(document.preferences.targetWeightPreferredPounds), value(document.preferences.targetWeightMaximumPounds), value(document.preferences.proteinMinimumGrams), value(document.preferences.proteinMaximumGrams)]]
            )),
            ("recipe-items.csv", csv(
                header: ["id", "recipe_id", "position", "name", "amount", "unit", "kilocalories", "protein_grams", "carbohydrate_grams", "fat_grams", "nutrition_source_kind", "nutrition_provider", "external_food_id", "nutrition_retrieved_at", "nutrient_basis", "serving_mass_grams", "serving_volume_milliliters", "nutrition_attribution", "nutrition_license", "nutrition_license_url", "nutrition_correction_fields"],
                rows: document.recipeItems.map { [$0.id, $0.recipeID, String($0.position), $0.name, value($0.amount), $0.unit, value($0.kilocalories), value($0.proteinGrams), value($0.carbohydrateGrams), value($0.fatGrams), $0.nutritionSourceKind ?? "", $0.nutritionProvider ?? "", $0.externalFoodID ?? "", $0.nutritionRetrievedAt ?? "", $0.nutrientBasis ?? "", value($0.servingMassGrams), value($0.servingVolumeMilliliters), $0.nutritionAttribution ?? "", $0.nutritionLicense ?? "", $0.nutritionLicenseURL ?? "", $0.nutritionCorrectionFields.joined(separator: ";")] },
                freeTextColumns: [3, 5, 11, 14, 17, 18, 19]
            )),
            ("recipes.csv", csv(
                header: ["id", "name", "created_at", "updated_at"],
                rows: document.recipes.map { [$0.id, $0.name, $0.createdAt, $0.updatedAt] },
                freeTextColumns: [1]
            )),
        ]

        return try files.map { name, contents in
            let url = try destination(named: name, in: directory)
            guard let data = contents.data(using: .utf8) else { throw DataExporterError.utf8EncodingFailed }
            try data.write(to: url, options: .atomic)
            return url
        }
    }

    private func snapshot() throws -> ExportDocument {
        let generatedAt = Self.dateString(now())
        return try database.writer.read { db in
            let confirmedMeals = try Row.fetchAll(
                db,
                sql: """
                SELECT id, consumedAt, localDay, mode, confirmedAt, analysisSchemaVersion,
                       COALESCE((SELECT SUM(calories) FROM mealItems WHERE mealId = meals.id), 0) AS totalKilocalories
                FROM meals
                WHERE state = ?
                ORDER BY consumedAt, id
                """,
                arguments: [MealState.confirmed.rawValue]
            ).map { row in
                ExportMeal(
                    id: row["id"], consumedAt: Self.dateString(row["consumedAt"]), localDay: row["localDay"],
                    mode: row["mode"], confirmedAt: Self.dateString(row["confirmedAt"] as Date),
                    totalKilocalories: row["totalKilocalories"], analysisSchemaVersion: row["analysisSchemaVersion"]
                )
            }
            let confirmedIDs = Set(confirmedMeals.map(\.id))
            let mealItems = try Row.fetchAll(db, sql: """
                SELECT id, mealId, position, name, amount, unit, calories, proteinGrams,
                       carbohydrateGrams, fatGrams, confidence, nutritionSourceKind,
                       nutritionProvider, externalFoodID, nutritionRetrievedAt, nutrientBasis,
                       servingMassGrams, servingVolumeMilliliters, nutritionAttribution,
                       nutritionLicense, nutritionLicenseURL, nutritionCorrectionFields
                FROM mealItems ORDER BY mealId, position, id
                """).compactMap { row -> ExportMealItem? in
                    let mealID: String = row["mealId"]
                    guard confirmedIDs.contains(mealID) else { return nil }
                    return ExportMealItem(
                        id: row["id"], mealID: mealID, position: row["position"], name: row["name"], amount: row["amount"],
                        unit: row["unit"], kilocalories: row["calories"], proteinGrams: row["proteinGrams"],
                        carbohydrateGrams: row["carbohydrateGrams"], fatGrams: row["fatGrams"], confidence: row["confidence"],
                        nutritionSourceKind: row["nutritionSourceKind"], nutritionProvider: row["nutritionProvider"],
                        externalFoodID: row["externalFoodID"], nutritionRetrievedAt: Self.optionalDateString(row["nutritionRetrievedAt"]),
                        nutrientBasis: row["nutrientBasis"], servingMassGrams: row["servingMassGrams"],
                        servingVolumeMilliliters: row["servingVolumeMilliliters"],
                        nutritionAttribution: row["nutritionAttribution"], nutritionLicense: row["nutritionLicense"],
                        nutritionLicenseURL: row["nutritionLicenseURL"],
                        nutritionCorrectionFields: Self.correctionFields(row["nutritionCorrectionFields"])
                    )
                }
            let targets = try Row.fetchAll(db, sql: "SELECT payload FROM dailyTargets ORDER BY localDay").map { row -> ExportDailyTarget in
                let target = try JSONDecoder().decode(DailyTarget.self, from: row["payload"])
                return ExportDailyTarget(target)
            }
            let decisions = try Row.fetchAll(db, sql: "SELECT payload FROM calibrationDecisions ORDER BY decidedAt, id").map { row -> ExportCalibrationDecision in
                let decision = try JSONDecoder().decode(CalibrationDecision.self, from: row["payload"])
                return ExportCalibrationDecision(decision)
            }
            let observations = try Row.fetchAll(db, sql: """
                SELECT id, metric, startAt, endAt, value, unit, sourceBundle, sourceDevice,
                       localDay, evidenceKind
                FROM healthObservations ORDER BY startAt, id
                """).map { row in
                    ExportHealthObservation(
                        id: row["id"], metric: row["metric"], startAt: Self.dateString(row["startAt"]),
                        endAt: Self.dateString(row["endAt"]), value: row["value"], unit: row["unit"],
                        sourceBundle: row["sourceBundle"], sourceDevice: row["sourceDevice"],
                        localDay: row["localDay"], evidenceKind: row["evidenceKind"]
                    )
                }
            let completeness = try Row.fetchAll(db, sql: "SELECT localDay, isComplete, markedAt FROM dayCompleteness ORDER BY localDay").map { row in
                ExportDayCompleteness(localDay: row["localDay"], isComplete: row["isComplete"], markedAt: Self.dateString(row["markedAt"]))
            }
            let recipes = try Row.fetchAll(db, sql: "SELECT id, name, createdAt, updatedAt FROM recipes ORDER BY createdAt, id").map { row in
                ExportRecipe(id: row["id"], name: row["name"], createdAt: Self.dateString(row["createdAt"]), updatedAt: Self.dateString(row["updatedAt"]))
            }
            let recipeItems = try Row.fetchAll(db, sql: """
                SELECT id, recipeId, position, name, amount, unit, calories, proteinGrams,
                       carbohydrateGrams, fatGrams, nutritionSourceKind, nutritionProvider,
                       externalFoodID, nutritionRetrievedAt, nutrientBasis, servingMassGrams,
                       servingVolumeMilliliters, nutritionAttribution, nutritionLicense,
                       nutritionLicenseURL, nutritionCorrectionFields
                FROM recipeItems ORDER BY recipeId, position, id
                """).map { row in
                    ExportRecipeItem(
                        id: row["id"], recipeID: row["recipeId"], position: row["position"], name: row["name"], amount: row["amount"],
                        unit: row["unit"], kilocalories: row["calories"], proteinGrams: row["proteinGrams"],
                        carbohydrateGrams: row["carbohydrateGrams"], fatGrams: row["fatGrams"],
                        nutritionSourceKind: row["nutritionSourceKind"], nutritionProvider: row["nutritionProvider"],
                        externalFoodID: row["externalFoodID"], nutritionRetrievedAt: Self.optionalDateString(row["nutritionRetrievedAt"]),
                        nutrientBasis: row["nutrientBasis"], servingMassGrams: row["servingMassGrams"],
                        servingVolumeMilliliters: row["servingVolumeMilliliters"],
                        nutritionAttribution: row["nutritionAttribution"], nutritionLicense: row["nutritionLicense"],
                        nutritionLicenseURL: row["nutritionLicenseURL"],
                        nutritionCorrectionFields: Self.correctionFields(row["nutritionCorrectionFields"])
                    )
                }
            let goalsData = try Data.fetchOne(
                db,
                sql: "SELECT value FROM settings WHERE key = ?",
                arguments: [GoalSettings.settingsKey]
            )
            let goals = try goalsData.map { try JSONDecoder().decode(GoalSettings.self, from: $0) }
            let imagePolicyData = try Data.fetchOne(
                db,
                sql: "SELECT value FROM settings WHERE key = ?",
                arguments: [ImageRetentionPolicy.settingsKey]
            )
            let imagePolicy = try imagePolicyData.map {
                try JSONDecoder().decode(ImageRetentionPolicy.self, from: $0)
            } ?? .retain
            let preferences = ExportPreferences(
                displayUnits: goals?.displayUnits.rawValue ?? DisplayUnits.imperial.rawValue,
                lossRatePoundsPerWeek: goals?.lossRatePoundsPerWeek ?? 0,
                imageRetentionPolicy: imagePolicy.rawValue,
                targetWeightMinimumPounds: goals?.targetWeightRange?.minimumPounds,
                targetWeightPreferredPounds: goals?.targetWeightRange?.preferredPounds,
                targetWeightMaximumPounds: goals?.targetWeightRange?.maximumPounds,
                proteinMinimumGrams: goals?.proteinTarget?.range.minimumGrams,
                proteinMaximumGrams: goals?.proteinTarget?.range.maximumGrams
            )
            return ExportDocument(
                schemaVersion: Self.schemaVersion,
                generatedAt: generatedAt,
                preferences: preferences,
                meals: confirmedMeals,
                mealItems: mealItems,
                dailyTargets: targets,
                calibrationDecisions: decisions,
                healthObservations: observations,
                dayCompleteness: completeness,
                recipes: recipes,
                recipeItems: recipeItems
            )
        }
    }

    private func destination(named name: String, in directory: URL) throws -> URL {
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        var mutableDirectory = directory
        try? mutableDirectory.setResourceValues(values)
        return directory.appending(path: name)
    }

    private func csv(header: [String], rows: [[String]], freeTextColumns: Set<Int> = []) -> String {
        let headerLine = header.map { csvField($0, protectsFormulas: false) }.joined(separator: ",")
        let rowLines = rows.map { row in
            row.enumerated().map { index, value in
                csvField(value, protectsFormulas: freeTextColumns.contains(index))
            }.joined(separator: ",")
        }
        return ([headerLine] + rowLines).joined(separator: "\n") + "\n"
    }

    private func csvField(_ value: String, protectsFormulas: Bool) -> String {
        let protectedValue: String
        if protectsFormulas, let first = value.first, "=+-@\t\r".contains(first) {
            protectedValue = "'\(value)"
        } else {
            protectedValue = value
        }
        guard protectedValue.contains(where: { $0 == "," || $0 == "\"" || $0 == "\n" || $0 == "\r" }) else {
            return protectedValue
        }
        return "\"\(protectedValue.replacingOccurrences(of: "\"", with: "\"\""))\""
    }

    private func value(_ number: Double?) -> String {
        guard let number else { return "" }
        return Self.posixNumber(number)
    }

    private static func posixNumber(_ number: Double) -> String {
        number.formatted(.number.locale(Locale(identifier: "en_US_POSIX")).grouping(.never).precision(.fractionLength(0...12)))
    }

    fileprivate static func dateString(_ date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        return formatter.string(from: date)
    }

    private static func optionalDateString(_ date: Date?) -> String? {
        date.map(dateString)
    }
    private static func correctionFields(_ value: String) -> [String] {
        value.split(separator: ",").map(String.init)
    }

}

enum DataExporterError: Error, Equatable, Sendable {
    case utf8EncodingFailed
}

private struct ExportDocument: Codable, Sendable {
    let schemaVersion: Int
    let generatedAt: String
    let preferences: ExportPreferences
    let meals: [ExportMeal]
    let mealItems: [ExportMealItem]
    let dailyTargets: [ExportDailyTarget]
    let calibrationDecisions: [ExportCalibrationDecision]
    let healthObservations: [ExportHealthObservation]
    let dayCompleteness: [ExportDayCompleteness]
    let recipes: [ExportRecipe]
    let recipeItems: [ExportRecipeItem]
}

private struct ExportPreferences: Codable, Sendable {
    let displayUnits: String
    let lossRatePoundsPerWeek: Double
    let imageRetentionPolicy: String
    let targetWeightMinimumPounds: Double?
    let targetWeightPreferredPounds: Double?
    let targetWeightMaximumPounds: Double?
    let proteinMinimumGrams: Double?
    let proteinMaximumGrams: Double?
}

private struct ExportMeal: Codable, Sendable {
    let id: String
    let consumedAt: String
    let localDay: String
    let mode: String
    let confirmedAt: String
    let totalKilocalories: Double
    let analysisSchemaVersion: Int?
}

private struct ExportMealItem: Codable, Sendable {
    let id: String
    let mealID: String
    let position: Int
    let name: String
    let amount: Double
    let unit: String
    let kilocalories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let confidence: String
    let nutritionSourceKind: String?
    let nutritionProvider: String?
    let externalFoodID: String?
    let nutritionRetrievedAt: String?
    let nutrientBasis: String?
    let servingMassGrams: Double?
    let servingVolumeMilliliters: Double?
    let nutritionAttribution: String?
    let nutritionLicense: String?
    let nutritionLicenseURL: String?
    let nutritionCorrectionFields: [String]
}

private struct ExportDailyTarget: Codable, Sendable {
    let localDay: String
    let maintenanceKilocalories: Double
    let restingFloorKilocalories: Double?
    let desiredDeficitKilocalories: Double
    let activeEnergyBaselineKilocalories: Double?
    let activityCreditKilocalories: Double
    let targetKilocalories: Double
    let weeklyBodyWeightPercent: Double
    let safety: String
    let calculationVersion: Int
    let calibrationDecisionID: String?
    let calibratedAt: String?

    init(_ target: DailyTarget) {
        localDay = target.localDay
        maintenanceKilocalories = target.maintenanceKcal
        restingFloorKilocalories = target.restingFloorKcal
        desiredDeficitKilocalories = target.desiredDeficitKcal
        activeEnergyBaselineKilocalories = target.activeEnergyBaselineKcal
        activityCreditKilocalories = target.activityCreditKcal
        targetKilocalories = target.targetKcal
        weeklyBodyWeightPercent = target.weeklyBodyWeightPercent
        safety = target.safety.rawValue
        calculationVersion = target.calculationVersion
        calibrationDecisionID = target.calibrationDecisionID?.uuidString
        calibratedAt = target.calibratedAt.map(DataExporter.dateString)
    }
}

private struct ExportCalibrationDecision: Codable, Sendable {
    let id: String
    let decidedAt: String
    let reason: String
    let observedMaintenanceKilocalories: Double?
    let appliedChangeKilocalories: Double
    let calculationVersion: Int
    let evidenceSnapshotID: String?
    let evidenceThroughLocalDay: String?

    init(_ decision: CalibrationDecision) {
        id = decision.id.uuidString
        decidedAt = DataExporter.dateString(decision.decidedAt)
        reason = decision.reason.rawValue
        observedMaintenanceKilocalories = decision.observedMaintenanceKcal
        appliedChangeKilocalories = decision.appliedChangeKcal
        calculationVersion = decision.calculationVersion
        evidenceSnapshotID = decision.evidenceSnapshotID?.uuidString
        evidenceThroughLocalDay = decision.evidenceThroughLocalDay
    }
}

private struct ExportHealthObservation: Codable, Sendable {
    let id: String
    let metric: String
    let startAt: String
    let endAt: String
    let value: Double
    let unit: String
    let sourceBundle: String
    let sourceDevice: String
    let localDay: String
    let evidenceKind: String
}

private struct ExportDayCompleteness: Codable, Sendable {
    let localDay: String
    let isComplete: Bool
    let markedAt: String
}

private struct ExportRecipe: Codable, Sendable {
    let id: String
    let name: String
    let createdAt: String
    let updatedAt: String
}

private struct ExportRecipeItem: Codable, Sendable {
    let id: String
    let recipeID: String
    let position: Int
    let name: String
    let amount: Double
    let unit: String
    let kilocalories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let nutritionSourceKind: String?
    let nutritionProvider: String?
    let externalFoodID: String?
    let nutritionRetrievedAt: String?
    let nutrientBasis: String?
    let servingMassGrams: Double?
    let servingVolumeMilliliters: Double?
    let nutritionAttribution: String?
    let nutritionLicense: String?
    let nutritionLicenseURL: String?
    let nutritionCorrectionFields: [String]
}
