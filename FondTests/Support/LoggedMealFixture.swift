import Foundation
@testable import Fond

/// Builds confirmed meals directly in the store.
///
/// Tests used to lean on the manual meal editor for this, which tied every
/// fixture to a screen that no longer exists — and, more to the point, to a
/// screen whose entire purpose was typing macro numbers the product now refuses
/// to accept. This writes the same rows without pretending a user typed them.
enum LoggedMealFixture {
    @discardableResult
    static func save(
        into database: AppDatabase,
        name: String = "Dinner",
        calories: Double,
        protein: Double? = nil,
        carbohydrate: Double? = nil,
        fat: Double? = nil,
        localDay: String,
        consumedAt: Date = Date(timeIntervalSince1970: 1_753_056_000),
        id: UUID = UUID()
    ) throws -> Meal {
        let meal = make(
            name: name,
            calories: calories,
            protein: protein,
            carbohydrate: carbohydrate,
            fat: fat,
            localDay: localDay,
            consumedAt: consumedAt,
            id: id
        )
        try MealStore(database: database).saveConfirmed(meal)
        return meal
    }

    /// Rewrites an existing meal at a new calorie total, keeping both the meal
    /// and item identity so the store updates rows in place rather than
    /// inserting new ones — the same way `LoggedMealEditorViewModel` edits.
    @discardableResult
    static func resave(
        _ meal: Meal,
        into database: AppDatabase,
        calories: Double,
        protein: Double? = nil,
        carbohydrate: Double? = nil,
        fat: Double? = nil
    ) throws -> Meal {
        let updated = make(
            name: meal.items.first?.name ?? "Meal",
            calories: calories,
            protein: protein,
            carbohydrate: carbohydrate,
            fat: fat,
            localDay: meal.localDay,
            consumedAt: meal.consumedAt,
            id: meal.id,
            itemID: meal.items.first?.id ?? UUID()
        )
        try MealStore(database: database).saveConfirmed(updated)
        return updated
    }

    static func make(
        name: String = "Dinner",
        calories: Double,
        protein: Double? = nil,
        carbohydrate: Double? = nil,
        fat: Double? = nil,
        localDay: String,
        consumedAt: Date = Date(timeIntervalSince1970: 1_753_056_000),
        id: UUID = UUID(),
        itemID: UUID = UUID()
    ) -> Meal {
        Meal(
            id: id,
            consumedAt: consumedAt,
            localDay: localDay,
            mode: .manual,
            state: .confirmed,
            items: [
                MealItem(
                    id: itemID,
                    name: name,
                    amount: 1,
                    unit: "serving",
                    calories: calories,
                    proteinGrams: protein,
                    carbohydrateGrams: carbohydrate,
                    fatGrams: fat,
                    confidence: .high,
                    nutritionProvenance: NutritionProvenance(
                        sourceKind: .catalogResolved,
                        nutrientBasis: "per_serving",
                        basisCalories: calories,
                        basisProteinGrams: protein,
                        basisCarbohydrateGrams: carbohydrate,
                        basisFatGrams: fat
                    )
                )
            ],
            calorieRange: CalorieRange(lower: calories, upper: calories),
            imageRelativePath: nil,
            analysisSchemaVersion: nil,
            confirmedAt: consumedAt
        )
    }
}
