import SwiftUI

struct MetricRow: View {
    let label: String
    let value: String
    var detail: String?

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        Group {
            if dynamicTypeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: 4) { labels }
            } else {
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    Text(label)
                    Spacer(minLength: 12)
                    VStack(alignment: .trailing, spacing: 2) { values }
                }
            }
        }
        .font(.body)
        .foregroundStyle(AppPalette.ink)
        .frame(maxWidth: .infinity, minHeight: FondTheme.minimumTapTarget, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var labels: some View {
        Text(label).foregroundStyle(AppPalette.secondaryInk)
        values
    }

    @ViewBuilder private var values: some View {
        Text(value).font(.body.monospacedDigit().weight(.semibold))
        if let detail {
            Text(detail).font(.caption).foregroundStyle(AppPalette.secondaryInk)
        }
    }
}
