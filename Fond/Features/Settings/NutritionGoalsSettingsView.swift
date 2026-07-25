import SwiftUI

struct NutritionGoalsSettingsView: View {
    @Bindable var model: SettingsViewModel

    @Environment(\.dismiss) private var dismiss
    @State private var minimumWeight: Double
    @State private var preferredWeight: Double
    @State private var maximumWeight: Double
    @State private var usesManualProteinTarget: Bool
    @State private var minimumProtein: Double
    @State private var preferredProtein: Double
    @State private var maximumProtein: Double
    @State private var errorMessage: String?

    init(model: SettingsViewModel) {
        self.model = model
        let weight = model.targetWeightRange
        let protein = model.proteinTarget?.range
            ?? weight.map(ProteinTargetRange.init(targetWeightRange:))
        switch model.displayUnits {
        case .imperial:
            _minimumWeight = State(initialValue: weight?.minimumPounds.rounded() ?? 165)
            _preferredWeight = State(initialValue: weight?.preferredPounds.rounded() ?? 170)
            _maximumWeight = State(initialValue: weight?.maximumPounds.rounded() ?? 175)
        case .metric:
            _minimumWeight = State(initialValue: weight?.minimumKilograms.rounded() ?? 75)
            _preferredWeight = State(initialValue: weight?.preferredKilograms.rounded() ?? 77)
            _maximumWeight = State(initialValue: weight?.maximumKilograms.rounded() ?? 79)
        }
        _usesManualProteinTarget = State(initialValue: model.proteinTarget?.source == .manual)
        _minimumProtein = State(initialValue: protein?.minimumGrams ?? 165)
        _preferredProtein = State(initialValue: protein?.preferredGrams ?? 170)
        _maximumProtein = State(initialValue: protein?.maximumGrams ?? 175)
    }

    var body: some View {
        ZStack {
            FondColor.canvas.ignoresSafeArea()
            FondScaffold(chapter: "GOALS · WEIGHT & PROTEIN") {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Define the range, not one brittle number.")
                        .fondType(FondTypography.title()).foregroundStyle(FondColor.textPrimary)
                    Text("Fond centers protein on your preferred target weight. Body composition adds context without moving your goal for you.")
                        .fondType(FondTypography.body()).foregroundStyle(FondColor.textBodyWarm)
                }

                VStack(spacing: 12) {
                    numberField("MINIMUM WEIGHT", value: $minimumWeight, unit: weightUnit)
                    numberField("PREFERRED WEIGHT", value: $preferredWeight, unit: weightUnit)
                    numberField("MAXIMUM WEIGHT", value: $maximumWeight, unit: weightUnit)
                }

                Toggle("Use a manual protein range", isOn: $usesManualProteinTarget)
                    .tint(FondColor.brass)
                    .accessibilityIdentifier("manual-protein-target-toggle")

                if usesManualProteinTarget {
                    VStack(spacing: 12) {
                        numberField("MINIMUM PROTEIN", value: $minimumProtein, unit: "g")
                        numberField("PREFERRED PROTEIN", value: $preferredProtein, unit: "g")
                        numberField("MAXIMUM PROTEIN", value: $maximumProtein, unit: "g")
                    }
                } else {
                    StatRow(label: "Suggested protein", value: suggestedProteinDescription)
                }

                if let errorMessage {
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundStyle(FondColor.State.needsCare)
                        .accessibilityLabel("Error: \(errorMessage)")
                }
            } action: {
                Button("Save nutrition goals", action: save)
                    .primaryActionStyle()
                    .accessibilityIdentifier("save-nutrition-goals")
            }
        }
        .navigationTitle("Nutrition goals")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var weightUnit: String {
        model.displayUnits == .imperial ? "lb" : "kg"
    }

    private var suggestedProteinDescription: String {
        do {
            let target = ProteinTargetRange(targetWeightRange: try weightRange())
            return "\(target.minimumGrams.formatted())–\(target.maximumGrams.formatted()) g/day · \(target.preferredGrams.formatted()) g preferred"
        } catch {
            return "Enter an ordered target-weight range"
        }
    }

    private func weightRange() throws -> TargetWeightRange {
        switch model.displayUnits {
        case .imperial:
            try TargetWeightRange(
                minimumPounds: minimumWeight,
                preferredPounds: preferredWeight,
                maximumPounds: maximumWeight
            )
        case .metric:
            try TargetWeightRange(
                minimumKilograms: minimumWeight,
                preferredKilograms: preferredWeight,
                maximumKilograms: maximumWeight
            )
        }
    }

    private func save() {
        do {
            let range = try weightRange()
            let manualProteinRange = try usesManualProteinTarget
                ? ProteinTargetRange(
                    minimumGrams: minimumProtein,
                    preferredGrams: preferredProtein,
                    maximumGrams: maximumProtein
                )
                : nil
            try model.setNutritionGoals(
                targetWeightRange: range,
                manualProteinTargetRange: manualProteinRange
            )
            dismiss()
        } catch {
            errorMessage = "Enter positive minimum, preferred, and maximum values in order."
        }
    }

    private func numberField(
        _ label: String,
        value: Binding<Double>,
        unit: String
    ) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(label)
                .font(.caption.weight(.semibold))
                .tracking(1.05)
                .foregroundStyle(FondColor.State.optimal)
            Spacer(minLength: 12)
            TextField("0", value: value, format: .number.precision(.fractionLength(0...1)))
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.trailing)
                .font(.body.monospacedDigit().weight(.semibold))
                .frame(maxWidth: 110)
            Text(unit)
                .foregroundStyle(FondColor.textSecondary)
        }
        .padding(.vertical, 10)
        .overlay(alignment: .bottom) {
            Rectangle().fill(FondColor.border).frame(height: 1)
        }
    }
}
