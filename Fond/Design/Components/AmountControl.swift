import SwiftUI

/// The one way an amount is changed, in whichever form the unit deserves.
///
/// Weighed things get a stepper: 150 g is a number you nudge. Counted and
/// scooped things get two dropdowns — a whole number and a fraction — because
/// stepping is hopeless there. A quarter cup nudged by "one" lands on 1.25,
/// which is not a portion anyone meant.
struct AmountControl: View {
    let amount: Double
    let unit: String
    let style: FoodAmountStyle
    var maximum: Double = 100
    var maximumWhole: Int = 10
    var numeralSize: CGFloat = 28
    var accessibilityName: String?
    let amountIdentifier: String
    let decrementIdentifier: String
    let incrementIdentifier: String
    let onChange: (Double) -> Void

    var body: some View {
        switch style {
        case .bulk(let step):
            AmountStepper(
                amount: amount,
                unit: unit,
                step: step,
                maximum: maximum,
                numeralSize: numeralSize,
                accessibilityName: accessibilityName,
                amountIdentifier: amountIdentifier,
                decrementIdentifier: decrementIdentifier,
                incrementIdentifier: incrementIdentifier,
                onChange: onChange
            )
        case .household:
            householdControl
        }
    }

    private var whole: Int {
        guard amount.isFinite, amount > 0 else { return 0 }
        return min(maximumWhole, Int(amount.rounded(.down)))
    }

    private var fraction: FoodFraction {
        guard amount.isFinite else { return .none }
        return .nearest(to: amount - Double(Int(amount.rounded(.down))))
    }

    private var householdControl: some View {
        HStack(spacing: FondMetrics.Space.step8) {
            dropdown(
                label: "\(whole)",
                identifier: "\(amountIdentifier)-whole",
                accessibilityLabel: "Whole \(unit)",
                accessibilityValue: "\(whole)"
            ) {
                ForEach(0...maximumWhole, id: \.self) { value in
                    Button("\(value)") { commit(whole: value, fraction: fraction) }
                        .accessibilityIdentifier("\(amountIdentifier)-whole-\(value)")
                }
            }

            dropdown(
                label: fraction.label,
                identifier: "\(amountIdentifier)-fraction",
                accessibilityLabel: "Fraction of a \(unit)",
                accessibilityValue: fraction.spokenLabel
            ) {
                ForEach(FoodFraction.allCases, id: \.self) { value in
                    Button(value.label == "—" ? "None" : "\(value.label)  \(value.spokenLabel)") {
                        commit(whole: whole, fraction: value)
                    }
                    .accessibilityIdentifier("\(amountIdentifier)-fraction-\(value.token)")
                }
            }

            Text(unit)
                .fondType(FondTypography.body())
                .foregroundStyle(FondColor.textSecondary)
                .lineLimit(1)

            Spacer(minLength: 0)
        }
    }

    private func dropdown<Options: View>(
        label: String,
        identifier: String,
        accessibilityLabel: String,
        accessibilityValue: String,
        @ViewBuilder options: () -> Options
    ) -> some View {
        Menu {
            options()
        } label: {
            HStack(spacing: 4) {
                Text(label)
                    .fondType(FondTypography.value(size: numeralSize))
                    .foregroundStyle(FondColor.textPrimary)
                Image(systemName: "chevron.down")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(FondColor.textTertiary)
            }
            .padding(.horizontal, FondMetrics.Space.step12)
            .frame(minWidth: 64, minHeight: FondMetrics.minimumTapTarget)
            .background(FondColor.surface)
            .clipShape(RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: FondMetrics.Radius.chip, style: .continuous)
                    .stroke(FondColor.borderStrong, lineWidth: 1)
                    .allowsHitTesting(false)
            }
        }
        .accessibilityLabel(accessibilityLabel)
        .accessibilityValue(accessibilityValue)
        .accessibilityIdentifier(identifier)
    }

    /// Zero of something is not a portion. Picking 0 and no fraction snaps to
    /// the smallest real amount rather than silently logging nothing.
    private func commit(whole: Int, fraction: FoodFraction) {
        let combined = Double(whole) + fraction.value
        onChange(combined > 0 ? combined : FoodFraction.eighth.value)
    }
}
