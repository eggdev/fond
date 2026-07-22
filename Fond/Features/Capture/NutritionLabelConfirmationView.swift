import SwiftUI

struct NutritionLabelConfirmationView: View {
    @Bindable var model: AnalysisViewModel
    let didConfirm: () -> Void
    let didSaveRecipe: (Recipe) -> Void

    @State private var servingsText = "1"
    @State private var recipeName = ""
    @State private var savedRecipeName: String?
    @State private var errorMessage: String?
    @FocusState private var servingsFocused: Bool

    var body: some View {
        EditorialScaffold(chapter: model.phase == .confirmed ? "SAVED · NUTRITION LABEL" : "REVIEW · NUTRITION LABEL") {
            VStack(alignment: .leading, spacing: 12) {
                Text(model.phase == .confirmed ? "The label is counted." : "Count what you ate.")
                    .editorialTitle()
                    .accessibilityAddTraits(.isHeader)
                Text("Fond reads the printed values once. You choose consumed servings; all multiplication happens locally on this device.")
                    .editorialBody()
            }

            if let label = model.nutritionLabel {
                VStack(alignment: .leading, spacing: 12) {
                    sectionLabel("EXTRACTED SERVING")
                    metric(
                        "Serving size",
                        "\(label.servingSizeAmount.formatted(.number.precision(.fractionLength(0...2)))) \(label.servingSizeUnit)"
                    )
                    if let container = label.servingsPerContainer {
                        metric(
                            "Servings per container",
                            container.formatted(.number.precision(.fractionLength(0...2)))
                        )
                    }
                    HStack {
                        Text("Field confidence")
                            .foregroundStyle(AppPalette.ink)
                        Spacer()
                        Label(label.confidence.rawValue.capitalized, systemImage: confidenceIcon(label.confidence))
                            .foregroundStyle(label.confidence == .low ? AppPalette.error : AppPalette.moss)
                    }
                    .font(.callout.weight(.semibold))
                }
                .accessibilityIdentifier("label-extracted-serving")

                VStack(alignment: .leading, spacing: 10) {
                    sectionLabel("CONSUMED SERVINGS")
                    TextField("Consumed servings", text: $servingsText)
                        .font(.system(.title, design: .serif, weight: .semibold).monospacedDigit())
                        .foregroundStyle(AppPalette.ink)
                        .keyboardType(.decimalPad)
                        .focused($servingsFocused)
                        .padding(.vertical, 10)
                        .overlay(alignment: .bottom) {
                            Rectangle().fill(AppPalette.rule).frame(height: 1)
                        }
                        .disabled(model.phase == .confirmed)
                        .accessibilityIdentifier("label-consumed-servings")
                    if model.phase != .confirmed {
                        Button("Update servings") { updateServings() }
                            .buttonStyle(.bordered)
                            .tint(AppPalette.moss)
                            .accessibilityIdentifier("label-update-servings")
                    }
                }

                if let totals = model.labelTotals {
                    VStack(alignment: .leading, spacing: 12) {
                        sectionLabel("LOCAL TOTAL")
                        Text("\(totals.calories.formatted(.number.precision(.fractionLength(0...1)))) kcal")
                            .font(.system(.largeTitle, design: .serif, weight: .semibold).monospacedDigit())
                            .foregroundStyle(AppPalette.ink)
                            .accessibilityIdentifier("label-total-calories")
                        ViewThatFits(in: .horizontal) {
                            HStack(spacing: 22) {
                                macro("Protein", totals.proteinGrams)
                                macro("Carbs", totals.carbohydrateGrams)
                                macro("Fat", totals.fatGrams)
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                macro("Protein", totals.proteinGrams)
                                macro("Carbs", totals.carbohydrateGrams)
                                macro("Fat", totals.fatGrams)
                            }
                        }
                    }
                    .accessibilityElement(children: .contain)
                    .accessibilityIdentifier("label-local-totals")
                }
            }

            if model.phase == .confirmed {
                VStack(alignment: .leading, spacing: 12) {
                    sectionLabel("REUSE THIS LABEL")
                    TextField("Recipe name", text: $recipeName, prompt: Text("e.g. Yogurt cup"))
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
                            .foregroundStyle(AppPalette.moss)
                            .accessibilityIdentifier("recipe-saved")
                    }
                }
            }

            if let errorMessage {
                Text(errorMessage)
                    .font(.footnote)
                    .foregroundStyle(AppPalette.error)
                    .accessibilityLabel("Error: \(errorMessage)")
                    .accessibilityIdentifier("label-servings-error")
            }
        } action: {
            if model.phase == .confirmed {
                EmptyView()
            } else {
                Button("Confirm label meal") {
                    Task { await confirm() }
                }
                .primaryActionStyle()
                .accessibilityIdentifier("label-confirm-meal")
            }
        }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("Done") { servingsFocused = false }
            }
        }
    }

    private func metric(_ label: String, _ value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(label).foregroundStyle(AppPalette.secondaryInk)
            Spacer()
            Text(value)
                .font(.body.monospacedDigit().weight(.semibold))
                .foregroundStyle(AppPalette.ink)
        }
        .accessibilityElement(children: .combine)
    }

    private func macro(_ label: String, _ value: Double?) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label.uppercased())
                .font(.caption2.weight(.semibold))
                .foregroundStyle(AppPalette.secondaryInk)
            Text(value.map { "\($0.formatted(.number.precision(.fractionLength(0...1)))) g" } ?? "Not read")
                .font(.callout.monospacedDigit().weight(.medium))
                .foregroundStyle(AppPalette.ink)
        }
        .accessibilityElement(children: .combine)
    }

    private func sectionLabel(_ text: String) -> some View {
        Text(text)
            .font(.caption.weight(.semibold))
            .tracking(1.15)
            .foregroundStyle(AppPalette.moss)
    }

    private func confidenceIcon(_ confidence: EstimateConfidence) -> String {
        confidence == .low ? "exclamationmark.circle.fill" : "checkmark.circle.fill"
    }

    private func updateServings() {
        guard let servings = Double(servingsText) else {
            errorMessage = "Enter a value from 0.01 to 100 servings."
            return
        }
        do {
            try model.setConsumedServings(servings)
            errorMessage = nil
            servingsFocused = false
        } catch {
            errorMessage = "Enter a value from 0.01 to 100 servings."
        }
    }

    private func confirm() async {
        updateServings()
        guard errorMessage == nil else { return }
        do {
            try await model.confirm()
            didConfirm()
        } catch {
            errorMessage = "The label values could not be confirmed."
        }
    }

    private func saveRecipe() async {
        do {
            let recipe = try await model.saveRecipe(named: recipeName)
            savedRecipeName = recipe.name
            didSaveRecipe(recipe)
        } catch {
            errorMessage = "This recipe could not be saved."
        }
    }
}
