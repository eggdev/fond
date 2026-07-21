import SwiftUI

struct TodayView: View {
    @Bindable var model: TodayViewModel
    let addMeal: () -> Void
    let editMeal: (Meal) -> Void

    @ScaledMetric(relativeTo: .largeTitle) private var remainingSize = 68
    @State private var explanationIsExpanded = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            AppPalette.paper.ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 26) {
                    header
                    guidance
                    targetSummary
                    explanation
                    meals
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 22)
                .padding(.bottom, 36)
            }
            .refreshable { await model.refresh() }
        }
        .task { await model.start() }
        .navigationTitle("Today")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
        .toolbarColorScheme(.light, for: .navigationBar)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button(action: addMeal) {
                    Label("Log a meal", systemImage: "plus.circle.fill")
                }
                .accessibilityHint("Opens manual meal entry")
                .accessibilityIdentifier("capture-manual-meal")
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("TODAY · YOUR NEXT CHOICE")
                .font(.caption.weight(.semibold))
                .tracking(1.35)
                .foregroundStyle(AppPalette.moss)
            Text("Eat for the day you’re in.")
                .editorialTitle()
                .accessibilityAddTraits(.isHeader)
        }
    }

    @ViewBuilder
    private var guidance: some View {
        if let target = model.target {
            VStack(alignment: .leading, spacing: 7) {
                Text(guidanceTitle(for: target))
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(AppPalette.ink)
                Text(guidanceBody(for: target))
                    .editorialBody()
            }
            .accessibilityElement(children: .combine)
            .accessibilityLabel("\(guidanceTitle(for: target)). \(guidanceBody(for: target))")
        } else {
            VStack(alignment: .leading, spacing: 7) {
                Text("Your target is being prepared.")
                    .font(.title3.weight(.semibold))
                    .foregroundStyle(AppPalette.ink)
                Text("You can log a meal now. Fond will keep it here while today’s guidance catches up.")
                    .editorialBody()
            }
            .accessibilityElement(children: .combine)
            .accessibilityLabel("Your target is being prepared. You can log a meal now. Fond will keep it here while today’s guidance catches up.")
        }
    }

    @ViewBuilder
    private var targetSummary: some View {
        if let target = model.target {
            VStack(alignment: .leading, spacing: 14) {
                Text(model.caloriesRemaining, format: .number.precision(.fractionLength(0)))
                    .font(.system(size: remainingSize, weight: .medium, design: .serif))
                    .foregroundStyle(AppPalette.ink)
                    .minimumScaleFactor(0.58)
                    .lineLimit(1)
                Text("calories remaining")
                    .font(.title3)
                    .foregroundStyle(AppPalette.secondaryInk)

                Divider().foregroundStyle(AppPalette.rule)

                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 24) {
                        metric("TODAY’S TARGET", value: target.targetKcal)
                        metric("LOGGED", value: model.confirmedCalories)
                    }
                    VStack(alignment: .leading, spacing: 14) {
                        metric("TODAY’S TARGET", value: target.targetKcal)
                        metric("LOGGED", value: model.confirmedCalories)
                    }
                }
            }
            .accessibilityElement(children: .combine)
            .accessibilityLabel("Today’s calorie target")
            .accessibilityValue("\(target.targetKcal.formatted(.number.precision(.fractionLength(0)))) calorie target, \(model.confirmedCalories.formatted(.number.precision(.fractionLength(0)))) logged, \(model.caloriesRemaining.formatted(.number.precision(.fractionLength(0)))) remaining")
            .accessibilityIdentifier("today-target")
        }
    }

    @ViewBuilder
    private var explanation: some View {
        if let target = model.target {
            VStack(alignment: .leading, spacing: 0) {
                Button {
                    withAnimation(reduceMotion ? nil : .easeOut(duration: 0.2)) {
                        explanationIsExpanded.toggle()
                    }
                } label: {
                    HStack(spacing: 12) {
                        Text("How Fond got today’s target")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(AppPalette.ink)
                            .multilineTextAlignment(.leading)
                        Spacer(minLength: 8)
                        Image(systemName: explanationIsExpanded ? "chevron.down" : "chevron.right")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(AppPalette.terracotta)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityValue(explanationIsExpanded ? "Expanded" : "Collapsed")
                .accessibilityIdentifier("today-target-explanation")

                if explanationIsExpanded {
                    VStack(alignment: .leading, spacing: 9) {
                        Text("Fond starts with \(target.maintenanceKcal.formatted(.number.precision(.fractionLength(0)))) estimated maintenance calories, subtracts a \(target.desiredDeficitKcal.formatted(.number.precision(.fractionLength(0)))) calorie goal, then adds \(target.activityCreditKcal.formatted(.number.precision(.fractionLength(0)))) calories for movement above your baseline.")
                            .editorialBody()
                        Text("This is guidance, not a score. Complete days help Fond compare your logged intake with your weight trend.")
                            .font(.footnote)
                            .foregroundStyle(AppPalette.secondaryInk)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.top, 10)
                    .transition(reduceMotion ? .identity : .opacity.combined(with: .move(edge: .top)))
                }
            }
        }
    }

    private var meals: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline) {
                Text("MEALS")
                    .font(.caption.weight(.semibold))
                    .tracking(1.35)
                    .foregroundStyle(AppPalette.moss)
                Spacer()
                if model.isComplete {
                    Label("Day complete", systemImage: "checkmark.circle.fill")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(AppPalette.moss)
                }
            }
            .padding(.bottom, 10)

            Divider().foregroundStyle(AppPalette.rule)

            if model.meals.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Nothing logged yet")
                        .font(.headline)
                        .foregroundStyle(AppPalette.ink)
                    Text("Start with the meal you remember best. Exactness can wait; consistency matters more.")
                        .editorialBody()
                }
                .padding(.vertical, 20)
            } else {
                ForEach(model.meals) { meal in
                    Button {
                        editMeal(meal)
                    } label: {
                        mealRow(meal)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Edit \(meal.items.first?.name ?? "meal"), \(meal.confirmedCalories.formatted(.number.precision(.fractionLength(0)))) calories")
                    .accessibilityIdentifier("today-meal-\(meal.id.uuidString)")
                    Divider().foregroundStyle(AppPalette.rule)
                }
            }


            if let errorMessage = model.errorMessage {
                Text(errorMessage)
                    .font(.footnote)
                    .foregroundStyle(AppPalette.error)
                    .padding(.top, 12)
            }
        }
    }

    private func metric(_ label: String, value: Double) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label)
                .font(.caption2.weight(.semibold))
                .tracking(0.9)
                .foregroundStyle(AppPalette.moss)
            Text("\(value.formatted(.number.precision(.fractionLength(0)))) kcal")
                .font(.body.monospacedDigit().weight(.semibold))
                .foregroundStyle(AppPalette.ink)
                .accessibilityIdentifier(label == "LOGGED" ? "today-total" : "today-target-value")
        }
        .accessibilityElement(children: .combine)
    }

    private func mealRow(_ meal: Meal) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 16) {
                mealName(meal)
                Spacer(minLength: 12)
                mealCalories(meal)
            }
            VStack(alignment: .leading, spacing: 6) {
                mealName(meal)
                mealCalories(meal)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 15)
        .contentShape(Rectangle())
    }

    private func mealName(_ meal: Meal) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(meal.items.first?.name ?? "Meal")
                .font(.body.weight(.semibold))
                .foregroundStyle(AppPalette.ink)
                .multilineTextAlignment(.leading)
            Text(meal.consumedAt, format: .dateTime.hour().minute())
                .font(.caption)
                .foregroundStyle(AppPalette.secondaryInk)
        }
    }

    private func mealCalories(_ meal: Meal) -> some View {
        Text("\(meal.confirmedCalories.formatted(.number.precision(.fractionLength(0)))) kcal")
            .font(.body.monospacedDigit().weight(.medium))
            .foregroundStyle(AppPalette.ink)
    }

    private func guidanceTitle(for target: DailyTarget) -> String {
        if model.confirmedCalories == 0 { return "Begin with what you know." }
        if model.confirmedCalories > target.targetKcal { return "Let today be complete, not perfect." }
        return "There’s room for the rest of your day."
    }

    private func guidanceBody(for target: DailyTarget) -> String {
        if model.confirmedCalories == 0 {
            return "Your target is a working estimate. Log honestly, then make the next choice ordinary."
        }
        if model.confirmedCalories > target.targetKcal {
            return "You’re above today’s estimate. No punishment or correction is needed—tomorrow starts fresh."
        }
        return "Use the remaining number as context, not a command. Hunger and how you feel still matter."
    }
}
