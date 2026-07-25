import Foundation
import GRDB
import Observation

enum LocalDay {
    static func identifier(for date: Date = .now, calendar: Calendar = .current) -> String {
        let components = calendar.dateComponents([.year, .month, .day], from: date)
        return String(
            format: "%04d-%02d-%02d",
            components.year ?? 0,
            components.month ?? 0,
            components.day ?? 0
        )
    }

    static func date(for identifier: String, calendar: Calendar = .current) -> Date? {
        let parts = identifier.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return calendar.date(from: DateComponents(
            calendar: calendar,
            timeZone: calendar.timeZone,
            year: parts[0],
            month: parts[1],
            day: parts[2]
        ))
    }

    static func startOfNextDay(after date: Date, calendar: Calendar = .current) -> Date {
        guard let interval = calendar.dateInterval(of: .day, for: date) else {
            preconditionFailure("Calendar must provide a local-day interval")
        }
        return interval.end
    }
}

/// How the day stands relative to its calorie target.
enum CalorieBalance: Equatable, Sendable {
    /// Still under target, with this much left.
    case remaining(Double)
    /// Past target by this much. Never framed as failure in copy.
    case over(Double)
    /// No usable target for the day yet.
    case unknown
}

@MainActor
@Observable
final class TodayViewModel {
    private(set) var target: DailyTarget?
    private(set) var meals: [Meal] = []
    private(set) var confirmedCalories = 0.0
    private(set) var macroSummary = MacroSummary.calculate(items: [])
    private(set) var proteinTarget: ProteinTarget?
    private(set) var isComplete = false
    private(set) var lastCalibrationDecision: CalibrationDecision?
    private(set) var coachGuidance: CoachGuidance?
    private(set) var errorMessage: String?

    var caloriesRemaining: Double {
        max(0, (target?.targetKcal ?? 0) - confirmedCalories)
    }

    /// Where the day sits against its target.
    ///
    /// `caloriesRemaining` clamps at zero, which is right for a countdown but
    /// loses the overshoot the log pill and hero both need to show. This keeps
    /// the three states distinct — including "no target yet", which must not be
    /// rendered as a full day's allowance.
    var calorieBalance: CalorieBalance {
        guard let targetKcal = target?.targetKcal, targetKcal > 0 else { return .unknown }
        let difference = targetKcal - confirmedCalories
        return difference >= 0 ? .remaining(difference) : .over(-difference)
    }

    var proteinProgress: ProteinProgressState {
        ProteinProgressState.resolve(summary: macroSummary, target: proteinTarget)
    }

    var nutritionPlan: DailyNutritionPlan {
        DailyNutritionPlan(calorieTarget: target, proteinTarget: proteinTarget)
    }

    private(set) var localDay: String
    private let mealStore: MealStore
    private let fallbackTarget: DailyTarget?
    private let settingsStore: SettingsStore?
    @ObservationIgnored private var observationTask: Task<Void, Never>?

    init(
        mealStore: MealStore,
        localDay: String = LocalDay.identifier(),
        fallbackTarget: DailyTarget? = nil,
        settingsStore: SettingsStore? = nil
    ) {
        self.mealStore = mealStore
        self.localDay = localDay
        self.fallbackTarget = fallbackTarget
        self.settingsStore = settingsStore
        target = fallbackTarget
    }

    deinit {
        observationTask?.cancel()
    }

    func start() async {
        observationTask?.cancel()
        await refresh()
        let store = mealStore
        let day = localDay
        let observation = ValueObservation.tracking { database in
            try MealStore.fetchDailySnapshot(in: database, localDay: day)
        }
        observationTask = Task { [weak self] in
            do {
                for try await snapshot in observation.values(in: store.database.writer) {
                    guard !Task.isCancelled else { return }
                    self?.apply(snapshot)
                }
            } catch is CancellationError {
                return
            } catch {
                self?.errorMessage = "Today couldn’t refresh. Your saved meals are still on this device."
            }
        }
    }

