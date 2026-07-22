import Foundation
import GRDB
import XCTest
@testable import Fond

final class AppDatabaseTests: XCTestCase {
    private let expectedMigrationCount = 3

    func testMigratorCreatesCurrentSchemaAndCanRunTwice() throws {
        let queue = try DatabaseQueue()

        try Migrations.migrator.migrate(queue)
        try Migrations.migrator.migrate(queue)

        let tableNames = try queue.read { db in
            Set(try String.fetchAll(
                db,
                sql: "SELECT name FROM sqlite_master WHERE type = 'table'"
            ))
        }
        XCTAssertTrue(
            Set([
                "settings",
                "meals",
                "mealItems",
                "healthObservations",
                "healthSyncAnchors",
                "dayCompleteness",
                "dailyTargets",
                "calibrationDecisions",
                "pendingAnalyses",
                "recipes",
                "recipeItems",
            ]).isSubset(of: tableNames)
        )

        let appliedMigrationCount = try queue.read { db in
            try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM grdb_migrations")
        }
        XCTAssertEqual(appliedMigrationCount, expectedMigrationCount)
    }

    func testMealDeletionCascadesToItemsAndPendingAnalysis() throws {
        let database = try AppDatabase.inMemory()
        let mealID = UUID().uuidString

        try database.writer.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (id, consumedAt, localDay, mode, state)
                VALUES (?, ?, ?, ?, ?)
                """,
                arguments: [mealID, Date(timeIntervalSince1970: 1_700_000_000), "2026-07-21", "manual", "draft"]
            )
            try db.execute(
                sql: """
                INSERT INTO mealItems
                    (id, mealId, position, name, amount, unit, calories, confidence)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [UUID().uuidString, mealID, 0, "Toast", 1, "serving", 120, "high"]
            )
            try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, createdAt, updatedAt, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    UUID().uuidString,
                    mealID,
                    "meal.jpg",
                    "meal",
                    Date(timeIntervalSince1970: 1_700_000_000),
                    Date(timeIntervalSince1970: 1_700_000_000),
                    "pending",
                ]
            )

            try db.execute(sql: "DELETE FROM meals WHERE id = ?", arguments: [mealID])
        }

        let childCounts = try database.writer.read { db in
            (
                try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM mealItems") ?? -1,
                try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM pendingAnalyses") ?? -1
            )
        }
        XCTAssertEqual(childCounts.0, 0)
        XCTAssertEqual(childCounts.1, 0)
    }

    func testTemporaryDatabaseCanBeMigratedAndOpenedTwice() throws {
        let directory = FileManager.default.temporaryDirectory
            .appending(path: UUID().uuidString, directoryHint: .isDirectory)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: directory) }
        let path = directory.appending(path: "fond.sqlite").path

        try openAndMigrateDatabase(at: path)
        try openAndMigrateDatabase(at: path)

        let queue = try DatabaseQueue(path: path)
        let appliedMigrationCount = try queue.read { db in
            try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM grdb_migrations")
        }
        XCTAssertEqual(appliedMigrationCount, expectedMigrationCount)
    }

    private func openAndMigrateDatabase(at path: String) throws {
        let queue = try DatabaseQueue(path: path)
        try Migrations.migrator.migrate(queue)
    }
}
