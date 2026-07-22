import SwiftUI

struct ConfidenceBadge: View {
    let confidence: EstimateConfidence

    var body: some View {
        Label(confidence.rawValue.capitalized, systemImage: icon)
            .font(.caption.weight(.semibold))
            .foregroundStyle(color)
            .padding(.horizontal, 10)
            .frame(minHeight: FondTheme.minimumTapTarget)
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
        confidence == .low ? AppPalette.error : AppPalette.moss
    }
}
