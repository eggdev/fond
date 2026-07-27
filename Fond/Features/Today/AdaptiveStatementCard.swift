import SwiftUI

/// The coach's statement for the day, in its quiet and full forms.
///
/// There is no dismiss affordance. The design is explicit that adjustments are
/// reversible, not dismissible — "Keep my targets" reverts, and acknowledging
/// collapses the card to a one-line receipt for the rest of the day.
struct AdaptiveStatementCard: View {
    let title: String
    let message: String
    let isAcknowledged: Bool
    let onAccept: () -> Void
    let onRevert: () -> Void

    var body: some View {
        if isAcknowledged {
            quiet
        } else {
            full
        }
    }

    private var quiet: some View {
        FondCard(radius: FondMetrics.Radius.card - 4, padding: 14) {
            HStack(alignment: .top, spacing: FondMetrics.Space.step8) {
                Circle()
                    .fill(FondColor.State.optimal)
                    .frame(width: 7, height: 7)
                    .padding(.top, 5)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) {
                    Text(title)
                        .fondType(FondTypography.rowTitle())
                        .foregroundStyle(FondColor.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                    Text(message)
                        .fondType(FondTypography.body(size: 14.5))
                        .foregroundStyle(FondColor.textBodyWarm)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: FondMetrics.Space.step8)
                MicroLabel("Why")
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("today-adaptive-quiet")
    }

    private var full: some View {
        FondCard(surface: .raised, padding: 18) {
            VStack(alignment: .leading, spacing: FondMetrics.Space.step12) {
                HStack(spacing: FondMetrics.Space.step8) {
                    Circle()
                        .fill(FondColor.brass)
                        .frame(width: 7, height: 7)
                        .accessibilityHidden(true)
                    MicroLabel("Adjusted for you", color: FondColor.brass)
                }

                Text(title)
                    .fondType(FondTypography.sectionHeading(size: 18))
                    .foregroundStyle(FondColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)

                Text(message)
                    .fondType(FondTypography.body())
                    .foregroundStyle(FondColor.textBodyWarm)
                    .fixedSize(horizontal: false, vertical: true)

                HStack(spacing: FondMetrics.Space.step8) {
                    Button("Sounds good", action: onAccept)
                        .primaryActionStyle()
                        .accessibilityIdentifier("today-adaptive-accept")
                    Button("Keep my targets", action: onRevert)
                        .outlinedActionStyle()
                        .accessibilityIdentifier("today-adaptive-revert")
                }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("today-adaptive-full")
    }
}
