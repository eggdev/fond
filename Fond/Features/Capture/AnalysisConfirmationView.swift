import SwiftUI
import UIKit

struct AnalysisConfirmationView: View {
    @Bindable var model: AnalysisViewModel
    let didConfirm: () -> Void
    let didSaveRecipe: (Recipe) -> Void

    @State private var recipeName = ""
    @State private var savedRecipeName: String?
    @State private var actionError: String?

    var body: some View {
        FondScaffold(
            chapter: model.phase == .confirmed ? "SAVED · REVIEWED MEAL" : "REVIEW · PHOTO ESTIMATE"
        ) {
            VStack(alignment: .leading, spacing: 12) {
                Text(model.phase == .confirmed ? "This meal is yours." : "Make the estimate yours.")
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(
                    model.phase == .confirmed
                        ? "Your corrections are the final record. Save this combination if you eat it often."
                        : """
                        Fond’s estimate is only a candidate. Check portions and hidden calories \
                        before it counts toward today.
                        """
                )
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            }

            if let range = model.totalRange {
                rangeSection(range)
            }

            if let summary = model.meal?.macroSummary {
                macroSection(summary)
            }

            VStack(alignment: .leading, spacing: 18) {
                sectionLabel("ITEMS & PORTIONS")
                ForEach(Array((model.meal?.items ?? []).enumerated()), id: \.element.id) { index, item in
                    EditableCandidateItem(
                        item: item,
                        index: index,
                        isReadOnly: model.phase == .confirmed,
                        save: { corrected in try await model.updateItem(corrected) }
                    )
                    if index < (model.meal?.items.count ?? 0) - 1 {
                        Divider().foregroundStyle(FondColor.border)
                    }
                }
            }

            if !model.clarificationPrompts.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    sectionLabel("CHECK WHAT THE CAMERA CAN’T SEE")
                    ForEach(model.clarificationPrompts, id: \.code) { prompt in
                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: "questionmark.circle.fill")
                                .foregroundStyle(FondColor.brass)
                            Text(prompt.question)
                                .font(.body.weight(.medium))
                                .foregroundStyle(FondColor.textPrimary)
                        }
                        .accessibilityElement(children: .combine)
                    }
                }
                .accessibilityIdentifier("analysis-hidden-calorie-prompts")
            }

            if model.phase == .confirmed {
                recipeSection
            }

            if let actionError {
                Text(actionError)
                    .font(.footnote)
                    .foregroundStyle(FondColor.State.needsCare)
                    .accessibilityLabel("Error: \(actionError)")
            }
        } action: {
            if model.phase == .confirmed {
                EmptyView()
            } else {
                Button("Confirm meal", action: confirm)
                    .primaryActionStyle()
                .accessibilityIdentifier("analysis-confirm-meal")
            }
        }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("Done") {
                    UIApplication.shared.sendAction(
                        #selector(UIResponder.resignFirstResponder),
                        to: nil,
                        from: nil,
                        for: nil
                    )
                }
            }
        }
    }

    private func rangeSection(_ range: CalorieRange) -> some View {
        let isFinal = model.phase == .confirmed
        let isExact = range.lower == range.upper
        let lower = range.lower.formatted(.number.precision(.fractionLength(0)))
        let upper = range.upper.formatted(.number.precision(.fractionLength(0)))
        let value = isExact ? "\(lower) kcal" : "\(lower)–\(upper) kcal"
        return VStack(alignment: .leading, spacing: 8) {
            sectionLabel(isFinal ? "REVIEWED TOTAL" : "ESTIMATED TOTAL RANGE")
            Text(value)
                .font(.system(.title, design: .serif, weight: .semibold).monospacedDigit())
                .foregroundStyle(FondColor.textPrimary)
            Text(isFinal
                 ? "Your confirmed corrections now own this total."
                 : "The range stays visible until you confirm your corrections.")
                .font(.footnote)
                .foregroundStyle(FondColor.textSecondary)
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("analysis-calorie-range")
    }

    private func macroSection(_ summary: MacroSummary) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            sectionLabel("MACROS")
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 22) {
                    macro("Protein", summary.protein)
                    macro("Carbs", summary.carbohydrate)
                    macro("Fat", summary.fat)
                }
                VStack(alignment: .leading, spacing: 8) {
                    macro("Protein", summary.protein)
                    macro("Carbs", summary.carbohydrate)
                    macro("Fat", summary.fat)
                }
            }
            if let reconciliation = summary.reconciliation,
               reconciliation.status == .needsReview {
                Text(reconciliation.message)
                    .font(.footnote)
                    .foregroundStyle(FondColor.State.needsCare)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("analysis-macro-reconciliation-warning")
            }
        }
        .accessibilityIdentifier("analysis-macro-summary")
    }

    private func macro(_ label: String, _ amount: MacroAmount) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label.uppercased())
                .font(.caption2.weight(.semibold))
                .tracking(0.8)
                .foregroundStyle(FondColor.State.optimal)
            Text(macroValue(amount))
            .font(.body.monospacedDigit().weight(.semibold))
            .foregroundStyle(FondColor.textPrimary)
        }
    }

    private func macroValue(_ amount: MacroAmount) -> String {
        guard let grams = amount.knownGrams else { return "Not recorded" }
        let prefix = amount.coverage.isComplete ? "" : "≥"
        return "\(prefix)\(grams.formatted(.number.precision(.fractionLength(0...1)))) g"
    }

    private var recipeSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            sectionLabel("REUSE THIS MEAL")
            TextField("Recipe name", text: $recipeName, prompt: Text("e.g. Weekday lunch"))
                .textInputAutocapitalization(.words)
                .foregroundStyle(FondColor.textPrimary)
                .padding(.vertical, 10)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(FondColor.border).frame(height: 1)
                }
                .accessibilityIdentifier("recipe-name")
            Button("Save as recipe") {
                Task { await saveRecipe() }
            }
            .buttonStyle(.borderedProminent)
            .tint(FondColor.State.optimal)
            .disabled(recipeName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            .accessibilityIdentifier("save-as-recipe")
            if let savedRecipeName {
                Label("Saved \(savedRecipeName)", systemImage: "checkmark.circle.fill")
                    .font(.callout.weight(.semibold))
                    .foregroundStyle(FondColor.State.optimal)
                    .accessibilityIdentifier("recipe-saved")
            }
        }
    }

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .tracking(1.15)
            .foregroundStyle(FondColor.State.optimal)
    }

    private func confirm() {
        do {
            try model.confirm()
            didConfirm()
        } catch {
            actionError = "Review every item before confirming this meal."
        }
    }

    private func saveRecipe() async {
        do {
            let recipe = try await model.saveRecipe(named: recipeName)
            savedRecipeName = recipe.name
            didSaveRecipe(recipe)
        } catch {
            actionError = "This recipe could not be saved. Check its name and meal values."
        }
    }
}

