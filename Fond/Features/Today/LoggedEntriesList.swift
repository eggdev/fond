import SwiftUI

/// The day's logged meals, chronologically.
///
/// Swipe actions are the design's intent for this list. Delete routes through a
/// confirmation because a swipe is far easier to trigger by accident than a
/// button, and a deleted meal is not recoverable from here.
struct LoggedEntriesList: View {
    let meals: [Meal]
    let totalCalories: Double
    let onEdit: (Meal) -> Void
    let onDelete: (Meal) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            SectionHeader("Logged", metadata: summary)

            if meals.isEmpty {
                FondCard {
                    Text("Nothing logged yet. Use the button below to add your first meal.")
                        .fondType(FondTypography.body())
                        .foregroundStyle(FondColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityIdentifier("today-entries-empty")
            } else {
                FondCard(padding: 0) {
                    VStack(spacing: 0) {
                        ForEach(Array(meals.enumerated()), id: \.element.id) { index, meal in
                            row(meal)
                            if index < meals.count - 1 { FondDivider() }
                        }
                    }
                }
            }
        }
    }

    private var summary: String {
        let kcal = totalCalories.rounded().formatted(.number.precision(.fractionLength(0)))
        return "\(meals.count) \(meals.count == 1 ? "entry" : "entries") · \(kcal) kcal"
    }

    private func row(_ meal: Meal) -> some View {
        let occasion = MealOccasion(consumedAt: meal.consumedAt)

        return SwipeActionRow(
            onEdit: { onEdit(meal) },
            onDelete: { onDelete(meal) },
            editLabel: "Edit \(meal.items.first?.name ?? "meal")",
            deleteLabel: "Delete \(meal.items.first?.name ?? "meal")"
        ) {
            HStack(spacing: FondMetrics.Space.step12) {
                SlotBadge(occasion: occasion)

                VStack(alignment: .leading, spacing: 2) {
                    Text(meal.items.first?.name ?? "Meal")
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                    Text(metadata(meal))
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textTertiary)
                }

                Spacer(minLength: 0)

                CalorieValueText(kilocalories: meal.confirmedCalories)
            }
            .padding(FondMetrics.Space.step16)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .contentShape(Rectangle())
            .onTapGesture { onEdit(meal) }
        }
        // The swipe is the designed gesture; the context menu is the same two
        // actions through a standard affordance, which keyboard users, Switch
        // Control, and VoiceOver can all reach without performing a drag.
        .contextMenu {
            Button("Edit") { onEdit(meal) }
            Button("Delete", role: .destructive) { onDelete(meal) }
        }
        // Contained rather than combined: the calorie figure stays its own
        // element, so it is announced — and addressable — as "650 kcal" instead
        // of being swallowed into one long row sentence.
        .accessibilityElement(children: .contain)
        .accessibilityHint("Double tap to edit. Swipe left for more actions.")
        .accessibilityIdentifier("today-meal-\(meal.id.uuidString)")
    }

    private func metadata(_ meal: Meal) -> String {
        let time = meal.consumedAt.formatted(.dateTime.hour().minute())
        guard let protein = meal.macroSummary.protein.knownGrams else { return time }
        return "\(time) · \(protein.rounded().formatted(.number.precision(.fractionLength(0))))g protein"
    }

    private func accessibilityLabel(_ meal: Meal, occasion: MealOccasion) -> String {
        let kcal = meal.confirmedCalories.rounded().formatted(.number.precision(.fractionLength(0)))
        return "\(occasion.rawValue). \(meal.items.first?.name ?? "Meal"), \(kcal) calories, \(metadata(meal))."
    }
}
