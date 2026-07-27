import SwiftUI

/// The day's confirmed and unresolved meal ledger, in stable chronological order.
///
/// Only confirmed meals keep the existing swipe/context edit and delete affordances.
/// Unresolved quick logs expose only their state-legal explicit actions.
struct LoggedEntriesList: View {
    let entries: [TodayLedgerEntry]
    let totalCalories: Double
    let quickLogModel: QuickLogViewModel
    let onEdit: (Meal) -> Void
    let onDelete: (Meal) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
            SectionHeader("Logged", metadata: summary)

            if entries.isEmpty {
                FondCard {
                    Text("Nothing logged yet. Meals you log will appear here.")
                        .fondType(FondTypography.body())
                        .foregroundStyle(FondColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityIdentifier("today-entries-empty")
            } else {
                FondCard(padding: 0) {
                    VStack(spacing: 0) {
                        ForEach(entries) { entry in
                            entryRow(entry)
                                .transition(.opacity)
                            if entry.id != entries.last?.id { FondDivider() }
                        }
                    }
                }
            }
        }
    }

    private var summary: String {
        let kcal = totalCalories.rounded().formatted(.number.precision(.fractionLength(0)))
        let confirmedCount = entries.reduce(into: 0) { count, entry in
            if case .confirmed = entry { count += 1 }
        }
        let unresolvedCount = entries.count - confirmedCount
        guard unresolvedCount > 0 else {
            return "\(confirmedCount) \(confirmedCount == 1 ? "entry" : "entries") · \(kcal) kcal"
        }
        return "\(confirmedCount) confirmed · \(unresolvedCount) in progress · \(kcal) kcal confirmed"
    }

    @ViewBuilder
    private func entryRow(_ entry: TodayLedgerEntry) -> some View {
        switch entry {
        case .confirmed(let meal):
            confirmedRow(meal)
        case .unresolved(let quickLog):
            QuickLogEntryRow(
                entry: quickLog,
                commandState: quickLogModel.commandState(for: quickLog.requestID),
                commandErrorMessage: quickLogModel.commandErrorMessage(for: quickLog.requestID),
                onRetry: {
                    await quickLogModel.retry(
                        requestID: quickLog.requestID,
                        mealID: quickLog.mealID
                    )
                },
                onCancel: {
                    await quickLogModel.cancel(
                        requestID: quickLog.requestID,
                        mealID: quickLog.mealID
                    )
                }
            )
        }
    }

    private func confirmedRow(_ meal: Meal) -> some View {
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
        .contextMenu {
            Button("Edit") { onEdit(meal) }
            Button("Delete", role: .destructive) { onDelete(meal) }
        }
        .accessibilityElement(children: .contain)
        .accessibilityHint("Double tap to edit. Swipe left for more actions.")
        .accessibilityIdentifier("today-meal-\(meal.id.uuidString)")
    }

    private func metadata(_ meal: Meal) -> String {
        let time = meal.consumedAt.formatted(.dateTime.hour().minute())
        guard let protein = meal.macroSummary.protein.knownGrams else { return time }
        return "\(time) · \(protein.rounded().formatted(.number.precision(.fractionLength(0))))g protein"
    }
}
