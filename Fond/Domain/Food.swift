import Foundation

struct GTIN: RawRepresentable, Equatable, Hashable, Sendable {
    let rawValue: String

    init?(rawValue: String) {
        let normalized = rawValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard [8, 12, 13, 14].contains(normalized.count),
              normalized.unicodeScalars.allSatisfy({ $0.value >= 48 && $0.value <= 57 }) else {
            return nil
        }

        let digits = normalized.utf8.map { Int($0 - Character("0").asciiValue!) }
        let checkDigit = digits.last!
        let weightedBody = digits.dropLast().reversed().enumerated().reduce(0) { sum, pair in
            sum + pair.element * (pair.offset.isMultiple(of: 2) ? 3 : 1)
        }
        guard (weightedBody + checkDigit).isMultiple(of: 10) else { return nil }
        self.rawValue = normalized
    }

    init?(_ value: String) {
        self.init(rawValue: value)
    }
}

enum FoodProvider: String, Decodable, Equatable, Sendable {
    case openFoodFacts = "open_food_facts"
    case usdaFoodDataCentral = "usda_fooddata_central"

    var displayName: String {
        switch self {
        case .openFoodFacts:
            "Open Food Facts"
        case .usdaFoodDataCentral:
            "USDA FoodData Central"
        }
    }
}

enum FoodNutrientBasis: String, Decodable, Equatable, Sendable {
    case perServing = "per_serving"
    case per100Grams = "per_100_grams"
    case per100Milliliters = "per_100_milliliters"

    var displayName: String {
        switch self {
        case .perServing:
            "Per serving"
        case .per100Grams:
            "Per 100 g"
        case .per100Milliliters:
            "Per 100 ml"
        }
    }
}

enum FoodNutritionError: Error, Equatable, Sendable {
    case invalidQuantity
    case invalidName
    /// The item carries no per-unit basis and no positive amount to scale
    /// from, so no quantity change can be expressed.
    case unscalableItem
}

struct FoodScaledNutrition: Equatable, Sendable {
    let consumedMassGrams: Double?
    let consumedVolumeMilliliters: Double?
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
}

struct FoodCandidate: Decodable, Equatable, Hashable, Sendable {
    static let maximumServingQuantity = 100.0
    /// Ceiling for an amount given in grams or millilitres.
    static let maximumMeasuredAmount = 10_000.0
    /// Ceiling for one logged item, matching the per-candidate nutrient bound.
    static let maximumItemCalories = 100_000.0

    let name: String
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let provider: FoodProvider
    let externalFoodID: String
    let retrievedAt: Date
    let nutrientBasis: FoodNutrientBasis
    let servingMassGrams: Double?
    let servingVolumeMilliliters: Double?
    let servingDescription: String
    let attribution: String
    let license: String
    let licenseURL: String

    func scaledNutrition(quantity: Double) throws -> FoodScaledNutrition {
        guard quantity.isFinite,
              quantity > 0,
              quantity <= Self.maximumServingQuantity else {
            throw FoodNutritionError.invalidQuantity
        }

        let consumedMassGrams = servingMassGrams.map { $0 * quantity }
        let consumedVolumeMilliliters = servingVolumeMilliliters.map { $0 * quantity }
        let nutrientScale: Double
        switch nutrientBasis {
        case .perServing:
            nutrientScale = quantity
        case .per100Grams:
            guard let consumedMassGrams else {
                throw FoodNutritionError.invalidQuantity
            }
            nutrientScale = consumedMassGrams / 100
        case .per100Milliliters:
            guard let consumedVolumeMilliliters else {
                throw FoodNutritionError.invalidQuantity
            }
            nutrientScale = consumedVolumeMilliliters / 100
        }

        let scaled = FoodScaledNutrition(
            consumedMassGrams: consumedMassGrams,
            consumedVolumeMilliliters: consumedVolumeMilliliters,
            calories: calories * nutrientScale,
            proteinGrams: proteinGrams.map { $0 * nutrientScale },
            carbohydrateGrams: carbohydrateGrams.map { $0 * nutrientScale },
            fatGrams: fatGrams.map { $0 * nutrientScale }
        )
        guard scaled.consumedMassGrams?.isFinite != false,
              scaled.consumedVolumeMilliliters?.isFinite != false,
              scaled.calories.isFinite,
              scaled.proteinGrams?.isFinite != false,
              scaled.carbohydrateGrams?.isFinite != false,
              scaled.fatGrams?.isFinite != false else {
            throw FoodNutritionError.invalidQuantity
        }
        return scaled
    }

