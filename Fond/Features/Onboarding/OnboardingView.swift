import SwiftUI

struct OnboardingView: View {
    @Bindable var model: OnboardingViewModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            currentStep
                .id(model.step)
                .transition(reduceMotion ? .identity : .opacity.combined(with: .move(edge: .trailing)))
        }
        .tint(FondColor.brass)
        .animation(reduceMotion ? nil : .easeOut(duration: 0.28), value: model.step)
    }

    @ViewBuilder
    private var currentStep: some View {
        switch model.step {
        case .privacy:
            PrivacyView(model: model)
        case .healthAccess:
            HealthAccessView(model: model)
        case .healthImport:
            HealthImportView(model: model)
        case .unitsAndProfile:
            ProfileEntryView(model: model)
        case .targetWeight:
            TargetWeightRangeView(model: model)
        case .goalPace:
            GoalPaceView(model: model)
        case .safetyAcknowledgment:
            SafetyAcknowledgmentView(model: model)
        case .complete:
            EmptyView()
        }
    }
}

private struct PrivacyView: View {
    let model: OnboardingViewModel

    var body: some View {
        OnboardingPage(
            chapter: "01 · PRIVACY",
            title: "Your health stays yours.",
            bodyText: "Fond uses your health history on this device to shape a calorie target. Your meals, weight, and Health data aren’t sold or used for advertising.",
            footnote: "You decide what Apple Health shares. Fond still works if you say no."
        ) {
            Task { await model.continueFromPrivacy() }
        } actionLabel: {
            Text("Continue")
        }
    }
}

private struct HealthAccessView: View {
    let model: OnboardingViewModel

    var body: some View {
        OnboardingPage(
            chapter: "02 · YOUR BASELINE",
            title: "Connect the pieces you already have.",
            bodyText: "With your permission, Fond can read the Apple Health categories you choose: "
                + "weight, height, body fat, BMI, lean mass, resting and active energy, workouts, "
                + "sleep, date of birth, and biological sex.",
            footnote: "Every category is optional. Skip Apple Health or change access later in the "
                + "Health app; Fond uses only data it can read and never guesses a permission status."
        ) {
            Task { await model.requestHealthAccess() }
        } actionLabel: {
            Label("Connect Apple Health", systemImage: "heart.text.square")
        }
    }
}

private struct ProfileEntryView: View {
    @Bindable var model: OnboardingViewModel
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @State private var birthDate: Date
    @State private var biologicalSex: BiologicalSex
    @State private var heightMeters: Double
    @State private var weightKilograms: Double
    @State private var validationMessage: String?

    init(model: OnboardingViewModel) {
        self.model = model
        let profile = model.profile ?? HealthProfile(
            birthDate: Calendar.current.date(byAdding: .year, value: -35, to: .now) ?? .now,
            biologicalSex: .female,
            heightMeters: 1.70,
            weightKilograms: 75
        )
        _birthDate = State(initialValue: profile.birthDate)
        _biologicalSex = State(initialValue: profile.biologicalSex == .notSet ? .female : profile.biologicalSex)
        _heightMeters = State(initialValue: profile.heightMeters)
        _weightKilograms = State(initialValue: profile.weightKilograms)
    }

