import Foundation
import Observation

enum MealEditorError: Error, Equatable, Sendable {
    case missingName
    case invalidCalories
}

@MainActor
@Observable
final class MealEditorViewModel {
    var mealName: String
    var caloriesText: String
    private(set) var errorMessage: String?

    let localDay: String
    private let mealStore: MealStore
    private let originalMeal: Meal?
    private let now: @Sendable () -> Date

    init(
        mealStore: MealStore,
        meal: Meal? = nil,
        localDay: String? = nil,
        now: @escaping @Sendable () -> Date = Date.init
    ) {
        precondition(meal != nil || localDay != nil)
        self.mealStore = mealStore
        self.originalMeal = meal
        self.localDay = meal?.localDay ?? localDay!
        self.now = now
        mealName = meal?.items.first?.name ?? ""
        caloriesText = meal.map {
            $0.confirmedCalories.formatted(.number.precision(.fractionLength(0...1)))
        } ?? ""
    }

    var isEditing: Bool { originalMeal != nil }

    var canSave: Bool {
        !mealName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && parsedCalories.map { $0 > 0 && $0.isFinite } == true
    }

    @discardableResult
    func save() async throws -> Meal {
        let name = mealName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            errorMessage = "Name the meal before saving."
            throw MealEditorError.missingName
        }
        guard let calories = parsedCalories, calories > 0, calories.isFinite else {
            errorMessage = "Enter calories greater than zero."
            throw MealEditorError.invalidCalories
        }

        let timestamp = now()
        let existingItem = originalMeal?.items.first
        let meal = Meal(
            id: originalMeal?.id ?? UUID(),
            consumedAt: originalMeal?.consumedAt ?? timestamp,
            localDay: localDay,
            mode: .manual,
            state: .confirmed,
            items: [
                MealItem(
                    id: existingItem?.id ?? UUID(),
                    name: name,
                    amount: existingItem?.amount ?? 1,
                    unit: existingItem?.unit ?? "serving",
                    calories: calories,
                    proteinGrams: existingItem?.proteinGrams,
                    carbohydrateGrams: existingItem?.carbohydrateGrams,
                    fatGrams: existingItem?.fatGrams,
                    confidence: .high
                )
            ],
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: timestamp
        )
        let store = mealStore
        do {
            try await Task.detached {
                try store.saveConfirmed(meal)
            }.value
            errorMessage = nil
            return meal
        } catch {
            errorMessage = "Fond couldn’t save that meal. Nothing was added. Try again."
            throw error
        }
    }

    private var parsedCalories: Double? {
        let groupingSeparator = Locale.current.groupingSeparator ?? ","
        let normalized = caloriesText
            .replacingOccurrences(of: groupingSeparator, with: "")
            .replacingOccurrences(of: ",", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        return Double(normalized)
    }
}
