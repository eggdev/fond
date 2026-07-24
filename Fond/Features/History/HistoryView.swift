import SwiftUI

struct HistoryView: View {
    @Bindable var model: HistoryViewModel
    let editMeal: (Meal) -> Void

    @State private var mealPendingDeletion: Meal?
    @State private var completionChangeInFlight: String?

    var body: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 28) {
                    header
                    if model.days.isEmpty {
                        emptyState
                    } else {
                        ForEach(model.days) { day in
                            daySection(day)
                        }
                    }
                    if let errorMessage = model.errorMessage {
                        Text(errorMessage)
                            .font(.footnote)
                            .foregroundStyle(AppPalette.error)
                            .accessibilityLabel("History error: \(errorMessage)")
                            .accessibilityIdentifier("history-error")
                    }
                    FloatingTabContentClearance()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 22)
                .padding(.bottom, 36)
            }
            .refreshable { await model.refresh() }
        }
        .task { await model.start() }
        .navigationTitle("History")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
        .alert(
            "Delete this meal?",
            isPresented: deletionIsPresented,
            presenting: mealPendingDeletion
        ) { meal in
            Button("Delete meal", role: .destructive) {
                Task {
                    do {
                        try await model.deleteMeal(id: meal.id)
                    } catch {
                        // The model keeps the existing row and publishes a retry message.
                    }
                }
            }
            Button("Keep meal", role: .cancel) {}
        } message: { meal in
            Text("\(meal.items.first?.name ?? "This meal") and its items will be removed from this day.")
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("HISTORY · THE RECORD")
                .font(.caption.weight(.semibold))
                .tracking(1.35)
                .foregroundStyle(AppPalette.moss)
            Text("Days you can stand behind.")
                .editorialTitle()
                .accessibilityAddTraits(.isHeader)
            Text("Edit the record freely. Mark a day complete only when it represents everything you ate; only those days teach Fond’s calibration.")
                .editorialBody()
        }
    }

    private var emptyState: some View {
        VStack(alignment: .leading, spacing: 10) {
            Rectangle()
                .fill(AppPalette.terracotta)
                .frame(width: 32, height: 3)
                .accessibilityHidden(true)
            Text("Your first day will appear here.")
                .font(.title3.weight(.semibold))
                .foregroundStyle(AppPalette.ink)
            Text("Log a meal from Today. History keeps the day it was saved to, even if your time zone changes later.")
                .editorialBody()
        }
        .padding(.top, 10)
    }

    private func daySection(_ day: MealHistoryDay) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 10) {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline, spacing: 16) {
                        dayHeading(day)
                        Spacer(minLength: 12)
                        dayTotal(day)
                    }
                    VStack(alignment: .leading, spacing: 6) {
                        dayHeading(day)
                        dayTotal(day)
                    }
                }

                Text(macroSummary(day.macroSummary))
                    .font(.footnote.monospacedDigit())
                    .foregroundStyle(AppPalette.secondaryInk)
                    .accessibilityIdentifier("history-day-macros")

                Button {
                    guard completionChangeInFlight == nil else { return }
                    completionChangeInFlight = day.localDay
                    Task {
                        defer { completionChangeInFlight = nil }
                        do {
                            try await model.setComplete(!day.isComplete, on: day.localDay)
                        } catch {
                            // The model preserves the prior completion state and publishes recovery.
                        }
                    }
                } label: {
                    Label(
                        day.isComplete ? "Marked complete" : "Mark day complete",
                        systemImage: day.isComplete ? "checkmark.circle.fill" : "circle"
                    )
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(day.isComplete ? AppPalette.moss : AppPalette.terracotta)
                }
                .buttonStyle(.plain)
                .disabled(completionChangeInFlight != nil)
                .accessibilityLabel(day.isComplete ? "Mark day incomplete" : "Mark day complete")
                .accessibilityHint(day.isComplete
                    ? "Removes this day from calibration"
                    : "Includes this day in calibration")
                .accessibilityIdentifier("history-complete-\(day.localDay)")

                Text(day.isComplete
                    ? "Included in calibration. Tap again if this day is missing anything."
                    : "Incomplete by default. It will not affect calibration.")
                    .font(.footnote)
                    .foregroundStyle(AppPalette.secondaryInk)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.bottom, 14)

            Divider().foregroundStyle(AppPalette.rule)

            if day.meals.isEmpty {
                Text("No confirmed meals")
                    .font(.body)
                    .foregroundStyle(AppPalette.secondaryInk)
                    .padding(.vertical, 16)
            } else {
                ForEach(day.meals) { meal in
                    HStack(alignment: .center, spacing: 8) {
                        Button {
                            editMeal(meal)
                        } label: {
                            mealRow(meal)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Edit \(meal.items.first?.name ?? "meal")")
                        .accessibilityIdentifier("history-edit-\(meal.id.uuidString)")

                        Button(role: .destructive) {
                            mealPendingDeletion = meal
                        } label: {
                            Image(systemName: "trash")
                                .font(.body.weight(.semibold))
                                .foregroundStyle(AppPalette.error)
                                .frame(minWidth: 44, minHeight: 44)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Delete \(meal.items.first?.name ?? "meal")")
                        .accessibilityIdentifier("history-delete-\(meal.id.uuidString)")
                    }
                    Divider().foregroundStyle(AppPalette.rule)
                }
            }
        }
        .accessibilityIdentifier("history-day-\(day.localDay)")
    }

    private func dayHeading(_ day: MealHistoryDay) -> some View {
        Text(displayDate(day.localDay))
            .font(.system(.title2, design: .serif, weight: .semibold))
            .foregroundStyle(AppPalette.ink)
    }

    private func dayTotal(_ day: MealHistoryDay) -> some View {
        Text("\(day.confirmedCalories.formatted(.number.precision(.fractionLength(0)))) kcal")
            .font(.body.monospacedDigit().weight(.semibold))
            .foregroundStyle(AppPalette.ink)
            .accessibilityIdentifier("history-day-total")
    }

    private func mealRow(_ meal: Meal) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 14) {
                Text(meal.items.first?.name ?? "Meal")
                    .font(.body.weight(.semibold))
                Spacer(minLength: 10)
                Text("\(meal.confirmedCalories.formatted(.number.precision(.fractionLength(0)))) kcal")
                    .font(.body.monospacedDigit())
                Text(macroSummary(meal.macroSummary))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(AppPalette.secondaryInk)
            }
            VStack(alignment: .leading, spacing: 5) {
                Text(meal.items.first?.name ?? "Meal")
                    .font(.body.weight(.semibold))
                Text("\(meal.confirmedCalories.formatted(.number.precision(.fractionLength(0)))) kcal")
                    .font(.body.monospacedDigit())
                Text(macroSummary(meal.macroSummary))
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(AppPalette.secondaryInk)
            }
        }
        .foregroundStyle(AppPalette.ink)
        .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
        .contentShape(Rectangle())
    }

    private func macroSummary(_ summary: MacroSummary) -> String {
        [
            macro("P", summary.protein),
            macro("C", summary.carbohydrate),
            macro("F", summary.fat),
        ].joined(separator: " · ")
    }

    private func macro(_ label: String, _ amount: MacroAmount) -> String {
        guard let grams = amount.knownGrams else { return "\(label) ?" }
        let prefix = amount.coverage.isComplete ? "" : "≥"
        return "\(label) \(prefix)\(grams.formatted(.number.precision(.fractionLength(0...1))))g"
    }

    private var deletionIsPresented: Binding<Bool> {
        Binding(
            get: { mealPendingDeletion != nil },
            set: { if !$0 { mealPendingDeletion = nil } }
        )
    }

    private func displayDate(_ localDay: String) -> String {
        let parts = localDay.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3,
              let date = Calendar(identifier: .gregorian).date(from: DateComponents(
                year: parts[0],
                month: parts[1],
                day: parts[2]
              ))
        else { return localDay }
        return date.formatted(.dateTime.weekday(.wide).month(.wide).day())
    }
}
