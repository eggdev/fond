import Foundation
import GRDB
import XCTest
@testable import Fond

final class CoachEngineTests: XCTestCase {
    func testGuidanceUsesDeterministicCodesAndFactualValues() throws {
        let target = makeTarget(localDay: "2026-07-21")

        let guidance = CoachEngine.guidance(for: CoachContext(
            target: target,
            caloriesLogged: 1_750,
            sleepSecondsLastNight: 6 * 3_600,
            sleepBaselineSeconds: 8 * 3_600,
            trackingCompleteDays: 6
        ))

        XCTAssertEqual(guidance.target, target)
        XCTAssertEqual(guidance.messages.map(\.code), [
            .targetProvisional,
            .insufficientTracking,
            .expectMoreHunger,
        ])
        XCTAssertEqual(guidance.messages[0].facts, [
            CoachFact(key: .targetCalories, value: 2_200, unit: .kilocalories),
        ])
        XCTAssertEqual(guidance.messages[1].facts, [
            CoachFact(key: .completeDays, value: 6, unit: .days),
        ])
        XCTAssertEqual(guidance.messages[2].facts, [
            CoachFact(key: .sleepHours, value: 6, unit: .hours),
            CoachFact(key: .sleepBaselineHours, value: 8, unit: .hours),
        ])
    }

    func testPoorSleepAddsContextButNeverChangesTargetNumbers() {
        let target = makeTarget(localDay: "2026-07-21")
        let rested = CoachEngine.guidance(for: CoachContext(
            target: target,
            caloriesLogged: 1_000,
            sleepSecondsLastNight: 8 * 3_600,
            sleepBaselineSeconds: 8 * 3_600,
            trackingCompleteDays: 20
        ))
        let shortSleep = CoachEngine.guidance(for: CoachContext(
            target: target,
            caloriesLogged: 1_000,
            sleepSecondsLastNight: 5 * 3_600,
            sleepBaselineSeconds: 8 * 3_600,
            trackingCompleteDays: 20
        ))

        XCTAssertEqual(rested.target, shortSleep.target)
        XCTAssertFalse(rested.messages.map(\.code).contains(.expectMoreHunger))
        XCTAssertTrue(shortSleep.messages.map(\.code).contains(.expectMoreHunger))
    }

    func testFavorableBodyCompositionAboveWeightRangeAddsNonCausalContext() {
        let target = makeTarget(localDay: "2026-07-21")

        let guidance = CoachEngine.guidance(for: CoachContext(
            target: target,
            caloriesLogged: 1_000,
            sleepSecondsLastNight: nil,
            sleepBaselineSeconds: nil,
            trackingCompleteDays: 20,
            isAboveTargetWeightRange: true,
            hasFavorableBodyCompositionTrend: true
        ))

        XCTAssertTrue(guidance.messages.map(\.code).contains(.bodyCompositionProgress))
        XCTAssertEqual(guidance.target, target)
    }

    func testEligibleReviewPersistsCappedDecisionAndChangesOnlyFutureTargets() throws {
        let database = try AppDatabase.inMemory()
        let stores = ReviewTestStores(database: database)
        try stores.seedEvidence(completeDays: 15, weeklyWeightChangePounds: -1.7)
        let historical = makeTarget(localDay: "2026-07-20")
        let futureOne = makeTarget(localDay: "2026-07-22")
        let futureTwo = makeTarget(localDay: "2026-07-23")
        try stores.target.save(historical)
        try stores.target.save(makeTarget(localDay: "2026-07-21"))
        try stores.target.save(futureOne)
        try stores.target.save(futureTwo)
        let decisionID = UUID(uuidString: "00000000-0000-0000-0000-000000000707")!
        let decidedAt = Date(timeIntervalSince1970: 1_769_000_000)

        let result = try WeeklyReviewOrchestrator(targetStore: stores.target).review(
            through: "2026-07-21",
            decidedAt: decidedAt,
            decisionID: decisionID
        )

        XCTAssertEqual(result.snapshot.completeDayCount, 15)
        XCTAssertEqual(result.trend.weeklyChangePounds, -1.7, accuracy: 0.001)
        XCTAssertEqual(result.decision.reason, .adjusted)
        XCTAssertEqual(try XCTUnwrap(result.decision.observedMaintenanceKcal), 2_850, accuracy: 0.001)
        XCTAssertEqual(result.decision.appliedChangeKcal, 100, accuracy: 0.001)
        XCTAssertEqual(result.decision.evidenceSnapshotID, result.snapshot.id)
        XCTAssertEqual(result.decision.evidenceThroughLocalDay, "2026-07-21")
        XCTAssertEqual(result.decision.calculationVersion, CalibrationEngine.calculationVersion)

        XCTAssertEqual(try stores.target.target(on: "2026-07-20"), historical)
        let adjustedOne = try XCTUnwrap(stores.target.target(on: "2026-07-22"))
        XCTAssertEqual(adjustedOne.maintenanceKcal, 2_600, accuracy: 0.001)
        XCTAssertEqual(adjustedOne.targetKcal, 2_300, accuracy: 0.001)
        XCTAssertEqual(adjustedOne.calculationVersion, futureOne.calculationVersion + 1)
        XCTAssertEqual(adjustedOne.calibrationDecisionID, decisionID)
        XCTAssertEqual(adjustedOne.calibratedAt, decidedAt)
        XCTAssertEqual(try stores.target.calibrationHistory(), [result.decision])
    }

