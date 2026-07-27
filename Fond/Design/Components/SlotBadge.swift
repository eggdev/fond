import SwiftUI

/// The rounded B / L / D / S tile that leads a logged entry row.
struct SlotBadge: View {
    let occasion: MealOccasion
    var size: CGFloat = 36

    var body: some View {
        RoundedRectangle(cornerRadius: size * 0.3, style: .continuous)
            .fill(FondColor.hairline)
            .frame(width: size, height: size)
            .overlay {
                Text(occasion.badgeLetter)
                    .fondType(FondTypography.microLabel(emphasised: true))
                    .foregroundStyle(FondColor.brass)
            }
            // The row states the occasion in its own label; the badge repeating a
            // single letter would just add noise for a screen reader.
            .accessibilityHidden(true)
    }
}
