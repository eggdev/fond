import Foundation

/// A free-text unit resolved to a canonical mass or volume.
///
/// Analyzer estimates name their own units ("150 g", "1 slice", "2 cups"),
/// while catalogue entries carry a basis measured in grams or millilitres.
/// This is the bridge: units that reduce to a dimension can be matched against
/// a catalogue basis, and units that cannot — a slice, a piece, a handful —
/// return `nil` so the caller keeps the estimate rather than inventing a
/// conversion.
enum FoodMeasurement: Equatable, Sendable {
    case mass(gramsPerUnit: Double)
    case volume(millilitersPerUnit: Double)

    static let fluidOunceMilliliters = 29.5735295625
    private static let ounceSpellings: Set<String> = ["oz", "ounce", "ounces"]

    /// Whether a unit is the ambiguous ounce, which casual usage applies to
    /// both weight and fluid volume.
    static func isOunce(_ unit: String) -> Bool {
        ounceSpellings.contains(unit.lowercased())
    }

    /// Cooking measures. Dimensionally these are volumes and conversion needs
    /// that, but they are counted and fractioned rather than nudged: half a
    /// cup, not a cup plus a few millilitres.
    private static let householdSpellings: Set<String> = [
        "cup", "cups",
        "tsp", "teaspoon", "teaspoons",
        "tbsp", "tablespoon", "tablespoons"
    ]

    static func isHouseholdUnit(_ unit: String) -> Bool {
        householdSpellings.contains(
            unit.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        )
    }

    private static let masses: [String: Double] = [
        "g": 1, "gram": 1, "grams": 1, "gramme": 1, "grammes": 1,
        "mg": 0.001, "milligram": 0.001, "milligrams": 0.001,
        "kg": 1_000, "kilogram": 1_000, "kilograms": 1_000, "kilo": 1_000, "kilos": 1_000,
        "oz": 28.349523125, "ounce": 28.349523125, "ounces": 28.349523125,
        "lb": 453.59237, "lbs": 453.59237, "pound": 453.59237, "pounds": 453.59237
    ]

    private static let volumes: [String: Double] = [
        "ml": 1, "millilitre": 1, "millilitres": 1, "milliliter": 1, "milliliters": 1,
        "cl": 10, "centilitre": 10, "centiliter": 10,
        "l": 1_000, "litre": 1_000, "litres": 1_000, "liter": 1_000, "liters": 1_000,
        "tsp": 4.92892159375, "teaspoon": 4.92892159375, "teaspoons": 4.92892159375,
        "tbsp": 14.78676478125, "tablespoon": 14.78676478125, "tablespoons": 14.78676478125,
        "cup": 236.5882365, "cups": 236.5882365,
        "fl oz": 29.5735295625, "floz": 29.5735295625,
        "fluid ounce": 29.5735295625, "fluid ounces": 29.5735295625,
        "pint": 473.176473, "pints": 473.176473,
        "quart": 946.352946, "quarts": 946.352946
    ]

    init?(unit: String) {
        let key = unit
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
            // "100 g" and "g." both mean grams; strip the noise around the word.
            .trimmingCharacters(in: CharacterSet(charactersIn: ".()[]"))
        guard !key.isEmpty else { return nil }
        if let grams = Self.masses[key] {
            self = .mass(gramsPerUnit: grams)
        } else if let millilitres = Self.volumes[key] {
            self = .volume(millilitersPerUnit: millilitres)
        } else {
            return nil
        }
    }
}

extension FoodCandidate {
    /// Nutrients for a single `unit` of this food, or `nil` when `unit` cannot
    /// be expressed in this candidate's basis.
    ///
    /// A countable unit with no dimension ("slice", "piece") only lines up when
    /// the candidate itself is measured per serving; anything else would be a
    /// guess at how much a slice weighs.
    func basisPerUnit(_ unit: String) -> FoodScaledNutrition? {
        let normalized = unit.trimmingCharacters(in: .whitespacesAndNewlines)
        // The candidate's own serving label always means exactly one serving,
        // whatever it happens to spell. A per-serving food whose description is
        // "g" is still measured in servings, and parsing that as grams would
        // leave it with no usable portion at all.
        if nutrientBasis == .perServing, servingIsOne(of: normalized) {
            return try? scaledNutrition(quantity: 1)
        }
        // Anything else must reduce to a dimension the basis can express.
        // Treating an unrecognised word as "one serving" would silently
        // multiply: a "2 cookies" serving asked for 5 "cookie" would return
        // five two-cookie servings, a clean doubling with no error anywhere.
        guard let measurement = FoodMeasurement(unit: normalized) else { return nil }

        let quantity: Double
        switch measurement {
        case .mass(let gramsPerUnit):
            if let servingMassGrams, servingMassGrams > 0 {
                quantity = gramsPerUnit / servingMassGrams
            } else if FoodMeasurement.isOunce(normalized),
                      let servingVolumeMilliliters,
                      servingVolumeMilliliters > 0 {
                // "8 oz milk" is fluid ounces, "8 oz chicken" is weight. The
                // candidate settles it: a food measured only by volume can
                // only mean the fluid kind.
                quantity = FoodMeasurement.fluidOunceMilliliters / servingVolumeMilliliters
            } else {
                return nil
            }
        case .volume(let millilitersPerUnit):
            guard let servingVolumeMilliliters, servingVolumeMilliliters > 0 else { return nil }
            quantity = millilitersPerUnit / servingVolumeMilliliters
        }
        return try? scaledNutrition(quantity: quantity)
    }
}

extension FoodCandidate {
    /// Whether this candidate's serving is exactly one `unit`.
    ///
    /// "slice" and "1 slice" both describe a single slice, so an item measured
    /// in slices maps straight onto the serving. "2 cookies" deliberately does
    /// not: treating one cookie as a whole serving would double every amount
    /// logged against it, finitely and silently.
    fileprivate func servingIsOne(of unit: String) -> Bool {
        let wanted = unit.lowercased()
        guard !wanted.isEmpty else { return false }
        let description = servingDescription
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .lowercased()
        let singular = [wanted, "1 \(wanted)", "1 \(wanted)s"]
        return singular.contains(description)
    }
}
