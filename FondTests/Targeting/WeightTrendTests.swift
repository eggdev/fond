import XCTest
@testable import Fond

final class WeightTrendTests: XCTestCase {
    func testFitsTheilSenWeeklyChange() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 7, pounds: 198),
            WeightPoint(dayIndex: 14, pounds: 196)
        ])

        XCTAssertEqual(result.weeklyChangePounds, -2, accuracy: 0.001)
        XCTAssertEqual(result.medianWeightPounds, 198, accuracy: 0.001)
        XCTAssertEqual(result.medianAbsoluteResidualPounds, 0, accuracy: 0.001)
        XCTAssertTrue(result.eligible)
    }

    func testDuplicateDaysAreReducedToDailyMediansBeforeFit() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 300),
            WeightPoint(dayIndex: 0, pounds: 100),
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 7, pounds: 198),
            WeightPoint(dayIndex: 14, pounds: 196)
        ])

        XCTAssertEqual(result.weeklyChangePounds, -2, accuracy: 0.001)
        XCTAssertEqual(result.medianWeightPounds, 198, accuracy: 0.001)
        XCTAssertTrue(result.eligible)
    }

    func testUnsortedPointsProduceSameResult() {
        let ordered = [
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 7, pounds: 198),
            WeightPoint(dayIndex: 14, pounds: 196)
        ]

        XCTAssertEqual(WeightTrend.fit(ordered), WeightTrend.fit(Array(ordered.reversed())))
    }

    func testRequiresAtLeastThreeDailyWeights() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 14, pounds: 196)
        ])

        XCTAssertFalse(result.eligible)
        XCTAssertFalse(result.weeklyChangePounds.isFinite)
    }

    func testRequiresFourteenDaySpan() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 6, pounds: 199),
            WeightPoint(dayIndex: 13, pounds: 198)
        ])

        XCTAssertFalse(result.eligible)
    }

    func testAllowsSevenDayAdjacentGap() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 7, pounds: 199),
            WeightPoint(dayIndex: 14, pounds: 198)
        ])

        XCTAssertTrue(result.eligible)
    }

    func testRejectsEightDayAdjacentGap() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 200),
            WeightPoint(dayIndex: 8, pounds: 199),
            WeightPoint(dayIndex: 16, pounds: 198)
        ])

        XCTAssertFalse(result.eligible)
    }

    func testResidualAtOnePointFivePercentOfMedianWeightIsEligible() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 197),
            WeightPoint(dayIndex: 7, pounds: 203),
            WeightPoint(dayIndex: 14, pounds: 203),
            WeightPoint(dayIndex: 21, pounds: 197)
        ])

        XCTAssertEqual(result.medianWeightPounds, 200, accuracy: 0.001)
        XCTAssertEqual(result.medianAbsoluteResidualPounds, 3, accuracy: 0.001)
        XCTAssertTrue(result.eligible)
    }

    func testResidualAboveOnePointFivePercentOfMedianWeightIsIneligible() {
        let result = WeightTrend.fit([
            WeightPoint(dayIndex: 0, pounds: 196.999),
            WeightPoint(dayIndex: 7, pounds: 203.001),
            WeightPoint(dayIndex: 14, pounds: 203.001),
            WeightPoint(dayIndex: 21, pounds: 196.999)
        ])

        XCTAssertEqual(result.medianWeightPounds, 200, accuracy: 0.001)
        XCTAssertGreaterThan(result.medianAbsoluteResidualPounds, 3)
        XCTAssertFalse(result.eligible)
    }

    func testEmptyInputProducesIneligibleInsufficientEvidenceResult() {
        let result = WeightTrend.fit([])

        XCTAssertFalse(result.eligible)
        XCTAssertFalse(result.weeklyChangePounds.isFinite)
        XCTAssertFalse(result.medianWeightPounds.isFinite)
        XCTAssertFalse(result.medianAbsoluteResidualPounds.isFinite)
    }
}
