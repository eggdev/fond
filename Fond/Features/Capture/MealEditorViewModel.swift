import Foundation
import Observation

enum MealEditorError: Error, Equatable, Sendable {
    case missingName
    case invalidCalories
    case invalidMacros
    case saveInProgress
}

@MainActor
@Observable
final class MealEditorViewModel {
    var mealName: String
    var caloriesText: String
    var proteinText: String
    var carbohydrateText: String
    var fatText: String
    private(set) var errorMessage: String?
    private(set) var isSaving = false

    let localDay: String
    private let lifecycle: MealCaptureLifecycle
    private let originalMeal: Meal?
    private let now: @Sendable () -> Date
    private let localDayAtSave: @Sendable (Date) -> String

    init(
        lifecycle: MealCaptureLifecycle,
        meal: Meal? = nil,
        localDay: String? = nil,
        now: @escaping @Sendable () -> Date = Date.init,
        localDayAtSave: (@Sendable (Date) -> String)? = nil
    ) {
        precondition(meal != nil || localDay != nil)
        self.lifecycle = lifecycle
        self.originalMeal = meal
        let initialLocalDay = meal?.localDay ?? localDay!
        self.localDay = initialLocalDay
        self.localDayAtSave = localDayAtSave ?? { _ in initialLocalDay }
        self.now = now
        mealName = meal?.items.first?.name ?? ""
        caloriesText = meal.map {
            $0.confirmedCalories.formatted(.number.precision(.fractionLength(0...1)))
        } ?? ""
        let macroSummary = meal?.macroSummary
        proteinText = Self.text(
            macroSummary?.protein.coverage.isComplete == true
                ? macroSummary?.protein.knownGrams
                : nil
        )
        carbohydrateText = Self.text(
            macroSummary?.carbohydrate.coverage.isComplete == true
                ? macroSummary?.carbohydrate.knownGrams
                : nil
        )
        fatText = Self.text(
            macroSummary?.fat.coverage.isComplete == true
                ? macroSummary?.fat.knownGrams
                : nil
        )
    }

    var isEditing: Bool { originalMeal != nil }

    var canSave: Bool {
        !mealName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && parsedCalories.map { $0 > 0 && $0.isFinite && $0 <= 100_000 } == true
            && isValidMacroText(proteinText)
            && isValidMacroText(carbohydrateText)
            && isValidMacroText(fatText)
    }

    @discardableResult
    func save() async throws -> Meal {
        guard !isSaving else {
            throw MealEditorError.saveInProgress
        }
        isSaving = true
        defer { isSaving = false }

        let meal = try makeValidatedMeal()
        do {
            let confirmed = try await lifecycle.confirmManual(meal)
            errorMessage = nil
            return confirmed
        } catch {
            errorMessage = "Fond couldn’t save that meal. Nothing was added. Try again."
            throw error
        }
    }

    private func makeValidatedMeal() throws -> Meal {
        let name = mealName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            errorMessage = "Name the meal before saving."
            throw MealEditorError.missingName
        }
        guard let calories = parsedCalories,
              calories > 0,
              calories.isFinite,
              calories <= 100_000 else {
            errorMessage = "Enter calories greater than zero."
            throw MealEditorError.invalidCalories
        }
        guard isValidMacroText(proteinText),
              isValidMacroText(carbohydrateText),
              isValidMacroText(fatText) else {
            errorMessage = "Enter macro grams as zero or a positive number."
            throw MealEditorError.invalidMacros
        }

        let timestamp = now()
        let existingItem = originalMeal?.items.first
        return Meal(
            id: originalMeal?.id ?? UUID(),
            consumedAt: originalMeal?.consumedAt ?? timestamp,
            localDay: originalMeal?.localDay ?? localDayAtSave(timestamp),
            mode: .manual,
            state: .confirmed,
            items: [
                MealItem(
                    id: existingItem?.id ?? UUID(),
                    name: name,
                    amount: existingItem?.amount ?? 1,
                    unit: existingItem?.unit ?? "serving",
                    calories: calories,
                    proteinGrams: parsedMacro(proteinText),
                    carbohydrateGrams: parsedMacro(carbohydrateText),
                    fatGrams: parsedMacro(fatText),
                    confidence: .high,
                    nutritionProvenance: .manual
                )
            ],
            calorieRange: nil,
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: timestamp
        )
    }

    private var parsedCalories: Double? {
        Self.parsedNumber(caloriesText)
    }

    private func parsedMacro(_ text: String) -> Double? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : Self.parsedNumber(trimmed)
    }

    private func isValidMacroText(_ text: String) -> Bool {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return true }
        return Self.parsedNumber(trimmed).map {
            $0 >= 0 && $0.isFinite && $0 <= 100_000
        } == true
    }

    private static func parsedNumber(_ text: String) -> Double? {
        LocalizedDecimalParser.parse(text)
    }

    private static func text(_ value: Double?) -> String {
        value?.formatted(.number.precision(.fractionLength(0...1))) ?? ""
    }
}
