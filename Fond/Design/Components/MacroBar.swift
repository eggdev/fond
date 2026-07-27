import SwiftUI

/// One macro channel's progress bar: a hairline track with a channel-coloured fill.
///
/// The fill clamps at full width while the value above it is free to read past
/// target. That split is deliberate — the bar answers "how full", the number
/// answers "how much", and letting the bar overflow its track would say neither.
struct MacroBar: View {
    let value: Double
    let target: Double
    let channel: Color
    var height: CGFloat = 6

    /// Fraction of the target reached, clamped to the track. A non-positive or
    /// non-finite target yields an empty bar rather than a divide-by-zero.
    var fillFraction: Double {
        guard target > 0, target.isFinite, value.isFinite, value > 0 else { return 0 }
        return min(value / target, 1)
    }

    /// Whether the value has passed its target. Callers use this to colour the
    /// numeral; the bar itself stays clamped.
    var isOverTarget: Bool {
        guard target > 0, target.isFinite, value.isFinite else { return false }
        return value > target
    }

    var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(FondColor.hairline)
                Capsule()
                    .fill(channel)
                    .frame(width: proxy.size.width * fillFraction)
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }
}
