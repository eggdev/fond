import Foundation
import XCTest
@testable import Fond

final class NutritionTests: XCTestCase {
    func testTargetWeightRangeDerivesProteinRangeOneGramPerPound() throws {
        let target = try TargetWeightRange(
            minimumPounds: 165,
            preferredPounds: 170,
            maximumPounds: 175
        )

        let protein = ProteinTargetRange(targetWeightRange: target)

        XCTAssertEqual(protein.minimumGrams, 165, accuracy: 0.001)
        XCTAssertEqual(protein.preferredGrams, 170, accuracy: 0.001)
        XCTAssertEqual(protein.maximumGrams, 175, accuracy: 0.001)
    }

    func testTargetAndProteinRangesRejectInvalidOrdering() {
        XCTAssertThrowsError(
            try TargetWeightRange(
                minimumPounds: 175,
                preferredPounds: 170,
                maximumPounds: 165
            )
        )
        XCTAssertThrowsError(
            try ProteinTargetRange(
                minimumGrams: 175,
                preferredGrams: 170,
                maximumGrams: 165
            )
        )
    }

    func testMacroSummaryPreservesMissingCoverageAndProteinProgress() throws {
        let summary = MacroSummary.calculate(items: [
            item(protein: 40, carbohydrate: 30, fat: 10, calories: 370),
            item(protein: nil, carbohydrate: 20, fat: 5, calories: 205),
        ])
        let target = ProteinTarget(
            range: try ProteinTargetRange(
                minimumGrams: 165,
                preferredGrams: 170,
                maximumGrams: 175
            ),
            source: .targetWeight
        )

        XCTAssertEqual(summary.protein.knownGrams, 40)
        XCTAssertEqual(summary.protein.coverage.knownItemCount, 1)
        XCTAssertEqual(summary.protein.coverage.totalItemCount, 2)
        XCTAssertEqual(ProteinProgressState.resolve(summary: summary, target: target), .incomplete(knownGrams: 40))
        XCTAssertNil(summary.reconciliation)
    }

    func testMacroReconciliationFlagsMaterialMismatchWithoutChangingCalories() {
        let consistent = MacroSummary.calculate(items: [
            item(protein: 30, carbohydrate: 40, fat: 20, calories: 460),
        ])
        let mismatch = MacroSummary.calculate(items: [
            item(protein: 30, carbohydrate: 40, fat: 20, calories: 700),
        ])

        XCTAssertEqual(consistent.reconciliation?.status, .consistent)
        XCTAssertEqual(mismatch.reconciliation?.status, .needsReview)
        XCTAssertEqual(mismatch.calories, 700)
        XCTAssertEqual(mismatch.reconciliation?.macroDerivedCalories, 460)
    }

    func testMealStoreRoundTripsNutritionProvenance() throws {
        let database = try AppDatabase.inMemory()
        let retrievedAt = Date(timeIntervalSince1970: 1_752_883_200)
        var mealItem = item(protein: 25, carbohydrate: 30, fat: 8, calories: 292)
        mealItem.nutritionProvenance = NutritionProvenance(
            sourceKind: .catalogResolved,
            provider: "open_food_facts",
            externalFoodID: "012345678905",
            retrievedAt: retrievedAt,
            nutrientBasis: "per_serving",
            servingMassGrams: 100
        )
        let meal = Meal(
            id: UUID(),
            consumedAt: retrievedAt,
            localDay: "2025-07-19",
            mode: .manual,
            state: .confirmed,
            items: [mealItem],
            confirmedAt: retrievedAt
        )

        let store = MealStore(database: database)
        try store.saveConfirmed(meal)
        let restored = try XCTUnwrap(store.fetchMeal(id: meal.id))

        XCTAssertEqual(restored.items.first?.nutritionProvenance, mealItem.nutritionProvenance)
        XCTAssertEqual(restored.macroSummary.protein.knownGrams, 25)
    }

