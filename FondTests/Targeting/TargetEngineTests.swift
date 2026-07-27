import Foundation
import XCTest
@testable import Fond

final class TargetEngineTests: XCTestCase {
    func testCreditsHalfOfOnlyExcessActivity() {
        let result = TargetEngine.calculate(.fixture(activeToday: 700, activeBaseline: 400))

        XCTAssertEqual(result.activityCreditKcal, 150, accuracy: 0.001)
    }

    func testCapsActivityCreditAtThreeHundred() {
        let result = TargetEngine.calculate(.fixture(activeToday: 1_400, activeBaseline: 400))

        XCTAssertEqual(result.activityCreditKcal, 300, accuracy: 0.001)
    }

    func testCreditAtCapBoundaryIsThreeHundred() {
        let result = TargetEngine.calculate(.fixture(activeToday: 1_000, activeBaseline: 400))

        XCTAssertEqual(result.activityCreditKcal, 300, accuracy: 0.001)
    }

    func testNeverSubtractsForLowActivity() {
        let result = TargetEngine.calculate(.fixture(activeToday: 100, activeBaseline: 400))

        XCTAssertEqual(result.activityCreditKcal, 0)
    }

    func testQuarterPoundRateConvertsToOneHundredTwentyFiveKcalDeficit() {
        let result = TargetEngine.calculate(.fixture(lossRate: 0.25))

        XCTAssertEqual(result.desiredDeficitKcal, 125, accuracy: 0.001)
        XCTAssertEqual(result.targetKcal, 2_375, accuracy: 0.001)
    }

    func testTwoPoundRateConvertsToOneThousandKcalDeficit() {
        let result = TargetEngine.calculate(.fixture(lossRate: 2, weight: 250, restingFloor: 1_000))

        XCTAssertEqual(result.desiredDeficitKcal, 1_000, accuracy: 0.001)
        XCTAssertEqual(result.targetKcal, 1_500, accuracy: 0.001)
    }

    func testMarksRateAboveOnePercentAggressive() {
        let result = TargetEngine.calculate(.fixture(lossRate: 2, weight: 180, restingFloor: 1_200))

        XCTAssertEqual(result.safety, .aggressive)
    }

    func testRateAtExactlyOnePercentIsRecommended() {
        let result = TargetEngine.calculate(.fixture(lossRate: 2, weight: 200, restingFloor: 1_200))

        XCTAssertEqual(result.weeklyBodyWeightPercent, 1, accuracy: 0.001)
        XCTAssertEqual(result.safety, .recommended)
    }

    func testBelowRestingFloorTakesPrecedenceOverAggressiveRate() {
        let result = TargetEngine.calculate(.fixture(lossRate: 2, weight: 180, restingFloor: 1_501))

        XCTAssertGreaterThan(result.weeklyBodyWeightPercent, 1)
        XCTAssertEqual(result.targetKcal, 1_500, accuracy: 0.001)
        XCTAssertEqual(result.safety, .belowRestingFloor)
    }

    func testTargetEqualToRestingFloorIsNotBelowFloor() {
        let result = TargetEngine.calculate(.fixture(lossRate: 2, weight: 200, restingFloor: 1_500))

        XCTAssertEqual(result.targetKcal, 1_500, accuracy: 0.001)
        XCTAssertEqual(result.safety, .recommended)
    }

    func testTargetCarriesLocalDayInputsAndCalculationVersion() {
        let result = TargetEngine.calculate(.fixture())
        XCTAssertEqual(result.localDay, "2026-07-21")
        XCTAssertEqual(result.maintenanceKcal, 2_500, accuracy: 0.001)
        XCTAssertEqual(result.calculationVersion, 1)
    }
    func testCalculationValidationRejectsInvalidNumericInputs() {
        let invalidInputs: [TargetInput] = [
            .fixture(maintenance: .nan),
            .fixture(maintenance: .infinity),
            .fixture(maintenance: 0),
            .fixture(restingFloor: .nan),
            .fixture(restingFloor: .infinity),
            .fixture(restingFloor: 0),
            .fixture(lossRate: .nan),
            .fixture(weight: .nan),
            .fixture(weight: 0),
            .fixture(activeToday: .nan),
            .fixture(activeToday: -.infinity),
            .fixture(activeToday: -1),
            .fixture(activeBaseline: .nan),
            .fixture(activeBaseline: .infinity),
            .fixture(activeBaseline: -1)
        ]

        for input in invalidInputs {
            XCTAssertFalse(TargetEngine.isValidForCalculation(input))
        }
        XCTAssertTrue(TargetEngine.isValidForCalculation(
            .fixture(activeToday: 0, activeBaseline: 0, lossRate: 0.25)
        ))
    }

