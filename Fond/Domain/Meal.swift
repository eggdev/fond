import Foundation

enum MealCaptureMode: String, Codable, Sendable {
    case meal
    case nutritionLabel
    case manual
}

enum EstimateConfidence: String, Codable, Sendable {
    case low
    case medium
    case high
}

enum MealState: String, Codable, Sendable {
    case draft
    case pendingAnalysis
    case awaitingConfirmation
    case confirmed
}

struct CalorieRange: Codable, Equatable, Sendable {
    let lower: Double
    let upper: Double

    init(lower: Double, upper: Double) {
        precondition(lower >= 0 && upper >= lower)
        self.lower = lower
        self.upper = upper
    }
}

struct MealItem: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    var name: String
    var amount: Double
    var unit: String
    var calories: Double
    var proteinGrams: Double?
    var carbohydrateGrams: Double?
    var fatGrams: Double?
    var confidence: EstimateConfidence
    var nutritionProvenance: NutritionProvenance? = nil
}

struct Meal: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    var consumedAt: Date
    var localDay: String
    var mode: MealCaptureMode
    var state: MealState
    var items: [MealItem]
    var calorieRange: CalorieRange?
    var imageRelativePath: String?
    var analysisSchemaVersion: Int?
    var confirmedAt: Date?

    var confirmedCalories: Double {
        items.reduce(0) { $0 + $1.calories }
    }

    var macroSummary: MacroSummary {
        MacroSummary.calculate(items: items)
    }
}
