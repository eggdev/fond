import SwiftUI

/// The two card elevations in the design. Depth comes from a surface step plus a
/// hairline border, never from a shadow — shadows are reserved for things that
/// genuinely float (see `FondMetrics.Shadow`).
enum FondSurface {
    /// Cards and lists sitting on the canvas.
    case surface
    /// Hero tile and adaptive card — one step up.
    case raised

    var fill: Color {
        switch self {
        case .surface: FondColor.surface
        case .raised: FondColor.raised
        }
    }

    var border: Color {
        switch self {
        case .surface: FondColor.border
        case .raised: FondColor.borderRaised
        }
    }
}

/// A padded, bordered card at one of the two surface levels.
struct FondCard<Content: View>: View {
    var surface: FondSurface = .surface
    var radius: CGFloat = FondMetrics.Radius.card
    var padding: CGFloat = FondMetrics.Space.step16
    /// Over-target swaps the border without changing the fill, so the card reads
    /// as flagged rather than as a different kind of card.
    var isOverTarget = false
    @ViewBuilder let content: () -> Content

    var body: some View {
        content()
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(surface.fill)
            .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: radius, style: .continuous)
                    .stroke(isOverTarget ? FondColor.overBorder : surface.border, lineWidth: 1)
                    .allowsHitTesting(false)
            }
    }
}
