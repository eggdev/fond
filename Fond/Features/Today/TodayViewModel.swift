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

private struct TodayRailProjection: Equatable {
    let confirmedCalories: Double
    let macroSummary: MacroSummary
    let confirmedEntryCount: Int
    let unresolvedEntryCount: Int
    let isComplete: Bool

    init(snapshot: TodayLedgerSnapshot) {
        confirmedCalories = snapshot.confirmedCalories
        macroSummary = snapshot.macroSummary
        confirmedEntryCount = snapshot.meals.count
        unresolvedEntryCount = max(0, snapshot.entries.count - snapshot.meals.count)
        isComplete = snapshot.isComplete
    }
}

struct TodayLedgerDeliveryState: Equatable, Sendable {
    private var generation: UInt64 = 0

    mutating func beginRefresh() -> UInt64 {
        advance()
        return generation
    }

    mutating func didObserveSnapshot() {
        advance()
    }

    mutating func invalidate() {
        advance()
    }

    func acceptsRefresh(_ token: UInt64) -> Bool {
        token == generation
    }

    private mutating func advance() {
        generation &+= 1
    }
}

@MainActor
@Observable
final class TodayViewModel {
    private(set) var target: DailyTarget?
    private(set) var meals: [Meal] = []
    private(set) var ledgerEntries: [TodayLedgerEntry] = []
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
    private var ledgerDelivery = TodayLedgerDeliveryState()
    private var lastRailProjection: TodayRailProjection?
    private var observationGeneration: UInt64 = 0
    private var railGeneration: UInt64 = 0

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
            await reloadRailWindow(fallbackAround: day)
        } catch {
            errorMessage = "That meal could not be removed."
        }
    }

    deinit {
        observationTask?.cancel()
    }

    func start() async {
        observationGeneration &+= 1
        let generation = observationGeneration
        observationTask?.cancel()
        let store = mealStore
        let day = localDay
        observationTask = Task { [weak self] in
            var retryDelay: TimeInterval = 0.25
            var lastSnapshot: TodayLedgerSnapshot?
            while !Task.isCancelled {
                let observation = ValueObservation.tracking { database in
                    try MealStore.fetchDailySnapshot(in: database, localDay: day)
                }
                do {
                    for try await snapshot in observation.values(in: store.database.writer) {
                        guard !Task.isCancelled, let model = self else { return }
                        guard model.observationGeneration == generation,
                              model.localDay == day else {
                            return
                        }
                        guard snapshot != lastSnapshot else { continue }
                        lastSnapshot = snapshot
                        model.ledgerDelivery.didObserveSnapshot()
                        let railNeedsReload = model.updateRailProjection(for: snapshot)
                        model.apply(snapshot)
                        if railNeedsReload {
                            await model.reloadRailWindow()
                        }
                    }
                } catch is CancellationError {
                    return
                } catch {
                    lastSnapshot = nil
                    guard let model = self,
                          model.observationGeneration == generation,
                          model.localDay == day else {
                        return
                    }
                    model.errorMessage = "Today couldn’t refresh. Your saved meals are still on this device."
                }

                guard !Task.isCancelled, self != nil else { return }
                do {
                    try await Task.sleep(for: .seconds(retryDelay))
                } catch {
                    return
                }
                retryDelay = min(retryDelay * 2, 5)
            }
        }
        await refresh()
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
        ledgerDelivery.invalidate()
        observationTask?.cancel()
        localDay = day
        target = fallbackTarget
        meals = []
        ledgerEntries = []
        confirmedCalories = 0
        macroSummary = MacroSummary.calculate(items: [])
        isComplete = false
        lastCalibrationDecision = nil
        coachGuidance = nil
        lastRailProjection = nil
        await start()
    }

    /// Loads the rail's window around a day.
    ///
    /// The window is bounded on both sides so the query cost does not grow with
    /// history; scrolling further back widens it a page at a time.
    func loadRail(around day: String, daysBack: Int = 45, daysForward: Int = 3) async {
        guard let anchor = LocalDay.date(for: day, calendar: calendar),
              let start = calendar.date(byAdding: .day, value: -daysBack, to: anchor),
              let end = calendar.date(byAdding: .day, value: daysForward, to: anchor) else { return }

        let from = LocalDay.identifier(for: start, calendar: calendar)
        let through = LocalDay.identifier(for: end, calendar: calendar)
        await loadRailWindow(from: from, through: through)
    }

    private func reloadRailWindow(fallbackAround day: String? = nil) async {
        if let railWindow {
            await loadRailWindow(from: railWindow.from, through: railWindow.through)
        } else if let day {
            await loadRail(around: day)
        }
    }

    private func loadRailWindow(from: String, through: String) async {
        railGeneration &+= 1
        let generation = railGeneration
        railWindow = (from, through)
        let store = mealStore
        do {
            let summaries = try await Task.detached {
                try store.daySummaries(fromLocalDay: from, throughLocalDay: through)
            }.value
            guard generation == railGeneration,
                  railWindow?.from == from,
                  railWindow?.through == through else {
                return
            }
            daySummaries = summaries
        } catch {
            guard generation == railGeneration else { return }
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
            await reloadRailWindow(fallbackAround: day)
        } catch {
            errorMessage = "That day’s status could not be saved."
        }
    }

    func refresh() async {
        let store = mealStore
        let day = localDay
        let deliveryToken = ledgerDelivery.beginRefresh()
        do {
            let snapshot = try await Task.detached {
                try store.daySnapshot(on: day)
            }.value
            guard ledgerDelivery.acceptsRefresh(deliveryToken) else { return }
            _ = updateRailProjection(for: snapshot)
            apply(snapshot)
        } catch {
            guard ledgerDelivery.acceptsRefresh(deliveryToken) else { return }
            errorMessage = "Today couldn’t refresh. Your saved meals are still on this device."
        }
    }

    private func apply(_ snapshot: TodayLedgerSnapshot) {
        guard snapshot.localDay == localDay else { return }

        let resolvedTarget = snapshot.target ?? fallbackTarget
        target = resolvedTarget
        ledgerEntries = snapshot.entries
        meals = snapshot.meals
        confirmedCalories = snapshot.confirmedCalories
        macroSummary = snapshot.macroSummary
        let goals = try? settingsStore?
            .value(for: GoalSettings.settingsKey, as: GoalSettings.self)
        proteinTarget = goals?.proteinTarget
        let composition = bodyCompositionContext(goals: goals, snapshot: snapshot)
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

    private func updateRailProjection(for snapshot: TodayLedgerSnapshot) -> Bool {
        let projection = TodayRailProjection(snapshot: snapshot)
        defer { lastRailProjection = projection }
        return projection != lastRailProjection
    }

    private func bodyCompositionContext(
        goals: GoalSettings?,
        snapshot: TodayLedgerSnapshot
    ) -> (isAboveRange: Bool, isFavorable: Bool) {
        guard let targetRange = goals?.targetWeightRange else {
            return (false, false)
        }
        let isAboveRange = snapshot.latestBodyMassKilograms.map {
            $0 * TargetWeightRange.poundsPerKilogram > targetRange.maximumPounds
        } ?? false
        return (isAboveRange, snapshot.hasFavorableBodyCompositionTrend)
    }
}
