import Foundation
import Observation

protocol OnboardingHealthSyncing: Sendable {
    func initialImport(now: Date) async throws -> HealthSyncSnapshot
}

extension HealthSyncService: OnboardingHealthSyncing {}

@MainActor
@Observable
final class OnboardingViewModel {
    static let stateKey = "onboarding.state"
    static let lossRates = [0.25, 0.5, 1, 1.5, 2.0]

    private let settingsStore: SettingsStore
    private let healthSync: any OnboardingHealthSyncing
    private let targetStore: TargetStore
    private let now: @Sendable () -> Date
    private let calendar: Calendar
    private var state: OnboardingPersistedState

    private(set) var step: OnboardingStep
    private(set) var healthAvailability: HealthAvailability
    private(set) var selectedTarget: DailyTarget?
    private(set) var errorMessage: String?
    var displayUnits: DisplayUnits
    var selectedLossRate: Double
    var hasAcknowledgedAggressiveRate: Bool
    private(set) var targetWeightRange: TargetWeightRange?

    init(
        settingsStore: SettingsStore,
        healthSync: any OnboardingHealthSyncing,
        targetStore: TargetStore,
        now: @escaping @Sendable () -> Date = Date.init,
        calendar: Calendar = .current
    ) throws {
        self.settingsStore = settingsStore
        self.healthSync = healthSync
        self.targetStore = targetStore
        self.now = now
        self.calendar = calendar
        let restored = try settingsStore.value(
            for: Self.stateKey,
            as: OnboardingPersistedState.self
        ) ?? OnboardingPersistedState()
        state = restored
        step = restored.step
        healthAvailability = restored.healthAvailability
        selectedTarget = restored.selectedTarget
        displayUnits = restored.displayUnits
        selectedLossRate = restored.selectedLossRate
        hasAcknowledgedAggressiveRate = restored.hasAcknowledgedAggressiveRate
        targetWeightRange = restored.targetWeightRange
    }

    var profile: HealthProfile? {
        state.confirmedProfile ?? state.importedProfile
    }

    var requiresFallbackProfile: Bool {
        guard let imported = state.importedProfile else { return true }
        return !Self.isValidProfile(imported, asOf: now())
    }

    var isSelectedPaceRecommended: Bool {
        previewTarget(for: selectedLossRate)?.safety == .recommended
    }

    var paceSafetyLabel: String {
        guard let safety = previewTarget(for: selectedLossRate)?.safety else {
            return "Needs a few more details"
        }
        switch safety {
        case .recommended:
            return "A steady pace"
        case .aggressive:
            return "An aggressive pace"
        case .belowRestingFloor:
            return "Below your resting needs"
        }
    }

    var slowerLossRate: Double? {
        guard previewTarget(for: selectedLossRate)?.safety == .belowRestingFloor else {
            return nil
        }
        return Self.lossRates
            .filter { $0 < selectedLossRate }
            .reversed()
            .first { previewTarget(for: $0)?.safety != .belowRestingFloor }
            ?? Self.lossRates.first(where: { $0 < selectedLossRate })
    }

    func continueFromPrivacy() async {
        guard step == .privacy else { return }
        do {
            try move(to: .healthAccess)
        } catch {
            errorMessage = "Fond couldn’t save your place. Try again."
        }
    }

    func requestHealthAccess() async {
        guard step == .healthAccess else { return }
        healthAvailability = .importing
        errorMessage = nil
        do {
            let snapshot = try await healthSync.initialImport(now: now())
            apply(snapshot)
        } catch {
            state.importedProfile = nil
            state.healthBaseline = nil
            healthAvailability = .unavailable
        }
        state.healthAvailability = healthAvailability
        do {
            try move(to: .healthImport)
        } catch {
            errorMessage = "Fond imported what it could, but couldn’t save your place. Try again."
        }
    }

    func continueFromHealthImport() throws {
        guard step == .healthImport else { throw OnboardingError.invalidTransition }
        try move(to: .unitsAndProfile)
    }

