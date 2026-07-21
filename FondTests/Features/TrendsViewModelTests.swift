import Foundation
import XCTest
@testable import Fond

@MainActor
final class TrendsViewModelTests: XCTestCase {
    func testEligibleEvidenceBuildsCompleteExplainableSummary() async throws {
        let database = try AppDatabase.inMemory()
        let stores = TrendsTestStores(database: database)
        try stores.seed(completeDays: 15, weightDays: 15, weeklyWeightChange: -1.7)
        let model = TrendsViewModel(
            targetStore: stores.target,
            throughLocalDay: "2026-07-21",
            now: { Date(timeIntervalSince1970: 1_769_000_000) }
        )

        await model.load()

        let summary = try XCTUnwrap(model.summary)
        XCTAssertEqual(try XCTUnwrap(summary.smoothedWeightPounds), 198.3, accuracy: 0.001)
        XCTAssertEqual(summary.averageConfirmedIntakeKcal, 2_000, accuracy: 0.001)
        XCTAssertEqual(summary.averageTargetKcal, 2_200, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(summary.estimatedDailyDeficitKcal), 850, accuracy: 0.001)
        XCTAssertEqual(summary.completeDayCount, 15)
        XCTAssertEqual(summary.weighInCount, 15)
        XCTAssertEqual(summary.eligibility, .eligible)
        XCTAssertEqual(summary.adjustmentReason, .adjusted)
        XCTAssertEqual(summary.appliedChangeKcal, 100, accuracy: 0.001)
        XCTAssertEqual(summary.weightPoints.count, 15)
        XCTAssertEqual(summary.weightPoints.first?.localDay, "2026-07-07")
        XCTAssertEqual(summary.weightPoints.last?.localDay, "2026-07-21")
        XCTAssertEqual(
            summary.textualWeightSummary,
            "Smoothed weight moved from 200.0 to 196.6 lb, about 1.7 lb down per week."
        )
        XCTAssertNil(model.emptyReason)
        XCTAssertNil(model.errorMessage)
    }

    func testNoCompleteDaysShowsDirectedEmptyState() async throws {
        let database = try AppDatabase.inMemory()
        let store = TargetStore(database: database)
        let model = TrendsViewModel(
            targetStore: store,
            throughLocalDay: "2026-07-21",
            now: { Date(timeIntervalSince1970: 1_769_000_000) }
        )

        await model.load()

        XCTAssertNil(model.summary)
        XCTAssertEqual(model.emptyReason, .noCompleteDays)
        XCTAssertNil(model.errorMessage)
    }

    func testIneligibleEvidenceExplainsHoldInsteadOfInventingAdjustment() async throws {
        let database = try AppDatabase.inMemory()
        let stores = TrendsTestStores(database: database)
        try stores.seed(completeDays: 8, weightDays: 15, weeklyWeightChange: -1.7)
        let model = TrendsViewModel(
            targetStore: stores.target,
            throughLocalDay: "2026-07-21",
            now: { Date(timeIntervalSince1970: 1_769_000_000) }
        )

        await model.load()

        let summary = try XCTUnwrap(model.summary)
        XCTAssertEqual(summary.eligibility, .held)
        XCTAssertEqual(summary.adjustmentReason, .insufficientCompleteDays)
        XCTAssertEqual(summary.appliedChangeKcal, 0)
        XCTAssertEqual(summary.completeDayCount, 8)
        XCTAssertTrue(summary.adjustmentExplanation.contains("14 complete days"))
    }