    /// An item measured in servings of this candidate.
    func mealItem(
        name editedName: String,
        quantity: Double,
        id: UUID = UUID()
    ) throws -> MealItem {
        // Nutrients for a single serving. Safe to `try`: whether the basis
        // resolves does not depend on quantity, and the caller's own quantity
        // is validated inside `makeItem`.
        let perServing = try scaledNutrition(quantity: 1)
        return try makeItem(
            name: editedName,
            amount: quantity,
            unit: servingDescription,
            perUnit: perServing,
            id: id
        )
    }

    /// An item measured in `unit` — grams, millilitres, or this candidate's own
    /// serving description. Throws when `unit` cannot be expressed in this
    /// candidate's basis, which is the caller's cue to offer a different unit
    /// rather than to invent a conversion.
    func mealItem(
        name editedName: String,
        amount: Double,
        unit: String,
        id: UUID = UUID()
    ) throws -> MealItem {
        guard let perUnit = basisPerUnit(unit) else {
            throw FoodNutritionError.unscalableItem
        }
        return try makeItem(
            name: editedName,
            amount: amount,
            unit: unit,
            perUnit: perUnit,
            id: id
        )
    }

    /// The one place a catalogue item is built, so every entry point produces
    /// the same provenance and the same per-unit basis.
    private func makeItem(
        name editedName: String,
        amount: Double,
        unit: String,
        perUnit: FoodScaledNutrition,
        id: UUID
    ) throws -> MealItem {
        let normalizedName = editedName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !normalizedName.isEmpty else { throw FoodNutritionError.invalidName }
        guard amount.isFinite, amount > 0 else {
            throw FoodNutritionError.invalidQuantity
        }

        let calories = perUnit.calories * amount
        let protein = perUnit.proteinGrams.map { $0 * amount }
        let carbohydrate = perUnit.carbohydrateGrams.map { $0 * amount }
        let fat = perUnit.fatGrams.map { $0 * amount }
        // The bound belongs on the result, not on `amount`. `amount` is
        // expressed in the item's own unit, so 150 is an ordinary number of
        // grams while it would be an absurd number of servings — capping it
        // directly would reject the common case.
        guard calories.isFinite, calories <= Self.maximumItemCalories,
              protein?.isFinite != false,
              carbohydrate?.isFinite != false,
              fat?.isFinite != false else {
            throw FoodNutritionError.invalidQuantity
        }

        var corrections: [NutritionCorrectionField] = []
        if normalizedName != name {
            corrections.append(.name)
        }
        if amount != 1 {
            corrections.append(.amount)
        }

        return MealItem(
            id: id,
            name: normalizedName,
            amount: amount,
            unit: unit,
            calories: calories,
            proteinGrams: protein,
            carbohydrateGrams: carbohydrate,
            fatGrams: fat,
            confidence: .high,
            nutritionProvenance: NutritionProvenance(
                sourceKind: .catalogResolved,
                provider: provider.rawValue,
                externalFoodID: externalFoodID,
                retrievedAt: retrievedAt,
                nutrientBasis: nutrientBasis.rawValue,
                servingMassGrams: servingMassGrams,
                servingVolumeMilliliters: servingVolumeMilliliters,
                attribution: attribution,
                license: license,
                licenseURL: licenseURL,
                correctionFields: corrections,
                basisCalories: perUnit.calories,
                basisProteinGrams: perUnit.proteinGrams,
                basisCarbohydrateGrams: perUnit.carbohydrateGrams,
                basisFatGrams: perUnit.fatGrams
            )
        )
    }

