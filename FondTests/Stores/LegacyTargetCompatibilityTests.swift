import Foundation
import GRDB
import XCTest
@testable import Fond

final class LegacyTargetCompatibilityTests: XCTestCase {
    func testTargetStoreDecodesLegacyTargetWithoutInventingMissingEvidence() throws {
        let database = try AppDatabase.inMemory()
        try insertLegacyTarget(in: database, localDay: "2026-07-21")

        let target = try XCTUnwrap(TargetStore(database: database).target(on: "2026-07-21"))

        XCTAssertEqual(target.targetKcal, 2_200)
        XCTAssertNil(target.restingFloorKcal)
        XCTAssertNil(target.activeEnergyBaselineKcal)
    }

    func testMealSnapshotKeepsLegacyTargetUsableAndEvidenceUnknown() throws {
        let database = try AppDatabase.inMemory()
        try insertLegacyTarget(in: database, localDay: "2026-07-21")

        let snapshot = try MealStore(database: database).daySnapshot(on: "2026-07-21")

        XCTAssertEqual(snapshot.target?.targetKcal, 2_200)
        XCTAssertNil(snapshot.target?.restingFloorKcal)
        XCTAssertNil(snapshot.target?.activeEnergyBaselineKcal)
    }

    func testWeeklySnapshotIsNotPoisonedByLegacyTargetPayload() throws {
        let database = try AppDatabase.inMemory()
        try insertLegacyTarget(in: database, localDay: "2026-07-21")
        try database.writer.write { db in
            try db.execute(
                sql: "INSERT INTO dayCompleteness (localDay, isComplete, markedAt) VALUES (?, 1, ?)",
                arguments: ["2026-07-21", Date(timeIntervalSince1970: 1_769_000_000)]
            )
        }

        let snapshot = try TargetStore(database: database).weeklyEvidenceSnapshot(
            through: "2026-07-21",
            capturedAt: Date(timeIntervalSince1970: 1_769_000_000),
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000711")!
        )

        XCTAssertEqual(snapshot.currentMaintenanceKcal, 2_500)
        XCTAssertEqual(snapshot.averageTargetKcal, 2_200)
        XCTAssertEqual(snapshot.completeDayCount, 1)
    }

    private func insertLegacyTarget(in database: AppDatabase, localDay: String) throws {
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
                sql: "INSERT INTO dailyTargets (localDay, payload, calculationVersion) VALUES (?, ?, 1)",
                arguments: [localDay, payload]
            )
        }
    }
}
