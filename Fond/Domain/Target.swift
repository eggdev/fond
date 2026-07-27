import Foundation

struct TargetInput: Equatable, Sendable {
    let localDay: String
    let maintenanceKcal: Double
    let restingFloorKcal: Double
    let selectedLossPoundsPerWeek: Double
    let smoothedWeightPounds: Double
    let activeEnergyTodayKcal: Double
    let activeEnergyBaselineKcal: Double
}

enum TargetSafety: String, Codable, Sendable {
    case recommended
    case aggressive
    case belowRestingFloor
}

struct DailyTarget: Codable, Equatable, Sendable {
    let localDay: String
    let maintenanceKcal: Double
    let restingFloorKcal: Double?
    let desiredDeficitKcal: Double
    let activeEnergyBaselineKcal: Double?
    let activityCreditKcal: Double
    let targetKcal: Double
    let weeklyBodyWeightPercent: Double
    let safety: TargetSafety
    let calculationVersion: Int
    let calibrationDecisionID: UUID?
    let calibratedAt: Date?

    init(
        localDay: String,
        maintenanceKcal: Double,
        restingFloorKcal: Double?,
        desiredDeficitKcal: Double,
        activeEnergyBaselineKcal: Double?,
        activityCreditKcal: Double,
        targetKcal: Double,
        weeklyBodyWeightPercent: Double,
        safety: TargetSafety,
        calculationVersion: Int,
        calibrationDecisionID: UUID? = nil,
        calibratedAt: Date? = nil
    ) {
        self.localDay = localDay
        self.maintenanceKcal = maintenanceKcal
        self.restingFloorKcal = restingFloorKcal
        self.desiredDeficitKcal = desiredDeficitKcal
        self.activeEnergyBaselineKcal = activeEnergyBaselineKcal
        self.activityCreditKcal = activityCreditKcal
        self.targetKcal = targetKcal
        self.weeklyBodyWeightPercent = weeklyBodyWeightPercent
        self.safety = safety
        self.calculationVersion = calculationVersion
        self.calibrationDecisionID = calibrationDecisionID
        self.calibratedAt = calibratedAt
    }
}

struct WeightPoint: Equatable, Sendable {
    let dayIndex: Int
    let pounds: Double
}

struct WeightTrendResult: Equatable, Sendable {
    let weeklyChangePounds: Double
    let medianWeightPounds: Double
    let medianAbsoluteResidualPounds: Double
    let eligible: Bool
}

enum CalibrationReason: String, Codable, Sendable {
    case adjusted
    case insufficientCompleteDays
    case insufficientWeights
    case ineligibleTrend
    case anomaly
    case belowThreshold
}

struct CalibrationInput: Equatable, Sendable {
    let averageConfirmedIntakeKcal: Double
    let completeDayCount: Int
    let currentMaintenanceKcal: Double
    let trend: WeightTrendResult
    let hasImportAnomaly: Bool
}

struct CalibrationDecision: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    let decidedAt: Date
    let reason: CalibrationReason
    let observedMaintenanceKcal: Double?
    let appliedChangeKcal: Double
    let calculationVersion: Int
    let evidenceSnapshotID: UUID?
    let evidenceThroughLocalDay: String?

    init(
        id: UUID,
        decidedAt: Date,
        reason: CalibrationReason,
        observedMaintenanceKcal: Double?,
        appliedChangeKcal: Double,
        calculationVersion: Int,
        evidenceSnapshotID: UUID? = nil,
        evidenceThroughLocalDay: String? = nil
    ) {
        self.id = id
        self.decidedAt = decidedAt
        self.reason = reason
        self.observedMaintenanceKcal = observedMaintenanceKcal
        self.appliedChangeKcal = appliedChangeKcal
        self.calculationVersion = calculationVersion
        self.evidenceSnapshotID = evidenceSnapshotID
        self.evidenceThroughLocalDay = evidenceThroughLocalDay
    }
}
