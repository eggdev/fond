import Foundation
import Observation

enum LoggedMealEditorError: Error, Equatable, Sendable {
    case saveInProgress
}

/// Edits a meal that is already logged.
///
/// The only mutations it offers are the two a person can actually judge: how
/// much of an ingredient they had, and whether Fond named the right food.
/// Nutrition follows from those, and is never entered.
@MainActor
@Observable
final class LoggedMealEditorViewModel {
    private(set) var meal: Meal
    private(set) var errorMessage: String?
    private(set) var isSaving = false

    private let lifecycle: MealCaptureLifecycle

    init(meal: Meal, lifecycle: MealCaptureLifecycle) {
        self.meal = meal
        self.lifecycle = lifecycle
    }

    var canSave: Bool {
        (isSaving == false) && meal.items.isEmpty == false
    }

    func changeAmount(of item: MealItem, to newAmount: Double) {
        guard let index = meal.items.firstIndex(where: { $0.id == item.id }) else { return }
        do {
            meal.items[index] = try item.rescaled(toAmount: newAmount)
            errorMessage = nil
        } catch {
            errorMessage = "That amount could not be applied to \(item.name)."
        }
    }

    /// Swaps one ingredient for a different food. The replacement arrives
    /// carrying the original row's identity, so it lands in place.
    func replace(_ item: MealItem) {
        guard let index = meal.items.firstIndex(where: { $0.id == item.id }) else { return }
        meal.items[index] = item
        errorMessage = nil
    }

    /// Replaces an item with an analyzer estimate of the named food, for when
    /// the catalogue has no row for it.
    func replaceWithEstimate(named name: String, replacing id: UUID) async {
        do {
            replace(try await lifecycle.estimatedItem(named: name, replacing: id))
        } catch {
            errorMessage = "Fond could not estimate \(name)."
        }
    }

    @discardableResult
    func save() async throws -> Meal {
        // Throwing, not returning the current meal: the caller dismisses on a
        // returned value, so reporting a no-op as success closes the editor
        // while the real save is still in flight and may yet fail.
        guard isSaving == false else { throw LoggedMealEditorError.saveInProgress }
        isSaving = true
        defer { isSaving = false }
        var updated = meal
        let total = updated.confirmedCalories
        guard total.isFinite else {
            errorMessage = "This meal could not be saved."
            throw MealStoreError.invalidCalories
        }
        updated.calorieRange = CalorieRange(lower: total, upper: total)
        let saved = try await lifecycle.confirmEdited(updated)
        meal = saved
        return saved
    }
}
