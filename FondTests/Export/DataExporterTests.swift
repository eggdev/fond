import Foundation
import GRDB
import XCTest
@testable import Fond

final class DataExporterTests: XCTestCase {
    private let now = Date(timeIntervalSince1970: 1_752_883_200)

    func testJSONExportIsStableCanonicalAndExcludesImagesAndUnconfirmedMeals() async throws {
        let database = try AppDatabase.inMemory()
        try seedExportData(in: database)
        let directory = try temporaryDirectory()
        let exportNow = now
        let exporter = DataExporter(database: database, now: { exportNow })

        let firstURL = try await exporter.exportJSON(to: directory)
        let first = try Data(contentsOf: firstURL)
        let secondURL = try await exporter.exportJSON(to: directory)
        let second = try Data(contentsOf: secondURL)

        XCTAssertEqual(first, second)
        XCTAssertNotNil(String(data: first, encoding: .utf8))
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: first) as? [String: Any])
        XCTAssertEqual(object["schemaVersion"] as? Int, 3)
        XCTAssertEqual(object["generatedAt"] as? String, "2025-07-19T00:00:00.000Z")

        let meals = try XCTUnwrap(object["meals"] as? [[String: Any]])
        XCTAssertEqual(meals.count, 1)
        XCTAssertEqual(meals.first?["id"] as? String, "00000000-0000-0000-0000-000000000001")
        XCTAssertEqual(meals.first?["totalKilocalories"] as? Double, 410)
        XCTAssertNil(meals.first?["imageRelativePath"])

        let targets = try XCTUnwrap(object["dailyTargets"] as? [[String: Any]])
        XCTAssertEqual(targets.first?["calculationVersion"] as? Int, 3)
        XCTAssertEqual(targets.first?["targetKilocalories"] as? Double, 2_100)

        let decisions = try XCTUnwrap(object["calibrationDecisions"] as? [[String: Any]])
        XCTAssertEqual(decisions.first?["reason"] as? String, "adjusted")
        XCTAssertEqual(decisions.first?["calculationVersion"] as? Int, 4)

        let observations = try XCTUnwrap(object["healthObservations"] as? [[String: Any]])
        XCTAssertEqual(observations.first?["unit"] as? String, "kg")
        XCTAssertEqual(observations.first?["value"] as? Double, 72.5)

        let text = try XCTUnwrap(String(data: first, encoding: .utf8))
        XCTAssertFalse(text.contains("private-source.jpeg"))
        XCTAssertFalse(text.contains("pending-source.jpeg"))
        XCTAssertFalse(text.contains("imageRelativePath"))
        XCTAssertFalse(text.contains("pendingAnalyses"))
    }

    func testCSVExportHasStableUTF8HeadersOrderingCanonicalUnitsAndNoImageColumns() async throws {
        let database = try AppDatabase.inMemory()
        try seedExportData(in: database)
        let directory = try temporaryDirectory()
        let exportNow = now
        let exporter = DataExporter(database: database, now: { exportNow })

        let firstURLs = try await exporter.exportCSV(to: directory)
        let first = try Dictionary(uniqueKeysWithValues: firstURLs.map { ($0.lastPathComponent, try Data(contentsOf: $0)) })
        let secondURLs = try await exporter.exportCSV(to: directory)
        let second = try Dictionary(uniqueKeysWithValues: secondURLs.map { ($0.lastPathComponent, try Data(contentsOf: $0)) })

        XCTAssertEqual(first, second)
        XCTAssertEqual(firstURLs.map(\.lastPathComponent), [
            "calibration-decisions.csv",
            "daily-targets.csv",
            "day-completeness.csv",
            "health-observations.csv",
            "meal-items.csv",
            "meals.csv",
            "preferences.csv",
            "recipe-items.csv",
            "recipes.csv",
        ])
        XCTAssertEqual(
            try utf8(first, "meals.csv").split(separator: "\n").first.map(String.init),
            "id,consumed_at,local_day,mode,confirmed_at,total_kilocalories,analysis_schema_version"
        )
        XCTAssertEqual(
            try utf8(first, "health-observations.csv").split(separator: "\n").first.map(String.init),
            "id,metric,start_at,end_at,value,unit,source_bundle,source_device,local_day,evidence_kind"
        )
        XCTAssertEqual(
            try utf8(first, "daily-targets.csv").split(separator: "\n").first.map(String.init),
            "local_day,maintenance_kilocalories,resting_floor_kilocalories,desired_deficit_kilocalories,active_energy_baseline_kilocalories,activity_credit_kilocalories,target_kilocalories,weekly_body_weight_percent,safety,calculation_version,calibration_decision_id,calibrated_at"
        )
        XCTAssertTrue(try utf8(first, "calibration-decisions.csv").contains(",adjusted,"))
        XCTAssertTrue(try utf8(first, "health-observations.csv").contains(",72.5,kg,"))
        XCTAssertFalse(first.values.contains { data in
            String(data: data, encoding: .utf8)?.contains("private-source.jpeg") == true
        })
        XCTAssertFalse(try utf8(first, "meals.csv").contains("00000000-0000-0000-0000-000000000002"))
    }
    func testCSVNeutralizesFormulaPrefixesOnlyInFreeTextAndLeavesJSONUnchanged() async throws {
        let database = try AppDatabase.inMemory()
        let names = ["=SUM(1,1)", "+CMD", "-10+20", "@IMPORT", "\tTabbed", "\rCarriage", "Oats"]
        let mealID = UUID(uuidString: "00000000-0000-0000-0000-000000000010")!
        let items = names.enumerated().map { index, name in
            MealItem(
                id: UUID(uuidString: String(format: "10000000-0000-0000-0000-%012d", index + 10))!,
                name: name,
                amount: 1,
                unit: "serving",
                calories: 10,
                proteinGrams: nil,
                carbohydrateGrams: nil,
                fatGrams: nil,
                confidence: .high
            )
        }
        try MealStore(database: database).saveConfirmed(Meal(
            id: mealID,
            consumedAt: Date(timeIntervalSince1970: 1_752_796_800),
            localDay: "2025-07-15",
            mode: .meal,
            state: .confirmed,
            items: items,
            calorieRange: CalorieRange(lower: 70, upper: 70),
            imageRelativePath: nil,
            analysisSchemaVersion: 2,
            confirmedAt: Date(timeIntervalSince1970: 1_752_797_100)
        ))
        try TargetStore(database: database).save(CalibrationDecision(
            id: UUID(uuidString: "20000000-0000-0000-0000-000000000010")!,
            decidedAt: Date(timeIntervalSince1970: 1_752_796_000),
            reason: .adjusted,
            observedMaintenanceKcal: 2_350,
            appliedChangeKcal: -50,
            calculationVersion: 4
        ))
        let directory = try temporaryDirectory()
        let exportNow = now
        let exporter = DataExporter(database: database, now: { exportNow })

        let urls = try await exporter.exportCSV(to: directory)
        let files = try Dictionary(uniqueKeysWithValues: urls.map { ($0.lastPathComponent, try Data(contentsOf: $0)) })
        let expectedMealItems = """
        id,meal_id,position,name,amount,unit,kilocalories,protein_grams,carbohydrate_grams,fat_grams,confidence,nutrition_source_kind,nutrition_provider,external_food_id,nutrition_retrieved_at,nutrient_basis,serving_mass_grams,serving_volume_milliliters,nutrition_attribution,nutrition_license,nutrition_license_url,nutrition_correction_fields
        10000000-0000-0000-0000-000000000010,00000000-0000-0000-0000-000000000010,0,"'=SUM(1,1)",1,serving,10,,,,high,,,,,,,,,,,
        10000000-0000-0000-0000-000000000011,00000000-0000-0000-0000-000000000010,1,'+CMD,1,serving,10,,,,high,,,,,,,,,,,
        10000000-0000-0000-0000-000000000012,00000000-0000-0000-0000-000000000010,2,'-10+20,1,serving,10,,,,high,,,,,,,,,,,
        10000000-0000-0000-0000-000000000013,00000000-0000-0000-0000-000000000010,3,'@IMPORT,1,serving,10,,,,high,,,,,,,,,,,
        10000000-0000-0000-0000-000000000014,00000000-0000-0000-0000-000000000010,4,'\tTabbed,1,serving,10,,,,high,,,,,,,,,,,
        10000000-0000-0000-0000-000000000015,00000000-0000-0000-0000-000000000010,5,"'\rCarriage",1,serving,10,,,,high,,,,,,,,,,,
        10000000-0000-0000-0000-000000000016,00000000-0000-0000-0000-000000000010,6,Oats,1,serving,10,,,,high,,,,,,,,,,,

        """
        XCTAssertEqual(try utf8(files, "meal-items.csv"), expectedMealItems)
        let decisions = try utf8(files, "calibration-decisions.csv")
        XCTAssertTrue(decisions.contains(",-50,"))
        XCTAssertFalse(decisions.contains(",'-50,"))

        let jsonURL = try await exporter.exportJSON(to: directory)
        let object = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: jsonURL)) as? [String: Any])
        let jsonItems = try XCTUnwrap(object["mealItems"] as? [[String: Any]])
        XCTAssertEqual(jsonItems.compactMap { $0["name"] as? String }, names)
    }


    private func seedExportData(in database: AppDatabase) throws {
        let confirmed = Meal(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000001")!,
            consumedAt: Date(timeIntervalSince1970: 1_752_796_800),
            localDay: "2025-07-15",
            mode: .meal,
            state: .confirmed,
            items: [MealItem(
                id: UUID(uuidString: "10000000-0000-0000-0000-000000000001")!,
                name: "Rice, tofu",
                amount: 1.5,
                unit: "serving",
                calories: 410,
                proteinGrams: 22,
                carbohydrateGrams: 58,
                fatGrams: 12,
                confidence: .high
            )],
            calorieRange: CalorieRange(lower: 410, upper: 410),
            imageRelativePath: "private-source.jpeg",
            analysisSchemaVersion: 2,
            confirmedAt: Date(timeIntervalSince1970: 1_752_797_100)
        )
        let pending = Meal(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000002")!,
            consumedAt: confirmed.consumedAt,
            localDay: confirmed.localDay,
            mode: .meal,
            state: .pendingAnalysis,
            items: [],
            calorieRange: nil,
            imageRelativePath: "pending-source.jpeg",
            analysisSchemaVersion: nil,
            confirmedAt: nil
        )
        try MealStore(database: database).saveConfirmed(confirmed)
        try MealStore(database: database).saveDraft(pending)

        let target = DailyTarget(
            localDay: "2025-07-15",
            maintenanceKcal: 2_400,
            restingFloorKcal: 1_550,
            desiredDeficitKcal: 350,
            activeEnergyBaselineKcal: 425,
            activityCreditKcal: 50,
            targetKcal: 2_100,
            weeklyBodyWeightPercent: 0.5,
            safety: .recommended,
            calculationVersion: 3
        )
        try TargetStore(database: database).save(target)
        try TargetStore(database: database).save(CalibrationDecision(
            id: UUID(uuidString: "20000000-0000-0000-0000-000000000001")!,
            decidedAt: Date(timeIntervalSince1970: 1_752_796_000),
            reason: .adjusted,
            observedMaintenanceKcal: 2_350,
            appliedChangeKcal: -50,
            calculationVersion: 4
        ))
        try database.writer.write { db in
            try db.execute(
                sql: """
                INSERT INTO healthObservations
                    (id, metric, startAt, endAt, value, unit, sourceBundle, sourceDevice, localDay)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    "30000000-0000-0000-0000-000000000001", "bodyMass",
                    Date(timeIntervalSince1970: 1_752_710_400), Date(timeIntervalSince1970: 1_752_710_400),
                    72.5, "kg", "com.apple.Health", "Scale", "2025-07-14",
                ]
            )
        }
        try SettingsStore(database: database).set(
            GoalSettings(
                displayUnits: .metric,
                lossRatePoundsPerWeek: 0.5,
                fallbackProfile: nil,
                hasAcknowledgedAggressiveRate: false
            ),
            for: "goals"
        )
        try SettingsStore(database: database).set(ImageRetentionPolicy.retain, for: ImageRetentionPolicy.settingsKey)
    }

    private func temporaryDirectory() throws -> URL {
        let url = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
        addTeardownBlock { try? FileManager.default.removeItem(at: url) }
        return url
    }

    private func utf8(_ files: [String: Data], _ name: String) throws -> String {
        try XCTUnwrap(files[name]).withUnsafeBytes { bytes in
            try XCTUnwrap(String(data: Data(bytes), encoding: .utf8))
        }
    }
}
