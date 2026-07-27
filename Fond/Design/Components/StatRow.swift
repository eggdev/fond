import SwiftUI

/// A label-and-value row for the divided lists in Plan and Library.
///
/// The value renders in Sora so figures line up down the right edge of a list,
/// and combines with its label into one accessibility element so VoiceOver reads
/// "Daily calories, 2,500" rather than two disconnected fragments.
struct StatRow: View {
    let label: String
    let value: String
    var detail: String?
    var valueColor: Color = FondColor.textPrimary

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: FondMetrics.Space.step12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(label)
                    .fondType(FondTypography.rowTitle())
                    .foregroundStyle(FondColor.textBodyWarm)
                if let detail {
                    Text(detail)
                        .fondType(FondTypography.metadata())
                        .foregroundStyle(FondColor.textTertiary)
                }
            }
            Spacer(minLength: 0)
            Text(value)
                .fondType(FondTypography.value())
                .foregroundStyle(valueColor)
        }
        .frame(minHeight: FondMetrics.minimumTapTarget)
        .accessibilityElement(children: .combine)
    }
}

/// A hairline divider matching the card border tone.
struct FondDivider: View {
    var body: some View {
        Rectangle()
            .fill(FondColor.border)
            .frame(height: 1)
            .accessibilityHidden(true)
    }
}
