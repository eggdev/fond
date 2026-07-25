import Foundation
import GRDB
import XCTest
@testable import Fond

/// Exercises the `v10` migration against a database that already holds meals.
///
/// The basis columns are how quantity edits stay anchored to a source. Rows
/// written before they existed must still read back and still rescale — just
/// proportionally rather than from a catalogue.
final class NutrientBasisMigrationTests: XCTestCase {
    private let lastMigrationBeforeBasis = "v9-health-observation-subtype"

    private func databaseAtVersion9() throws -> DatabaseQueue {
        let queue = try DatabaseQueue()
        try Migrations.migrator.migrate(queue, upTo: lastMigrationBeforeBasis)
        return queue
    }

    private func insertMeal(into queue: DatabaseQueue, mealID: String, calories: Double) throws {
        try queue.write { db in
            try db.execute(
                sql: """
                INSERT INTO meals (id, consumedAt, localDay, mode, state)
                VALUES (?, ?, ?, ?, ?)
                """,
                arguments: [
                    mealID, Date(timeIntervalSince1970: 1_753_056_000),
                    "2026-07-21", "manual", "confirmed"
                ]
            )
            try db.execute(
                sql: """
                INSERT INTO mealItems
                    (id, mealId, position, name, amount, unit, calories, confidence,
                     nutritionCorrectionFields)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                arguments: [
                    UUID().uuidString, mealID, 0, "Legacy lunch", 150.0, "g",
                    calories, "high", ""
                ]
            )
        }
    }

    func testExistingItemsSurviveWithNoBasis() throws {
        let queue = try databaseAtVersion9()
        let mealID = UUID().uuidString
        try insertMeal(into: queue, mealID: mealID, calories: 650)

        try Migrations.migrator.migrate(queue)

        let row = try queue.read { db in
            try Row.fetchOne(
                db,
                sql: "SELECT calories, basisCalories, basisProteinGrams FROM mealItems"
            )
        }
        let unwrapped = try XCTUnwrap(row)
        XCTAssertEqual(unwrapped["calories"] as Double, 650)
        XCTAssertNil(unwrapped["basisCalories"] as Double?)
        XCTAssertNil(unwrapped["basisProteinGrams"] as Double?)
    }

    /// A pre-migration meal must still be usable, not merely readable.
    func testPreMigrationItemStillRescalesProportionally() throws {
        let queue = try databaseAtVersion9()
        let mealID = UUID().uuidString
        try insertMeal(into: queue, mealID: mealID, calories: 600)
        try Migrations.migrator.migrate(queue)

        let database = AppDatabase(writer: queue)
        let store = MealStore(database: database)
        let meal = try XCTUnwrap(store.fetchMeal(id: try XCTUnwrap(UUID(uuidString: mealID))))
        let item = try XCTUnwrap(meal.items.first)

        let scaled = try item.rescaled(toAmount: 300)

        XCTAssertEqual(scaled.calories, 1_200, accuracy: 0.0001)
    }

    func testRecipeItemsGainTheSameColumns() throws {
        let queue = try databaseAtVersion9()

        try Migrations.migrator.migrate(queue)

        let columns = try queue.read { db in
            try db.columns(in: "recipeItems").map(\.name)
        }
        for column in ["basisCalories", "basisProteinGrams", "basisCarbohydrateGrams", "basisFatGrams"] {
            XCTAssertTrue(columns.contains(column), "recipeItems is missing \(column)")
        }
    }

    /// Round-trips a basis through the store, which is what makes rescaling
    /// survive a relaunch rather than only working in memory.
    func testBasisRoundTripsThroughTheStore() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let meal = LoggedMealFixture.make(calories: 209, localDay: "2026-07-21")
        try store.saveConfirmed(meal)

        let loaded = try XCTUnwrap(store.fetchMeal(id: meal.id))
        let item = try XCTUnwrap(loaded.items.first)

        XCTAssertEqual(item.nutritionProvenance?.basisCalories, 209)
        XCTAssertEqual(try item.rescaled(toAmount: 2).calories, 418, accuracy: 0.0001)
    }
}
