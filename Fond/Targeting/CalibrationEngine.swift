import Foundation

enum CalibrationEngine {
    static let calculationVersion = 1

    static func decide(
        _ input: CalibrationInput,
        id: UUID = UUID(),
        decidedAt: Date = Date()
    ) -> CalibrationDecision {
        guard input.completeDayCount >= 14 else {
            return hold(reason: .insufficientCompleteDays, id: id, decidedAt: decidedAt)
        }
        guard
            input.trend.weeklyChangePounds.isFinite,
            input.trend.medianWeightPounds.isFinite,
            input.trend.medianAbsoluteResidualPounds.isFinite
        else {
            return hold(reason: .insufficientWeights, id: id, decidedAt: decidedAt)
        }
        guard input.trend.eligible else {
            return hold(reason: .ineligibleTrend, id: id, decidedAt: decidedAt)
        }
        guard
            !input.hasImportAnomaly,
            input.averageConfirmedIntakeKcal.isFinite,
            input.currentMaintenanceKcal.isFinite
        else {
            return hold(reason: .anomaly, id: id, decidedAt: decidedAt)
        }

        let observedMaintenance = input.averageConfirmedIntakeKcal
            - input.trend.weeklyChangePounds * 3_500 / 7
        let rawChange = observedMaintenance - input.currentMaintenanceKcal
        let appliedChange = abs(rawChange) < 50
            ? 0
            : min(100, max(-100, rawChange))

        return CalibrationDecision(
            id: id,
            decidedAt: decidedAt,
            reason: appliedChange == 0 ? .belowThreshold : .adjusted,
            observedMaintenanceKcal: observedMaintenance,
            appliedChangeKcal: appliedChange,
            calculationVersion: calculationVersion
        )
    }

    private static func hold(
        reason: CalibrationReason,
        id: UUID,
        decidedAt: Date
    ) -> CalibrationDecision {
        CalibrationDecision(
            id: id,
            decidedAt: decidedAt,
            reason: reason,
            observedMaintenanceKcal: nil,
            appliedChangeKcal: 0,
            calculationVersion: calculationVersion
        )
    }
}