    func saveFallbackProfile(_ profile: HealthProfile) async throws {
        guard step == .unitsAndProfile else { throw OnboardingError.invalidTransition }
        guard Self.isValidProfile(profile, asOf: now()) else {
            throw OnboardingError.invalidProfile
        }
        state.confirmedProfile = profile
        state.displayUnits = displayUnits
        try settingsStore.set(
            GoalSettings(
                displayUnits: displayUnits,
                lossRatePoundsPerWeek: selectedLossRate,
                fallbackProfile: requiresFallbackProfile ? profile : nil,
                hasAcknowledgedAggressiveRate: false
            ),
            for: GoalSettings.settingsKey
        )
        try move(to: .targetWeight)
    }

    var suggestedTargetWeightRange: TargetWeightRange? {
        guard let profile else { return nil }
        let preferredPounds = min(
            profile.weightKilograms * TargetWeightRange.poundsPerKilogram,
            170
        )
        return try? TargetWeightRange(
            minimumPounds: max(1, preferredPounds - 5),
            preferredPounds: preferredPounds,
            maximumPounds: preferredPounds + 5
        )
    }

    func saveTargetWeightRange(
        minimum: Double,
        preferred: Double,
        maximum: Double
    ) throws {
        guard step == .targetWeight else { throw OnboardingError.invalidTransition }
        do {
            let range: TargetWeightRange
            switch displayUnits {
            case .imperial:
                range = try TargetWeightRange(
                    minimumPounds: minimum,
                    preferredPounds: preferred,
                    maximumPounds: maximum
                )
            case .metric:
                range = try TargetWeightRange(
                    minimumKilograms: minimum,
                    preferredKilograms: preferred,
                    maximumKilograms: maximum
                )
            }
            try saveTargetWeightRange(range)
        } catch is NutritionValidationError {
            throw OnboardingError.invalidTargetWeightRange
        }
    }

    func saveTargetWeightRange(_ range: TargetWeightRange) throws {
        guard step == .targetWeight else { throw OnboardingError.invalidTransition }
        targetWeightRange = range
        state.targetWeightRange = range
        try move(to: .goalPace)
    }

    func saveGoal() async throws {
        guard step == .goalPace else { throw OnboardingError.invalidTransition }
        guard let target = previewTarget(for: selectedLossRate) else {
            throw OnboardingError.targetUnavailable
        }
        selectedTarget = target
        state.selectedTarget = target
        state.selectedLossRate = selectedLossRate
        state.hasAcknowledgedAggressiveRate = false
        hasAcknowledgedAggressiveRate = false
        try move(to: .safetyAcknowledgment)
    }

    func chooseSlowerPace() {
        guard let slowerLossRate else { return }
        selectedLossRate = slowerLossRate
        selectedTarget = nil
        state.selectedTarget = nil
        state.selectedLossRate = slowerLossRate
        do {
            try move(to: .goalPace)
        } catch {
            errorMessage = "Fond couldn’t save the slower pace. Try again."
        }
    }

    func startAtMaintenanceAndComplete() async throws {
        guard step == .safetyAcknowledgment else {
            throw OnboardingError.invalidTransition
        }
        guard
            let target = selectedTarget,
            target.safety == .belowRestingFloor,
            slowerLossRate == nil
        else {
            throw OnboardingError.invalidTransition
        }

        let maintenanceTarget = DailyTarget(
            localDay: target.localDay,
            maintenanceKcal: target.maintenanceKcal,
            restingFloorKcal: target.restingFloorKcal,
            desiredDeficitKcal: 0,
            activeEnergyBaselineKcal: target.activeEnergyBaselineKcal,
            activityCreditKcal: 0,
            targetKcal: target.maintenanceKcal,
            weeklyBodyWeightPercent: 0,
            safety: .recommended,
            calculationVersion: target.calculationVersion
        )
        selectedTarget = maintenanceTarget
        state.selectedTarget = maintenanceTarget
        try persistGoalAndComplete(target: maintenanceTarget)
    }

