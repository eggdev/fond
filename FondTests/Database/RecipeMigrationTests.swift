import Foundation
import GRDB
import XCTest
@testable import Fond

final class RecipeMigrationTests: XCTestCase {
    func testCurrentMigrationAddsRecipesAndDurablePendingAnalysisFields() throws {
        let database = try AppDatabase.inMemory()

        let evidence = try database.writer.read { db in
            (
                try db.columns(in: "recipes").map(\.name),
                try db.columns(in: "recipeItems").map(\.name),
                try db.columns(in: "pendingAnalyses").map(\.name),
                try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM grdb_migrations")
            )
        }

        XCTAssertEqual(Set(evidence.0), Set(["id", "name", "createdAt", "updatedAt"]))
        XCTAssertTrue(Set([
            "id", "recipeId", "position", "name", "amount", "unit", "calories",
            "proteinGrams", "carbohydrateGrams", "fatGrams", "nutritionSourceKind",
            "nutritionProvider", "externalFoodID", "nutritionRetrievedAt", "nutrientBasis",
            "servingMassGrams", "nutritionCorrectionFields",
        ]).isSubset(of: Set(evidence.1)))
        XCTAssertTrue(Set([
            "requestId", "mealId", "imageRelativePath", "mode", "hints", "createdAt",
            "updatedAt", "attemptCount", "nextAttemptAt", "lastErrorCode", "status",
            "leaseToken", "leaseExpiresAt", "resultPayload", "responseFingerprint",
            "confirmationPolicy",
        ]).isSubset(of: Set(evidence.2)))
        XCTAssertEqual(evidence.3, 11)
    }

    func testRecipeItemForeignKeyCascadesAndNutritionChecksRejectNegativeValues() throws {
        let database = try AppDatabase.inMemory()
        let recipeID = UUID().uuidString

        try database.writer.write { db in
            try db.execute(
                sql: "INSERT INTO recipes (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)",
                arguments: [recipeID, "Breakfast", Date(), Date()]
            )
            XCTAssertThrowsError(try db.execute(
                sql: """
                INSERT INTO recipeItems
                    (id, recipeId, position, name, amount, unit, calories, proteinGrams)
                VALUES (?, ?, 0, 'Oats', -1, 'bowl', 200, 8)
                """,
                arguments: [UUID().uuidString, recipeID]
            ))
            XCTAssertThrowsError(try db.execute(
                sql: """
                INSERT INTO recipeItems
                    (id, recipeId, position, name, amount, unit, calories, fatGrams)
                VALUES (?, ?, 0, 'Oats', 1, 'bowl', 200, -1)
                """,
                arguments: [UUID().uuidString, recipeID]
            ))
            try db.execute(
                sql: """
                INSERT INTO recipeItems
                    (id, recipeId, position, name, amount, unit, calories, proteinGrams)
                VALUES (?, ?, 0, 'Oats', 1, 'bowl', 200, 8)
                """,
                arguments: [UUID().uuidString, recipeID]
            )
            try db.execute(sql: "DELETE FROM recipes WHERE id = ?", arguments: [recipeID])
        }

        let count = try database.writer.read { db in
            try Int.fetchOne(db, sql: "SELECT COUNT(*) FROM recipeItems")
        }
        XCTAssertEqual(count, 0)
    }

    func testRecipeStoreReplacesOrderedItemsAtomically() throws {
        let database = try AppDatabase.inMemory()
        let store = RecipeStore(database: database)
        let id = UUID()
        let original = Recipe(
            id: id,
            name: "Weekday lunch",
            createdAt: Date(timeIntervalSince1970: 100),
            updatedAt: Date(timeIntervalSince1970: 100),
            items: [recipeItem(name: "Soup", calories: 320)]
        )
        try store.save(original)

        var replacement = original
        replacement.name = "Lunch plate"
        replacement.updatedAt = Date(timeIntervalSince1970: 200)
        replacement.items = [
            recipeItem(name: "Salad", calories: 180),
            recipeItem(name: "Bread", calories: 120),
        ]
        try store.save(replacement)

        XCTAssertEqual(try store.fetch(id: id), replacement)
        XCTAssertEqual(try store.fetchAll(), [replacement])

        var invalid = replacement
        invalid.name = "Must not partially replace"
        invalid.items[1].calories = -1
        XCTAssertThrowsError(try store.save(invalid))
        XCTAssertEqual(try store.fetch(id: id), replacement)
    }

    func testV1AndV2PendingRowMigratesToDurableV3Shape() throws {
        var configuration = Configuration()
        configuration.foreignKeysEnabled = true
        let queue = try DatabaseQueue(configuration: configuration)
        try Migrations.migrator.migrate(queue, upTo: "v2-health-source-device")
        let mealID = UUID()
        let requestID = UUID()
        let retryAt = Date(timeIntervalSince1970: 1_700_000_300)
        try queue.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (
                    id, consumedAt, localDay, mode, state, imageRelativePath
                ) VALUES (?, ?, '2026-07-21', 'nutritionLabel', 'pendingAnalysis', ?)
                """,
                arguments: [
                    mealID.uuidString,
                    Date(timeIntervalSince1970: 1_700_000_000),
                    "\(mealID.uuidString.lowercased()).jpg",
                ]
            )
            try db.execute(
                sql: """
                INSERT INTO pendingAnalyses (
                    requestId, mealId, attemptCount, nextAttemptAt, lastErrorCode
                ) VALUES (?, ?, 2, ?, 'network_-1009')
                """,
                arguments: [requestID.uuidString, mealID.uuidString, retryAt]
            )
        }

        try Migrations.migrator.migrate(queue)

        let row = try queue.read { db in
            try XCTUnwrap(Row.fetchOne(
                db,
                sql: "SELECT * FROM pendingAnalyses WHERE requestId = ?",
                arguments: [requestID.uuidString]
            ))
        }
        XCTAssertEqual(row["mealId"], mealID.uuidString)
        XCTAssertEqual(row["imageRelativePath"], "\(mealID.uuidString.lowercased()).jpg")
        XCTAssertEqual(row["mode"], MealCaptureMode.nutritionLabel.rawValue)
        XCTAssertEqual(row["attemptCount"], 2)
        XCTAssertEqual(row["nextAttemptAt"], retryAt)
        XCTAssertEqual(row["lastErrorCode"], "network_-1009")
        XCTAssertEqual(row["status"], PendingAnalysisStatus.pending.rawValue)
        XCTAssertNil(row["leaseToken"] as String?)
        XCTAssertNil(row["resultPayload"] as Data?)
    }

    private func recipeItem(name: String, calories: Double) -> RecipeItem {
        RecipeItem(
            id: UUID(),
            name: name,
            amount: 1,
            unit: "serving",
            calories: calories,
            proteinGrams: 8,
            carbohydrateGrams: 20,
            fatGrams: 5
        )
    }
}