private struct EditableCandidateItem: View {
    let item: MealItem
    let index: Int
    let isReadOnly: Bool
    let save: (MealItem) async throws -> Void

    @State private var name: String
    @State private var amount: String
    @State private var unit: String
    @State private var calories: String
    @State private var protein: String
    @State private var carbohydrate: String
    @State private var fat: String
    @State private var statusMessage: String?

    init(
        item: MealItem,
        index: Int,
        isReadOnly: Bool,
        save: @escaping (MealItem) async throws -> Void
    ) {
        self.item = item
        self.index = index
        self.isReadOnly = isReadOnly
        self.save = save
        _name = State(initialValue: item.name)
        _amount = State(initialValue: item.amount.formatted(.number.precision(.fractionLength(0...2))))
        _unit = State(initialValue: item.unit)
        _calories = State(initialValue: item.calories.formatted(.number.precision(.fractionLength(0...1))))
        _protein = State(initialValue: Self.text(item.proteinGrams))
        _carbohydrate = State(initialValue: Self.text(item.carbohydrateGrams))
        _fat = State(initialValue: Self.text(item.fatGrams))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text("ITEM \(index + 1)")
                    .font(.caption2.weight(.bold))
                    .tracking(1)
                    .foregroundStyle(FondColor.textSecondary)
                Spacer()
                ConfidenceBadge(confidence: item.confidence)
            }
            if let provenance = item.nutritionProvenance {
                Text(provenanceDescription(provenance))
                    .font(.footnote)
                    .foregroundStyle(FondColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("analysis-item-source-\(index)")
            }

            field("Item", text: $name, identifier: "analysis-item-name-\(index)")
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 14) {
                    field(
                        "Amount",
                        text: $amount,
                        identifier: "analysis-item-amount-\(index)",
                        keyboard: .decimalPad
                    )
                    field("Unit", text: $unit, identifier: "analysis-item-unit-\(index)")
                    field(
                        "Calories",
                        text: $calories,
                        identifier: "analysis-item-calories-\(index)",
                        keyboard: .decimalPad
                    )
                }
                VStack(alignment: .leading, spacing: 12) {
                    field(
                        "Amount",
                        text: $amount,
                        identifier: "analysis-item-amount-\(index)",
                        keyboard: .decimalPad
                    )
                    field("Unit", text: $unit, identifier: "analysis-item-unit-\(index)")
                    field(
                        "Calories",
                        text: $calories,
                        identifier: "analysis-item-calories-\(index)",
                        keyboard: .decimalPad
                    )
                }
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 14) {
                    field(
                        "Protein g",
                        text: $protein,
                        identifier: "analysis-item-protein-\(index)",
                        keyboard: .decimalPad
                    )
                    field(
                        "Carbs g",
                        text: $carbohydrate,
                        identifier: "analysis-item-carbs-\(index)",
                        keyboard: .decimalPad
                    )
                    field(
                        "Fat g",
                        text: $fat,
                        identifier: "analysis-item-fat-\(index)",
                        keyboard: .decimalPad
                    )
                }
                VStack(alignment: .leading, spacing: 12) {
                    field(
                        "Protein g",
                        text: $protein,
                        identifier: "analysis-item-protein-\(index)",
                        keyboard: .decimalPad
                    )
                    field(
                        "Carbs g",
                        text: $carbohydrate,
                        identifier: "analysis-item-carbs-\(index)",
                        keyboard: .decimalPad
                    )
                    field(
                        "Fat g",
                        text: $fat,
                        identifier: "analysis-item-fat-\(index)",
                        keyboard: .decimalPad
                    )
                }
            }

            if !isReadOnly {
                Button("Save correction") {
                    Task { await persist() }
                }
                .buttonStyle(.bordered)
                .tint(FondColor.State.optimal)
                .accessibilityIdentifier("analysis-save-correction-\(index)")
            }
            if let statusMessage {
                Text(statusMessage)
                    .font(.footnote)
                    .foregroundStyle(statusMessage == "Correction saved" ? FondColor.State.optimal : FondColor.State.needsCare)
            }
        }
        .padding(.vertical, 4)
    }

    private func field(
        _ label: String,
        text: Binding<String>,
        identifier: String,
        keyboard: UIKeyboardType = .default
    ) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(label.uppercased())
                .font(.caption2.weight(.semibold))
                .foregroundStyle(FondColor.textSecondary)
            TextField(label, text: text)
                .keyboardType(keyboard)
                .textFieldStyle(.plain)
                .foregroundStyle(FondColor.textPrimary)
                .padding(.vertical, 8)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(FondColor.border).frame(height: 1)
                }
                .disabled(isReadOnly)
                .accessibilityIdentifier(identifier)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func provenanceDescription(_ provenance: NutritionProvenance) -> String {
        let source = switch provenance.sourceKind {
        case .labelObserved: "Nutrition Facts label"
        case .catalogResolved: provenance.provider ?? "Verified food catalog"
        case .modelEstimated: "Photo or description estimate"
        case .manual: "Manual entry"
        case .legacy: "Earlier saved entry"
        }
        var details = [source]
        if let basis = provenance.nutrientBasis {
            details.append(basis)
        }
        if !provenance.correctionFields.isEmpty {
            let fields = provenance.correctionFields
                .map(\.rawValue)
                .joined(separator: ", ")
            details.append("User corrected \(fields)")
        }
        return details.joined(separator: " · ")
    }

    private func persist() async {
        let normalizedName = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let normalizedUnit = unit.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !normalizedName.isEmpty,
              !normalizedUnit.isEmpty,
              let amountValue = LocalizedDecimalParser.parse(amount),
              amountValue.isFinite,
              amountValue > 0,
              let calorieValue = LocalizedDecimalParser.parse(calories),
              Self.isValidNutrient(calorieValue),
              Self.isValidOptionalNutrient(protein),
              Self.isValidOptionalNutrient(carbohydrate),
              Self.isValidOptionalNutrient(fat) else {
            statusMessage = "Enter a positive amount and nonnegative nutrition values"
            return
        }
        var corrected = item
        corrected.name = normalizedName
        corrected.amount = amountValue
        corrected.unit = normalizedUnit
        corrected.calories = calorieValue
        corrected.proteinGrams = Self.optionalDouble(protein)
        corrected.carbohydrateGrams = Self.optionalDouble(carbohydrate)
        corrected.fatGrams = Self.optionalDouble(fat)
        corrected.nutritionProvenance = item.nutritionProvenance?
            .recordingCorrections(Self.correctionFields(from: item, to: corrected))
            ?? .manual
        do {
            try await save(corrected)
            statusMessage = "Correction saved"
        } catch {
            statusMessage = "Check every corrected value"
        }
    }

    private static func text(_ value: Double?) -> String {
        value?.formatted(.number.precision(.fractionLength(0...1))) ?? ""
    }

    private static func correctionFields(
        from original: MealItem,
        to corrected: MealItem
    ) -> [NutritionCorrectionField] {
        var fields: [NutritionCorrectionField] = []
        if original.name != corrected.name { fields.append(.name) }
        if original.amount != corrected.amount { fields.append(.amount) }
        if original.unit != corrected.unit { fields.append(.unit) }
        if original.calories != corrected.calories { fields.append(.calories) }
        if original.proteinGrams != corrected.proteinGrams { fields.append(.protein) }
        if original.carbohydrateGrams != corrected.carbohydrateGrams {
            fields.append(.carbohydrate)
        }
        if original.fatGrams != corrected.fatGrams { fields.append(.fat) }
        return fields
    }

    private static func isValidNutrient(_ value: Double) -> Bool {
        value.isFinite && value >= 0 && value <= 100_000
    }

    private static func isValidOptionalNutrient(_ text: String) -> Bool {
        let normalized = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return normalized.isEmpty
            || LocalizedDecimalParser.parse(normalized).map(isValidNutrient) == true
    }

    private static func optionalDouble(_ text: String) -> Double? {
        let normalized = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return normalized.isEmpty ? nil : LocalizedDecimalParser.parse(normalized)
    }
}
