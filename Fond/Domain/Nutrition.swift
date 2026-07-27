import Foundation

enum NutritionValidationError: Error, Equatable, Sendable {
    case invalidTargetWeightRange
    case invalidProteinTargetRange
}

struct TargetWeightRange: Codable, Equatable, Sendable {
    static let poundsPerKilogram = 2.204_622_621_8

    let minimumKilograms: Double
    let preferredKilograms: Double
    let maximumKilograms: Double

    init(
        minimumKilograms: Double,
        preferredKilograms: Double,
        maximumKilograms: Double
    ) throws {
        guard minimumKilograms.isFinite,
              preferredKilograms.isFinite,
              maximumKilograms.isFinite,
              minimumKilograms > 0,
              minimumKilograms <= preferredKilograms,
              preferredKilograms <= maximumKilograms else {
            throw NutritionValidationError.invalidTargetWeightRange
        }
        self.minimumKilograms = minimumKilograms
        self.preferredKilograms = preferredKilograms
        self.maximumKilograms = maximumKilograms
    }

    init(minimumPounds: Double, preferredPounds: Double, maximumPounds: Double) throws {
        try self.init(
            minimumKilograms: minimumPounds / Self.poundsPerKilogram,
            preferredKilograms: preferredPounds / Self.poundsPerKilogram,
            maximumKilograms: maximumPounds / Self.poundsPerKilogram
        )
    }

    var minimumPounds: Double { minimumKilograms * Self.poundsPerKilogram }
    var preferredPounds: Double { preferredKilograms * Self.poundsPerKilogram }
    var maximumPounds: Double { maximumKilograms * Self.poundsPerKilogram }

    private enum CodingKeys: String, CodingKey {
        case minimumKilograms, preferredKilograms, maximumKilograms
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        try self.init(
            minimumKilograms: container.decode(Double.self, forKey: .minimumKilograms),
            preferredKilograms: container.decode(Double.self, forKey: .preferredKilograms),
            maximumKilograms: container.decode(Double.self, forKey: .maximumKilograms)
        )
    }
}

struct ProteinTargetRange: Codable, Equatable, Sendable {
    let minimumGrams: Double
    let preferredGrams: Double
    let maximumGrams: Double

    init(minimumGrams: Double, preferredGrams: Double, maximumGrams: Double) throws {
        guard minimumGrams.isFinite,
              preferredGrams.isFinite,
              maximumGrams.isFinite,
              minimumGrams > 0,
              minimumGrams <= preferredGrams,
              preferredGrams <= maximumGrams else {
            throw NutritionValidationError.invalidProteinTargetRange
        }
        self.minimumGrams = minimumGrams
        self.preferredGrams = preferredGrams
        self.maximumGrams = maximumGrams
    }

    init(targetWeightRange: TargetWeightRange) {
        minimumGrams = targetWeightRange.minimumPounds.rounded()
        preferredGrams = targetWeightRange.preferredPounds.rounded()
        maximumGrams = targetWeightRange.maximumPounds.rounded()
    }

    private enum CodingKeys: String, CodingKey {
        case minimumGrams, preferredGrams, maximumGrams
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        try self.init(
            minimumGrams: container.decode(Double.self, forKey: .minimumGrams),
            preferredGrams: container.decode(Double.self, forKey: .preferredGrams),
            maximumGrams: container.decode(Double.self, forKey: .maximumGrams)
        )
    }
}

enum ProteinTargetSource: String, Codable, Equatable, Sendable {
    case targetWeight
    case manual
}

struct ProteinTarget: Codable, Equatable, Sendable {
    let range: ProteinTargetRange
    let source: ProteinTargetSource
}

struct DailyNutritionPlan: Equatable, Sendable {
    let calorieTarget: DailyTarget?
    let proteinTarget: ProteinTarget?
}

enum NutritionSourceKind: String, Codable, Equatable, Sendable {
    case labelObserved
    case catalogResolved
    case modelEstimated
    case manual
    case legacy
}

enum NutritionCorrectionField: String, Codable, Equatable, Hashable, Sendable {
    case name
    case amount
    case unit
    case calories
    case protein
    case carbohydrate
    case fat
}

