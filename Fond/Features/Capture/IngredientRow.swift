import SwiftUI

/// One ingredient, wherever it is shown.
///
/// Every nutritional figure is read-only text. The numbers came from a
/// catalogue, a label, or an estimate, and there is deliberately no control to
/// overtype them. The two things the user actually knows — how much they ate,
/// and whether Fond named the right food — are the only inputs.
struct IngredientRow: View {
    let item: MealItem
    let index: Int
    let isReadOnly: Bool
    let onAmountChange: (Double) async -> Void
    let onCorrect: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            HStack(alignment: .firstTextBaseline) {
                Text(item.name)
                    .fondType(FondTypography.rowTitle(size: 15))
                    .foregroundStyle(FondColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("analysis-item-name-\(index)")
                Spacer(minLength: FondMetrics.Space.step8)
                ConfidenceBadge(confidence: item.confidence)
            }

            if let provenance = item.nutritionProvenance {
                Text(Self.provenanceDescription(provenance))
                    .fondType(FondTypography.metadata())
                    .foregroundStyle(FondColor.textTertiary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("analysis-item-source-\(index)")
            }

            if isReadOnly {
                Text(amountLabel)
                    .fondType(FondTypography.value(size: 15))
                    .foregroundStyle(FondColor.textPrimary)
                    .accessibilityIdentifier("analysis-item-amount-\(index)")
            } else {
                amountStepper
            }

            nutrition

            if !isReadOnly {
                Button("Not this food?", action: onCorrect)
                    .outlinedActionStyle()
                    .accessibilityHint("Replaces this ingredient and recalculates its nutrition")
                    .accessibilityIdentifier("analysis-item-correct-\(index)")
            }
        }
        .padding(.vertical, FondMetrics.Space.step4)
    }

    private var amountStepper: some View {
        AmountControl(
            amount: item.amount,
            unit: item.unit,
            style: item.amountStyle,
            maximum: item.maximumAmount,
            numeralSize: 17,
            accessibilityName: item.name,
            amountIdentifier: "analysis-item-amount-\(index)",
            decrementIdentifier: "analysis-item-decrement-\(index)",
            incrementIdentifier: "analysis-item-increment-\(index)",
            onChange: { newAmount in
                Task { await onAmountChange(newAmount) }
            }
        )
    }

    private var nutrition: some View {
        HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step16) {
            CalorieValueText(kilocalories: item.calories, numeralSize: 17)
                .accessibilityIdentifier("analysis-item-calories-\(index)")
            Spacer(minLength: FondMetrics.Space.step8)
            macro("PRO", item.proteinGrams, FondColor.Macro.protein)
            macro("CARB", item.carbohydrateGrams, FondColor.Macro.carbohydrate)
            macro("FAT", item.fatGrams, FondColor.Macro.fat)
        }
    }

    private func macro(_ label: String, _ grams: Double?, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            MicroLabel(label)
            Text(grams.map { "\($0.rounded().formatted(.number.precision(.fractionLength(0))))g" } ?? "\u{2014}")
                .fondType(FondTypography.value(size: 13))
                .foregroundStyle(grams == nil ? FondColor.textTertiary : color)
        }
        .accessibilityElement(children: .combine)
    }


    private var amountLabel: String {
        let amount = item.amount.formatted(.number.precision(.fractionLength(0...2)))
        return "\(amount) \(item.unit)"
    }

    /// The one-line answer to "where did these numbers come from?".
    ///
    /// Provenance is stored as raw enum values so it round-trips through the
    /// database unambiguously; every one of them is mapped back to its display
    /// name here rather than shown as `usda_fooddata_central · per_100_grams`.
    static func provenanceDescription(_ provenance: NutritionProvenance) -> String {
        let source = switch provenance.sourceKind {
        case .labelObserved: "Nutrition Facts label"
        case .catalogResolved: provenance.providerDisplayName ?? "Verified food catalog"
        case .modelEstimated: "Photo or description estimate"
        case .manual: "Manual entry"
        case .legacy: "Earlier saved entry"
        }
        var details = [source]
        if let basis = provenance.nutrientBasisDisplayName {
            details.append(basis)
        }
        if !provenance.correctionFields.isEmpty {
            let fields = provenance.correctionFields
                .map(\.displayName)
                .joined(separator: ", ")
            details.append("You corrected \(fields)")
        }
        return details.joined(separator: " \u{00B7} ")
    }
}
