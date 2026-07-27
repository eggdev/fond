import SwiftUI

/// The portion step: pick how much, never what it contains.
///
/// Nutrition is read straight off the catalogue candidate at the chosen amount,
/// so there is nothing here a user could type a macro into. The stepper and the
/// unit chips are the whole interaction.
struct PortionSheet: View {
    let candidate: FoodCandidate
    var chapter: String = "NEW FOOD"
    var confirmVerb: String = "Log"
    /// Calories left in the day before this portion, when the caller knows it.
    /// Supplied, the preview reads as the design intends — what the day looks
    /// like after logging. Absent, it falls back to the portion's own total.
    var remainingBefore: Double?
    var initialAmount: Double?
    var initialUnit: String?
    /// Set when correcting an existing row, so the rebuilt item keeps its
    /// identity and replaces that row in place rather than appending.
    var replacingItemID: UUID?
    /// Supplied when the portion step is shown in place of another screen
    /// rather than presented, so Cancel returns there instead of tearing down
    /// whatever presented the caller.
    var onBack: (() -> Void)?
    let onConfirm: (MealItem) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var selectedUnit: String = ""
    @State private var amount: Double = 1

    private var options: [FoodPortionOption] {
        candidate.portionOptions
    }

    private var selectedOption: FoodPortionOption? {
        options.first { $0.unit == selectedUnit } ?? options.first
    }

    private var previewItem: MealItem? {
        guard let unit = selectedOption?.unit else { return nil }
        return try? candidate.mealItem(
            name: candidate.name,
            amount: amount,
            unit: unit,
            id: replacingItemID ?? UUID()
        )
    }

    var body: some View {
        FondScaffold(chapter: chapter) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                heading
                portionCard
                previewCard
            }
        } action: {
            HStack(spacing: FondMetrics.Space.step12) {
                Button(confirmLabel) {
                    guard let previewItem else { return }
                    onConfirm(previewItem)
                }
                .primaryActionStyle()
                .disabled(previewItem == nil)
                .accessibilityIdentifier("portion-confirm")

                Button(onBack == nil ? "Cancel" : "Back") {
                    if let onBack { onBack() } else { dismiss() }
                }
                    .outlinedActionStyle()
                    .accessibilityIdentifier("portion-cancel")
            }
        }
        .onAppear(perform: applyInitialSelection)
    }

    private var confirmLabel: String {
        guard let previewItem else { return confirmVerb }
        let kcal = previewItem.calories.rounded().formatted(.number.precision(.fractionLength(0)))
        return "\(confirmVerb) \(kcal) kcal"
    }

    private var heading: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step8) {
            Text(candidate.name)
                .fondType(FondTypography.title(size: 24))
                .foregroundStyle(FondColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
                .accessibilityIdentifier("portion-food-name")
            Text("Nutrition from \(candidate.provider.displayName)")
                .fondType(FondTypography.metadata())
                .foregroundStyle(FondColor.textTertiary)
                .accessibilityIdentifier("portion-food-source")
        }
    }

    private var portionCard: some View {
        FondCard(padding: FondMetrics.Space.step16) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step16) {
                HStack {
                    MicroLabel("PORTION")
                    Spacer(minLength: FondMetrics.Space.step8)
                    if let selectedOption {
                        MicroLabel(selectedOption.label, color: FondColor.brass)
                    }
                }
                stepper
                if options.count > 1 {
                    unitChips
                }
            }
        }
    }

    private var stepper: some View {
        AmountControl(
            amount: amount,
            unit: selectedOption?.unit ?? "",
            style: FoodAmountStyle(unit: selectedOption?.unit ?? ""),
            maximum: selectedOption?.maximumAmount ?? FoodCandidate.maximumServingQuantity,
            numeralSize: 40,
            accessibilityName: candidate.name,
            amountIdentifier: "portion-amount",
            decrementIdentifier: "portion-decrement",
            incrementIdentifier: "portion-increment",
            onChange: { amount = $0 }
        )
    }

    private var unitChips: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            ForEach(options) { option in
                Button {
                    selectUnit(option)
                } label: {
                    Chip(
                        option.label,
                        style: option.unit == selectedUnit ? .highlighted : .outlined
                    )
                }
                .buttonStyle(.plain)
                .frame(minHeight: FondMetrics.minimumTapTarget)
                .accessibilityAddTraits(option.unit == selectedUnit ? [.isSelected] : [])
                .accessibilityIdentifier("portion-unit-\(option.unit)")
            }
        }
    }

    private var previewCard: some View {
        FondCard(surface: .raised, padding: FondMetrics.Space.step16) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                MicroLabel("AFTER LOGGING", color: FondColor.brass)
                if let previewItem {
                    Text(previewHeadline(for: previewItem))
                        .fondType(FondTypography.metric(size: 30))
                        .foregroundStyle(FondColor.textPrimary)
                    Text(previewCaption)
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textTertiary)
                    macroRow(previewItem)
                } else {
                    Text("This food can\u{2019}t be measured in that unit.")
                        .fondType(FondTypography.body())
                        .foregroundStyle(FondColor.State.needsCare)
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("portion-preview")
    }

    private func macroRow(_ item: MealItem) -> some View {
        HStack(spacing: FondMetrics.Space.step24) {
            macro("PRO", item.proteinGrams, FondColor.Macro.protein)
            macro("CARB", item.carbohydrateGrams, FondColor.Macro.carbohydrate)
            macro("FAT", item.fatGrams, FondColor.Macro.fat)
        }
    }

    private func macro(_ label: String, _ grams: Double?, _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            MicroLabel(label)
            Text(grams.map { "\($0.rounded().formatted(.number.precision(.fractionLength(0))))g" } ?? "\u{2014}")
                .fondType(FondTypography.value(size: 15))
                .foregroundStyle(grams == nil ? FondColor.textTertiary : color)
        }
        .accessibilityElement(children: .combine)
    }

    private func previewHeadline(for item: MealItem) -> String {
        let value = remainingBefore.map { $0 - item.calories } ?? item.calories
        return value.rounded().formatted(.number.precision(.fractionLength(0)))
    }

    private var previewCaption: String {
        remainingBefore == nil ? "kcal in this portion" : "kcal left today"
    }


    /// Switching units restates the same physical portion where the catalogue
    /// can express it, rather than carrying the number across unchanged — 150
    /// grams must not silently become 150 servings.
    private func selectUnit(_ option: FoodPortionOption) {
        guard option.unit != selectedUnit else { return }
        selectedUnit = option.unit
        amount = option.defaultAmount
    }

    private func applyInitialSelection() {
        guard selectedUnit.isEmpty else { return }
        let preferred = initialUnit.flatMap { unit in
            options.first { $0.unit == unit }
        }
        let option = preferred ?? options.first
        selectedUnit = option?.unit ?? ""
        amount = initialAmount ?? option?.defaultAmount ?? 1
    }
}
