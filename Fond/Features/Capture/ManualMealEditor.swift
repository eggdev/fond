import SwiftUI

struct ManualMealEditor: View {
    @Bindable var model: MealEditorViewModel
    let didSave: (Meal) -> Void

    @Environment(\.dismiss) private var dismiss
    @FocusState private var focusedField: Field?

    private enum Field {
        case name
        case calories
        case protein
        case carbohydrate
        case fat
    }

    var body: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            FondScaffold(chapter: model.isEditing ? "EDIT · MANUAL MEAL" : "CAPTURE · MANUAL MEAL") {
                VStack(alignment: .leading, spacing: 12) {
                    Text(model.isEditing ? "Make the meal more accurate." : "Log what you know.")
                        .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    Text(
                        "A useful estimate beats a missing meal. You can edit this later without adding a second copy."
                    )
                        .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("MEAL NAME")
                        .font(.caption.weight(.semibold))
                        .tracking(1.15)
                        .foregroundStyle(FondColor.State.optimal)
                    TextField(
                        "Meal name",
                        text: $model.mealName,
                        prompt: Text("e.g. Dinner").foregroundStyle(FondColor.textSecondary)
                    )
                        .font(.title3.weight(.medium))
                        .foregroundStyle(FondColor.textPrimary)
                        .textInputAutocapitalization(.sentences)
                        .submitLabel(.next)
                        .focused($focusedField, equals: .name)
                        .onSubmit { focusedField = .calories }
                        .padding(.vertical, 12)
                        .overlay(alignment: .bottom) {
                            Rectangle().fill(FondColor.border).frame(height: 1)
                        }
                        .accessibilityIdentifier("manual-meal-name")
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("CALORIES")
                        .font(.caption.weight(.semibold))
                        .tracking(1.15)
                        .foregroundStyle(FondColor.State.optimal)
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        TextField(
                            "Calories",
                            text: $model.caloriesText,
                            prompt: Text("0").foregroundStyle(FondColor.textSecondary)
                        )
                            .font(.system(.largeTitle, design: .serif, weight: .semibold))
                            .foregroundStyle(FondColor.textPrimary)
                            .keyboardType(.decimalPad)
                            .focused($focusedField, equals: .calories)
                            .accessibilityLabel("Calories")
                            .accessibilityIdentifier("manual-meal-calories")
                        Text("kcal")
                            .font(.title3)
                            .foregroundStyle(FondColor.textSecondary)
                    }
                    .padding(.vertical, 12)
                    .overlay(alignment: .bottom) {
                        Rectangle().fill(FondColor.border).frame(height: 1)
                    }
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("MACROS · OPTIONAL")
                        .font(.caption.weight(.semibold))
                        .tracking(1.15)
                        .foregroundStyle(FondColor.State.optimal)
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
                        .foregroundStyle(FondColor.textSecondary)
                }

                if let errorMessage = model.errorMessage {
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundStyle(FondColor.State.needsCare)
                        .accessibilityLabel("Error: \(errorMessage)")
                }
            } action: {
                Button(model.isEditing ? "Save changes" : "Save meal") {
                    Task { await save() }
                }
                .primaryActionStyle()
                .disabled(!model.canSave || model.isSaving)
                .accessibilityIdentifier("manual-meal-save")
            }
        }
        .navigationTitle(model.isEditing ? "Edit meal" : "Manual meal")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(FondColor.canvas, for: .navigationBar)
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
                .foregroundStyle(FondColor.textSecondary)
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                TextField("0", text: text)
                    .keyboardType(.decimalPad)
                    .focused($focusedField, equals: field)
                    .font(.body.monospacedDigit().weight(.semibold))
                    .accessibilityIdentifier("manual-meal-\(label.lowercased())")
                Text("g")
                    .foregroundStyle(FondColor.textSecondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func save() async {
        do {
            let meal = try await model.save()
            didSave(meal)
            dismiss()
        } catch {
            // The view model publishes a specific, accessible recovery message.
        }
    }
}
