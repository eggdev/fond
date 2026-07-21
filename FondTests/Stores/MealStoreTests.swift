import XCTest
@testable import Fond

private extension Meal {
    static func fixture(state: MealState, itemCalories: [Double]) -> Meal {
        Meal(
            id: UUID(),
            consumedAt: Date(timeIntervalSince1970: 1_700_000_000),
            localDay: "2026-07-21",
            mode: .manual,
            state: state,
            items: itemCalories.enumerated().map { index, calories in
                MealItem(
                    id: UUID(),
                    name: "Item \(index + 1)",
                    amount: 1,
                    unit: "serving",
                    calories: calories,
                    proteinGrams: nil,
                    carbohydrateGrams: nil,
                    fatGrams: nil,
                    confidence: .high
                )
            },
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: state == .confirmed ? Date(timeIntervalSince1970: 1_700_000_100) : nil
        )
    }
}

final class MealStoreTests: XCTestCase {
    func testConfirmedMealAndItemsCommitAtomically() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        var meal = Meal.fixture(state: .confirmed, itemCalories: [340, 310])
        meal.mode = .nutritionLabel
        meal.calorieRange = CalorieRange(lower: 625, upper: 700)
        meal.imageRelativePath = "meals/example.jpeg"
        meal.analysisSchemaVersion = 2
        meal.items[0].proteinGrams = 18
        meal.items[0].carbohydrateGrams = 42
        meal.items[0].fatGrams = 11

        try store.saveConfirmed(meal)

        XCTAssertEqual(try store.fetchMeal(id: meal.id), meal)
        XCTAssertEqual(try store.totalConfirmedCalories(on: meal.localDay), 650)
    }

    func testDraftPersistsWithoutContributingConfirmedCalories() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let meal = Meal.fixture(state: .draft, itemCalories: [275])

        try store.saveDraft(meal)

        XCTAssertEqual(try store.fetchMeal(id: meal.id), meal)
        XCTAssertEqual(try store.totalConfirmedCalories(on: meal.localDay), 0)
    }

    func testConsumedAtAndLocalDayRoundTripWithoutTimezoneConversion() throws {
        let store = MealStore(database: try AppDatabase.inMemory())
        var meal = Meal.fixture(state: .confirmed, itemCalories: [500])
        meal.consumedAt = Date(timeIntervalSince1970: 1_753_056_000)
        meal.localDay = "2026-07-20"

        try store.saveConfirmed(meal)

        let stored = try XCTUnwrap(store.fetchMeal(id: meal.id))
        XCTAssertEqual(stored.consumedAt.timeIntervalSince1970, 1_753_056_000)
        XCTAssertEqual(stored.localDay, "2026-07-20")
    }

    func testInvalidItemRollsBackMeal() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let invalid = Meal.fixture(state: .confirmed, itemCalories: [-1])

        XCTAssertThrowsError(try store.saveConfirmed(invalid)) { error in
            XCTAssertEqual(error as? MealStoreError, .invalidCalories)
        }
        XCTAssertNil(try store.fetchMeal(id: invalid.id))
    }

    func testNegativeAmountRollsBackMeal() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        var invalid = Meal.fixture(state: .confirmed, itemCalories: [100])
        invalid.items[0].amount = -1

        XCTAssertThrowsError(try store.saveConfirmed(invalid)) { error in
            XCTAssertEqual(error as? MealStoreError, .invalidAmount)
        }
        XCTAssertNil(try store.fetchMeal(id: invalid.id))
    }

    func testDatabaseConstraintFailureRollsBackPartialMealWrite() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        var invalid = Meal.fixture(state: .confirmed, itemCalories: [100, 200])
        let first = invalid.items[0]
        invalid.items[1] = MealItem(
            id: first.id,
            name: "Duplicate identifier",
            amount: 1,
            unit: "serving",
            calories: 200,
            proteinGrams: nil,
            carbohydrateGrams: nil,
            fatGrams: nil,
            confidence: .high
        )

        XCTAssertThrowsError(try store.saveConfirmed(invalid))
        XCTAssertNil(try store.fetchMeal(id: invalid.id))
    }
}
