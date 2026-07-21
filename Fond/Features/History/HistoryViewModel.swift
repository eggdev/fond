import Foundation
import GRDB
import Observation

@MainActor
@Observable
final class HistoryViewModel {
    private(set) var days: [MealHistoryDay] = []
    private(set) var completeDaysForCalibration: [CalibrationDay] = []
    private(set) var errorMessage: String?

    private let mealStore: MealStore
    @ObservationIgnored private var observationTask: Task<Void, Never>?

    init(mealStore: MealStore) {
        self.mealStore = mealStore
    }

    deinit {
        observationTask?.cancel()
    }

    func start() async {
        observationTask?.cancel()
        await refresh()
        let store = mealStore
        let observation = ValueObservation.tracking { db in
            try MealStore.fetchHistorySnapshot(in: db)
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
                self?.errorMessage = "History couldn’t refresh. Your saved meals are still on this device."
            }
        }
    }

    func refresh() async {
        let store = mealStore
        do {
            let snapshot = try await Task.detached {
                try store.historySnapshot()
            }.value
            apply(snapshot)
        } catch {
            errorMessage = "History couldn’t refresh. Your saved meals are still on this device."
        }
    }

    func deleteMeal(id: UUID) async throws {
        let store = mealStore
        do {
            try await Task.detached {
                try store.deleteMeal(id: id)
            }.value
            await refresh()
        } catch {
            errorMessage = "Fond couldn’t delete that meal. It’s still in your history. Try again."
            throw error
        }
    }

    func setComplete(_ isComplete: Bool, on localDay: String) async throws {
        let store = mealStore
        do {
            try await Task.detached {
                try store.setDayComplete(isComplete, on: localDay)
            }.value
            await refresh()
        } catch {
            errorMessage = isComplete
                ? "Fond couldn’t mark this day complete. Nothing changed. Try again."
                : "Fond couldn’t mark this day incomplete. Nothing changed. Try again."
            throw error
        }
    }

    private func apply(_ snapshot: MealHistorySnapshot) {
        days = snapshot.days
        completeDaysForCalibration = snapshot.completeDaysForCalibration
        errorMessage = nil
    }
}