    func testDailyRefreshKeepsGoalAndSafetyTogetherWhenLatestWeightIsUnavailable() {
        let base = TargetEngine.calculate(.fixture(
            activeToday: 400,
            activeBaseline: 400,
            lossRate: 1,
            weight: 200
        ))

        let refreshed = TargetEngine.refreshDailyTarget(
            base,
            input: TargetEngine.DailyRefreshInput(
                localDay: "2026-07-22",
                lossRatePoundsPerWeek: 2,
                weightPounds: nil,
                activeEnergyTodayKcal: 400,
                activeEnergyBaselineKcal: 400
            )
        )

        XCTAssertEqual(refreshed.desiredDeficitKcal, base.desiredDeficitKcal)
        XCTAssertEqual(refreshed.weeklyBodyWeightPercent, base.weeklyBodyWeightPercent)
        XCTAssertEqual(refreshed.safety, base.safety)
    }

    func testDailyRefreshClearsStaleSafetyWhenRestingFloorIsUnavailable() {
        let base = DailyTarget(
            localDay: "2026-07-21",
            maintenanceKcal: 2_500,
            restingFloorKcal: nil,
            desiredDeficitKcal: 500,
            activeEnergyBaselineKcal: 400,
            activityCreditKcal: 0,
            targetKcal: 2_000,
            weeklyBodyWeightPercent: 1.2,
            safety: .aggressive,
            calculationVersion: 1
        )

        let refreshed = TargetEngine.refreshDailyTarget(
            base,
            input: TargetEngine.DailyRefreshInput(
                localDay: "2026-07-22",
                lossRatePoundsPerWeek: 1,
                weightPounds: 200,
                activeEnergyTodayKcal: 400,
                activeEnergyBaselineKcal: 400
            )
        )

        XCTAssertEqual(refreshed.weeklyBodyWeightPercent, 0.5, accuracy: 0.001)
        XCTAssertEqual(refreshed.safety, .recommended)
    }

}

final class RestingEnergyEstimatorTests: XCTestCase {
    func testMifflinStJeorForMaleProfile() throws {
        let result = RestingEnergyEstimator.mifflinStJeor(
            profile: .fixture(sex: .male),
            asOf: try date(2020, 7, 21)
        )

        XCTAssertEqual(try XCTUnwrap(result), 1_780, accuracy: 0.001)
    }

    func testMifflinStJeorForFemaleProfile() throws {
        let result = RestingEnergyEstimator.mifflinStJeor(
            profile: .fixture(sex: .female),
            asOf: try date(2020, 7, 21)
        )

        XCTAssertEqual(try XCTUnwrap(result), 1_614, accuracy: 0.001)
    }

    func testUsesCompletedYearsForAge() throws {
        let beforeBirthday = RestingEnergyEstimator.mifflinStJeor(
            profile: .fixture(sex: .male),
            asOf: try date(2020, 7, 20)
        )
        let onBirthday = RestingEnergyEstimator.mifflinStJeor(
            profile: .fixture(sex: .male),
            asOf: try date(2020, 7, 21)
        )

        XCTAssertEqual(try XCTUnwrap(beforeBirthday), 1_785, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(onBirthday), 1_780, accuracy: 0.001)
    }

    func testReturnsNilWhenBiologicalSexIsNotSet() throws {
        let result = RestingEnergyEstimator.mifflinStJeor(
            profile: .fixture(sex: .notSet),
            asOf: try date(2020, 7, 21)
        )

        XCTAssertNil(result)
    }

    func testReturnsNilForInvalidHeight() throws {
        let asOf = try date(2020, 7, 21)

        XCTAssertNil(RestingEnergyEstimator.mifflinStJeor(profile: .fixture(height: 0), asOf: asOf))
        XCTAssertNil(RestingEnergyEstimator.mifflinStJeor(profile: .fixture(height: -.infinity), asOf: asOf))
    }

    func testReturnsNilForInvalidWeight() throws {
        let asOf = try date(2020, 7, 21)

        XCTAssertNil(RestingEnergyEstimator.mifflinStJeor(profile: .fixture(weight: 0), asOf: asOf))
        XCTAssertNil(RestingEnergyEstimator.mifflinStJeor(profile: .fixture(weight: .nan), asOf: asOf))
    }

    func testReturnsNilForFutureBirthDate() throws {
        let result = RestingEnergyEstimator.mifflinStJeor(
            profile: .fixture(birthDate: try date(2020, 7, 22)),
            asOf: try date(2020, 7, 21)
        )

        XCTAssertNil(result)
    }

    private func date(_ year: Int, _ month: Int, _ day: Int) throws -> Date {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try XCTUnwrap(TimeZone(secondsFromGMT: 0))
        return try XCTUnwrap(calendar.date(from: DateComponents(year: year, month: month, day: day)))
    }
}

final class TargetStoreTests: XCTestCase {
    func testDailyTargetRoundTripsAndSavingSameDayReplacesIt() throws {
        let store = TargetStore(database: try AppDatabase.inMemory())
        let original = TargetEngine.calculate(.fixture(lossRate: 0.5))
        let replacement = TargetEngine.calculate(.fixture(lossRate: 1))

        try store.save(original)
        XCTAssertEqual(try store.target(on: original.localDay), original)

        try store.save(replacement)
        XCTAssertEqual(try store.target(on: original.localDay), replacement)
    }