extension NutritionCorrectionField {
    var displayName: String {
        switch self {
        case .name: "the food"
        case .amount: "the amount"
        case .unit: "the unit"
        case .calories: "calories"
        case .protein: "protein"
        case .carbohydrate: "carbs"
        case .fat: "fat"
        }
    }
}

struct NutritionProvenance: Codable, Equatable, Sendable {
    let sourceKind: NutritionSourceKind
    let provider: String?
    let externalFoodID: String?
    let retrievedAt: Date?
    let nutrientBasis: String?
    let servingMassGrams: Double?
    let servingVolumeMilliliters: Double?
    let attribution: String?
    let license: String?
    let licenseURL: String?
    let correctionFields: [NutritionCorrectionField]

    /// Nutrients for a single unit of the item's own `unit` — the figures a
    /// quantity change scales from. Holding them separately is what keeps
    /// rescaling anchored to the source: scaling the displayed values instead
    /// would compound rounding across successive edits and drift away from
    /// what the catalogue actually said.
    ///
    /// Absent on rows written before the basis existed and on items no
    /// catalogue could resolve. `MealItem.rescaled(toAmount:)` falls back to
    /// proportional scaling for those.
    let basisCalories: Double?
    let basisProteinGrams: Double?
    let basisCarbohydrateGrams: Double?
    let basisFatGrams: Double?

    init(
        sourceKind: NutritionSourceKind,
        provider: String? = nil,
        externalFoodID: String? = nil,
        retrievedAt: Date? = nil,
        nutrientBasis: String? = nil,
        servingMassGrams: Double? = nil,
        servingVolumeMilliliters: Double? = nil,
        attribution: String? = nil,
        license: String? = nil,
        licenseURL: String? = nil,
        correctionFields: [NutritionCorrectionField] = [],
        basisCalories: Double? = nil,
        basisProteinGrams: Double? = nil,
        basisCarbohydrateGrams: Double? = nil,
        basisFatGrams: Double? = nil
    ) {
        self.sourceKind = sourceKind
        self.provider = provider
        self.externalFoodID = externalFoodID
        self.retrievedAt = retrievedAt
        self.nutrientBasis = nutrientBasis
        self.servingMassGrams = servingMassGrams
        self.servingVolumeMilliliters = servingVolumeMilliliters
        self.attribution = attribution
        self.license = license
        self.licenseURL = licenseURL
        self.correctionFields = Array(Set(correctionFields)).sorted { $0.rawValue < $1.rawValue }
        self.basisCalories = basisCalories
        self.basisProteinGrams = basisProteinGrams
        self.basisCarbohydrateGrams = basisCarbohydrateGrams
        self.basisFatGrams = basisFatGrams
    }

    /// Accumulates `fields` onto the corrections already recorded. Successive
    /// edits to the same item each leave their mark; the initialiser dedupes.
    func recordingCorrections(_ fields: [NutritionCorrectionField]) -> Self {
        Self(
            sourceKind: sourceKind,
            provider: provider,
            externalFoodID: externalFoodID,
            retrievedAt: retrievedAt,
            nutrientBasis: nutrientBasis,
            servingMassGrams: servingMassGrams,
            servingVolumeMilliliters: servingVolumeMilliliters,
            attribution: attribution,
            license: license,
            licenseURL: licenseURL,
            correctionFields: correctionFields + fields,
            basisCalories: basisCalories,
            basisProteinGrams: basisProteinGrams,
            basisCarbohydrateGrams: basisCarbohydrateGrams,
            basisFatGrams: basisFatGrams
        )
    }

    /// The same provenance carrying a per-unit basis. Everything identifying
    /// the source is preserved; only the scaling figures change.
    func withBasis(
        calories: Double?,
        protein: Double?,
        carbohydrate: Double?,
        fat: Double?
    ) -> Self {
        Self(
            sourceKind: sourceKind,
            provider: provider,
            externalFoodID: externalFoodID,
            retrievedAt: retrievedAt,
            nutrientBasis: nutrientBasis,
            servingMassGrams: servingMassGrams,
            servingVolumeMilliliters: servingVolumeMilliliters,
            attribution: attribution,
            license: license,
            licenseURL: licenseURL,
            correctionFields: correctionFields,
            basisCalories: calories,
            basisProteinGrams: protein,
            basisCarbohydrateGrams: carbohydrate,
            basisFatGrams: fat
        )
    }

