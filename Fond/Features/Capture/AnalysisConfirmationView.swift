import SwiftUI
import UIKit

struct AnalysisConfirmationView: View {
    @Bindable var model: AnalysisViewModel
    let didConfirm: () -> Void
    let didSaveRecipe: (Recipe) -> Void

    @State private var isConfirming = false
    @State private var recipeName = ""
    @State private var savedRecipeName: String?
    @State private var actionError: String?

    var body: some View {
        EditorialScaffold(chapter: model.phase == .confirmed ? "SAVED · REVIEWED MEAL" : "REVIEW · PHOTO ESTIMATE") {
            VStack(alignment: .leading, spacing: 12) {
                Text(model.phase == .confirmed ? "This meal is yours." : "Make the estimate yours.")
                    .editorialTitle()
                    .accessibilityAddTraits(.isHeader)
                Text(model.phase == .confirmed
                     ? "Your corrections are the final record. Save this combination if you eat it often."
                     : "Fond’s estimate is only a candidate. Check portions and hidden calories before it counts toward today.")
                    .editorialBody()
            }

            if let range = model.totalRange {
                rangeSection(range)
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
                        Divider().foregroundStyle(AppPalette.rule)
                    }
                }
            }

            if !model.clarificationPrompts.isEmpty {
                VStack(alignment: .leading, spacing: 12) {
                    sectionLabel("CHECK WHAT THE CAMERA CAN’T SEE")
                    ForEach(model.clarificationPrompts, id: \.code) { prompt in
                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: "questionmark.circle.fill")
                                .foregroundStyle(AppPalette.terracotta)
                            Text(prompt.question)
                                .font(.body.weight(.medium))
                                .foregroundStyle(AppPalette.ink)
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
                    .foregroundStyle(AppPalette.error)
                    .accessibilityLabel("Error: \(actionError)")
            }
        } action: {
            if model.phase == .confirmed {
                EmptyView()
            } else {
                Button("Confirm meal") {
                    Task { await confirm() }
                }
                .primaryActionStyle()
                .disabled(isConfirming)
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
        let value = isExact
            ? "\(range.lower.formatted(.number.precision(.fractionLength(0)))) kcal"
            : "\(range.lower.formatted(.number.precision(.fractionLength(0))))–\(range.upper.formatted(.number.precision(.fractionLength(0)))) kcal"
        return VStack(alignment: .leading, spacing: 8) {
            sectionLabel(isFinal ? "REVIEWED TOTAL" : "ESTIMATED TOTAL RANGE")
            Text(value)
                .font(.system(.title, design: .serif, weight: .semibold).monospacedDigit())
                .foregroundStyle(AppPalette.ink)
            Text(isFinal
                 ? "Your confirmed corrections now own this total."
                 : "The range stays visible until you confirm your corrections.")
                .font(.footnote)
                .foregroundStyle(AppPalette.secondaryInk)
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("analysis-calorie-range")
    }

    private var recipeSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            sectionLabel("REUSE THIS MEAL")
            TextField("Recipe name", text: $recipeName, prompt: Text("e.g. Weekday lunch"))
                .textInputAutocapitalization(.words)
                .foregroundStyle(AppPalette.ink)
                .padding(.vertical, 10)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(AppPalette.rule).frame(height: 1)
                }
                .accessibilityIdentifier("recipe-name")
            Button("Save as recipe") {
                Task { await saveRecipe() }
            }
            .buttonStyle(.borderedProminent)
            .tint(AppPalette.moss)
            .disabled(recipeName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            .accessibilityIdentifier("save-as-recipe")
            if let savedRecipeName {
                Label("Saved \(savedRecipeName)", systemImage: "checkmark.circle.fill")
                    .font(.callout.weight(.semibold))
                    .foregroundStyle(AppPalette.moss)
                    .accessibilityIdentifier("recipe-saved")
            }
        }
    }

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .tracking(1.15)
            .foregroundStyle(AppPalette.moss)
    }

    private func confirm() async {
        isConfirming = true
        defer { isConfirming = false }
        do {
            try await model.confirm()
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
                    .foregroundStyle(AppPalette.secondaryInk)
                Spacer()
                Label(item.confidence.rawValue.capitalized, systemImage: confidenceIcon)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(item.confidence == .low ? AppPalette.error : AppPalette.moss)
                    .accessibilityLabel("\(item.confidence.rawValue) confidence")
            }

            field("Item", text: $name, identifier: "analysis-item-name-\(index)")
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 14) {
                    field("Amount", text: $amount, identifier: "analysis-item-amount-\(index)", keyboard: .decimalPad)
                    field("Unit", text: $unit, identifier: "analysis-item-unit-\(index)")
                    field("Calories", text: $calories, identifier: "analysis-item-calories-\(index)", keyboard: .decimalPad)
                }
                VStack(alignment: .leading, spacing: 12) {
                    field("Amount", text: $amount, identifier: "analysis-item-amount-\(index)", keyboard: .decimalPad)
                    field("Unit", text: $unit, identifier: "analysis-item-unit-\(index)")
                    field("Calories", text: $calories, identifier: "analysis-item-calories-\(index)", keyboard: .decimalPad)
                }
            }
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .top, spacing: 14) {
                    field("Protein g", text: $protein, identifier: "analysis-item-protein-\(index)", keyboard: .decimalPad)
                    field("Carbs g", text: $carbohydrate, identifier: "analysis-item-carbs-\(index)", keyboard: .decimalPad)
                    field("Fat g", text: $fat, identifier: "analysis-item-fat-\(index)", keyboard: .decimalPad)
                }
                VStack(alignment: .leading, spacing: 12) {
                    field("Protein g", text: $protein, identifier: "analysis-item-protein-\(index)", keyboard: .decimalPad)
                    field("Carbs g", text: $carbohydrate, identifier: "analysis-item-carbs-\(index)", keyboard: .decimalPad)
                    field("Fat g", text: $fat, identifier: "analysis-item-fat-\(index)", keyboard: .decimalPad)
                }
            }

            if !isReadOnly {
                Button("Save correction") {
                    Task { await persist() }
                }
                .buttonStyle(.bordered)
                .tint(AppPalette.moss)
                .accessibilityIdentifier("analysis-save-correction-\(index)")
            }
            if let statusMessage {
                Text(statusMessage)
                    .font(.footnote)
                    .foregroundStyle(statusMessage == "Correction saved" ? AppPalette.moss : AppPalette.error)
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
                .foregroundStyle(AppPalette.secondaryInk)
            TextField(label, text: text)
                .keyboardType(keyboard)
                .textFieldStyle(.plain)
                .foregroundStyle(AppPalette.ink)
                .padding(.vertical, 8)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(AppPalette.rule).frame(height: 1)
                }
                .disabled(isReadOnly)
                .accessibilityIdentifier(identifier)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var confidenceIcon: String {
        item.confidence == .low ? "exclamationmark.circle.fill" : "checkmark.circle.fill"
    }

    private func persist() async {
        guard let amountValue = Double(amount), amountValue >= 0,
              let calorieValue = Double(calories), calorieValue >= 0 else {
            statusMessage = "Enter nonnegative amount and calories"
            return
        }
        var corrected = item
        corrected.name = name.trimmingCharacters(in: .whitespacesAndNewlines)
        corrected.amount = amountValue
        corrected.unit = unit.trimmingCharacters(in: .whitespacesAndNewlines)
        corrected.calories = calorieValue
        corrected.proteinGrams = Self.optionalDouble(protein)
        corrected.carbohydrateGrams = Self.optionalDouble(carbohydrate)
        corrected.fatGrams = Self.optionalDouble(fat)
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

    private static func optionalDouble(_ text: String) -> Double? {
        text.isEmpty ? nil : Double(text)
    }
}
