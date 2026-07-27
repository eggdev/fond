import SwiftUI

/// Small pill and rounded-rect labels: mode selectors, unit pickers, and the
/// `SOON` / `COMING SOON` markers on surfaces that are not built yet.
struct Chip: View {
    enum Style {
        /// Selected state — brass fill, ink text.
        case filled
        /// The brightest brass, for the active unit chip.
        case highlighted
        /// Unselected but available.
        case outlined
        /// Present but unavailable, as in `SOON`.
        case muted
    }

    let text: String
    var style: Style = .outlined
    var radius: CGFloat = FondMetrics.Radius.chip

    init(_ text: String, style: Style = .outlined, radius: CGFloat = FondMetrics.Radius.chip) {
        self.text = text
        self.style = style
        self.radius = radius
    }

    var body: some View {
        Text(text.uppercased())
            .fondType(FondTypography.microLabel())
            .foregroundStyle(foreground)
            .padding(.horizontal, FondMetrics.Space.step8)
            .padding(.vertical, FondMetrics.Space.step4 + 1)
            .background(background)
            .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .stroke(borderColor, lineWidth: 1)
            }
            .accessibilityLabel(text)
    }

    private var foreground: Color {
        switch style {
        case .filled, .highlighted: FondColor.canvas
        case .outlined: FondColor.textSecondary
        case .muted: FondColor.textTertiary
        }
    }

    private var background: Color {
        switch style {
        case .filled: FondColor.brass
        case .highlighted: FondColor.brassHighlight
        case .outlined, .muted: .clear
        }
    }

    private var borderColor: Color {
        switch style {
        case .filled, .highlighted: .clear
        case .outlined: FondColor.borderStrong
        case .muted: FondColor.border
        }
    }
}
