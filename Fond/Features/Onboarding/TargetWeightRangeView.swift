import SwiftUI

struct TargetWeightRangeView: View {
    @Bindable var model: OnboardingViewModel

    @State private var minimum: Double
    @State private var preferred: Double
    @State private var maximum: Double
    @State private var saveError: String?

    init(model: OnboardingViewModel) {
        self.model = model
        let range = model.targetWeightRange ?? model.suggestedTargetWeightRange
        switch model.displayUnits {
        case .imperial:
            _minimum = State(initialValue: range?.minimumPounds.rounded() ?? 165)
            _preferred = State(initialValue: range?.preferredPounds.rounded() ?? 170)
            _maximum = State(initialValue: range?.maximumPounds.rounded() ?? 175)
        case .metric:
            _minimum = State(initialValue: range?.minimumKilograms.rounded() ?? 75)
            _preferred = State(initialValue: range?.preferredKilograms.rounded() ?? 77)
            _maximum = State(initialValue: range?.maximumKilograms.rounded() ?? 79)
        }
    }

    var body: some View {
        FondScaffold(chapter: "05 · YOUR RANGE") {
            VStack(alignment: .leading, spacing: 14) {
                Text("Choose the range you want to live in.")
                    .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text("Fond uses your preferred weight to center a protein range. Body composition adds context, but never moves this goal without you.")
                    .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
            }

            VStack(spacing: 14) {
                weightField("MINIMUM", value: $minimum, identifier: "target-weight-minimum")
                weightField("PREFERRED", value: $preferred, identifier: "target-weight-preferred")
                weightField("MAXIMUM", value: $maximum, identifier: "target-weight-maximum")
            }

            VStack(alignment: .leading, spacing: 8) {
                Text("PROTEIN TARGET")
                    .font(.caption.weight(.semibold))
                    .tracking(1.15)
                    .foregroundStyle(FondColor.State.optimal)
                Text(proteinPreview)
                    .font(.title3.monospacedDigit().weight(.semibold))
                    .foregroundStyle(FondColor.textPrimary)
                    .accessibilityIdentifier("protein-target-preview")
                Text(proteinRuleCopy)
                    .font(.footnote)
                    .foregroundStyle(FondColor.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            if let saveError {
                Text(saveError)
                    .font(.footnote)
                    .foregroundStyle(FondColor.State.needsCare)
                    .accessibilityLabel("Error: \(saveError)")
            }
        } action: {
            Button("Use this range") {
                do {
                    try model.saveTargetWeightRange(
                        minimum: minimum,
                        preferred: preferred,
                        maximum: maximum
                    )
                    saveError = nil
                } catch {
                    saveError = "Enter a positive range with minimum, preferred, and maximum in order."
                }
            }
            .primaryActionStyle()
            .disabled(!isValid)
            .accessibilityIdentifier("save-target-weight-range")
        }
    }

    private var isValid: Bool {
        minimum.isFinite && preferred.isFinite && maximum.isFinite
            && minimum > 0 && minimum <= preferred && preferred <= maximum
    }

    private var proteinRuleCopy: String {
        switch model.displayUnits {
        case .imperial:
            "About one gram per pound of target weight. This is a range to reach, not a ceiling."
        case .metric:
            "About 2.2 grams per kilogram of target weight. This is a range to reach, not a ceiling."
        }
    }

    private var proteinPreview: String {
        let pounds: (Double, Double, Double)
        switch model.displayUnits {
        case .imperial:
            pounds = (minimum, preferred, maximum)
        case .metric:
            pounds = (
                minimum * TargetWeightRange.poundsPerKilogram,
                preferred * TargetWeightRange.poundsPerKilogram,
                maximum * TargetWeightRange.poundsPerKilogram
            )
        }
        return "\(pounds.0.rounded().formatted())–\(pounds.2.rounded().formatted()) g/day · \(pounds.1.rounded().formatted()) g preferred"
    }

    private func weightField(
        _ label: String,
        value: Binding<Double>,
        identifier: String
    ) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 14) {
            Text(label)
                .font(.caption.weight(.semibold))
                .tracking(1.05)
                .foregroundStyle(FondColor.State.optimal)
            Spacer(minLength: 12)
            TextField("0", value: value, format: .number.precision(.fractionLength(0...1)))
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.trailing)
                .font(.title3.monospacedDigit().weight(.semibold))
                .frame(maxWidth: 120)
                .accessibilityIdentifier(identifier)
            Text(model.displayUnits == .imperial ? "lb" : "kg")
                .foregroundStyle(FondColor.textSecondary)
        }
        .padding(.vertical, 12)
        .overlay(alignment: .bottom) {
            Rectangle().fill(FondColor.border).frame(height: 1)
        }
    }
}
