import XCTest
@testable import Fond

final class CalibrationEngineTests: XCTestCase {
    func testFourteenCompleteDaysAreEnoughEvidence() throws {
        let decision = CalibrationEngine.decide(.fixture(averageIntake: 2_050, completeDays: 14))

        XCTAssertEqual(decision.reason, .adjusted)
        XCTAssertEqual(try XCTUnwrap(decision.observedMaintenanceKcal), 2_050, accuracy: 0.001)
        XCTAssertEqual(decision.appliedChangeKcal, 50, accuracy: 0.001)
    }

    func testIncompleteDaysAreExcludedByRequiringFourteenExplicitlyCompleteDays() {
        let decision = CalibrationEngine.decide(.fixture(averageIntake: 4_000, completeDays: 13))

        XCTAssertEqual(decision.reason, .insufficientCompleteDays)
        XCTAssertNil(decision.observedMaintenanceKcal)
        XCTAssertEqual(decision.appliedChangeKcal, 0)
    }

    func testInsufficientWeightsHoldCalibration() {
        let insufficientTrend = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 14, pounds: 198)
        ])
        let decision = CalibrationEngine.decide(.fixture(trend: insufficientTrend))

        XCTAssertEqual(decision.reason, .insufficientWeights)
        XCTAssertNil(decision.observedMaintenanceKcal)
        XCTAssertEqual(decision.appliedChangeKcal, 0)
    }

    func testIneligibleTrendHoldsCalibration() {
        let ineligibleTrend = WeightTrendResult(
            weeklyChangePounds: 0,
            medianWeightPounds: 200,
            medianAbsoluteResidualPounds: 3.001,
            eligible: false
        )
        let decision = CalibrationEngine.decide(.fixture(trend: ineligibleTrend))

        XCTAssertEqual(decision.reason, .ineligibleTrend)
        XCTAssertNil(decision.observedMaintenanceKcal)
        XCTAssertEqual(decision.appliedChangeKcal, 0)
    }

    func testImportAnomalyHoldsCalibration() {
        let decision = CalibrationEngine.decide(.fixture(hasImportAnomaly: true))

        XCTAssertEqual(decision.reason, .anomaly)
        XCTAssertNil(decision.observedMaintenanceKcal)
        XCTAssertEqual(decision.appliedChangeKcal, 0)
    }

    func testNegativeWeeklyChangeIncreasesObservedMaintenance() throws {
        let decision = CalibrationEngine.decide(.fixture(
            averageIntake: 2_000,
            currentMaintenance: 2_500,
            trend: .eligible(weeklyChange: -1)
        ))

        XCTAssertEqual(try XCTUnwrap(decision.observedMaintenanceKcal), 2_500, accuracy: 0.001)
        XCTAssertEqual(decision.reason, .belowThreshold)
        XCTAssertEqual(decision.appliedChangeKcal, 0)
    }

    func testPositiveAdjustmentIsCappedAtOneHundred() throws {
        let decision = CalibrationEngine.decide(.fixture(
            averageIntake: 2_000,
            currentMaintenance: 2_000,
            trend: .eligible(weeklyChange: -1)
        ))

        XCTAssertEqual(try XCTUnwrap(decision.observedMaintenanceKcal), 2_500, accuracy: 0.001)
        XCTAssertEqual(decision.reason, .adjusted)
        XCTAssertEqual(decision.appliedChangeKcal, 100, accuracy: 0.001)
    }

    func testNegativeAdjustmentIsCappedAtOneHundred() throws {
        let decision = CalibrationEngine.decide(.fixture(
            averageIntake: 2_000,
            currentMaintenance: 2_000,
            trend: .eligible(weeklyChange: 1)
        ))

        XCTAssertEqual(try XCTUnwrap(decision.observedMaintenanceKcal), 1_500, accuracy: 0.001)
        XCTAssertEqual(decision.reason, .adjusted)
        XCTAssertEqual(decision.appliedChangeKcal, -100, accuracy: 0.001)
    }

    func testChangeBelowFiftyIsHeld() throws {
        let decision = CalibrationEngine.decide(.fixture(
            averageIntake: 2_049.999,
            currentMaintenance: 2_000
        ))

        XCTAssertEqual(try XCTUnwrap(decision.observedMaintenanceKcal), 2_049.999, accuracy: 0.001)
        XCTAssertEqual(decision.reason, .belowThreshold)
        XCTAssertEqual(decision.appliedChangeKcal, 0)
    }

    func testChangeAtExactlyFiftyIsApplied() {
        let decision = CalibrationEngine.decide(.fixture(
            averageIntake: 2_050,
            currentMaintenance: 2_000
        ))

        XCTAssertEqual(decision.reason, .adjusted)
        XCTAssertEqual(decision.appliedChangeKcal, 50, accuracy: 0.001)
        XCTAssertEqual(decision.calculationVersion, 1)
    }

    func testNonFiniteAverageIntakeHoldsAsAnomaly() {
        for averageIntake in [Double.nan, .infinity, -.infinity] {
            let decision = CalibrationEngine.decide(.fixture(averageIntake: averageIntake))

            XCTAssertEqual(decision.reason, .anomaly)
            XCTAssertNil(decision.observedMaintenanceKcal)
            XCTAssertEqual(decision.appliedChangeKcal, 0)
        }
    }

    func testNonFiniteCurrentMaintenanceHoldsAsAnomaly() {
        for currentMaintenance in [Double.nan, .infinity, -.infinity] {
            let decision = CalibrationEngine.decide(.fixture(
                currentMaintenance: currentMaintenance
            ))

            XCTAssertEqual(decision.reason, .anomaly)
            XCTAssertNil(decision.observedMaintenanceKcal)
            XCTAssertEqual(decision.appliedChangeKcal, 0)
        }
    }

    func testEvidenceFailurePrecedenceIsDaysThenWeightsThenTrendThenAnomaly() {
        let invalidTrend = WeightTrend.fit([])
        XCTAssertEqual(
            CalibrationEngine.decide(.fixture(
                completeDays: 13,
                trend: invalidTrend,
                hasImportAnomaly: true
            )).reason,
            .insufficientCompleteDays
        )
        XCTAssertEqual(
            CalibrationEngine.decide(.fixture(
                trend: invalidTrend,
                hasImportAnomaly: true
            )).reason,
            .insufficientWeights
        )
        XCTAssertEqual(
            CalibrationEngine.decide(.fixture(
                trend: .ineligible,
                hasImportAnomaly: true
            )).reason,
            .ineligibleTrend
        )
    }
}

private extension CalibrationInput {
    static func fixture(
        averageIntake: Double = 2_000,
        completeDays: Int = 14,
        currentMaintenance: Double = 2_000,
        trend: WeightTrendResult = .eligible(weeklyChange: 0),
        hasImportAnomaly: Bool = false
    ) -> Self {
        Self(
            averageConfirmedIntakeKcal: averageIntake,
            completeDayCount: completeDays,
            currentMaintenanceKcal: currentMaintenance,
            trend: trend,
            hasImportAnomaly: hasImportAnomaly
        )
    }
}

private extension WeightTrendResult {
    static func eligible(weeklyChange: Double) -> Self {
        Self(
            weeklyChangePounds: weeklyChange,
            medianWeightPounds: 200,
            medianAbsoluteResidualPounds: 0,
            eligible: true
        )
    }

    static var ineligible: Self {
        Self(
            weeklyChangePounds: 0,
            medianWeightPounds: 200,
            medianAbsoluteResidualPounds: 3.001,
            eligible: false
        )
    }
}
