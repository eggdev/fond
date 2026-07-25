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

extension MealItem {
    /// The same item at a new quantity, expressed in this item's own `unit`.
    ///
    /// Scales from the stored per-unit basis whenever the source supplied one,
    /// so repeated edits always land on the catalogue's figures rather than
    /// drifting: going 150 → 200 → 150 returns the original values exactly.
    /// Items with no basis — rows written before it existed, and estimates no
    /// catalogue could resolve — fall back to scaling proportionally from
    /// their own amount, which is exact for mass and volume units.
    ///
    /// Changing the unit is not a rescale. A different unit means a different
    /// basis, so the caller must re-resolve the food instead.
    func rescaled(toAmount newAmount: Double) throws -> MealItem {
        guard newAmount.isFinite, newAmount > 0 else {
            throw FoodNutritionError.invalidQuantity
        }

        var scaled = self
        scaled.amount = newAmount

        if let basisCalories = nutritionProvenance?.basisCalories {
            let basis = nutritionProvenance
            scaled.calories = basisCalories * newAmount
            scaled.proteinGrams = basis?.basisProteinGrams.map { $0 * newAmount }
            scaled.carbohydrateGrams = basis?.basisCarbohydrateGrams.map { $0 * newAmount }
            scaled.fatGrams = basis?.basisFatGrams.map { $0 * newAmount }
        } else {
            guard amount.isFinite, amount > 0 else {
                throw FoodNutritionError.unscalableItem
            }
            let factor = newAmount / amount
            scaled.calories = calories * factor
            scaled.proteinGrams = proteinGrams.map { $0 * factor }
            scaled.carbohydrateGrams = carbohydrateGrams.map { $0 * factor }
            scaled.fatGrams = fatGrams.map { $0 * factor }
        }

        guard scaled.calories.isFinite,
              scaled.proteinGrams?.isFinite != false,
              scaled.carbohydrateGrams?.isFinite != false,
              scaled.fatGrams?.isFinite != false else {
            throw FoodNutritionError.invalidQuantity
        }

        scaled.nutritionProvenance = nutritionProvenance?.recordingCorrections([.amount])
        return scaled
    }

    /// A sensible stepper increment for this item's unit: fine-grained units
    /// move in tens, coarser measures by one, and countable servings by a half.
    var amountStep: Double {
        switch FoodMeasurement(unit: unit) {
        case .mass(let gramsPerUnit): gramsPerUnit <= 2 ? 10 : 1
        case .volume(let millilitersPerUnit): millilitersPerUnit <= 2 ? 10 : 1
        case nil: 0.5
        }
    }

    /// Upper bound for this item's stepper, matching how its unit is measured:
    /// grams run to thousands, countable servings do not.
    var maximumAmount: Double {
        switch FoodMeasurement(unit: unit) {
        case .mass, .volume: FoodCandidate.maximumMeasuredAmount
        case nil: FoodCandidate.maximumServingQuantity
        }
    }

    /// The item with a per-unit basis derived from its own figures.
    ///
    /// Used when no catalogue could resolve the food. The estimate is the best
    /// number available, so freezing its per-unit rate now means later quantity
    /// changes scale from the original estimate rather than from a total that
    /// earlier edits have already moved.
    func withProportionalBasis() -> MealItem {
        guard nutritionProvenance?.basisCalories == nil,
              amount.isFinite,
              amount > 0,
              calories.isFinite,
              proteinGrams?.isFinite != false,
              carbohydrateGrams?.isFinite != false,
              fatGrams?.isFinite != false else {
            return self
        }
        var updated = self
        let source = nutritionProvenance ?? NutritionProvenance(sourceKind: .modelEstimated)
        updated.nutritionProvenance = source.withBasis(
            calories: calories / amount,
            protein: proteinGrams.map { $0 / amount },
            carbohydrate: carbohydrateGrams.map { $0 / amount },
            fat: fatGrams.map { $0 / amount }
        )
        return updated
    }

    /// The item restated on a catalogue's nutrition, keeping its own name,
    /// amount, and unit so the row the user is looking at does not jump.
    ///
    /// `perUnit` is what one of this item's units is worth according to
    /// `candidate`. Returns `self` unchanged if the arithmetic would produce a
    /// value that is not finite.
    func adoptingCatalogueNutrition(
        _ perUnit: FoodScaledNutrition,
        from candidate: FoodCandidate
    ) -> MealItem {
        // `amount` is validated here as well as at the arithmetic, because a
        // zero or negative amount produces a perfectly finite zero or negative
        // calorie count that would then be stamped `catalogResolved` and
        // `.high` confidence.
        guard amount.isFinite, amount > 0 else { return self }
        let calories = perUnit.calories * amount
        let protein = perUnit.proteinGrams.map { $0 * amount }
        let carbohydrate = perUnit.carbohydrateGrams.map { $0 * amount }
        let fat = perUnit.fatGrams.map { $0 * amount }
        guard calories.isFinite,
              protein?.isFinite != false,
              carbohydrate?.isFinite != false,
              fat?.isFinite != false else {
            return self
        }

        var updated = self
        updated.calories = calories
        updated.proteinGrams = protein
        updated.carbohydrateGrams = carbohydrate
        updated.fatGrams = fat
        updated.confidence = .high
        updated.nutritionProvenance = NutritionProvenance(
            sourceKind: .catalogResolved,
            provider: candidate.provider.rawValue,
            externalFoodID: candidate.externalFoodID,
            retrievedAt: candidate.retrievedAt,
            nutrientBasis: candidate.nutrientBasis.rawValue,
            servingMassGrams: candidate.servingMassGrams,
            servingVolumeMilliliters: candidate.servingVolumeMilliliters,
            attribution: candidate.attribution,
            license: candidate.license,
            licenseURL: candidate.licenseURL,
            correctionFields: nutritionProvenance?.correctionFields ?? [],
            basisCalories: perUnit.calories,
            basisProteinGrams: perUnit.proteinGrams,
            basisCarbohydrateGrams: perUnit.carbohydrateGrams,
            basisFatGrams: perUnit.fatGrams
        )
        return updated
    }
}
