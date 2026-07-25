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

/// How the calorie hero reads its number.
enum HeroMode: String, Codable, Sendable {
    static let settingsKey = "today.heroMode"

    case remaining
    case consumed

    var toggled: HeroMode { self == .remaining ? .consumed : .remaining }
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
    private(set) var daySummaries: [DaySummary] = []
    /// True while the person is reading a day they picked, rather than today.
    private(set) var isViewingSelectedDay = false
    private(set) var railWindow: (from: String, through: String)?
    private(set) var recordedWorkouts: [RecordedWorkout] = []
    /// Whether the hero counts down or counts up. Persisted, because it is a
    /// preference about how someone reads their day, not a transient toggle.
    private(set) var heroMode: HeroMode = .remaining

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
    private let healthStore: HealthStore?
    private let aggregator: HealthAggregator
    private let calendar: Calendar
    @ObservationIgnored private var observationTask: Task<Void, Never>?

    init(
        mealStore: MealStore,
        localDay: String = LocalDay.identifier(),
        fallbackTarget: DailyTarget? = nil,
        settingsStore: SettingsStore? = nil,
        healthStore: HealthStore? = nil,
        calendar: Calendar = .current
    ) {
        self.mealStore = mealStore
        self.localDay = localDay
        self.fallbackTarget = fallbackTarget
        self.settingsStore = settingsStore
        self.healthStore = healthStore
        self.aggregator = HealthAggregator(calendar: calendar)
        self.calendar = calendar
        target = fallbackTarget
    }

    /// Restores the persisted hero mode. Called once when Today appears.
    func restoreHeroMode() {
        guard let settingsStore else { return }
        heroMode = (try? settingsStore.value(for: HeroMode.settingsKey, as: HeroMode.self)) ?? .remaining
    }

    /// Flips the hero between counting down and counting up, and remembers it.
    func toggleHeroMode() {
        heroMode = heroMode.toggled
        try? settingsStore?.set(heroMode, for: HeroMode.settingsKey)
    }

    /// Loads the selected day's recorded workouts from Apple Health.
    func loadWorkouts() async {
        guard let healthStore else {
            recordedWorkouts = []
            return
        }
        let day = localDay
        let aggregator = aggregator
        do {
            recordedWorkouts = try await Task.detached {
                let durations = try healthStore.observations(
                    metric: .workout,
                    fromLocalDay: day,
                    throughLocalDay: day
                )
                let energies = try healthStore.observations(
                    metric: .workoutEnergy,
                    fromLocalDay: day,
                    throughLocalDay: day
                )
                return aggregator.recordedWorkouts(from: durations + energies)
            }.value
        } catch {
            recordedWorkouts = []
        }
    }

    /// Removes a logged meal and refreshes both the day and the rail, so the
    /// rail's dot and totals cannot drift from the list they describe.
    func deleteMeal(id: UUID) async {
        let store = mealStore
        let day = localDay
        do {
            try await Task.detached { try store.deleteMeal(id: id) }.value
            await refresh()
            await loadRail(around: day)
        } catch {
            errorMessage = "That meal could not be removed."
        }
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

    /// Advances to a new calendar day as midnight passes.
    ///
    /// Skipped while the person is looking at a day they chose themselves —
    /// having the screen jump to today mid-read would lose their place, and the
    /// selection is theirs until they leave it.
    func rollover(to localDay: String) async {
        guard !isViewingSelectedDay else { return }
        guard self.localDay != localDay else { return }
        await load(day: localDay)
    }

    /// Selects a specific day from the rail.
    ///
    /// Anything other than the live day is a deliberate selection and pins the
    /// view there until the person returns to today.
    func select(day: String, todayLocalDay: String = LocalDay.identifier()) async {
        isViewingSelectedDay = day != todayLocalDay
        guard self.localDay != day else { return }
        await load(day: day)
    }

    private func load(day: String) async {
        observationTask?.cancel()
        localDay = day
        target = fallbackTarget
        meals = []
        confirmedCalories = 0
        macroSummary = MacroSummary.calculate(items: [])
        isComplete = false
        lastCalibrationDecision = nil
        coachGuidance = nil
        await start()
        await loadRail(around: day)
    }

    /// Loads the rail's window around a day.
    ///
    /// The window is bounded on both sides so the query cost does not grow with
    /// history; scrolling further back widens it a page at a time.
    func loadRail(around day: String, daysBack: Int = 45, daysForward: Int = 3) async {
        let store = mealStore
        guard let anchor = LocalDay.date(for: day, calendar: calendar),
              let start = calendar.date(byAdding: .day, value: -daysBack, to: anchor),
              let end = calendar.date(byAdding: .day, value: daysForward, to: anchor) else { return }

        let from = LocalDay.identifier(for: start, calendar: calendar)
        let through = LocalDay.identifier(for: end, calendar: calendar)
        railWindow = (from, through)

        do {
            daySummaries = try await Task.detached {
                try store.daySummaries(fromLocalDay: from, throughLocalDay: through)
            }.value
        } catch {
            daySummaries = []
        }
    }

    /// Marks the selected day complete, which is what feeds calibration.
    func setSelectedDayComplete(_ isComplete: Bool) async {
        let store = mealStore
        let day = localDay
        do {
            try await Task.detached { try store.setDayComplete(isComplete, on: day) }.value
            await refresh()
            await loadRail(around: day)
        } catch {
            errorMessage = "That day’s status could not be saved."
        }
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
