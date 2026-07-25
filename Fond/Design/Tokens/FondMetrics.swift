import SwiftUI

/// Spacing, radius, and elevation values from the design handoff.
enum FondMetrics {

    /// The 4pt base scale, named by value so it diffs directly against the spec,
    /// plus the two named values the layout rules call out.
    enum Space {
        static let step4: CGFloat = 4
        static let step8: CGFloat = 8
        static let step12: CGFloat = 12
        static let step16: CGFloat = 16
        static let step24: CGFloat = 24
        static let step32: CGFloat = 32
        static let step48: CGFloat = 48

        /// Screen gutter. Content sits 20pt from each edge.
        static let gutter: CGFloat = 20
        /// Bottom padding a scrolling screen needs so its last row clears both
        /// the tab bar and the floating accessory above it. Content that stops
        /// short of this is unreachable no matter how far you scroll.
        static let tabBarClearance: CGFloat = 180
        /// Gap between top-level sections on a screen.
        static let section: CGFloat = 28
    }

    enum Radius {
        static let chip: CGFloat = 8
        /// Rows and toasts.
        static let row: CGFloat = 14
        static let card: CGFloat = 20
        static let tabBar: CGFloat = 24
        /// Sheets and the hero tile.
        static let sheet: CGFloat = 28
        /// Fully rounded controls.
        static let pill: CGFloat = 9999
    }

    /// Depth comes from surface steps and hairlines. Shadows are reserved for
    /// things that genuinely float above the page — never for cards in flow.
    struct Shadow: Equatable, Sendable {
        let radius: CGFloat
        let offsetY: CGFloat
        let opacity: Double

        /// The floating log pill.
        static let floating = Shadow(radius: 34, offsetY: 14, opacity: 0.50)
        /// Toasts and sheets.
        static let overlay = Shadow(radius: 40, offsetY: 18, opacity: 0.55)
    }

    /// Every tappable element meets this on both axes.
    static let minimumTapTarget: CGFloat = 44
}

extension View {
    /// Applies one of the two sanctioned elevation treatments.
    ///
    /// CSS blur radius is roughly twice SwiftUI's, so the spec's blur is halved here.
    func fondShadow(_ shadow: FondMetrics.Shadow) -> some View {
        self.shadow(
            color: .black.opacity(shadow.opacity),
            radius: shadow.radius / 2,
            x: 0,
            y: shadow.offsetY
        )
    }
}
