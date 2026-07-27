import Foundation

/// A culinary fraction — the amounts people actually say out loud.
///
/// Deliberately not a uniform grid of twentieths. Nobody serves 0.35 of a cup,
/// and an 0.05 grid cannot express a third, which recipes use constantly. These
/// eight cover how food is really measured and keep the list short enough to
/// pick from without scrolling.
enum FoodFraction: CaseIterable, Equatable, Hashable, Sendable {
    case none
    case eighth
    case quarter
    case third
    case half
    case twoThirds
    case threeQuarters
    case sevenEighths

    var value: Double {
        switch self {
        case .none: 0
        case .eighth: 0.125
        case .quarter: 0.25
        case .third: 1.0 / 3.0
        case .half: 0.5
        case .twoThirds: 2.0 / 3.0
        case .threeQuarters: 0.75
        case .sevenEighths: 0.875
        }
    }

    var label: String {
        switch self {
        case .none: "—"
        case .eighth: "\u{215B}"
        case .quarter: "\u{00BC}"
        case .third: "\u{2153}"
        case .half: "\u{00BD}"
        case .twoThirds: "\u{2154}"
        case .threeQuarters: "\u{00BE}"
        case .sevenEighths: "\u{215E}"
        }
    }

    /// A stable token for tests and identifiers, since the display labels are
    /// single glyphs that are awkward to address.
    var token: String {
        switch self {
        case .none: "none"
        case .eighth: "eighth"
        case .quarter: "quarter"
        case .third: "third"
        case .half: "half"
        case .twoThirds: "two-thirds"
        case .threeQuarters: "three-quarters"
        case .sevenEighths: "seven-eighths"
        }
    }

    /// Spoken form, so VoiceOver says "a quarter" rather than reading a glyph.
    var spokenLabel: String {
        switch self {
        case .none: "no fraction"
        case .eighth: "one eighth"
        case .quarter: "one quarter"
        case .third: "one third"
        case .half: "one half"
        case .twoThirds: "two thirds"
        case .threeQuarters: "three quarters"
        case .sevenEighths: "seven eighths"
        }
    }

    /// The closest fraction to `value`.
    ///
    /// Lets an analyzer estimate sit on the picker without moving the number the
    /// user was already shown: 0.25 of a cup seats exactly on a quarter.
    static func nearest(to value: Double) -> Self {
        guard value.isFinite else { return .none }
        return allCases.min {
            abs($0.value - value) < abs($1.value - value)
        } ?? .none
    }
}

/// How an amount should be adjusted, which follows from how its unit is
/// measured rather than from what it converts to.
enum FoodAmountStyle: Equatable, Sendable {
    /// Weighed or poured: grams, millilitres, ounces. Stepped numerically,
    /// because 150 g is a number you nudge, not one you fraction.
    case bulk(step: Double)
    /// Counted or scooped: slices, pieces, servings, cups, spoons. Chosen as a
    /// whole number plus a fraction, because that is how people say it.
    case household

    init(unit: String) {
        let key = unit.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        // Cooking measures are dimensionally volumes, and conversion needs that,
        // but nobody nudges a cup by a millilitre — they take half of one.
        if FoodMeasurement.isHouseholdUnit(key) {
            self = .household
            return
        }
        switch FoodMeasurement(unit: key) {
        case .mass(let gramsPerUnit):
            self = .bulk(step: gramsPerUnit <= 2 ? 10 : 1)
        case .volume(let millilitersPerUnit):
            self = .bulk(step: millilitersPerUnit <= 2 ? 10 : 1)
        case nil:
            self = .household
        }
    }
}

extension MealItem {
    var amountStyle: FoodAmountStyle {
        FoodAmountStyle(unit: unit)
    }
}
