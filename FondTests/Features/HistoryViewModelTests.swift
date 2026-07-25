import XCTest
import GRDB
@testable import Fond

@MainActor
final class HistoryViewModelTests: XCTestCase {
    func testDeletingMealRemovesMealAndItemsFromHistory() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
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
            lifecycle: makeLifecycle(database: database),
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

    func testDeleteFailureKeepsMealAndPublishesRetryMessage() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: "2026-07-20"
        )
        editor.mealName = "Breakfast"
        editor.caloriesText = "650"
        let meal = try await editor.save()
        let history = HistoryViewModel(mealStore: store)
        await history.refresh()
        try await database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_meal_delete
                BEFORE DELETE ON meals
                BEGIN
                    SELECT RAISE(FAIL, 'blocked for test');
                END
                """)
        }

        do {
            try await history.deleteMeal(id: meal.id)
            XCTFail("Expected the injected database failure")
        } catch {}

        XCTAssertEqual(
            history.errorMessage,
            "Fond couldn’t delete that meal. It’s still in your history. Try again."
        )
        XCTAssertEqual(history.days.first?.meals.map(\.id), [meal.id])
        XCTAssertNotNil(try store.fetchMeal(id: meal.id))
    }

    func testCompletionFailurePreservesCalibrationStateAndPublishesRetryMessage() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
            localDay: "2026-07-20"
        )
        editor.mealName = "Dinner"
        editor.caloriesText = "700"
        _ = try await editor.save()
        try store.setDayComplete(true, on: "2026-07-20")
        let history = HistoryViewModel(mealStore: store)
        await history.refresh()
        try await database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_completeness_update
                BEFORE UPDATE ON dayCompleteness
                BEGIN
                    SELECT RAISE(FAIL, 'blocked for test');
                END
                """)
        }

        do {
            try await history.setComplete(false, on: "2026-07-20")
            XCTFail("Expected the injected database failure")
        } catch {}

        XCTAssertEqual(
            history.errorMessage,
            "Fond couldn’t mark this day incomplete. Nothing changed. Try again."
        )
        XCTAssertTrue(try XCTUnwrap(history.days.first).isComplete)
        XCTAssertEqual(history.completeDaysForCalibration.map(\.localDay), ["2026-07-20"])
        XCTAssertTrue(try store.daySnapshot(on: "2026-07-20").isComplete)
    }

    func testHistoryUsesStoredLocalDayInsteadOfRebucketingConsumedDate() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let editor = MealEditorViewModel(
            lifecycle: makeLifecycle(database: database),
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
    private func makeLifecycle(database: AppDatabase) -> MealCaptureLifecycle {
        MealCaptureLifecycle(
            database: database,
            analyzer: UnavailableMealAnalyzer(),
            barcodeLookup: UnavailableBarcodeLookup(),
            imageDirectory: FileManager.default.temporaryDirectory.appending(
                path: UUID().uuidString,
                directoryHint: .isDirectory
            )
        )
    }
}
