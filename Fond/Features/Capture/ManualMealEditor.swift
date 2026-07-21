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
                        prompt: Text("e.g. Dinner").foregroundStyle(AppPalette.secondaryInk.opacity(0.72))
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
                            prompt: Text("0").foregroundStyle(AppPalette.secondaryInk.opacity(0.72))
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
                .opacity(model.canSave && !isSaving ? 1 : 0.48)
                .accessibilityIdentifier("manual-meal-save")
            }
        }
        .navigationTitle(model.isEditing ? "Edit meal" : "Manual meal")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
        .toolbarColorScheme(.light, for: .navigationBar)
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
