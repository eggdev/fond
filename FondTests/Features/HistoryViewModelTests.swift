import XCTest
@testable import Fond

@MainActor
final class HistoryViewModelTests: XCTestCase {
    func testDeletingMealRemovesMealAndItemsFromHistory() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            mealStore: store,
            localDay: "2026-07-20",
            now: { Date(timeIntervalSince1970: 1_752_969_600) }
        )
        editor.mealName = "Breakfast"
        editor.caloriesText = "650"
        let meal = try await editor.save()
        let history = HistoryViewModel(mealStore: store)
        await history.refresh()

        try await history.deleteMeal(id: meal.id)

        XCTAssertTrue(history.days.isEmpty)
        XCTAssertNil(try store.fetchMeal(id: meal.id))
        XCTAssertEqual(try store.totalConfirmedCalories(on: meal.localDay), 0)
    }

    func testCompletenessIsExplicitReversibleAndGatesCalibrationInput() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            mealStore: store,
            localDay: "2026-07-20",
            now: { Date(timeIntervalSince1970: 1_752_969_600) }
        )
        editor.mealName = "Day of meals"
        editor.caloriesText = "1,950"
        _ = try await editor.save()
        let history = HistoryViewModel(mealStore: store)
        await history.refresh()

        XCTAssertEqual(history.days.count, 1)
        XCTAssertFalse(try XCTUnwrap(history.days.first).isComplete)
        XCTAssertTrue(history.completeDaysForCalibration.isEmpty)

        try await history.setComplete(true, on: "2026-07-20")

        XCTAssertTrue(try XCTUnwrap(history.days.first).isComplete)
        XCTAssertEqual(history.completeDaysForCalibration.map(\.localDay), ["2026-07-20"])
        XCTAssertEqual(history.completeDaysForCalibration.first?.confirmedCalories, 1_950)

        try await history.setComplete(false, on: "2026-07-20")

        XCTAssertFalse(try XCTUnwrap(history.days.first).isComplete)
        XCTAssertTrue(history.completeDaysForCalibration.isEmpty)
    }

    func testHistoryUsesStoredLocalDayInsteadOfRebucketingConsumedDate() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            mealStore: store,
            localDay: "2026-07-20",
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        editor.mealName = "Late meal"
        editor.caloriesText = "400"
        _ = try await editor.save()
        let history = HistoryViewModel(mealStore: store)

        await history.refresh()

        XCTAssertEqual(history.days.map(\.localDay), ["2026-07-20"])
    }
}
