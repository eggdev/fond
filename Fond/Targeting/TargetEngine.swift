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
            desiredDeficitKcal: deficit,
            activityCreditKcal: activityCredit,
            targetKcal: target,
            weeklyBodyWeightPercent: weeklyBodyWeightPercent,
            safety: safety,
            calculationVersion: calculationVersion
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