    func testIneligibleEvidencePersistsReasonedHoldWithoutChangingFutureTargets() throws {
        let database = try AppDatabase.inMemory()
        let stores = ReviewTestStores(database: database)
        try stores.seedEvidence(completeDays: 8, weeklyWeightChangePounds: -1.7)
        try stores.target.save(makeTarget(localDay: "2026-07-21"))
        let future = makeTarget(localDay: "2026-07-22")
        try stores.target.save(future)

        let result = try WeeklyReviewOrchestrator(targetStore: stores.target).review(
            through: "2026-07-21",
            decidedAt: Date(timeIntervalSince1970: 1_769_000_000),
            decisionID: UUID(uuidString: "00000000-0000-0000-0000-000000000708")!
        )

        XCTAssertEqual(result.decision.reason, .insufficientCompleteDays)
        XCTAssertEqual(result.decision.appliedChangeKcal, 0)
        XCTAssertTrue(result.regeneratedTargets.isEmpty)
        XCTAssertEqual(try stores.target.target(on: "2026-07-22"), future)
        XCTAssertEqual(try stores.target.calibrationHistory().count, 1)
    }

    func testWeeklyReviewWriteIsAtomicWhenARegeneratedTargetIsNotFuture() throws {
        let database = try AppDatabase.inMemory()
        let store = TargetStore(database: database)
        let historical = makeTarget(localDay: "2026-07-20")
        try store.save(historical)
        let decision = CalibrationDecision(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000709")!,
            decidedAt: Date(timeIntervalSince1970: 1_769_000_000),
            reason: .adjusted,
            observedMaintenanceKcal: 2_600,
            appliedChangeKcal: 100,
            calculationVersion: 1,
            evidenceSnapshotID: UUID(uuidString: "00000000-0000-0000-0000-000000000710")!,
            evidenceThroughLocalDay: "2026-07-21"
        )

        XCTAssertThrowsError(try store.saveWeeklyReview(
            decision: decision,
            regeneratedTargets: [historical],
            after: "2026-07-21",
            expectedFutureTargets: []
        )) { error in
            XCTAssertEqual(error as? WeeklyReviewStoreError, .historicalTargetMutation)
        }
        XCTAssertEqual(try store.target(on: "2026-07-20"), historical)
        XCTAssertTrue(try store.calibrationHistory().isEmpty)
    }
    func testOverlappingWeeklyReviewsPersistExactlyOneDecision() async throws {
        let database = try AppDatabase.inMemory()
        let stores = ReviewTestStores(database: database)
        try stores.seedEvidence(completeDays: 15, weeklyWeightChangePounds: -1.7)
        try stores.target.save(makeTarget(localDay: "2026-07-21"))
        let orchestrator = WeeklyReviewOrchestrator(targetStore: stores.target)
        let now = Date(timeIntervalSince1970: 1_769_000_000)

        async let first = orchestrator.reviewIfNeeded(
            through: "2026-07-21",
            now: now,
            decisionID: UUID(uuidString: "00000000-0000-0000-0000-000000000712")!,
            snapshotID: UUID(uuidString: "00000000-0000-0000-0000-000000000713")!
        )
        async let second = orchestrator.reviewIfNeeded(
            through: "2026-07-21",
            now: now,
            decisionID: UUID(uuidString: "00000000-0000-0000-0000-000000000714")!,
            snapshotID: UUID(uuidString: "00000000-0000-0000-0000-000000000715")!
        )
        let (firstResult, secondResult) = try await (first, second)

        XCTAssertEqual(try stores.target.calibrationHistory().count, 1)
        XCTAssertEqual(
            try XCTUnwrap(firstResult).decision.id,
            try XCTUnwrap(secondResult).decision.id
        )
    }

}

private struct ReviewTestStores {
    let database: AppDatabase
    let meal: MealStore
    let health: HealthStore
    let target: TargetStore

    init(database: AppDatabase) {
        self.database = database
        meal = MealStore(database: database)
        health = HealthStore(database: database)
        target = TargetStore(database: database)
    }

    func seedEvidence(completeDays: Int, weeklyWeightChangePounds: Double) throws {
        let days = ReviewTestStores.localDays
        for (index, localDay) in days.prefix(completeDays).enumerated() {
            let mealValue = Meal(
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
            )
            try meal.saveConfirmed(mealValue)
            try meal.setDayComplete(true, on: localDay)
            try target.save(makeTarget(localDay: localDay))
        }

        let weights = days.enumerated().map { index, localDay in
            let pounds = 200 + weeklyWeightChangePounds * Double(index) / 7
            return HealthObservation(
                id: UUID(),
                metric: .bodyMass,
                startAt: Date(timeIntervalSince1970: 1_767_225_600 + Double(index * 86_400)),
                endAt: Date(timeIntervalSince1970: 1_767_225_600 + Double(index * 86_400)),
                value: pounds / 2.204_622_621_8,
                canonicalUnit: "kg",
                sourceBundle: HealthSource.appleHealthBundleIdentifier,
                localDay: localDay
            )
        }
        try health.apply(metric: .bodyMass, batch: HealthChangeBatch(
            added: weights,
            deletedIDs: [],
            nextAnchor: Data("review-weights".utf8)
        ))
    }

    static let localDays = (7...21).map { String(format: "2026-07-%02d", $0) }
}

private func makeTarget(localDay: String) -> DailyTarget {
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
