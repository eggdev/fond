enum TargetEngine {
    static let calculationVersion = 1

    static func calculate(_ input: TargetInput) -> DailyTarget {
        precondition(
            isValidForCalculation(input),
            "Target calculation requires finite, semantically valid numeric inputs"
        )

        let deficit = input.selectedLossPoundsPerWeek * 3_500 / 7
        let excessActivity = max(0, input.activeEnergyTodayKcal - input.activeEnergyBaselineKcal)
        let activityCredit = min(300, excessActivity * 0.5)
        let target = input.maintenanceKcal - deficit + activityCredit
        let weeklyBodyWeightPercent = input.selectedLossPoundsPerWeek / input.smoothedWeightPounds * 100
        let safety: TargetSafety
        if target < input.restingFloorKcal {
            safety = .belowRestingFloor
        } else if weeklyBodyWeightPercent > 1 {
            safety = .aggressive
        } else {
            safety = .recommended
        }

        return DailyTarget(
            localDay: input.localDay,
            maintenanceKcal: input.maintenanceKcal,
            restingFloorKcal: input.restingFloorKcal,
            desiredDeficitKcal: deficit,
            activeEnergyBaselineKcal: input.activeEnergyBaselineKcal,
            activityCreditKcal: activityCredit,
            targetKcal: target,
            weeklyBodyWeightPercent: weeklyBodyWeightPercent,
            safety: safety,
            calculationVersion: calculationVersion,
            calibrationDecisionID: nil,
            calibratedAt: nil
        )
    }

    static func recalibrate(
        _ target: DailyTarget,
        with decision: CalibrationDecision
    ) -> DailyTarget {
        precondition(decision.appliedChangeKcal.isFinite)
        let maintenance = target.maintenanceKcal + decision.appliedChangeKcal
        let recalibratedTarget = target.targetKcal + decision.appliedChangeKcal
        let safety: TargetSafety
        if let restingFloorKcal = target.restingFloorKcal,
           recalibratedTarget < restingFloorKcal {
            safety = .belowRestingFloor
        } else if target.weeklyBodyWeightPercent > 1 {
            safety = .aggressive
        } else if target.restingFloorKcal == nil {
            safety = target.safety
        } else {
            safety = .recommended
        }
        return DailyTarget(
            localDay: target.localDay,
            maintenanceKcal: maintenance,
            restingFloorKcal: target.restingFloorKcal,
            desiredDeficitKcal: target.desiredDeficitKcal,
            activeEnergyBaselineKcal: target.activeEnergyBaselineKcal,
            activityCreditKcal: target.activityCreditKcal,
            targetKcal: recalibratedTarget,
            weeklyBodyWeightPercent: target.weeklyBodyWeightPercent,
            safety: safety,
            calculationVersion: target.calculationVersion + 1,
            calibrationDecisionID: decision.id,
            calibratedAt: decision.decidedAt
        )
    }

    static func isValidForCalculation(_ input: TargetInput) -> Bool {
        input.maintenanceKcal.isFinite
            && input.maintenanceKcal > 0
            && input.restingFloorKcal.isFinite
            && input.restingFloorKcal > 0
            && input.selectedLossPoundsPerWeek.isFinite
            && (0.25...2.0).contains(input.selectedLossPoundsPerWeek)
            && input.smoothedWeightPounds.isFinite
            && input.smoothedWeightPounds > 0
            && input.activeEnergyTodayKcal.isFinite
            && input.activeEnergyTodayKcal >= 0
            && input.activeEnergyBaselineKcal.isFinite
            && input.activeEnergyBaselineKcal >= 0
    }
}
