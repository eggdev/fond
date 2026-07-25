import SwiftUI

/// The ranges the trend and detail screens can be viewed over.
enum TrendRange: String, CaseIterable, Identifiable, Sendable {
    case day = "Day"
    case week = "Week"
    case month = "Month"
    case sixMonths = "6M"

    var id: Self { self }
}

/// A segmented control styled as a surface pill with a brass active segment.
///
/// Built from buttons rather than `Picker(.segmented)` because the design's fill
/// and type treatment cannot be reached through the system segmented control's
/// appearance proxy. Each segment carries its own selected state so assistive
/// technology can still report which is active.
struct RangeSelector<Option: Identifiable & Hashable>: View {
    let options: [Option]
    @Binding var selection: Option
    let title: (Option) -> String
    /// Ranges that render but cannot be chosen yet.
    var isEnabled: (Option) -> Bool = { _ in true }

    var body: some View {
        HStack(spacing: 0) {
            ForEach(options) { option in
                segment(option)
            }
        }
        .padding(FondMetrics.Space.step4)
        .background(FondColor.surface)
        .clipShape(Capsule())
        .overlay { Capsule().stroke(FondColor.border, lineWidth: 1) }
    }

    private func segment(_ option: Option) -> some View {
        let isSelected = option == selection
        let enabled = isEnabled(option)

        return Button {
            withAnimation(FondMotion.state) { selection = option }
        } label: {
            Text(title(option))
                .fondType(FondTypography.rowTitle(size: 13))
                .foregroundStyle(segmentForeground(isSelected: isSelected, enabled: enabled))
                .frame(maxWidth: .infinity)
                // The control's own 4pt inset sits outside each segment, so the
                // segment carries the remainder of the 44pt tap target.
                .frame(minHeight: FondMetrics.minimumTapTarget - FondMetrics.Space.step4 * 2)
                .background(isSelected ? FondColor.brass : .clear)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityAddTraits(isSelected ? [.isButton, .isSelected] : .isButton)
        .accessibilityHint(enabled ? "" : "Not available yet")
    }

    private func segmentForeground(isSelected: Bool, enabled: Bool) -> Color {
        guard enabled else { return FondColor.textTertiary }
        return isSelected ? FondColor.canvas : FondColor.textSecondary
    }
}
