import SwiftUI

/// The one way a quantity is changed anywhere in Fond.
///
/// Quantity is the only number the product asks a person for, so it gets a
/// single idiom: a read-only figure between two 44pt targets. Nothing here
/// accepts typed input — the keyboard belongs to search queries and barcode
/// digits, not to amounts.
struct AmountStepper: View {
    let amount: Double
    let unit: String
    var step: Double = 1
    var maximum: Double = 100
    var numeralSize: CGFloat = 28
    /// Names the thing being measured, so VoiceOver reads "Amount of chicken
    /// thigh" rather than a bare number.
    var accessibilityName: String?
    let amountIdentifier: String
    let decrementIdentifier: String
    let incrementIdentifier: String
    let onChange: (Double) -> Void

    var body: some View {
        HStack(spacing: FondMetrics.Space.step16) {
            stepButton(
                systemImage: "minus",
                identifier: decrementIdentifier,
                isFilled: false,
                isEnabled: canDecrement
            )

            Text(label)
                .fondType(FondTypography.value(size: numeralSize))
                .foregroundStyle(FondColor.textPrimary)
                .frame(maxWidth: .infinity)
                .accessibilityLabel(accessibilityName.map { "Amount of \($0)" } ?? "Amount")
                .accessibilityValue(label)
                .accessibilityIdentifier(amountIdentifier)

            stepButton(
                systemImage: "plus",
                identifier: incrementIdentifier,
                isFilled: true,
                isEnabled: canIncrement
            )
        }
    }

    private var label: String {
        let formatted = amount.formatted(.number.precision(.fractionLength(0...2)))
        return unit.isEmpty ? formatted : "\(formatted) \(unit)"
    }

    private var canDecrement: Bool {
        amount - step > 0
    }

    private var canIncrement: Bool {
        amount + step <= maximum
    }

    private func stepButton(
        systemImage: String,
        identifier: String,
        isFilled: Bool,
        isEnabled: Bool
    ) -> some View {
        Button {
            guard let next = Self.stepped(
                from: amount,
                by: systemImage == "plus" ? step : -step,
                maximum: maximum
            ) else { return }
            onChange(next)
        } label: {
            Image(systemName: systemImage)
                .font(.system(size: 16, weight: .semibold))
                .frame(
                    width: FondMetrics.minimumTapTarget,
                    height: FondMetrics.minimumTapTarget
                )
                .background(Circle().fill(isFilled ? FondColor.brass : Color.clear))
                .overlay {
                    Circle().stroke(
                        isFilled ? Color.clear : FondColor.borderStrong,
                        lineWidth: 1
                    )
                }
                .foregroundStyle(isFilled ? FondColor.canvas : FondColor.textPrimary)
                .opacity(isEnabled ? 1 : 0.4)
        }
        .buttonStyle(.plain)
        .disabled(!isEnabled)
        .accessibilityLabel(systemImage == "plus" ? "Increase amount" : "Decrease amount")
        .accessibilityIdentifier(identifier)
    }
}

extension AmountStepper {
    /// Where a step lands, or `nil` when it is not allowed.
    ///
    /// The ceiling is deliberately asymmetric. An amount can arrive above it —
    /// a row written before the limit existed, or a unit change that reframed
    /// the number — and holding decrements to the ceiling too would strand the
    /// user with a value they cannot bring back into range.
    static func stepped(from amount: Double, by delta: Double, maximum: Double) -> Double? {
        let next = amount + delta
        guard next > 0 else { return nil }
        guard delta < 0 || next <= maximum else { return nil }
        return next
    }
}
