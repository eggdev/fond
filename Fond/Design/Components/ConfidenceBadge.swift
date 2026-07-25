import SwiftUI

/// How confident an estimate is, on the semantic state palette.
///
/// Low confidence uses `needsCare` rather than an error tone: an uncertain
/// estimate is not a mistake, and the app never frames it as one.
struct ConfidenceBadge: View {
    let confidence: EstimateConfidence

    var body: some View {
        Label(confidence.rawValue.capitalized, systemImage: icon)
            .fondType(FondTypography.metadata())
            .foregroundStyle(color)
            .padding(.horizontal, FondMetrics.Space.step8)
            .frame(minHeight: FondMetrics.minimumTapTarget)
            .accessibilityLabel("\(confidence.rawValue) confidence")
    }

    private var icon: String {
        switch confidence {
        case .low: "questionmark.circle.fill"
        case .medium: "circle.lefthalf.filled"
        case .high: "checkmark.circle.fill"
        }
    }

    private var color: Color {
        switch confidence {
        case .low: FondColor.State.needsCare
        case .medium: FondColor.State.watch
        case .high: FondColor.State.optimal
        }
    }
}
