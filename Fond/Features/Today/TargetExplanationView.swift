import SwiftUI

struct TargetExplanationView: View {
    let target: DailyTarget
    let lastCalibration: CalibrationDecision?

    @State private var isExpanded = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                withAnimation(reduceMotion ? nil : .easeOut(duration: 0.2)) {
                    isExpanded.toggle()
                }
            } label: {
                HStack(spacing: 12) {
                    Text("Why this number?")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(FondColor.textPrimary)
                        .multilineTextAlignment(.leading)
                    Spacer(minLength: 8)
                    Image(systemName: isExpanded ? "chevron.down" : "chevron.right")
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(FondColor.brass)
                        .accessibilityHidden(true)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityValue(isExpanded ? "Expanded" : "Collapsed")
            .accessibilityHint(isExpanded ? "Hides the target calculation" : "Shows the target calculation")
            .accessibilityIdentifier("today-target-explanation")

            if isExpanded {
                VStack(alignment: .leading, spacing: 12) {
                    Divider().foregroundStyle(FondColor.border)
                    explanationRow("Estimated maintenance", value: kcal(target.maintenanceKcal))
                    explanationRow("Planned daily deficit", value: "−\(kcal(target.desiredDeficitKcal))")
                    explanationRow("Estimated resting floor", value: kcal(target.restingFloorKcal))
                    explanationRow("Activity baseline", value: kcal(target.activeEnergyBaselineKcal))
                    explanationRow("Activity credit", value: "+\(kcal(target.activityCreditKcal))")
                    explanationRow("Last calibration", value: calibrationText)
                    explanationRow("Safety check", value: safetyText)
                    Divider().foregroundStyle(FondColor.border)
                    Text("\(kcal(target.maintenanceKcal)) − \(kcal(target.desiredDeficitKcal)) + \(kcal(target.activityCreditKcal)) = \(kcal(target.targetKcal)) today")
                        .font(.footnote.monospacedDigit().weight(.semibold))
                        .foregroundStyle(FondColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                    Text("Sleep and hunger can change Fond’s coaching context, never the target calculation. Only an eligible weekly review can regenerate future targets.")
                        .font(.footnote)
                        .foregroundStyle(FondColor.textSecondary)
                        .lineSpacing(3)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.top, 12)
                .transition(reduceMotion ? .identity : .opacity.combined(with: .move(edge: .top)))
                .accessibilityIdentifier("today-target-explanation-details")
            }
        }
    }

    private func explanationRow(_ label: String, value: String) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 16) {
                Text(label)
                    .foregroundStyle(FondColor.textSecondary)
                Spacer(minLength: 12)
                Text(value)
                    .font(.body.monospacedDigit().weight(.medium))
                    .foregroundStyle(FondColor.textPrimary)
                    .multilineTextAlignment(.trailing)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(label)
                    .font(.caption)
                    .foregroundStyle(FondColor.textSecondary)
                Text(value)
                    .font(.body.monospacedDigit().weight(.medium))
                    .foregroundStyle(FondColor.textPrimary)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(label)
        .accessibilityValue(value)
    }

    private func kcal(_ value: Double?) -> String {
        guard let value else { return "Not recorded" }
        return "\(value.formatted(.number.precision(.fractionLength(0)))) kcal"
    }

    private var calibrationText: String {
        guard let lastCalibration else { return "Not calibrated yet" }
        let change = lastCalibration.appliedChangeKcal
        let changeText = change == 0
            ? "held steady"
            : "\(change > 0 ? "+" : "")\(change.formatted(.number.precision(.fractionLength(0)))) kcal"
        return "\(lastCalibration.decidedAt.formatted(date: .abbreviated, time: .omitted)), \(changeText)"
    }

    private var safetyText: String {
        guard target.restingFloorKcal != nil else {
            return "Resting evidence not recorded"
        }
        return switch target.safety {
        case .recommended:
            "Above resting needs; pace within 1% per week"
        case .aggressive:
            "Above resting needs; pace over 1% per week"
        case .belowRestingFloor:
            "Below estimated resting needs"
        }
    }
}
