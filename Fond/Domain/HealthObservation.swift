import CryptoKit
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
    /// Energy burned during a recorded workout, carried alongside the workout's
    /// duration rather than folded into it. `HealthObservation` holds one scalar,
    /// so a session's duration and its energy are two observations sharing a
    /// start and end timestamp.
    case workoutEnergy
    case sleep
    case stepCount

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
        case .basalEnergy, .activeEnergy, .workoutEnergy:
            "kcal"
        case .workout, .sleep:
            "s"
        case .stepCount:
            "count"
        }
    }

    /// Metrics fetched by their own HealthKit query.
    ///
    /// `workoutEnergy` is absent: it is produced while converting workout samples,
    /// not queried independently. Giving it its own anchored query over active
    /// energy would double-count every workout against `activeEnergy`.
    static var independentlySynced: [HealthMetric] {
        allCases.filter { $0 != .workoutEnergy }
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
    /// Optional qualifier for metrics whose value alone does not identify them.
    /// Recorded workouts use it to carry their activity type, so Today's workout
    /// card can name the session. Every other metric leaves it nil, and every
    /// observation written before this column existed reads back nil.
    let subtype: String?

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
        evidenceKind: HealthEvidenceKind = .imported,
        subtype: String? = nil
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
        self.subtype = subtype
    }
}

extension HealthObservation {
    /// A stable identifier for an observation derived from another sample.
    ///
    /// A workout yields two observations — duration and energy — but they share
    /// one HealthKit UUID, and that UUID is the primary key. Hashing the source
    /// UUID together with the metric gives the second row an identifier that is
    /// deterministic across re-syncs, so an anchored update replaces the previous
    /// row instead of accumulating duplicates.
    static func derivedIdentifier(from source: UUID, metric: HealthMetric) -> UUID {
        var digest = SHA256()
        digest.update(data: Data(metric.rawValue.utf8))
        digest.update(data: withUnsafeBytes(of: source.uuid) { Data($0) })
        let bytes = Array(digest.finalize().prefix(16))
        return UUID(uuid: (
            bytes[0], bytes[1], bytes[2], bytes[3],
            bytes[4], bytes[5], bytes[6], bytes[7],
            bytes[8], bytes[9], bytes[10], bytes[11],
            bytes[12], bytes[13], bytes[14], bytes[15]
        ))
    }
}