    var body: some View {
        FondScaffold(chapter: "04 · THE BASICS") {
            VStack(alignment: .leading, spacing: 12) {
                Text("Tell us enough to begin.")
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(model.requiresFallbackProfile
                     ? "These details estimate resting energy when Health can’t provide it. You can change them later."
                     : "Apple Health gave Fond a starting profile. Check it, then choose how you’d like numbers shown.")
                    .font(.body)
                    .foregroundStyle(FondColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            VStack(spacing: 0) {
                fieldRow("Units") {
                    Picker("Units", selection: $model.displayUnits) {
                        Text("Imperial").tag(DisplayUnits.imperial)
                        Text("Metric").tag(DisplayUnits.metric)
                    }
                    .pickerStyle(.segmented)
                    .frame(maxWidth: 220)
                }

                Divider().foregroundStyle(FondColor.border)

                fieldRow("Date of birth") {
                    DatePicker(
                        "Date of birth",
                        selection: $birthDate,
                        in: ...Date.now,
                        displayedComponents: .date
                    )
                    .labelsHidden()
                }

                Divider().foregroundStyle(FondColor.border)

                fieldRow("Sex used in estimate") {
                    Picker("Sex used in estimate", selection: $biologicalSex) {
                        Text("Female").tag(BiologicalSex.female)
                        Text("Male").tag(BiologicalSex.male)
                    }
                    .labelsHidden()
                }

                Divider().foregroundStyle(FondColor.border)

                fieldRow(model.displayUnits == .metric ? "Height (cm)" : "Height (in)") {
                    TextField(
                        "Height",
                        value: heightBinding,
                        format: .number.precision(.fractionLength(0...1))
                    )
                    .keyboardType(.decimalPad)
                    .foregroundStyle(FondColor.textPrimary)
                    .multilineTextAlignment(.trailing)
                    .frame(maxWidth: dynamicTypeSize.isAccessibilitySize ? .infinity : 100, alignment: .trailing)
                    .accessibilityLabel(model.displayUnits == .metric ? "Height in centimeters" : "Height in inches")
                }

                Divider().foregroundStyle(FondColor.border)

                fieldRow(model.displayUnits == .metric ? "Weight (kg)" : "Weight (lb)") {
                    TextField(
                        "Weight",
                        value: weightBinding,
                        format: .number.precision(.fractionLength(0...1))
                    )
                    .keyboardType(.decimalPad)
                    .foregroundStyle(FondColor.textPrimary)
                    .multilineTextAlignment(.trailing)
                    .frame(maxWidth: dynamicTypeSize.isAccessibilitySize ? .infinity : 100, alignment: .trailing)
                    .accessibilityLabel(model.displayUnits == .metric ? "Weight in kilograms" : "Weight in pounds")
                }
            }
            .padding(.top, 8)

            if let validationMessage {
                Text(validationMessage)
                    .font(.footnote)
                    .foregroundStyle(FondColor.State.needsCare)
                    .accessibilityLabel("Error: \(validationMessage)")
            }
        } action: {
            Button("Use these details") {
                Task {
                    do {
                        try await model.saveFallbackProfile(HealthProfile(
                            birthDate: birthDate,
                            biologicalSex: biologicalSex,
                            heightMeters: heightMeters,
                            weightKilograms: weightKilograms
                        ))
                    } catch {
                        validationMessage = "Check that each detail is complete and realistic."
                    }
                }
            }
            .primaryActionStyle()
        }
    }

    private var heightBinding: Binding<Double> {
        Binding(
            get: { model.displayUnits == .metric ? heightMeters * 100 : heightMeters * 39.370_078_74 },
            set: { heightMeters = model.displayUnits == .metric ? $0 / 100 : $0 / 39.370_078_74 }
        )
    }

    private var weightBinding: Binding<Double> {
        Binding(
            get: { model.displayUnits == .metric ? weightKilograms : weightKilograms * 2.204_622_621_8 },
            set: { weightKilograms = model.displayUnits == .metric ? $0 : $0 / 2.204_622_621_8 }
        )
    }

    private func fieldRow<Content: View>(
        _ label: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 10) {
                    Text(label)
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(FondColor.textPrimary)
                    content()
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                HStack(alignment: .center, spacing: 16) {
                    Text(label)
                        .font(.subheadline.weight(.medium))
                        .foregroundStyle(FondColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 12)
                    content()
                }
            }
        }
        .padding(.vertical, 14)
        .accessibilityElement(children: .contain)
    }
}

private struct SafetyAcknowledgmentView: View {
    @Bindable var model: OnboardingViewModel
    @State private var completionError: String?

    private var safety: TargetSafety? { model.selectedTarget?.safety }

