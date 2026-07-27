import SwiftUI

/// A calorie figure and its unit as a single run of text.
///
/// Concatenating two `Text` values keeps the numeral in Sora and the unit in
/// Hanken while producing one accessibility element that reads "650 kcal".
/// Two separate views would render identically and read as two disconnected
/// fragments — and would stop the value being addressable as one string at all.
struct CalorieValueText: View {
    let kilocalories: Double
    var numeralSize: CGFloat = 16
    var unitRatio: CGFloat = 0.72
    var color: Color = FondColor.textPrimary
    var unitColor: Color = FondColor.textTertiary

    var body: some View {
        (
            Text(formatted)
                .font(FondTypography.value(size: numeralSize).font)
                .foregroundColor(color)
            + Text(" kcal")
                .font(FondTypography.unit(forNumeralSize: numeralSize, ratio: unitRatio).font)
                .foregroundColor(unitColor)
        )
        .accessibilityLabel("\(formatted) kcal")
    }

    private var formatted: String {
        kilocalories.rounded().formatted(.number.precision(.fractionLength(0)))
    }
}
