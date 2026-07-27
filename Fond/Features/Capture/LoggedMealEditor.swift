import SwiftUI

/// The screen behind swipe-to-edit on a logged entry.
///
/// Deliberately the same row as the confirmation screen, so correcting a meal
/// an hour later works exactly like correcting it at capture time.
struct LoggedMealEditor: View {
    @State var model: LoggedMealEditorViewModel
    let foodSearch: any FoodSearching
    let didSave: (Meal) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var correctingItem: MealItem?

    var body: some View {
        FondScaffold(chapter: "EDIT LOGGED MEAL") {
            VStack(alignment: .leading, spacing: FondMetrics.Space.section) {
                header
                items
                if let message = model.errorMessage {
                    Text(message)
                        .fondType(FondTypography.body())
                        .foregroundStyle(FondColor.State.needsCare)
                        .accessibilityLabel("Error: \(message)")
                        .accessibilityIdentifier("logged-meal-error")
                }
            }
        } action: {
            Button("Save changes") {
                Task { await save() }
            }
            .primaryActionStyle()
            .disabled(model.canSave == false)
            .accessibilityIdentifier("logged-meal-save")
        }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel") { dismiss() }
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
                        model.replace(corrected)
                    },
                    onEstimate: { name in
                        correctingItem = nil
                        await model.replaceWithEstimate(named: name, replacing: item.id)
                    }
                )
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step8) {
            Text("Adjust what you had")
                .fondType(FondTypography.title())
                .foregroundStyle(FondColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Text("Change an amount, or swap an ingredient Fond got wrong. Nutrition updates from the source.")
                .fondType(FondTypography.body())
                .foregroundStyle(FondColor.textBodyWarm)
                .fixedSize(horizontal: false, vertical: true)
            CalorieValueText(kilocalories: model.meal.confirmedCalories, numeralSize: 30)
                .accessibilityIdentifier("logged-meal-total")
        }
    }

    private var items: some View {
        VStack(alignment: .leading, spacing: 18) {
            SectionHeader("Ingredients", metadata: "\(model.meal.items.count) ITEMS")
            ForEach(Array(model.meal.items.enumerated()), id: \.element.id) { index, item in
                IngredientRow(
                    item: item,
                    index: index,
                    isReadOnly: false,
                    onAmountChange: { newAmount in
                        model.changeAmount(of: item, to: newAmount)
                    },
                    onCorrect: { correctingItem = item }
                )
                if index < model.meal.items.count - 1 {
                    FondDivider()
                }
            }
        }
    }

    private func save() async {
        do {
            let saved = try await model.save()
            didSave(saved)
            dismiss()
        } catch {
            // The view model publishes its own recovery message.
        }
    }
}
