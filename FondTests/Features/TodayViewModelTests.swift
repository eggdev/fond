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

    func testLiveCoachGuidanceUsesStoredMealsCompletenessAndSleepWithoutChangingTarget() async throws {
        let database = try AppDatabase.inMemory()
        let mealStore = MealStore(database: database)
        let target = makeTarget(kilocalories: 2_100)
        try TargetStore(database: database).save(target)
        try await database.writer.write { db in
            for day in 7...20 {
                try db.execute(
                    sql: "INSERT INTO dayCompleteness (localDay, isComplete, markedAt) VALUES (?, 1, ?)",
                    arguments: [
                        String(format: "2026-07-%02d", day),
                        Date(timeIntervalSince1970: 1_768_000_000 + Double(day)),
                    ]
                )
            }
        }
        let sleep = [
            sleepObservation(day: "2026-07-18", hours: 8, timestamp: 1_768_608_000),
            sleepObservation(day: "2026-07-19", hours: 8, timestamp: 1_768_694_400),
            sleepObservation(day: "2026-07-20", hours: 5, timestamp: 1_768_780_800),
        ]
        try HealthStore(database: database).apply(metric: .sleep, batch: HealthChangeBatch(
            added: sleep,
            deletedIDs: [],
            nextAnchor: Data("today-coach-sleep".utf8)
        ))
        let editor = MealEditorViewModel(
            mealStore: mealStore,
            localDay: target.localDay,
            now: { Date(timeIntervalSince1970: 1_768_867_200) }
        )
        editor.mealName = "Breakfast"
        editor.caloriesText = "600"
        _ = try await editor.save()
        let today = TodayViewModel(mealStore: mealStore, localDay: target.localDay)

        await today.refresh()

        let guidance = try XCTUnwrap(today.coachGuidance)
        XCTAssertEqual(guidance.target, target)
        XCTAssertEqual(guidance.messages.map(\.code), [.onTrack, .expectMoreHunger])
        XCTAssertEqual(
            guidance.messages.first?.facts.first(where: { $0.key == .caloriesLogged })?.value,
            600
        )
        XCTAssertEqual(
            guidance.messages.last?.facts,
            [
                CoachFact(key: .sleepHours, value: 5, unit: .hours),
                CoachFact(key: .sleepBaselineHours, value: 8, unit: .hours),
            ]
        )
    }

    private func sleepObservation(day: String, hours: Double, timestamp: TimeInterval) -> HealthObservation {
        HealthObservation(
            id: UUID(),
            metric: .sleep,
            startAt: Date(timeIntervalSince1970: timestamp),
            endAt: Date(timeIntervalSince1970: timestamp + hours * 3_600),
            value: hours * 3_600,
            canonicalUnit: HealthMetric.sleep.canonicalUnit,
            sourceBundle: "com.ouraring.oura",
            localDay: day
        )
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
