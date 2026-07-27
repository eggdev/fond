import Foundation
import GRDB
import XCTest
@testable import Fond

final class AppDatabaseTests: XCTestCase {
    private let expectedMigrationCount = 11
    func testVerificationStorageRelaunchUsesSameDisposableRoot() throws {
        let support = FileManager.default.temporaryDirectory.appending(
            path: UUID().uuidString,
            directoryHint: .isDirectory
        )
        defer { try? FileManager.default.removeItem(at: support) }
        let first = try AppStoragePaths.make(
            identity: .verification("ui-scenario-42"),
            applicationSupportDirectory: support
        )
        let marker = first.mealImageDirectory.appending(path: "relaunch-marker")
        try Data("preserved".utf8).write(to: marker)

        let relaunched = try AppStoragePaths.make(
            identity: .verification("ui-scenario-42"),
            applicationSupportDirectory: support
        )

        XCTAssertEqual(relaunched, first)
        XCTAssertEqual(try Data(contentsOf: marker), Data("preserved".utf8))
    }

    func testResettingVerificationStorageLeavesPersonalDatabaseAndImagesUntouched() throws {
        let support = FileManager.default.temporaryDirectory.appending(
            path: UUID().uuidString,
            directoryHint: .isDirectory
        )
        defer { try? FileManager.default.removeItem(at: support) }
        let personal = try AppStoragePaths.make(
            identity: .personal,
            applicationSupportDirectory: support
        )
        let verification = try AppStoragePaths.make(
            identity: .verification("reset-scenario"),
            applicationSupportDirectory: support
        )
        let personalDatabase = Data("personal-sqlite".utf8)
        let personalImage = Data("personal-image".utf8)
        try personalDatabase.write(to: personal.databaseURL)
        let personalImageURL = personal.mealImageDirectory.appending(path: "personal.jpg")
        try personalImage.write(to: personalImageURL)
        try Data("verification-sqlite".utf8).write(to: verification.databaseURL)
        try Data("verification-image".utf8).write(
            to: verification.mealImageDirectory.appending(path: "verification.jpg")
        )

        let reset = try AppStoragePaths.make(
            identity: .verification("reset-scenario"),
            applicationSupportDirectory: support,
            resetVerification: true
        )

        XCTAssertNotEqual(personal.rootDirectory, reset.rootDirectory)
        XCTAssertEqual(try Data(contentsOf: personal.databaseURL), personalDatabase)
        XCTAssertEqual(try Data(contentsOf: personalImageURL), personalImage)
        XCTAssertFalse(FileManager.default.fileExists(atPath: reset.databaseURL.path))
        XCTAssertEqual(
            try FileManager.default.contentsOfDirectory(atPath: reset.mealImageDirectory.path),
            []
        )
        XCTAssertThrowsError(try AppStoragePaths.make(
            identity: .personal,
            applicationSupportDirectory: support,
            resetVerification: true
        ))
    }

    func testPurgingVerificationStorageRemovesOnlyTheRequestedRun() throws {
        let support = FileManager.default.temporaryDirectory.appending(
            path: UUID().uuidString,
            directoryHint: .isDirectory
        )
        defer { try? FileManager.default.removeItem(at: support) }
        let personal = try AppStoragePaths.make(
            identity: .personal,
            applicationSupportDirectory: support
        )
        let requested = try AppStoragePaths.make(
            identity: .verification("requested-run"),
            applicationSupportDirectory: support
        )
        let sibling = try AppStoragePaths.make(
            identity: .verification("sibling-run"),
            applicationSupportDirectory: support
        )
        try Data("personal".utf8).write(to: personal.databaseURL)
        try Data("requested".utf8).write(to: requested.databaseURL)
        try Data("sibling".utf8).write(to: sibling.databaseURL)

        try AppStoragePaths.purgeVerification(
            identifier: "requested-run",
            applicationSupportDirectory: support
        )

        XCTAssertFalse(FileManager.default.fileExists(atPath: requested.rootDirectory.path))
        XCTAssertEqual(try Data(contentsOf: personal.databaseURL), Data("personal".utf8))
        XCTAssertEqual(try Data(contentsOf: sibling.databaseURL), Data("sibling".utf8))
    }

