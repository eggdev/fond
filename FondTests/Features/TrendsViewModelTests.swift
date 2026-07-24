import Foundation
import XCTest
@testable import Fond

@MainActor
final class TrendsViewModelTests: XCTestCase {
    func testEligibleEvidenceBuildsCompleteExplainableSummary() async throws {
        let database = try AppDatabase.inMemory()
        let stores = TrendsTestStores(database: database)
        try stores.seed(completeDays: 15, weightDays: 15, weeklyWeightChange: -1.7)
        try SettingsStore(database: database).set(GoalSettings(
            displayUnits: .imperial,
            lossRatePoundsPerWeek: 1,
            fallbackProfile: nil,
            hasAcknowledgedAggressiveRate: false,
            targetWeightRange: try TargetWeightRange(
                minimumPounds: 150,
                preferredPounds: 160,
                maximumPounds: 170
            )
        ), for: GoalSettings.settingsKey)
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
        XCTAssertEqual(summary.weeklyMacros.completeDayCount, 7)
        XCTAssertEqual(summary.weeklyMacros.averageProteinGrams, 160)
        XCTAssertEqual(summary.weeklyMacros.proteinTargetReachedPercent, 100)
        XCTAssertEqual(summary.monthlyMacros.completeDayCount, 15)
        XCTAssertEqual(summary.proteinTarget?.source, .targetWeight)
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
    func testLoadUsesNewestPersistedAppleHealthMeasurements() async throws {
        let database = try AppDatabase.inMemory()
        let stores = TrendsTestStores(database: database)
        try stores.health.save(healthObservation(
            metric: .bodyMass,
            localDay: "2026-07-01",
            value: 84
        ))
        try stores.health.save(healthObservation(
            metric: .bodyMass,
            localDay: "2026-07-21",
            value: 82
        ))
        try stores.health.save(healthObservation(
            metric: .height,
            localDay: "2026-07-01",
            value: 1.8
        ))
        try stores.health.save(healthObservation(
            metric: .bodyMassIndex,
            localDay: "2026-07-01",
            value: 25.9
        ))
        try stores.health.save(healthObservation(
            metric: .bodyFatPercentage,
            localDay: "2026-07-01",
            value: 0.25
        ))
        try stores.health.save(healthObservation(
            metric: .bodyFatPercentage,
            localDay: "2026-07-21",
            value: 0.23
        ))
        try stores.health.save(healthObservation(
            metric: .sleep,
            localDay: "2026-07-20",
            value: 7.5 * 3_600
        ))
        try stores.health.save(healthObservation(
            metric: .activeEnergy,
            localDay: "2026-07-20",
            value: 650
        ))
        try stores.health.save(healthObservation(
            metric: .activeEnergy,
            localDay: "2026-07-21",
            value: 325
        ))
        let model = TrendsViewModel(
            targetStore: stores.target,
            throughLocalDay: "2026-07-21",
            now: { Date(timeIntervalSince1970: 1_769_000_000) }
        )

        await model.load()

        let health = try XCTUnwrap(model.latestHealth)
        XCTAssertEqual(try XCTUnwrap(health.latestWeightPounds), 180.8, accuracy: 0.1)
        XCTAssertEqual(health.latestWeightLocalDay, "2026-07-21")
        XCTAssertEqual(try XCTUnwrap(health.lastSleepHours), 7.5, accuracy: 0.001)
        XCTAssertEqual(health.lastSleepLocalDay, "2026-07-20")
        XCTAssertEqual(health.activeEnergyTodayKcal, 325)
        XCTAssertEqual(health.activeEnergyYesterdayKcal, 650)
        let bodyFat = try XCTUnwrap(
            health.bodyCompositionReadings.first { $0.metric == .bodyFatPercentage }
        )
        XCTAssertEqual(try XCTUnwrap(bodyFat.change), -2, accuracy: 0.001)
        XCTAssertEqual(bodyFat.sampleCount, 2)
        XCTAssertEqual(bodyFat.sourceBundle, HealthSource.appleHealthBundleIdentifier)
        let bodyMassIndex = try XCTUnwrap(
            health.bodyCompositionReadings.first { $0.metric == .bodyMassIndex }
        )
        XCTAssertEqual(bodyMassIndex.evidenceKind, .derived)
        XCTAssertEqual(bodyMassIndex.localDay, "2026-07-21")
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
                        proteinGrams: 160,
                        carbohydrateGrams: 200,
                        fatGrams: 70,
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

private func healthObservation(
    metric: HealthMetric,
    localDay: String,
    value: Double
) -> HealthObservation {
    let day = Int(localDay.suffix(2)) ?? 0
    let timestamp = Date(timeIntervalSince1970: 1_769_000_000 + Double(day * 86_400))
    return HealthObservation(
        id: UUID(),
        metric: metric,
        startAt: timestamp,
        endAt: timestamp.addingTimeInterval(metric == .sleep ? value : 3_600),
        value: value,
        canonicalUnit: metric.canonicalUnit,
        sourceBundle: metric == .sleep
            ? "com.ouraring.oura"
            : HealthSource.appleHealthBundleIdentifier,
        localDay: localDay
    )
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
