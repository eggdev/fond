import Foundation

enum HealthSource {
    static let appleHealthBundleIdentifier = "com.apple.Health"
    static let preferredBundles: [HealthMetric: String] = [
        .activeEnergy: appleHealthBundleIdentifier,
        .basalEnergy: appleHealthBundleIdentifier,
        .sleep: "com.ouraring.oura"
    ]

    static func normalizedBundleIdentifier(_ identifier: String) -> String {
        identifier.lowercased()
    }
}

enum HealthMetric: String, CaseIterable, Codable, Hashable, Sendable {
    case bodyMass
    case bodyFatPercentage
    case bodyMassIndex
    case leanBodyMass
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
        case .bodyMassIndex:
            "count"
        case .leanBodyMass:
            "kg"
        case .height:
            "m"
        case .basalEnergy, .activeEnergy:
            "kcal"
        case .workout, .sleep:
            "s"
        }
    }
}

enum HealthEvidenceKind: String, Codable, Equatable, Sendable {
    case imported
    case derived
}

struct HealthObservation: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    let metric: HealthMetric
    let startAt: Date
    let endAt: Date
    let value: Double
    let canonicalUnit: String
    let sourceBundle: String
    let sourceDevice: String
    let localDay: String
    let evidenceKind: HealthEvidenceKind

    init(
        id: UUID,
        metric: HealthMetric,
        startAt: Date,
        endAt: Date,
        value: Double,
        canonicalUnit: String,
        sourceBundle: String,
        sourceDevice: String? = nil,
        localDay: String,
        evidenceKind: HealthEvidenceKind = .imported
    ) {
        self.id = id
        self.metric = metric
        self.startAt = startAt
        self.endAt = endAt
        self.value = value
        self.canonicalUnit = canonicalUnit
        self.sourceBundle = sourceBundle
        self.sourceDevice = sourceDevice ?? "bundle:\(HealthSource.normalizedBundleIdentifier(sourceBundle))"
        self.localDay = localDay
        self.evidenceKind = evidenceKind
    }
}
