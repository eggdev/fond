enum TargetEngine {
    static let calculationVersion = 1
    struct DailyRefreshInput: Equatable, Sendable {
        let localDay: String
        let lossRatePoundsPerWeek: Double?
        let weightPounds: Double?
        let activeEnergyTodayKcal: Double?
        let activeEnergyBaselineKcal: Double?
    }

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

    static func refreshDailyTarget(
        _ base: DailyTarget,
        input: DailyRefreshInput
    ) -> DailyTarget {
        let validLossRate = input.lossRatePoundsPerWeek.flatMap {
            $0.isFinite && (0.25...2).contains($0) ? $0 : nil
        }
        let validWeight = input.weightPounds.flatMap { $0.isFinite && $0 > 0 ? $0 : nil }
        let goalUpdate = validLossRate.flatMap { lossRate in
            validWeight.map { weight in
                (
                    desiredDeficit: lossRate * 3_500 / 7,
                    weeklyBodyWeightPercent: lossRate / weight * 100
                )
            }
        }
        let desiredDeficit = goalUpdate?.desiredDeficit ?? base.desiredDeficitKcal
        let weeklyBodyWeightPercent = goalUpdate?.weeklyBodyWeightPercent
            ?? base.weeklyBodyWeightPercent
        let baseline = input.activeEnergyBaselineKcal.flatMap {
            $0.isFinite && $0 >= 0 ? $0 : nil
        } ?? base.activeEnergyBaselineKcal
        let activeToday = input.activeEnergyTodayKcal.flatMap {
            $0.isFinite && $0 >= 0 ? $0 : nil
        }
        let activityCredit: Double = if let baseline, let activeToday {
            min(300, max(0, activeToday - baseline) * 0.5)
        } else {
            0
        }
        let targetKcal = base.maintenanceKcal - desiredDeficit + activityCredit
        let safety = refreshedSafety(
            targetKcal: targetKcal,
            weeklyBodyWeightPercent: weeklyBodyWeightPercent,
            restingFloorKcal: base.restingFloorKcal
        )
        return DailyTarget(
            localDay: input.localDay,
            maintenanceKcal: base.maintenanceKcal,
            restingFloorKcal: base.restingFloorKcal,
            desiredDeficitKcal: desiredDeficit,
            activeEnergyBaselineKcal: baseline,
            activityCreditKcal: activityCredit,
            targetKcal: targetKcal,
            weeklyBodyWeightPercent: weeklyBodyWeightPercent,
            safety: safety,
            calculationVersion: base.calculationVersion,
            calibrationDecisionID: base.calibrationDecisionID,
            calibratedAt: base.calibratedAt
        )
    }

    private static func refreshedSafety(
        targetKcal: Double,
        weeklyBodyWeightPercent: Double,
        restingFloorKcal: Double?
    ) -> TargetSafety {
        if let restingFloorKcal, targetKcal < restingFloorKcal {
            return .belowRestingFloor
        }
        if weeklyBodyWeightPercent > 1 {
            return .aggressive
        }
        return .recommended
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
