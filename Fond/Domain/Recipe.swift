import Foundation

struct RecipeItem: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    var name: String
    var amount: Double
    var unit: String
    var calories: Double
    var proteinGrams: Double?
    var carbohydrateGrams: Double?
    var fatGrams: Double?
    var nutritionProvenance: NutritionProvenance?

    init(
        id: UUID = UUID(),
        name: String,
        amount: Double,
        unit: String,
        calories: Double,
        proteinGrams: Double? = nil,
        carbohydrateGrams: Double? = nil,
        fatGrams: Double? = nil,
        nutritionProvenance: NutritionProvenance? = nil
    ) {
        self.id = id
        self.name = name
        self.amount = amount
        self.unit = unit
        self.calories = calories
        self.proteinGrams = proteinGrams
        self.carbohydrateGrams = carbohydrateGrams
        self.fatGrams = fatGrams
        self.nutritionProvenance = nutritionProvenance
    }

    init(mealItem: MealItem) {
        self.init(
            id: mealItem.id,
            name: mealItem.name,
            amount: mealItem.amount,
            unit: mealItem.unit,
            calories: mealItem.calories,
            proteinGrams: mealItem.proteinGrams,
            carbohydrateGrams: mealItem.carbohydrateGrams,
            fatGrams: mealItem.fatGrams,
            nutritionProvenance: mealItem.nutritionProvenance
        )
    }

    func mealItem(confidence: EstimateConfidence = .high) -> MealItem {
        MealItem(
            id: id,
            name: name,
            amount: amount,
            unit: unit,
            calories: calories,
            proteinGrams: proteinGrams,
            carbohydrateGrams: carbohydrateGrams,
            fatGrams: fatGrams,
            confidence: confidence,
            nutritionProvenance: nutritionProvenance
        )
    }
}

struct Recipe: Identifiable, Codable, Equatable, Sendable {
    let id: UUID
    var name: String
    let createdAt: Date
    var updatedAt: Date
    var items: [RecipeItem]

    init(
        id: UUID = UUID(),
        name: String,
        createdAt: Date = .now,
        updatedAt: Date = .now,
        items: [RecipeItem]
    ) {
        self.id = id
        self.name = name
        self.createdAt = createdAt
        self.updatedAt = updatedAt
        self.items = items
    }
}
