import XCTest
import GRDB
@testable import Fond

@MainActor
final class TodayViewModelTests: XCTestCase {
    func testSavingManualMealUpdatesTodayAtomically() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let target = makeTarget(kilocalories: 2_100)
        try TargetStore(database: database).save(target)
        let today = TodayViewModel(mealStore: store, localDay: target.localDay)
        let editor = MealEditorViewModel(
            mealStore: store,
            localDay: target.localDay,
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        editor.mealName = "Dinner"
        editor.caloriesText = "650"

        let saved = try await editor.save()
        await today.refresh()

        XCTAssertEqual(saved.state, .confirmed)
        XCTAssertEqual(today.meals.map(\.id), [saved.id])
        XCTAssertEqual(today.confirmedCalories, 650)
        XCTAssertEqual(today.caloriesRemaining, 1_450)
        XCTAssertNil(today.errorMessage)
    }

    func testEditingMealByIdentifierReplacesItsItemsWithoutDuplicatingTotal() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let day = "2026-07-21"
        let create = MealEditorViewModel(
            mealStore: store,
            localDay: day,
            now: { Date(timeIntervalSince1970: 1_753_056_000) }
        )
        create.mealName = "Lunch"
        create.caloriesText = "650"
        let original = try await create.save()
        let edit = MealEditorViewModel(
            mealStore: store,
            meal: original,
            now: { Date(timeIntervalSince1970: 1_753_056_100) }
        )
        edit.caloriesText = "700"

        let updated = try await edit.save()
        let today = TodayViewModel(mealStore: store, localDay: day)
        await today.refresh()

        XCTAssertEqual(updated.id, original.id)
        XCTAssertEqual(updated.items.map(\.id), original.items.map(\.id))
        XCTAssertEqual(today.meals.count, 1)
        XCTAssertEqual(today.confirmedCalories, 700)
        XCTAssertEqual(try store.totalConfirmedCalories(on: day), 700)
    }

    func testSavingFailurePublishesRetryMessageAndDoesNotCreateMeal() async throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        try await database.writer.write { db in
            try db.execute(sql: """
                CREATE TRIGGER reject_meal_insert
                BEFORE INSERT ON meals
                BEGIN
                    SELECT RAISE(FAIL, 'blocked for test');
                END
                """)
        }
        let editor = MealEditorViewModel(mealStore: store, localDay: "2026-07-21")
        editor.mealName = "Dinner"
        editor.caloriesText = "650"

        do {
            _ = try await editor.save()
            XCTFail("Expected the injected database failure")
        } catch {}

        XCTAssertEqual(
            editor.errorMessage,
            "Fond couldn’t save that meal. Nothing was added. Try again."
        )
        XCTAssertTrue(try store.daySnapshot(on: "2026-07-21").meals.isEmpty)
    }

    private func makeTarget(kilocalories: Double) -> DailyTarget {
        DailyTarget(
            localDay: "2026-07-21",
            maintenanceKcal: 2_400,
            restingFloorKcal: 1_500,
            desiredDeficitKcal: 300,
            activeEnergyBaselineKcal: 400,
            activityCreditKcal: 0,
            targetKcal: kilocalories,
            weeklyBodyWeightPercent: 0.5,
            safety: .recommended,
            calculationVersion: 1
        )
    }
}