    func rollover(to localDay: String) async {
        guard self.localDay != localDay else { return }
        observationTask?.cancel()
        self.localDay = localDay
        target = fallbackTarget
        meals = []
        confirmedCalories = 0
        macroSummary = MacroSummary.calculate(items: [])
        isComplete = false
        lastCalibrationDecision = nil
        coachGuidance = nil
        await start()
    }

    func refresh() async {
        let store = mealStore
        let day = localDay
        do {
            let snapshot = try await Task.detached {
                try store.daySnapshot(on: day)
            }.value
            apply(snapshot)
        } catch {
            errorMessage = "Today couldn’t refresh. Your saved meals are still on this device."
        }
    }

    private func apply(_ snapshot: DailyMealSnapshot) {
        let resolvedTarget = snapshot.target ?? fallbackTarget
        target = resolvedTarget
        meals = snapshot.meals
        confirmedCalories = snapshot.confirmedCalories
        macroSummary = snapshot.macroSummary
        let goals = try? settingsStore?
            .value(for: GoalSettings.settingsKey, as: GoalSettings.self)
        proteinTarget = goals?.proteinTarget
        let composition = bodyCompositionContext(goals: goals)
        isComplete = snapshot.isComplete
        lastCalibrationDecision = snapshot.lastCalibrationDecision
        coachGuidance = resolvedTarget.map { target in
            CoachEngine.guidance(for: CoachContext(
                target: target,
                caloriesLogged: snapshot.confirmedCalories,
                sleepSecondsLastNight: snapshot.sleepSecondsLastNight,
                sleepBaselineSeconds: snapshot.sleepBaselineSeconds,
                trackingCompleteDays: snapshot.trackingCompleteDays,
                isAboveTargetWeightRange: composition.isAboveRange,
                hasFavorableBodyCompositionTrend: composition.isFavorable
            ))
        }
        errorMessage = nil
    }

    private func bodyCompositionContext(
        goals: GoalSettings?
    ) -> (isAboveRange: Bool, isFavorable: Bool) {
        guard let goals,
              let targetRange = goals.targetWeightRange,
              let endDate = LocalDay.date(for: localDay),
              let startDate = Calendar.current.date(byAdding: .day, value: -55, to: endDate)
        else {
            return (false, false)
        }
        let store = HealthStore(database: mealStore.database)
        let start = LocalDay.identifier(for: startDate)
        let weight = try? store.observations(
            metric: .bodyMass,
            fromLocalDay: start,
            throughLocalDay: localDay
        )
        let bodyFat = try? store.observations(
            metric: .bodyFatPercentage,
            fromLocalDay: start,
            throughLocalDay: localDay
        )
        let leanMass = try? store.observations(
            metric: .leanBodyMass,
            fromLocalDay: start,
            throughLocalDay: localDay
        )
        let isAboveRange = weight?.last.map {
            $0.value * TargetWeightRange.poundsPerKilogram > targetRange.maximumPounds
        } ?? false
        let bodyFatImproved = meaningfulDecrease(in: bodyFat ?? [], threshold: 0.002)
        let leanMassImproved = meaningfulIncrease(in: leanMass ?? [], threshold: 0.1)
        return (isAboveRange, bodyFatImproved || leanMassImproved)
    }

    private func meaningfulDecrease(
        in observations: [HealthObservation],
        threshold: Double
    ) -> Bool {
        guard let first = observations.first,
              let last = observations.last,
              first.id != last.id else {
            return false
        }
        return first.value - last.value >= threshold
    }

    private func meaningfulIncrease(
        in observations: [HealthObservation],
        threshold: Double
    ) -> Bool {
        guard let first = observations.first,
              let last = observations.last,
              first.id != last.id else {
            return false
        }
        return last.value - first.value >= threshold
    }

}