    @MainActor
    func testPhysicalAcceptanceCanSkipInitialStateAfterReset() throws {
        let support = FileManager.default.temporaryDirectory.appending(
            path: UUID().uuidString,
            directoryHint: .isDirectory
        )
        defer { try? FileManager.default.removeItem(at: support) }

        let dependencies = try AppDependencies.physicalAcceptance(
            identifier: "reset-run",
            seedInitialState: false,
            applicationSupportDirectory: support
        )
        defer { try? dependencies.database.close() }

        XCTAssertNil(try SettingsStore(database: dependencies.database).value(
            for: OnboardingViewModel.stateKey,
            as: OnboardingPersistedState.self
        ))
    }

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

    func testTextOnlyPendingAnalysisRequiresMealModeAndDescription() throws {
        let database = try AppDatabase.inMemory()
        let validMealID = UUID().uuidString
        let missingDescriptionMealID = UUID().uuidString
        let labelMealID = UUID().uuidString
        let now = Date(timeIntervalSince1970: 1_700_000_000)

        try database.writer.write { db in
            for (mealID, mode) in [
                (validMealID, "meal"),
                (missingDescriptionMealID, "meal"),
                (labelMealID, "nutritionLabel"),
            ] {
                try db.execute(
                    sql: """
                    INSERT INTO meals (id, consumedAt, localDay, mode, state)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    arguments: [mealID, now, "2026-07-23", mode, "pendingAnalysis"]
                )
            }
            try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, hints,
                    createdAt, updatedAt, status
                ) VALUES (?, ?, NULL, 'meal', ?, ?, ?, 'pending')
                """,
                arguments: [
                    UUID().uuidString,
                    validMealID,
                    "Lunch: lentil soup and toast",
                    now,
                    now,
                ]
            )
            XCTAssertThrowsError(try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, hints,
                    createdAt, updatedAt, status
                ) VALUES (?, ?, NULL, 'meal', NULL, ?, ?, 'pending')
                """,
                arguments: [UUID().uuidString, missingDescriptionMealID, now, now]
            ))
            XCTAssertThrowsError(try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, hints,
                    createdAt, updatedAt, status
                ) VALUES (?, ?, NULL, 'nutritionLabel', ?, ?, ?, 'pending')
                """,
                arguments: [UUID().uuidString, labelMealID, "Calories 120", now, now]
            ))
        }

