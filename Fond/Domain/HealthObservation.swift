import Foundation

enum HealthMetric: String, CaseIterable, Codable, Hashable, Sendable {
    case bodyMass
    case bodyFatPercentage
    case height
    case basalEnergy
    case activeEnergy
    case workout
    case sleep

    var canonicalUnit: String {
        switch self {
        case .bodyMass:
            "kg"
        case .bodyFatPercentage:
            "ratio"
        case .height:
            "m"
        case .basalEnergy, .activeEnergy:
            "kcal"
        case .workout, .sleep:
            "s"
        }
    }
}

struct HealthObservation: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    let metric: HealthMetric
    let startAt: Date
    let endAt: Date
    let value: Double
    let canonicalUnit: String
    let sourceBundle: String
    let localDay: String
}
