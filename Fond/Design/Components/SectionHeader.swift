import SwiftUI

/// A section title with optional right-aligned metadata — "Logged today" beside
/// "4 entries · 1,340 kcal".
struct SectionHeader: View {
    let title: String
    var metadata: String?

    init(_ title: String, metadata: String? = nil) {
        self.title = title
        self.metadata = metadata
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title)
                .fondType(FondTypography.sectionHeading())
                .foregroundStyle(FondColor.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: FondMetrics.Space.step8)
            if let metadata {
                MicroLabel(metadata)
            }
        }
    }
}