        let row = try database.writer.read { db in
            try XCTUnwrap(Row.fetchOne(
                db,
                sql: "SELECT imageRelativePath, mode, hints FROM pendingAnalyses"
            ))
        }
        XCTAssertNil(row["imageRelativePath"] as String?)
        XCTAssertEqual(row["mode"], MealCaptureMode.meal.rawValue)
        XCTAssertEqual(row["hints"], "Lunch: lentil soup and toast")
    }

    func testPrivateAnalysisCutoverRequeuesUnconfirmedLegacyResult() throws {
        let queue = try DatabaseQueue()
        let migrator = Migrations.migrator
        try migrator.migrate(queue, upTo: "v3-recipes-pending-analysis")
        let mealID = UUID().uuidString
        let requestID = UUID().uuidString
        let now = Date(timeIntervalSince1970: 1_700_000_000)

        try queue.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (
                    id, consumedAt, localDay, mode, state, rangeLower, rangeUpper,
                    imageRelativePath, analysisSchemaVersion
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    mealID, now, "2026-07-21", "meal", "awaitingConfirmation",
                    400, 600, "legacy.jpg", 1,
                ]
            )
            try db.execute(
                sql: """
                INSERT INTO mealItems
                    (id, mealId, position, name, amount, unit, calories, confidence)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    UUID().uuidString, mealID, 0, "Legacy cloud item", 1,
                    "serving", 500, "medium",
                ]
            )
            try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, createdAt, updatedAt,
                    attemptCount, status, resultPayload, responseFingerprint
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    requestID, mealID, "legacy.jpg", "meal", now, now, 2, "completed",
                    Data("legacy-cloud-result".utf8), "legacy-fingerprint",
                ]
            )
        }

        try migrator.migrate(queue)

        let migrated = try queue.read { db in
            (
                mealState: try String.fetchOne(
                    db,
                    sql: "SELECT state FROM meals WHERE id = ?",
                    arguments: [mealID]
                ),
                schemaVersion: try Int.fetchOne(
                    db,
                    sql: "SELECT analysisSchemaVersion FROM meals WHERE id = ?",
                    arguments: [mealID]
                ),
                itemCount: try Int.fetchOne(
                    db,
                    sql: "SELECT COUNT(*) FROM mealItems WHERE mealId = ?",
                    arguments: [mealID]
                ),
                pending: try Row.fetchOne(
                    db,
                    sql: """
                    SELECT status, attemptCount, resultPayload, responseFingerprint
                    FROM pendingAnalyses WHERE requestId = ?
                    """,
                    arguments: [requestID]
                )
            )
        }

        XCTAssertEqual(migrated.mealState, MealState.pendingAnalysis.rawValue)
        XCTAssertNil(migrated.schemaVersion)
        XCTAssertEqual(migrated.itemCount, 0)
        XCTAssertEqual(migrated.pending?["status"] as String?, PendingAnalysisStatus.pending.rawValue)
        XCTAssertEqual(migrated.pending?["attemptCount"] as Int?, 0)
        XCTAssertNil(migrated.pending?["resultPayload"] as Data?)
        XCTAssertNil(migrated.pending?["responseFingerprint"] as String?)
    }

    func testPrivateAnalysisCutoverPreservesConfirmedLegacyResult() throws {
        let queue = try DatabaseQueue()
        let migrator = Migrations.migrator
        try migrator.migrate(queue, upTo: "v3-recipes-pending-analysis")
        let mealID = UUID().uuidString
        let requestID = UUID().uuidString
        let itemID = UUID().uuidString
        let now = Date(timeIntervalSince1970: 1_700_000_000)

        try queue.write { database in
            try database.execute(
                sql: """
                INSERT INTO meals (
                    id, consumedAt, localDay, mode, state, rangeLower, rangeUpper,
                    imageRelativePath, analysisSchemaVersion, confirmedAt
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    mealID, now, "2026-07-21", "meal", "confirmed",
                    400, 600, "legacy.jpg", 2, now,
                ]
            )
            try database.execute(
                sql: """
                INSERT INTO mealItems
                    (id, mealId, position, name, amount, unit, calories, confidence)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    itemID, mealID, 0, "User-corrected item", 1,
                    "serving", 525, "high",
                ]
            )
            try database.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, imageRelativePath, mode, createdAt, updatedAt,
                    attemptCount, status, resultPayload, responseFingerprint
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    requestID, mealID, "legacy.jpg", "meal", now, now, 2, "completed",
                    Data("legacy-cloud-result".utf8), "legacy-fingerprint",
                ]
            )
        }

        try migrator.migrate(queue)

        let migrated = try queue.read { database in
            (
                mealState: try String.fetchOne(
                    database,
                    sql: "SELECT state FROM meals WHERE id = ?",
                    arguments: [mealID]
                ),
                schemaVersion: try Int.fetchOne(
                    database,
                    sql: "SELECT analysisSchemaVersion FROM meals WHERE id = ?",
                    arguments: [mealID]
                ),
                item: try Row.fetchOne(
                    database,
                    sql: "SELECT id, name, calories FROM mealItems WHERE mealId = ?",
                    arguments: [mealID]
                )
            )
        }

        XCTAssertEqual(migrated.mealState, MealState.confirmed.rawValue)
        XCTAssertEqual(migrated.schemaVersion, 2)
        XCTAssertEqual(migrated.item?["id"] as String?, itemID)
        XCTAssertEqual(migrated.item?["name"] as String?, "User-corrected item")
        XCTAssertEqual(migrated.item?["calories"] as Double?, 525)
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
