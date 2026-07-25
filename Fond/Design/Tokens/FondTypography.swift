import SwiftUI

/// A named type role: the font plus the tracking and line spacing that belong
/// with it. Tracking is not part of `Font` in SwiftUI, so a role travels as a
/// small bundle and is applied through `fondType(_:)`.
struct FondTextStyle: Equatable {
    let font: Font
    let tracking: CGFloat
    let lineSpacing: CGFloat

    /// The unscaled point size the role was built at. Callers that size something
    /// against the text read this — the spec sizes unit suffixes as a fraction of
    /// their numeral, for instance.
    let baseSize: CGFloat
}

/// The Fond type ramp.
///
/// Two rules from the handoff drive the shape of this file:
///
/// - Numerals are always Sora and always tabular. A changing number must not
///   shift layout, which rules out proportional figures anywhere a value updates.
/// - Units are Hanken at 40-50% of their numeral's size, never Sora. Pairing a
///   unit in the numeral face makes the unit compete with the number.
///
/// Sizes are the handoff's values at the default Dynamic Type size. Every role is
/// built with `relativeTo:` so it scales live with the environment — the spec asks
/// for fixed sizes, but this app already treats accessibility sizing as a tested
/// contract, so spec values are the baseline of a scaled ramp rather than constants.
enum FondTypography {

    /// Bundled faces, by PostScript name.
    ///
    /// Sora and Hanken Grotesk ship as variable fonts, but every weight the design
    /// uses exists as a named instance, so there is no axis interpolation here.
    /// The compound names are upstream's convention; they are safe to depend on
    /// because the font files are vendored, and `FontRegistrationTests` fails if
    /// any of them stops resolving.
    private enum Face {
        static let soraSemiBold = "Sora-Regular_SemiBold"
        static let soraBold = "Sora-Regular_Bold"
        static let hankenRegular = "HankenGrotesk-Regular"
        static let hankenSemiBold = "HankenGrotesk-Regular_SemiBold"
        static let hankenBold = "HankenGrotesk-Regular_Bold"
        static let monoRegular = "DMMono-Regular"
        static let monoMedium = "DMMono-Medium"

        static let all = [
            soraSemiBold, soraBold,
            hankenRegular, hankenSemiBold, hankenBold,
            monoRegular, monoMedium
        ]
    }

    // MARK: - Roles

    /// Hero numerals. Sora 700, tracking -5%, tabular.
    static func metric(size: CGFloat = 44) -> FondTextStyle {
        style(Face.soraBold, size: size, relativeTo: .largeTitle, trackingRatio: -0.05, tabular: true)
    }

    /// Screen titles. Sora 700, tracking -4%. One per screen.
    static func title(size: CGFloat = 24) -> FondTextStyle {
        style(Face.soraBold, size: size, relativeTo: .title, trackingRatio: -0.04)
    }

    /// Section headings. Sora 600, tracking -3%.
    static func sectionHeading(size: CGFloat = 16) -> FondTextStyle {
        style(Face.soraSemiBold, size: size, relativeTo: .headline, trackingRatio: -0.03)
    }

    /// Values rendered inline beside a label. Sora 600, tabular.
    static func value(size: CGFloat = 15) -> FondTextStyle {
        style(Face.soraSemiBold, size: size, relativeTo: .body, tabular: true)
    }

    /// List and card row titles. Hanken Grotesk 600.
    static func rowTitle(size: CGFloat = 14.5) -> FondTextStyle {
        style(Face.hankenSemiBold, size: max(size, Floor.body), relativeTo: .body)
    }

    /// Emphasised action labels — the log pill. Hanken Grotesk 700.
    static func actionLabel(size: CGFloat = 14.5) -> FondTextStyle {
        style(Face.hankenBold, size: max(size, Floor.body), relativeTo: .body)
    }

    /// Body copy. Hanken Grotesk 400, line height 1.5.
    static func body(size: CGFloat = 14.5) -> FondTextStyle {
        style(Face.hankenRegular, size: max(size, Floor.body), relativeTo: .body, lineHeight: 1.5)
    }

    /// Secondary metadata. Hanken Grotesk 400.
    static func metadata(size: CGFloat = 12.5) -> FondTextStyle {
        style(Face.hankenRegular, size: max(size, Floor.metadata), relativeTo: .footnote, lineHeight: 1.3)
    }

    /// Unit suffixes beside a numeral, sized as a fraction of that numeral so the
    /// pairing holds at every Dynamic Type size.
    static func unit(forNumeralSize numeralSize: CGFloat, ratio: CGFloat = 0.45) -> FondTextStyle {
        style(Face.hankenRegular, size: max(numeralSize * ratio, Floor.unit), relativeTo: .caption)
    }

    /// Uppercase micro labels. DM Mono, wide tracking.
    ///
    /// Callers uppercase their own text — the transform belongs to the content,
    /// not the font, so that accessibility technologies read the real string.
    static func microLabel(size: CGFloat = 11, emphasised: Bool = false) -> FondTextStyle {
        let resolved = max(size, Floor.microLabel)
        return style(
            emphasised ? Face.monoMedium : Face.monoRegular,
            size: resolved,
            relativeTo: .caption2,
            trackingRatio: 0.12
        )
    }

    // MARK: - Size floors

    /// Legibility floors from the handoff, applied to the design-time base size.
    ///
    /// These are a design constraint, not a runtime clamp: if the reader has asked
    /// the system for smaller text, honouring that beats holding a pixel floor.
    enum Floor {
        static let body: CGFloat = 14
        static let metadata: CGFloat = 12.5
        static let unit: CGFloat = 11.5
        static let microLabel: CGFloat = 11
    }

    /// Every face the ramp can request. Used by tests to prove each one resolves.
    static var bundledFaceNames: [String] { Face.all }

    // MARK: - Construction

    private static func style(
        _ face: String,
        size: CGFloat,
        relativeTo textStyle: Font.TextStyle,
        trackingRatio: CGFloat = 0,
        lineHeight: CGFloat = 1.2,
        tabular: Bool = false
    ) -> FondTextStyle {
        var font = Font.custom(face, size: size, relativeTo: textStyle)
        if tabular {
            font = font.monospacedDigit()
        }
        return FondTextStyle(
            font: font,
            tracking: size * trackingRatio,
            lineSpacing: size * (lineHeight - 1),
            baseSize: size
        )
    }
}

extension View {
    /// Applies a type role's font, tracking, and line spacing together.
    func fondType(_ style: FondTextStyle) -> some View {
        self.font(style.font)
            .tracking(style.tracking)
            .lineSpacing(style.lineSpacing)
    }
}