    var body: some View {
        FondScaffold(chapter: "06 · A SAFER START") {
            VStack(alignment: .leading, spacing: 14) {
                Text(model.paceSafetyLabel)
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)

                switch safety {
                case .recommended:
                    Text("This pace keeps your first target above your estimated resting needs. Treat it as a starting point; Fond will adapt as your real trend becomes clear.")
                        .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                case .aggressive:
                    Text("This pace is more than 1% of your body weight each week. It can be harder to sustain and may not be appropriate without guidance from a qualified clinician.")
                        .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                    Button {
                        model.hasAcknowledgedAggressiveRate.toggle()
                    } label: {
                        HStack(alignment: .top, spacing: 12) {
                            Image(systemName: model.hasAcknowledgedAggressiveRate ? "checkmark.square.fill" : "square")
                                .font(.title3)
                            Text("I understand this pace is aggressive")
                                .font(.body.weight(.medium))
                                .multilineTextAlignment(.leading)
                        }
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(FondColor.textPrimary)
                    .accessibilityValue(model.hasAcknowledgedAggressiveRate ? "Checked" : "Not checked")
                case .belowRestingFloor:
                    Text("This selection would put your target below the energy your body is estimated to use at rest. Fond won’t present that as a recommended pace.")
                        .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                    if let slower = model.slowerLossRate {
                        Text("A \(slower.formatted(.number.precision(.fractionLength(0...2)))) lb weekly pace stays above that floor with the information available today.")
                            .font(.callout)
                            .foregroundStyle(FondColor.textSecondary)
                    } else {
                        Text("No supported loss pace stays above your resting needs with today’s data.")
                            .font(.callout.weight(.semibold))
                            .foregroundStyle(FondColor.textPrimary)
                            .fixedSize(horizontal: false, vertical: true)
                        Text("Start at maintenance for now. Your \(model.selectedLossRate.formatted(.number.precision(.fractionLength(0...2)))) lb weekly goal stays saved, but Fond won’t apply a calorie deficit until a safe starting target is available.")
                            .font(.callout)
                            .foregroundStyle(FondColor.textSecondary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                case nil:
                    Text("Fond needs a complete profile before it can check this pace.")
                        .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                }

                if let completionError {
                    Text(completionError)
                        .font(.footnote)
                        .foregroundStyle(FondColor.State.needsCare)
                        .accessibilityLabel("Error: \(completionError)")
                }
            }
        } action: {
            if safety == .belowRestingFloor {
                if let slower = model.slowerLossRate {
                    Button("Choose \(slower.formatted(.number.precision(.fractionLength(0...2)))) lb per week") {
                        model.chooseSlowerPace()
                    }
                    .primaryActionStyle()
                } else {
                    Button("Start at maintenance") {
                        Task {
                            do {
                                try await model.startAtMaintenanceAndComplete()
                            } catch {
                                completionError = "Fond couldn’t save your maintenance start. Try again."
                            }
                        }
                    }
                    .primaryActionStyle()
                }
            } else {
                Button("Start with this target") {
                    Task {
                        do {
                            try await model.acknowledgeSafetyAndComplete()
                        } catch OnboardingError.aggressiveRateNotAcknowledged {
                            completionError = "Acknowledge the tradeoff before continuing."
                        } catch {
                            completionError = "Fond couldn’t save your target. Try again."
                        }
                    }
                }
                .primaryActionStyle()
            }
        }
    }
}

struct OnboardingPage<ActionLabel: View>: View {
    let chapter: String
    let title: String
    let bodyText: String
    let footnote: String
    let action: () -> Void
    @ViewBuilder let actionLabel: () -> ActionLabel

    var body: some View {
        FondScaffold(chapter: chapter) {
            VStack(alignment: .leading, spacing: 18) {
                Text(title)
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(bodyText)
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                Spacer(minLength: 16)
                HStack(alignment: .top, spacing: 10) {
                    Rectangle()
                        .fill(FondColor.brass)
                        .frame(width: 18, height: 2)
                        .padding(.top, 8)
                        .accessibilityHidden(true)
                    Text(footnote)
                        .font(.footnote)
                        .foregroundStyle(FondColor.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        } action: {
            Button(action: action, label: actionLabel)
                .primaryActionStyle()
        }
    }
}
