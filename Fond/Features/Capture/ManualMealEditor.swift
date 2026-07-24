import SwiftUI

struct ManualMealEditor: View {
    @Bindable var model: MealEditorViewModel
    let didSave: (Meal) -> Void

    @Environment(\.dismiss) private var dismiss
    @FocusState private var focusedField: Field?
    @State private var isSaving = false

    private enum Field {
        case name
        case calories
        case protein
        case carbohydrate
        case fat
    }

    var body: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            EditorialScaffold(chapter: model.isEditing ? "EDIT · MANUAL MEAL" : "CAPTURE · MANUAL MEAL") {
                VStack(alignment: .leading, spacing: 12) {
                    Text(model.isEditing ? "Make the meal more accurate." : "Log what you know.")
                        .editorialTitle()
                        .accessibilityAddTraits(.isHeader)
                    Text("A useful estimate beats a missing meal. You can edit this later without adding a second copy.")
                        .editorialBody()
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("MEAL NAME")
                        .font(.caption.weight(.semibold))
                        .tracking(1.15)
                        .foregroundStyle(AppPalette.moss)
                    TextField(
                        "Meal name",
                        text: $model.mealName,
                        prompt: Text("e.g. Dinner").foregroundStyle(AppPalette.secondaryInk)
                    )
                        .font(.title3.weight(.medium))
                        .foregroundStyle(AppPalette.ink)
                        .textInputAutocapitalization(.sentences)
                        .submitLabel(.next)
                        .focused($focusedField, equals: .name)
                        .onSubmit { focusedField = .calories }
                        .padding(.vertical, 12)
                        .overlay(alignment: .bottom) {
                            Rectangle().fill(AppPalette.rule).frame(height: 1)
                        }
                        .accessibilityIdentifier("manual-meal-name")
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("CALORIES")
                        .font(.caption.weight(.semibold))
                        .tracking(1.15)
                        .foregroundStyle(AppPalette.moss)
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        TextField(
                            "Calories",
                            text: $model.caloriesText,
                            prompt: Text("0").foregroundStyle(AppPalette.secondaryInk)
                        )
                            .font(.system(.largeTitle, design: .serif, weight: .semibold))
                            .foregroundStyle(AppPalette.ink)
                            .keyboardType(.decimalPad)
                            .focused($focusedField, equals: .calories)
                            .accessibilityLabel("Calories")
                            .accessibilityIdentifier("manual-meal-calories")
                        Text("kcal")
                            .font(.title3)
                            .foregroundStyle(AppPalette.secondaryInk)
                    }
                    .padding(.vertical, 12)
                    .overlay(alignment: .bottom) {
                        Rectangle().fill(AppPalette.rule).frame(height: 1)
                    }
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("MACROS · OPTIONAL")
                        .font(.caption.weight(.semibold))
                        .tracking(1.15)
                        .foregroundStyle(AppPalette.moss)
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 14) {
                            macroField("Protein", text: $model.proteinText, field: .protein)
                            macroField("Carbs", text: $model.carbohydrateText, field: .carbohydrate)
                            macroField("Fat", text: $model.fatText, field: .fat)
                        }
                        VStack(spacing: 12) {
                            macroField("Protein", text: $model.proteinText, field: .protein)
                            macroField("Carbs", text: $model.carbohydrateText, field: .carbohydrate)
                            macroField("Fat", text: $model.fatText, field: .fat)
                        }
                    }
                    Text("Leave a value blank when it is unknown. Fond will not treat missing macros as zero.")
                        .font(.footnote)
                        .foregroundStyle(AppPalette.secondaryInk)
                }

                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundStyle(AppPalette.error)
                        .accessibilityLabel("Error: \(errorMessage)")
                }
            } action: {
                Button(model.isEditing ? "Save changes" : "Save meal") {
                    Task { await save() }
                }
                .primaryActionStyle()
                .disabled(!model.canSave || isSaving)
                .accessibilityIdentifier("manual-meal-save")
            }
        }
        .navigationTitle(model.isEditing ? "Edit meal" : "Manual meal")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") { dismiss() }
            }
            ToolbarItemGroup(placement: .keyboard) {
                Spacer()
                Button("Done") { focusedField = nil }
            }
        }
    }

    private func macroField(
        _ label: String,
        text: Binding<String>,
        field: Field
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label.uppercased())
                .font(.caption2.weight(.semibold))
                .foregroundStyle(AppPalette.secondaryInk)
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                TextField("0", text: text)
                    .keyboardType(.decimalPad)
                    .focused($focusedField, equals: field)
                    .font(.body.monospacedDigit().weight(.semibold))
                    .accessibilityIdentifier("manual-meal-\(label.lowercased())")
                Text("g")
                    .foregroundStyle(AppPalette.secondaryInk)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func save() async {
        isSaving = true
        defer { isSaving = false }
        do {
            let meal = try await model.save()
            didSave(meal)
            dismiss()
        } catch {
            // The view model publishes a specific, accessible recovery message.
        }
    }
}