    func testMissingWeightsExplainsHoldWithoutInventingNumericMetrics() async throws {
        let database = try AppDatabase.inMemory()
        let stores = TrendsTestStores(database: database)
        try stores.seed(completeDays: 15, weightDays: 0, weeklyWeightChange: -1.7)
        let model = TrendsViewModel(
            targetStore: stores.target,
            throughLocalDay: "2026-07-21",
            now: { Date(timeIntervalSince1970: 1_769_000_000) }
        )

        await model.load()

        let summary = try XCTUnwrap(model.summary)
        XCTAssertEqual(summary.eligibility, .held)
        XCTAssertEqual(summary.adjustmentReason, .insufficientWeights)
        XCTAssertNil(summary.smoothedWeightPounds)
        XCTAssertNil(summary.estimatedDailyDeficitKcal)
        XCTAssertTrue(summary.weightPoints.isEmpty)
        XCTAssertEqual(
            summary.textualWeightSummary,
            "More weigh-ins are needed before Fond can describe a weight trend."
        )
    }

    func testLoadingTwiceWithinAWeekDoesNotPersistAnotherDecision() async throws {
        let database = try AppDatabase.inMemory()
        let stores = TrendsTestStores(database: database)
        try stores.seed(completeDays: 15, weightDays: 15, weeklyWeightChange: -1.7)
        let model = TrendsViewModel(
            targetStore: stores.target,
            throughLocalDay: "2026-07-21",
            now: { Date(timeIntervalSince1970: 1_769_000_000) }
        )

        await model.load()
        await model.load()

        XCTAssertEqual(try stores.target.calibrationHistory().count, 1)
    }
}

private struct TrendsTestStores {
    let meal: MealStore
    let health: HealthStore
    let target: TargetStore

    init(database: AppDatabase) {
        meal = MealStore(database: database)
        health = HealthStore(database: database)
        target = TargetStore(database: database)
    }

    func seed(completeDays: Int, weightDays: Int, weeklyWeightChange: Double) throws {
        for (index, localDay) in Self.localDays.enumerated() {
            if index < completeDays {
                try meal.saveConfirmed(Meal(
                    id: UUID(),
                    consumedAt: Date(timeIntervalSince1970: 1_767_225_600 + Double(index * 86_400)),
                    localDay: localDay,
                    mode: .manual,
                    state: .confirmed,
                    items: [MealItem(
                        id: UUID(),
                        name: "Complete day",
                        amount: 1,
                        unit: "day",
                        calories: 2_000,
                        proteinGrams: nil,
                        carbohydrateGrams: nil,
                        fatGrams: nil,
                        confidence: .high
                    )],
                    calorieRange: nil,
                    imageRelativePath: nil,
                    analysisSchemaVersion: nil,
                    confirmedAt: Date(timeIntervalSince1970: 1_767_225_600 + Double(index * 86_400))
                ))
                try meal.setDayComplete(true, on: localDay)
            }
            try target.save(trendsTarget(localDay: localDay))
        }

        let weights = Self.localDays.prefix(weightDays).enumerated().map { index, localDay in
            HealthObservation(
                id: UUID(),
                metric: .bodyMass,
                startAt: Date(timeIntervalSince1970: 1_767_225_600 + Double(index * 86_400)),
                endAt: Date(timeIntervalSince1970: 1_767_225_600 + Double(index * 86_400)),
                value: (200 + weeklyWeightChange * Double(index) / 7) / 2.204_622_621_8,
                canonicalUnit: "kg",
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay
            )
        }
        try health.apply(metric: .bodyMass, batch: HealthChangeBatch(
            added: Array(weights),
            deletedIDs: [],
            nextAnchor: Data("trend-weights".utf8)
        ))
    }

    static let localDays = (7...21).map { String(format: "2026-07-%02d", $0) }
}

private func trendsTarget(localDay: String) -> DailyTarget {
    DailyTarget(
        localDay: localDay,
        maintenanceKcal: 2_500,
        restingFloorKcal: 1_600,
        desiredDeficitKcal: 300,
        activeEnergyBaselineKcal: 450,
        activityCreditKcal: 0,
        targetKcal: 2_200,
        weeklyBodyWeightPercent: 0.5,
        safety: .recommended,
        calculationVersion: 1,
        calibrationDecisionID: nil,
        calibratedAt: nil
    )
}
