import Foundation

enum DisplayUnits: String, Codable, Sendable {
    case imperial
    case metric
}

enum ImageRetentionPolicy: String, Codable, CaseIterable, Sendable {
    static let settingsKey = "privacy.imageRetentionPolicy"

    case retain
    case deleteAfterConfirmation

    var title: String {
        switch self {
        case .retain: "Keep meal photos"
        case .deleteAfterConfirmation: "Delete after confirmation"
        }
    }
}

enum BiologicalSex: String, Codable, Sendable {
    case female
    case male
    case notSet
}

struct HealthProfile: Codable, Equatable, Sendable {
    var birthDate: Date
    var biologicalSex: BiologicalSex
    var heightMeters: Double
    var weightKilograms: Double
}

struct GoalSettings: Codable, Equatable, Sendable {
    static let settingsKey = "goals"

    var displayUnits: DisplayUnits
    var lossRatePoundsPerWeek: Double
    var fallbackProfile: HealthProfile?
    var hasAcknowledgedAggressiveRate: Bool
    var targetWeightRange: TargetWeightRange? = nil
    var manualProteinTargetRange: ProteinTargetRange? = nil

    var proteinTarget: ProteinTarget? {
        if let manualProteinTargetRange {
            return ProteinTarget(range: manualProteinTargetRange, source: .manual)
        }
        return targetWeightRange.map {
            ProteinTarget(range: ProteinTargetRange(targetWeightRange: $0), source: .targetWeight)
        }
    }
}