    func testMissingDailyTargetReturnsNil() throws {
        let store = TargetStore(database: try AppDatabase.inMemory())

        XCTAssertNil(try store.target(on: "2026-07-21"))
    }

    func testCalibrationHistoryRoundTripsNewestFirst() throws {
        let store = TargetStore(database: try AppDatabase.inMemory())
        let older = CalibrationDecision.fixture(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000001")!,
            decidedAt: Date(timeIntervalSince1970: 1_000)
        )
        let newer = CalibrationDecision.fixture(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000002")!,
            decidedAt: Date(timeIntervalSince1970: 2_000)
        )

        try store.save(older)
        try store.save(newer)

        XCTAssertEqual(try store.calibrationHistory(), [newer, older])
    }
    func testCalibrationHistoryPreservesNilAndNonNilObservedMaintenance() throws {
        let store = TargetStore(database: try AppDatabase.inMemory())
        let held = CalibrationDecision(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000003")!,
            decidedAt: Date(timeIntervalSince1970: 3_000),
            reason: .anomaly,
            observedMaintenanceKcal: nil,
            appliedChangeKcal: 0,
            calculationVersion: 1
        )
        let adjusted = CalibrationDecision(
            id: UUID(uuidString: "00000000-0000-0000-0000-000000000004")!,
            decidedAt: Date(timeIntervalSince1970: 4_000),
            reason: .adjusted,
            observedMaintenanceKcal: 2_450,
            appliedChangeKcal: 50,
            calculationVersion: 1
        )

        try store.save(held)
        try store.save(adjusted)

        XCTAssertEqual(try store.calibrationHistory(), [adjusted, held])
    }

    func testWeeklyReviewRejectsFutureTargetChangedSinceEvidenceCapture() throws {
        let store = TargetStore(database: try AppDatabase.inMemory())
        let captured = DailyTarget(
            localDay: "2026-07-22",
            maintenanceKcal: 2_500,
            restingFloorKcal: 1_500,
            desiredDeficitKcal: 500,
            activeEnergyBaselineKcal: 400,
            activityCreditKcal: 0,
            targetKcal: 2_000,
            weeklyBodyWeightPercent: 0.5,
            safety: .recommended,
            calculationVersion: 1
        )
        try store.save(captured)
        let snapshot = try store.weeklyEvidenceSnapshot(through: "2026-07-21")
        let refreshed = TargetEngine.refreshDailyTarget(
            captured,
            input: TargetEngine.DailyRefreshInput(
                localDay: captured.localDay,
                lossRatePoundsPerWeek: 1,
                weightPounds: 180,
                activeEnergyTodayKcal: 800,
                activeEnergyBaselineKcal: 400
            )
        )
        try store.save(refreshed)
        let decision = CalibrationDecision.fixture(id: UUID(), decidedAt: .now)

        XCTAssertThrowsError(try store.saveWeeklyReview(
            decision: decision,
            regeneratedTargets: [TargetEngine.recalibrate(captured, with: decision)],
            after: "2026-07-21",
            expectedFutureTargets: snapshot.futureTargets
        )) { error in
            XCTAssertEqual(error as? WeeklyReviewStoreError, .staleEvidenceSnapshot)
        }
        XCTAssertEqual(try store.target(on: captured.localDay), refreshed)
        XCTAssertTrue(try store.calibrationHistory().isEmpty)
    }

}

private extension TargetInput {
    static func fixture(
        maintenance: Double = 2_500,
        activeToday: Double = 400,
        activeBaseline: Double = 400,
        lossRate: Double = 1,
        weight: Double = 180,
        restingFloor: Double = 1_500
    ) -> Self {
        Self(
            localDay: "2026-07-21",
            maintenanceKcal: maintenance,
            restingFloorKcal: restingFloor,
            selectedLossPoundsPerWeek: lossRate,
            smoothedWeightPounds: weight,
            activeEnergyTodayKcal: activeToday,
            activeEnergyBaselineKcal: activeBaseline
        )
    }

}

private extension HealthProfile {
    static func fixture(
        birthDate: Date? = nil,
        sex: BiologicalSex = .male,
        height: Double = 1.8,
        weight: Double = 80
    ) -> Self {
        let defaultBirthDate = Date(timeIntervalSince1970: 648_518_400)
        return Self(
            birthDate: birthDate ?? defaultBirthDate,
            biologicalSex: sex,
            heightMeters: height,
            weightKilograms: weight
        )
    }
}

private extension CalibrationDecision {
    static func fixture(id: UUID, decidedAt: Date) -> Self {
        Self(
            id: id,
            decidedAt: decidedAt,
            reason: .adjusted,
            observedMaintenanceKcal: 2_500,
            appliedChangeKcal: 100,
            calculationVersion: 1
        )
    }
}
