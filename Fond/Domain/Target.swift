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
    let desiredDeficitKcal: Double
    let activityCreditKcal: Double
    let targetKcal: Double
    let weeklyBodyWeightPercent: Double
    let safety: TargetSafety
    let calculationVersion: Int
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
}
