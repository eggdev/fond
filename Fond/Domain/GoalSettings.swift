import Foundation

enum DisplayUnits: String, Codable, Sendable {
    case imperial
    case metric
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
    var displayUnits: DisplayUnits
    var lossRatePoundsPerWeek: Double
    var fallbackProfile: HealthProfile?
    var hasAcknowledgedAggressiveRate: Bool
}
