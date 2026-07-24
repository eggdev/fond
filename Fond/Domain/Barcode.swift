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

enum BarcodeProvider: String, Decodable, Equatable, Sendable {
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

enum BarcodeNutrientBasis: String, Decodable, Equatable, Sendable {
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

enum BarcodeNutritionError: Error, Equatable, Sendable {
    case invalidQuantity
}

struct BarcodeScaledNutrition: Equatable, Sendable {
    let consumedMassGrams: Double?
    let consumedVolumeMilliliters: Double?
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
}

struct BarcodeCandidate: Decodable, Equatable, Sendable {
    static let maximumServingQuantity = 100.0

    let name: String
    let calories: Double
    let proteinGrams: Double?
    let carbohydrateGrams: Double?
    let fatGrams: Double?
    let provider: BarcodeProvider
    let externalFoodID: String
    let retrievedAt: Date
    let nutrientBasis: BarcodeNutrientBasis
    let servingMassGrams: Double?
    let servingVolumeMilliliters: Double?
    let servingDescription: String
    let attribution: String
    let license: String
    let licenseURL: String

    func scaledNutrition(quantity: Double) throws -> BarcodeScaledNutrition {
        guard quantity.isFinite,
              quantity > 0,
              quantity <= Self.maximumServingQuantity else {
            throw BarcodeNutritionError.invalidQuantity
        }

        let consumedMassGrams = servingMassGrams.map { $0 * quantity }
        let consumedVolumeMilliliters = servingVolumeMilliliters.map { $0 * quantity }
        let nutrientScale: Double
        switch nutrientBasis {
        case .perServing:
            nutrientScale = quantity
        case .per100Grams:
            guard let consumedMassGrams else {
                throw BarcodeNutritionError.invalidQuantity
            }
            nutrientScale = consumedMassGrams / 100
        case .per100Milliliters:
            guard let consumedVolumeMilliliters else {
                throw BarcodeNutritionError.invalidQuantity
            }
            nutrientScale = consumedVolumeMilliliters / 100
        }

        let scaled = BarcodeScaledNutrition(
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
            throw BarcodeNutritionError.invalidQuantity
        }
        return scaled
    }

    func mealItem(
        name editedName: String,
        quantity: Double,
        id: UUID = UUID()
    ) throws -> MealItem {
        let normalizedName = editedName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !normalizedName.isEmpty else { throw BarcodeNutritionError.invalidQuantity }
        let scaled = try scaledNutrition(quantity: quantity)
        var corrections: [NutritionCorrectionField] = []
        if normalizedName != name {
            corrections.append(.name)
        }
        if quantity != 1 {
            corrections.append(.amount)
        }
        return MealItem(
            id: id,
            name: normalizedName,
            amount: quantity,
            unit: servingDescription,
            calories: scaled.calories,
            proteinGrams: scaled.proteinGrams,
            carbohydrateGrams: scaled.carbohydrateGrams,
            fatGrams: scaled.fatGrams,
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
                correctionFields: corrections
            )
        )
    }
}

struct BarcodeLookupResult: Equatable, Sendable {
    let barcode: GTIN
    let candidates: [BarcodeCandidate]
}