    /// The units this candidate can be logged in, most natural first.
    ///
    /// Only units the basis can actually express appear, so a chip never
    /// promises a conversion the catalogue cannot support.
    var portionOptions: [FoodPortionOption] {
        var options: [FoodPortionOption] = []
        if nutrientBasis == .perServing || basisPerUnit(servingDescription) != nil {
            options.append(
                FoodPortionOption(
                    unit: servingDescription,
                    label: servingDescription,
                    step: 0.5,
                    defaultAmount: 1,
                    maximumAmount: Self.maximumServingQuantity
                )
            )
        }
        if let servingMassGrams, servingMassGrams > 0 {
            options.append(
                FoodPortionOption(
                    unit: "g",
                    label: "grams",
                    step: 10,
                    defaultAmount: servingMassGrams,
                    maximumAmount: Self.maximumMeasuredAmount
                )
            )
        }
        if let servingVolumeMilliliters, servingVolumeMilliliters > 0 {
            options.append(
                FoodPortionOption(
                    unit: "ml",
                    label: "millilitres",
                    step: 10,
                    defaultAmount: servingVolumeMilliliters,
                    maximumAmount: Self.maximumMeasuredAmount
                )
            )
        }
        return options
    }
}

/// A unit a food can be logged in, with the stepper behaviour that suits it.
struct FoodPortionOption: Identifiable, Equatable, Sendable {
    var id: String { unit }
    let unit: String
    let label: String
    let step: Double
    let defaultAmount: Double
    /// Ceiling for the stepper. Servings and grams need very different ones:
    /// 100 servings is already absurd, 100 grams is a chicken thigh.
    let maximumAmount: Double
}

struct BarcodeLookupResult: Equatable, Sendable {
    let barcode: GTIN
    let candidates: [FoodCandidate]
}

struct FoodSearchResult: Equatable, Sendable {
    let query: String
    let candidates: [FoodCandidate]
}

extension FoodCandidate {
    /// Whether a candidate off the wire is structurally sound enough to log.
    ///
    /// Lives on the type rather than in a client because barcode lookup and
    /// name search both receive this shape and must judge it identically —
    /// two copies of these bounds would drift.
    var isWellFormed: Bool {
        let dimensionsAreValid: Bool
        switch nutrientBasis {
        case .perServing:
            // A serving is measured by mass or by volume, never both: two
            // dimensions would leave the scale ambiguous.
            dimensionsAreValid = Self.validOptionalDimension(servingMassGrams)
                && Self.validOptionalDimension(servingVolumeMilliliters)
                && !(servingMassGrams != nil && servingVolumeMilliliters != nil)
        case .per100Grams:
            dimensionsAreValid = servingMassGrams == 100 && servingVolumeMilliliters == nil
        case .per100Milliliters:
            dimensionsAreValid = servingMassGrams == nil && servingVolumeMilliliters == 100
        }
        return Self.validText(name, maximumCodeUnits: 240)
            && Self.validNutrient(calories)
            && Self.validOptionalNutrient(proteinGrams)
            && Self.validOptionalNutrient(carbohydrateGrams)
            && Self.validOptionalNutrient(fatGrams)
            && Self.validText(externalFoodID, maximumCodeUnits: 80)
            && dimensionsAreValid
            && Self.validText(servingDescription, maximumCodeUnits: 160)
            && Self.validText(attribution, maximumCodeUnits: 240)
            && Self.validText(license, maximumCodeUnits: 120)
            && Self.validText(licenseURL, maximumCodeUnits: 500)
            && URL(string: licenseURL)?.scheme == "https"
    }

    private static func validText(_ value: String, maximumCodeUnits: Int) -> Bool {
        !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            && value.utf16.count <= maximumCodeUnits
    }

    private static func validNutrient(_ value: Double) -> Bool {
        value.isFinite && value >= 0 && value <= 100_000
    }

    private static func validOptionalNutrient(_ value: Double?) -> Bool {
        value.map(validNutrient) ?? true
    }

    private static func validOptionalDimension(_ value: Double?) -> Bool {
        value.map { $0.isFinite && $0 > 0 && $0 <= 100_000 } ?? true
    }
}
