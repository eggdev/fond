import Foundation

enum OnboardingStep: String, Codable, Sendable {
    case privacy
    case healthAccess
    case healthImport
    case unitsAndProfile
    case targetWeight
    case goalPace
    case safetyAcknowledgment
    case complete
}

enum HealthAvailability: Codable, Equatable, Sendable {
    case unknown
    case importing
    case available
    case partial(missing: Set<HealthMetric>)
    case unavailable
}

enum OnboardingError: Error, Equatable, Sendable {
    case invalidTransition
    case invalidProfile
    case invalidTargetWeightRange
    case missingProfile
    case targetUnavailable
    case aggressiveRateNotAcknowledged
    case belowRestingFloor
}

struct HealthBaselineSnapshot: Codable, Equatable, Sendable {
    let activeEnergyKilocalories: Double
    let basalEnergyKilocalories: Double
    let maintenanceEnergyKilocalories: Double

    init(
        activeEnergyKilocalories: Double,
        basalEnergyKilocalories: Double,
        maintenanceEnergyKilocalories: Double
    ) {
        self.activeEnergyKilocalories = activeEnergyKilocalories
        self.basalEnergyKilocalories = basalEnergyKilocalories
        self.maintenanceEnergyKilocalories = maintenanceEnergyKilocalories
    }

    init(_ baseline: HealthBaseline) {
        self.init(
            activeEnergyKilocalories: baseline.activeEnergyKilocalories,
            basalEnergyKilocalories: baseline.basalEnergyKilocalories,
            maintenanceEnergyKilocalories: baseline.maintenanceEnergyKilocalories
        )
    }
}

struct OnboardingPersistedState: Codable, Equatable, Sendable {
    var step: OnboardingStep = .privacy
    var healthAvailability: HealthAvailability = .unknown
    var importedProfile: HealthProfile?
    var confirmedProfile: HealthProfile?
    var healthBaseline: HealthBaselineSnapshot?
    var displayUnits: DisplayUnits = .imperial
    var selectedLossRate: Double = 1
    var hasAcknowledgedAggressiveRate = false
    var targetWeightRange: TargetWeightRange?
    var selectedTarget: DailyTarget?
}