    static let manual = Self(sourceKind: .manual)
}

extension NutritionProvenance {
    /// The provider's readable name, resolved from the raw value the database
    /// stores. Falls back to the raw string only for a provider this build does
    /// not know, which is better than showing nothing at all.
    var providerDisplayName: String? {
        guard let provider else { return nil }
        return FoodProvider(rawValue: provider)?.displayName ?? provider
    }

    var nutrientBasisDisplayName: String? {
        guard let nutrientBasis else { return nil }
        return FoodNutrientBasis(rawValue: nutrientBasis)?.displayName ?? nutrientBasis
    }
}

struct NutrientCoverage: Codable, Equatable, Sendable {
    let knownItemCount: Int
    let totalItemCount: Int

    var fraction: Double {
        guard totalItemCount > 0 else { return 0 }
        return Double(knownItemCount) / Double(totalItemCount)
    }

    var isComplete: Bool {
        totalItemCount > 0 && knownItemCount == totalItemCount
    }
}

struct MacroAmount: Codable, Equatable, Sendable {
    let knownGrams: Double?
    let coverage: NutrientCoverage

    var displayGrams: Double { knownGrams ?? 0 }
}

struct MacroSummary: Codable, Equatable, Sendable {
    let calories: Double
    let protein: MacroAmount
    let carbohydrate: MacroAmount
    let fat: MacroAmount

    static func calculate(items: [MealItem]) -> Self {
        Self(
            calories: items.reduce(0) { $0 + $1.calories },
            protein: amount(items: items, value: \MealItem.proteinGrams),
            carbohydrate: amount(items: items, value: \MealItem.carbohydrateGrams),
            fat: amount(items: items, value: \MealItem.fatGrams)
        )
    }

    private static func amount(
        items: [MealItem],
        value: KeyPath<MealItem, Double?>
    ) -> MacroAmount {
        let known = items.compactMap { $0[keyPath: value] }
        return MacroAmount(
            knownGrams: known.isEmpty ? nil : known.reduce(0, +),
            coverage: NutrientCoverage(
                knownItemCount: known.count,
                totalItemCount: items.count
            )
        )
    }
}

enum MacroReconciliationStatus: String, Codable, Equatable, Sendable {
    case consistent
    case needsReview
}

struct MacroReconciliation: Codable, Equatable, Sendable {
    let status: MacroReconciliationStatus
    let calorieTotal: Double
    let macroDerivedCalories: Double
    let difference: Double

    var message: String {
        let formattedDifference = difference.formatted(
            .number.precision(.fractionLength(0))
        )
        return "Calories and macros differ by \(formattedDifference) kcal. Review the serving size or source values before confirming."
    }
}

extension MacroSummary {
    var reconciliation: MacroReconciliation? {
        guard protein.coverage.isComplete,
              carbohydrate.coverage.isComplete,
              fat.coverage.isComplete,
              let proteinGrams = protein.knownGrams,
              let carbohydrateGrams = carbohydrate.knownGrams,
              let fatGrams = fat.knownGrams else {
            return nil
        }
        let macroCalories = proteinGrams * 4 + carbohydrateGrams * 4 + fatGrams * 9
        let difference = abs(calories - macroCalories)
        let tolerance = max(50, calories * 0.1)
        return MacroReconciliation(
            status: difference <= tolerance ? .consistent : .needsReview,
            calorieTotal: calories,
            macroDerivedCalories: macroCalories,
            difference: difference
        )
    }
}

enum ProteinProgressState: Equatable, Sendable {
    case unavailable
    case incomplete(knownGrams: Double)
    case belowRange
    case withinRange
    case aboveRange

    static func resolve(summary: MacroSummary, target: ProteinTarget?) -> Self {
        guard let target, let grams = summary.protein.knownGrams else { return .unavailable }
        guard summary.protein.coverage.isComplete else { return .incomplete(knownGrams: grams) }
        if grams < target.range.minimumGrams { return .belowRange }
        if grams > target.range.maximumGrams { return .aboveRange }
        return .withinRange
    }
}
