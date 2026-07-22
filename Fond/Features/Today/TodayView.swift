import SwiftUI

struct TodayView: View {
    @Bindable var model: TodayViewModel
    let addMeal: () -> Void
    let capturePhoto: () -> Void
    let editMeal: (Meal) -> Void

    @ScaledMetric(relativeTo: .largeTitle) private var remainingSize = 68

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
                    FloatingTabContentClearance()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 24)
                .padding(.top, 22)
                .padding(.bottom, 36)
            }
            .refreshable { await model.refresh() }
            .padding(.bottom, FondTheme.floatingTabContentClearance)
        }
        .task { await model.start() }
        .navigationTitle("Today")
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackground(AppPalette.paper, for: .navigationBar)
        .toolbar {
            ToolbarItemGroup(placement: .primaryAction) {
                Button(action: capturePhoto) {
                    Label("Analyze a photo", systemImage: "camera.fill")
                }
                .accessibilityHint("Opens meal and nutrition label photo capture")
                .accessibilityIdentifier("capture-photo-meal")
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
        if let guidance = model.coachGuidance {
            VStack(alignment: .leading, spacing: 16) {
                ForEach(Array(guidance.messages.enumerated()), id: \.offset) { _, message in
                    VStack(alignment: .leading, spacing: 7) {
                        Text(guidanceTitle(for: message))
                            .font(.title3.weight(.semibold))
                            .fixedSize(horizontal: false, vertical: true)
                            .foregroundStyle(AppPalette.ink)
                        Text(guidanceBody(for: message))
                            .editorialBody()
                    }
                    .accessibilityElement(children: .combine)
                    .accessibilityLabel(
                        "\(guidanceTitle(for: message)). \(guidanceBody(for: message))"
                    )
                    .accessibilityIdentifier("today-guidance-\(message.code.rawValue)")
                }
            }
        } else {
            VStack(alignment: .leading, spacing: 7) {
                Text("Your target is being prepared.")
                    .font(.title3.weight(.semibold))
                    .fixedSize(horizontal: false, vertical: true)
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
            TargetExplanationView(
                target: target,
                lastCalibration: model.lastCalibrationDecision
            )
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

    private func guidanceTitle(for message: CoachMessage) -> String {
        switch message.code {
        case .onTrack:
            "Your day is in view."
        case .expectMoreHunger:
            "Sleep was shorter than your recent baseline."
        case .targetProvisional:
            "Your target is still learning."
        case .insufficientTracking:
            "Complete days make calibration possible."
        case .targetAdjusted:
            "Your latest review is reflected here."
        }
    }

    private func guidanceBody(for message: CoachMessage) -> String {
        switch message.code {
        case .onTrack:
            let logged = kcalFact(.caloriesLogged, in: message)
            let target = kcalFact(.targetCalories, in: message)
            return "\(logged) of \(target) is logged. Use the remaining number as context, not a command."
        case .expectMoreHunger:
            let sleep = hourFact(.sleepHours, in: message)
            let baseline = hourFact(.sleepBaselineHours, in: message)
            return "You logged \(sleep) of sleep versus a recent \(baseline) baseline. This changes coaching context, never today’s target."
        case .targetProvisional:
            return "Today’s \(kcalFact(.targetCalories, in: message)) target is provisional while your evidence builds."
        case .insufficientTracking:
            let completeDays = fact(.completeDays, in: message)?
                .formatted(.number.precision(.fractionLength(0))) ?? "Not recorded"
            return "\(completeDays) complete days are recorded. Fond waits for 14 before calibrating."
        case .targetAdjusted:
            return "An eligible weekly review set today’s target to \(kcalFact(.targetCalories, in: message))."
        }
    }

    private func fact(_ key: CoachFactKey, in message: CoachMessage) -> Double? {
        message.facts.first { $0.key == key }?.value
    }

    private func kcalFact(_ key: CoachFactKey, in message: CoachMessage) -> String {
        guard let value = fact(key, in: message) else { return "Not recorded" }
        return "\(value.formatted(.number.precision(.fractionLength(0)))) kcal"
    }

    private func hourFact(_ key: CoachFactKey, in message: CoachMessage) -> String {
        guard let value = fact(key, in: message) else { return "Not recorded" }
        return "\(value.formatted(.number.precision(.fractionLength(0...1)))) hours"
    }
}