    func testWeeklyEvidenceExcludesIncompleteNutrientDaysFromTheirAverages() throws {
        let database = try AppDatabase.inMemory()
        let store = MealStore(database: database)
        let timestamp = Date(timeIntervalSince1970: 1_752_883_200)
        let meal = Meal(
            id: UUID(),
            consumedAt: timestamp,
            localDay: "2025-07-19",
            mode: .manual,
            state: .confirmed,
            items: [
                item(protein: 45, carbohydrate: 50, fat: 15, calories: 515),
                item(protein: nil, carbohydrate: 10, fat: 5, calories: 125),
            ],
            confirmedAt: timestamp
        )
        try store.saveConfirmed(meal)
        try store.setDayComplete(true, on: meal.localDay, markedAt: timestamp)

        let snapshot = try TargetStore(database: database).weeklyEvidenceSnapshot(
            through: meal.localDay,
            capturedAt: timestamp
        )

        XCTAssertNil(snapshot.averageProteinGrams)
        XCTAssertEqual(snapshot.averageCarbohydrateGrams, 60)
        XCTAssertEqual(snapshot.averageFatGrams, 20)
        XCTAssertFalse(snapshot.macroCoverageComplete)
        XCTAssertEqual(snapshot.macroDays.first?.proteinComplete, false)
        XCTAssertEqual(snapshot.macroDays.first?.carbohydrateComplete, true)
        XCTAssertEqual(snapshot.macroDays.first?.fatComplete, true)
    }

    func testHealthAggregatorCarriesSupportedBodyCompositionMetrics() {
        let date = Date(timeIntervalSince1970: 1_752_883_200)
        let observations = [
            observation(metric: .bodyMassIndex, value: 23.4, date: date),
            observation(metric: .leanBodyMass, value: 64, date: date)
        ]

        let aggregate = HealthAggregator().dailyAggregates(from: observations).first

        XCTAssertEqual(aggregate?.bodyMassIndex, 23.4)
        XCTAssertEqual(aggregate?.leanBodyMassKilograms, 64)
    }

    func testGoalSettingsDecodesLegacyPayloadWithoutNutritionGoals() throws {
        let data = Data(
            """
            {
              "displayUnits": "imperial",
              "lossRatePoundsPerWeek": 1,
              "fallbackProfile": null,
              "hasAcknowledgedAggressiveRate": false
            }
            """.utf8
        )

        let settings = try JSONDecoder().decode(GoalSettings.self, from: data)

        XCTAssertNil(settings.targetWeightRange)
        XCTAssertNil(settings.proteinTarget)
    }

    func testLocalizedDecimalParserPreservesDecimalAndGroupingSemantics() throws {
        let english = Locale(identifier: "en_US")
        let german = Locale(identifier: "de_DE")
        let french = Locale(identifier: "fr_FR")

        XCTAssertEqual(try XCTUnwrap(LocalizedDecimalParser.parse("1.5", locale: english)), 1.5)
        XCTAssertEqual(try XCTUnwrap(LocalizedDecimalParser.parse("1,5", locale: english)), 1.5)
        XCTAssertEqual(try XCTUnwrap(LocalizedDecimalParser.parse("1,234.5", locale: english)), 1_234.5)
        XCTAssertEqual(try XCTUnwrap(LocalizedDecimalParser.parse("1.234,5", locale: german)), 1_234.5)
        XCTAssertEqual(try XCTUnwrap(LocalizedDecimalParser.parse("1,5", locale: german)), 1.5)
        XCTAssertEqual(
            try XCTUnwrap(LocalizedDecimalParser.parse("1\u{202F}234,5", locale: french)),
            1_234.5
        )
        XCTAssertNil(LocalizedDecimalParser.parse("1,2,3", locale: english))
        XCTAssertNil(LocalizedDecimalParser.parse("12 calories", locale: english))
    }

    private func item(
        protein: Double?,
        carbohydrate: Double?,
        fat: Double?,
        calories: Double
    ) -> MealItem {
        MealItem(
            id: UUID(),
            name: "Food",
            amount: 1,
            unit: "serving",
            calories: calories,
            proteinGrams: protein,
            carbohydrateGrams: carbohydrate,
            fatGrams: fat,
            confidence: .high
        )
    }

    private func observation(
        metric: HealthMetric,
        value: Double,
        date: Date
    ) -> HealthObservation {
        HealthObservation(
            id: UUID(),
            metric: metric,
            startAt: date,
            endAt: date,
            value: value,
            canonicalUnit: metric.canonicalUnit,
            sourceBundle: HealthSource.appleHealthBundleIdentifier,
            localDay: "2025-07-19"
        )
    }
}
