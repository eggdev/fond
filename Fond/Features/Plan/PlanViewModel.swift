import Foundation
import Observation

/// Where the current weight trend lands if the chosen pace holds.
struct PlanProjection: Equatable, Sendable {
    let currentPounds: Double
    let goalPounds: Double
    let ratePoundsPerWeek: Double
    let arrivesOn: Date
}

/// Whether an adaptation rule is currently in effect.
///
/// The rules describe what `CoachEngine` and `TargetEngine` already do. Neither
/// engine has a switch to bind to yet, so Plan reports their behaviour rather
/// than offering a control that would move without changing anything.
struct AdaptationRule: Identifiable, Equatable, Sendable {
    let id: String
    let title: String
    let isActive: Bool
}

@MainActor
@Observable
final class PlanViewModel {
    private(set) var lossRatePoundsPerWeek: Double = 0.5
    private(set) var displayUnits: DisplayUnits = .imperial
    private(set) var targetWeightRange: TargetWeightRange?
    private(set) var proteinTarget: ProteinTarget?
    private(set) var target: DailyTarget?
    private(set) var currentWeightKilograms: Double?
    private(set) var errorMessage: String?

    let availableLossRates = OnboardingViewModel.lossRates

    private let settingsStore: SettingsStore
    private let targetStore: TargetStore
    private let healthStore: HealthStore
    private let calendar: Calendar
    private let now: @Sendable () -> Date

    init(
        settingsStore: SettingsStore,
        targetStore: TargetStore,
        healthStore: HealthStore,
        calendar: Calendar = .current,
        now: @escaping @Sendable () -> Date = { .now }
    ) {
        self.settingsStore = settingsStore
        self.targetStore = targetStore
        self.healthStore = healthStore
        self.calendar = calendar
        self.now = now
    }

    // MARK: - Derived

    /// Pounds now, pounds wanted, and when the current pace gets there.
    ///
    /// Absent when any input is missing or the arithmetic is not meaningful:
    /// no goal weight, no recorded weight, a non-positive rate, or a person
    /// already at or below their goal. Showing a date in those cases would be
    /// inventing certainty the data does not support.
    var projection: PlanProjection? {
        guard let goalPounds = targetWeightRange?.preferredPounds,
              let currentKilograms = currentWeightKilograms else { return nil }

        let currentPounds = currentKilograms * TargetWeightRange.poundsPerKilogram
        let toLose = currentPounds - goalPounds
        guard toLose > 0, lossRatePoundsPerWeek > 0 else { return nil }

        let weeks = toLose / lossRatePoundsPerWeek
        guard weeks.isFinite, weeks < 520 else { return nil }

        guard let arrival = calendar.date(
            byAdding: .day,
            value: Int((weeks * 7).rounded()),
            to: now()
        ) else { return nil }

        return PlanProjection(
            currentPounds: currentPounds,
            goalPounds: goalPounds,
            ratePoundsPerWeek: lossRatePoundsPerWeek,
            arrivesOn: arrival
        )
    }

    /// The floor the target engine refuses to go below, when one is known.
    var restingFloorKcal: Double? { target?.restingFloorKcal }

    var adaptationRules: [AdaptationRule] {
        [
            AdaptationRule(
                id: "poor-sleep",
                title: "Adjust after poor sleep",
                isActive: true
            ),
            AdaptationRule(
                id: "credit-training",
                title: "Credit training burn",
                isActive: false
            ),
            AdaptationRule(
                id: "ease-up",
                title: "Ease up after a rough day",
                isActive: true
            )
        ]
    }

    // MARK: - Loading

    func load() async {
        let settingsStore = settingsStore
        let targetStore = targetStore
        let healthStore = healthStore
        let localDay = LocalDay.identifier(for: now(), calendar: calendar)

        do {
            let loaded = try await Task.detached {
                let goals = try settingsStore.value(for: GoalSettings.settingsKey, as: GoalSettings.self)
                let target = try targetStore.target(on: localDay)
                let weight = try healthStore.latestObservation(metric: .bodyMass)
                return (goals, target, weight?.value ?? goals?.fallbackProfile?.weightKilograms)
            }.value

            lossRatePoundsPerWeek = loaded.0?.lossRatePoundsPerWeek ?? 0.5
            displayUnits = loaded.0?.displayUnits ?? .imperial
            targetWeightRange = loaded.0?.targetWeightRange
            proteinTarget = loaded.0?.proteinTarget
            target = loaded.1
            currentWeightKilograms = loaded.2
            errorMessage = nil
        } catch {
            errorMessage = "Your plan could not be loaded."
        }
    }

    // MARK: - Editing

    /// Persists a new weekly pace.
    ///
    /// Rejects anything outside the offered rates rather than writing it: the
    /// target engine validates the same range, and a value that slipped past
    /// here would fail later, further from its cause.
    func setLossRate(_ rate: Double) async {
        guard availableLossRates.contains(rate) else {
            errorMessage = "That pace is not one of the available options."
            return
        }

        let settingsStore = settingsStore
        do {
            try await Task.detached {
                var goals = try settingsStore.value(
                    for: GoalSettings.settingsKey,
                    as: GoalSettings.self
                ) ?? GoalSettings(
                    displayUnits: .imperial,
                    lossRatePoundsPerWeek: rate,
                    fallbackProfile: nil,
                    hasAcknowledgedAggressiveRate: false
                )
                goals.lossRatePoundsPerWeek = rate
                try settingsStore.set(goals, for: GoalSettings.settingsKey)
            }.value

            lossRatePoundsPerWeek = rate
            errorMessage = nil
        } catch {
            errorMessage = "That pace could not be saved."
        }
    }
}
