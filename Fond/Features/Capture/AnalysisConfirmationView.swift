import SwiftUI
import UIKit

struct AnalysisConfirmationView: View {
    @Bindable var model: AnalysisViewModel
    let didConfirm: () -> Void
    let didSaveRecipe: (Recipe) -> Void
    let foodSearch: any FoodSearching

    @State private var recipeName = ""
    @State private var savedRecipeName: String?
    @State private var actionError: String?
    @State private var correctingItem: MealItem?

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
                HStack(alignment: .firstTextBaseline) {
                    sectionLabel("INGREDIENTS & PORTIONS")
                    Spacer(minLength: FondMetrics.Space.step8)
                    if model.isResolvingNutrition {
                        MicroLabel("MATCHING", color: FondColor.brass)
                            .accessibilityLabel("Matching ingredients to the food catalogue")
                            .accessibilityIdentifier("analysis-resolving-nutrition")
                    }
                }
                ForEach(Array((model.meal?.items ?? []).enumerated()), id: \.element.id) { index, item in
                    IngredientRow(
                        item: item,
                        index: index,
                        isReadOnly: model.phase == .confirmed,
                        onAmountChange: { newAmount in
                            await changeAmount(of: item, to: newAmount)
                        },
                        onCorrect: { correctingItem = item }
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
        .sheet(item: $correctingItem) { item in
            NavigationStack {
                FoodSearchView(
                    search: foodSearch,
                    chapter: "CORRECT THIS INGREDIENT",
                    confirmVerb: "Use",
                    initialAmount: item.amount,
                    initialUnit: item.unit,
                    replacingItemID: item.id,
                    onConfirm: { corrected in
                        correctingItem = nil
                        Task { await apply(corrected) }
                    },
                    onEstimate: { name in
                        correctingItem = nil
                        await estimate(named: name, replacing: item.id)
                    }
                )
            }
        }
    }

    /// Falls back to an analyzer estimate when the catalogue has no row for the
    /// food the user named.
    private func estimate(named name: String, replacing id: UUID) async {
        do {
            try await model.replaceWithEstimate(named: name, replacing: id)
            actionError = nil
        } catch {
            actionError = "Fond could not estimate \(name)."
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

    /// Rescales one ingredient from its stored basis. A rejected amount leaves
    /// the item untouched, so a mistyped stepper tap cannot corrupt the meal.
    private func changeAmount(of item: MealItem, to newAmount: Double) async {
        do {
            try await model.updateItem(item.rescaled(toAmount: newAmount))
            actionError = nil
        } catch {
            actionError = "That amount could not be applied to \(item.name)."
        }
    }

    private func apply(_ corrected: MealItem) async {
        do {
            try await model.updateItem(corrected)
            actionError = nil
        } catch {
            actionError = "That correction could not be applied."
        }
    }
}