    func acknowledgeSafetyAndComplete() async throws {
        guard step == .safetyAcknowledgment else {
            throw OnboardingError.invalidTransition
        }
        guard let target = selectedTarget else { throw OnboardingError.targetUnavailable }
        switch target.safety {
        case .recommended:
            break
        case .aggressive:
            guard hasAcknowledgedAggressiveRate else {
                throw OnboardingError.aggressiveRateNotAcknowledged
            }
        case .belowRestingFloor:
            throw OnboardingError.belowRestingFloor
        }

        try persistGoalAndComplete(target: target)
    }

    private func persistGoalAndComplete(target: DailyTarget) throws {
        guard let profile, let targetWeightRange else { throw OnboardingError.missingProfile }
        try targetStore.save(target)
        try settingsStore.set(
            GoalSettings(
                displayUnits: displayUnits,
                lossRatePoundsPerWeek: selectedLossRate,
                fallbackProfile: requiresFallbackProfile ? profile : nil,
                hasAcknowledgedAggressiveRate: hasAcknowledgedAggressiveRate,
                targetWeightRange: targetWeightRange
            ),
            for: GoalSettings.settingsKey
        )
        state.hasAcknowledgedAggressiveRate = hasAcknowledgedAggressiveRate
        try move(to: .complete)
    }

    private func move(to nextStep: OnboardingStep) throws {
        state.step = nextStep
        state.healthAvailability = healthAvailability
        state.displayUnits = displayUnits
        state.selectedLossRate = selectedLossRate
        state.hasAcknowledgedAggressiveRate = hasAcknowledgedAggressiveRate
        state.selectedTarget = selectedTarget
        state.targetWeightRange = targetWeightRange
        try settingsStore.set(state, for: Self.stateKey)
        step = nextStep
    }

    private func apply(_ snapshot: HealthSyncSnapshot) {
        switch snapshot.profileStatus {
        case let .available(profile):
            state.importedProfile = profile
            let missing = Set<HealthMetric>(snapshot.metricStatuses.compactMap { metric, status in
                switch status {
                case .available:
                    nil
                case .noData, .unavailable:
                    metric
                }
            })
            healthAvailability = missing.isEmpty ? .available : .partial(missing: missing)
        case .unavailable:
            state.importedProfile = nil
            healthAvailability = .unavailable
        }
        state.healthBaseline = snapshot.baseline.map(HealthBaselineSnapshot.init)
    }

    private func previewTarget(for lossRate: Double) -> DailyTarget? {
        guard let profile else { return nil }
        let currentDate = now()
        let restingEstimate = RestingEnergyEstimator.mifflinStJeor(profile: profile, asOf: currentDate)
        let restingFloor = state.healthBaseline?.basalEnergyKilocalories ?? restingEstimate
        let maintenance = state.healthBaseline?.maintenanceEnergyKilocalories
            ?? restingEstimate.map { $0 * 1.35 }
        guard let restingFloor, let maintenance else { return nil }
        let localDay = Self.localDay(for: currentDate, calendar: calendar)
        let input = TargetInput(
            localDay: localDay,
            maintenanceKcal: maintenance,
            restingFloorKcal: restingFloor,
            selectedLossPoundsPerWeek: lossRate,
            smoothedWeightPounds: profile.weightKilograms * 2.204_622_621_8,
            activeEnergyTodayKcal: state.healthBaseline?.activeEnergyKilocalories ?? 0,
            activeEnergyBaselineKcal: state.healthBaseline?.activeEnergyKilocalories ?? 0
        )
        guard TargetEngine.isValidForCalculation(input) else { return nil }
        return TargetEngine.calculate(input)
    }

    private static func isValidProfile(_ profile: HealthProfile, asOf date: Date) -> Bool {
        RestingEnergyEstimator.mifflinStJeor(profile: profile, asOf: date) != nil
    }

    private static func localDay(for date: Date, calendar: Calendar) -> String {
        let components = calendar.dateComponents([.year, .month, .day], from: date)
        return String(
            format: "%04d-%02d-%02d",
            components.year ?? 0,
            components.month ?? 0,
            components.day ?? 0
        )
    }
}
