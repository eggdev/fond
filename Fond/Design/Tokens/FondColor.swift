import SwiftUI

/// The Fond palette, transcribed from the design handoff's token tables.
///
/// Fond is dark-only. There is deliberately no light variant and no trait-based
/// resolution: a second arm would be dead values that drift out of step with the
/// dark ones. Screens set the dark appearance at the root and read these directly.
enum FondColor {

    // MARK: - Surfaces

    /// Screen background.
    static let canvas = swatch(0x0E0D0A)
    /// Cards and lists.
    static let surface = swatch(0x17150F)
    /// Hero tile and adaptive card — one step above `surface`.
    static let raised = swatch(0x201D16)
    /// Dividers, track fills, chips.
    static let hairline = swatch(0x2A261C)

    // MARK: - Borders

    /// Card border on `surface`.
    static let border = swatch(0x24211A)
    /// Card border on `raised`.
    static let borderRaised = swatch(0x35301F)
    /// Outline buttons and toast borders.
    static let borderStrong = swatch(0x4A4230)
    /// Hero card border while over target.
    static let overBorder = swatch(0x4A3128)

    // MARK: - Ink

    static let textPrimary = swatch(0xF7F2EA)
    static let textSecondary = swatch(0xB8AE9C)
    /// Micro labels and metadata. Holds a 4.9:1 contrast floor on `surface`.
    static let textTertiary = swatch(0xA39A8B)
    /// Body copy inside cards.
    static let textBodyWarm = swatch(0xDCD4C6)

    // MARK: - Brand

    static let brass = swatch(0xD2A132)
    static let brassHover = swatch(0xE8A553)
    static let brassHighlight = swatch(0xEED79A)

    // MARK: - Semantic state

    /// State only — never decoration. Reaching for one of these to add visual
    /// interest is what makes a state palette stop meaning anything.
    enum State {
        /// In range, recovered.
        static let optimal = swatch(0x43B39B)
        /// On track.
        static let good = swatch(0x9FBF4F)
        /// Drifting. Shares brass's hex by design; kept separate because the
        /// meaning differs and only one of the two should move if either does.
        static let watch = swatch(0xD2A132)
        /// Out of range. Never framed as failure.
        static let needsCare = swatch(0xD97A5C)
        /// Over-target numerals on dark.
        static let needsCareText = swatch(0xE8907A)
        /// Sleep, hydration, recovery.
        static let rest = swatch(0x6FA8C7)
    }

    // MARK: - Macro channels

    /// Fixed hues. A macro's channel colour is part of how the app is read at a
    /// glance, so these are never reassigned.
    enum Macro {
        static let protein = swatch(0x43B39B)
        static let carbohydrate = swatch(0xD2A132)
        static let fat = swatch(0xD97A5C)
    }

    // MARK: - Construction

    /// Builds an sRGB colour from a `0xRRGGBB` literal.
    static func swatch(_ hex: UInt32) -> Color {
        Color(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: 1
        )
    }
}
