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
}

@MainActor
@Observable
final class TodayViewModel {
    private(set) var target: DailyTarget?
    private(set) var meals: [Meal] = []
    private(set) var confirmedCalories = 0.0
    private(set) var isComplete = false
    private(set) var lastCalibrationDecision: CalibrationDecision?
    private(set) var coachGuidance: CoachGuidance?
    private(set) var errorMessage: String?

    var caloriesRemaining: Double {
        max(0, (target?.targetKcal ?? 0) - confirmedCalories)
    }

    let localDay: String
    private let mealStore: MealStore
    private let fallbackTarget: DailyTarget?
    @ObservationIgnored private var observationTask: Task<Void, Never>?

    init(
        mealStore: MealStore,
        localDay: String = LocalDay.identifier(),
        fallbackTarget: DailyTarget? = nil
    ) {
        self.mealStore = mealStore
        self.localDay = localDay
        self.fallbackTarget = fallbackTarget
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
        let observation = ValueObservation.tracking { db in
            try MealStore.fetchDailySnapshot(in: db, localDay: day)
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
        isComplete = snapshot.isComplete
        lastCalibrationDecision = snapshot.lastCalibrationDecision
        coachGuidance = resolvedTarget.map { target in
            CoachEngine.guidance(for: CoachContext(
                target: target,
                caloriesLogged: snapshot.confirmedCalories,
                sleepSecondsLastNight: snapshot.sleepSecondsLastNight,
                sleepBaselineSeconds: snapshot.sleepBaselineSeconds,
                trackingCompleteDays: snapshot.trackingCompleteDays
            ))
        }
        errorMessage = nil
    }
}
