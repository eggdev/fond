import SwiftUI
import UIKit
import XCTest
@testable import Fond

/// Exercises the type ramp by measuring what it actually renders.
///
/// Asserting on the requested font name proves nothing — UIKit substitutes San
/// Francisco for a name it cannot resolve and reports success. These tests
/// measure laid-out text so a substitution or a no-op modifier shows up.
@MainActor
final class TypographyTests: XCTestCase {

    // MARK: - Faces resolve

    func testEveryFaceTheRampCanRequestResolvesToABundledFont() {
        for face in FondTypography.bundledFaceNames {
            let font = UIFont(name: face, size: 16)
            XCTAssertEqual(
                font?.fontName,
                face,
                "\(face) did not resolve. UIKit substituted \(font?.fontName ?? "nothing"), "
                    + "which renders a plausible but off-design app."
            )
        }
    }

    /// A fallback would collapse every weight onto one face. Distinct widths for
    /// the same string prove the ramp is really selecting different faces.
    func testWeightsWithinAFamilyRenderDistinctly() {
        let semiBold = width(of: "Handgloves", style: FondTypography.sectionHeading())
        let bold = width(of: "Handgloves", style: FondTypography.title(size: 16))

        XCTAssertNotEqual(
            semiBold,
            bold,
            accuracy: 0.01,
            "Sora SemiBold and Bold render identically at the same size — both are probably falling back."
        )
    }

    func testTheThreeFamiliesRenderDistinctly() {
        let sora = width(of: "Handgloves", style: FondTypography.value(size: 15))
        let hanken = width(of: "Handgloves", style: FondTypography.rowTitle(size: 15))
        let mono = width(of: "Handgloves", style: FondTypography.microLabel(size: 15))

        XCTAssertNotEqual(sora, hanken, accuracy: 0.01, "Sora and Hanken Grotesk render identically.")
        XCTAssertNotEqual(hanken, mono, accuracy: 0.01, "Hanken Grotesk and DM Mono render identically.")
    }

    // MARK: - Tabular numerals

    /// The handoff's hard rule: a changing number must not shift layout. If the
    /// hero's digits are proportional, the calorie count jitters as it updates.
    func testMetricNumeralsAreTabular() {
        let narrowDigits = width(of: "111111", style: FondTypography.metric())
        let wideDigits = width(of: "888888", style: FondTypography.metric())

        XCTAssertEqual(
            narrowDigits,
            wideDigits,
            accuracy: 0.5,
            "Hero numerals are not tabular — the number will shift layout as it changes."
        )
    }

    func testInlineValuesAreTabular() {
        XCTAssertEqual(
            width(of: "1111", style: FondTypography.value()),
            width(of: "8888", style: FondTypography.value()),
            accuracy: 0.5,
            "Inline values are not tabular."
        )
    }

    // MARK: - Dynamic Type

    func testRolesScaleWithDynamicType() {
        let roles: [(String, FondTextStyle)] = [
            ("metric", FondTypography.metric()),
            ("title", FondTypography.title()),
            ("body", FondTypography.body()),
            ("metadata", FondTypography.metadata()),
            ("microLabel", FondTypography.microLabel())
        ]

        for (name, style) in roles {
            let standard = width(of: "Handgloves", style: style, dynamicTypeSize: .large)
            let accessible = width(of: "Handgloves", style: style, dynamicTypeSize: .accessibility3)

            XCTAssertGreaterThan(
                accessible,
                standard,
                "\(name) does not grow with Dynamic Type — it was built without a relative text style."
            )
        }
    }

    /// Scaling must be live, not frozen at construction. Building the style once
    /// and rendering it at two sizes has to produce two widths; if the ramp baked
    /// metrics in at build time, both renders would match.
    func testASingleStyleInstanceRespondsToTheEnvironment() {
        let style = FondTypography.body()

        XCTAssertGreaterThan(
            width(of: "Handgloves", style: style, dynamicTypeSize: .accessibility3),
            width(of: "Handgloves", style: style, dynamicTypeSize: .small),
            "The style captured a fixed scale instead of tracking the environment."
        )
    }

    // MARK: - Floors

    func testBaseSizesRespectTheLegibilityFloors() {
        XCTAssertGreaterThanOrEqual(FondTypography.body(size: 2).baseSize, FondTypography.Floor.body)
        XCTAssertGreaterThanOrEqual(FondTypography.rowTitle(size: 2).baseSize, FondTypography.Floor.body)
        XCTAssertGreaterThanOrEqual(FondTypography.metadata(size: 2).baseSize, FondTypography.Floor.metadata)
        XCTAssertGreaterThanOrEqual(FondTypography.microLabel(size: 2).baseSize, FondTypography.Floor.microLabel)
        XCTAssertGreaterThanOrEqual(
            FondTypography.unit(forNumeralSize: 2).baseSize,
            FondTypography.Floor.unit
        )
    }

    func testMicroLabelNeverDropsBelowElevenPoints() {
        for requested in stride(from: CGFloat(1), through: 11, by: 2) {
            XCTAssertGreaterThanOrEqual(FondTypography.microLabel(size: requested).baseSize, 11)
        }
    }

    /// Units sit at 40-50% of their numeral so the pairing survives scaling.
    func testUnitIsSizedAsAFractionOfItsNumeral() {
        let unit = FondTypography.unit(forNumeralSize: 44)

        XCTAssertEqual(unit.baseSize, 44 * 0.45, accuracy: 0.001)
        XCTAssertTrue(
            (0.40...0.50).contains(unit.baseSize / 44),
            "Unit-to-numeral ratio left the range the handoff specifies."
        )
    }

    // MARK: - Tracking

    /// Negative tracking on display type is what keeps the hero from looking
    /// loose. It is proportional to size, so it has to scale with the role.
    func testDisplayRolesCarryNegativeTrackingProportionalToSize() {
        XCTAssertEqual(FondTypography.metric(size: 44).tracking, 44 * -0.05, accuracy: 0.001)
        XCTAssertEqual(FondTypography.title(size: 24).tracking, 24 * -0.04, accuracy: 0.001)
        XCTAssertEqual(FondTypography.sectionHeading(size: 16).tracking, 16 * -0.03, accuracy: 0.001)
    }

    func testMicroLabelCarriesWideTracking() {
        let label = FondTypography.microLabel(size: 11)
        let ratio = label.tracking / label.baseSize

        XCTAssertTrue(
            (0.10...0.18).contains(ratio),
            "Micro-label tracking (\(ratio)) left the 0.10-0.18em range the handoff specifies."
        )
    }

    // MARK: - Measurement

    private func width(
        of text: String,
        style: FondTextStyle,
        dynamicTypeSize: DynamicTypeSize = .large
    ) -> CGFloat {
        // Scaling is asserted through the SwiftUI environment rather than the
        // hosting controller's trait overrides: `Font.custom(relativeTo:)` reads
        // `dynamicTypeSize`, and a UIKit trait override does not reliably reach
        // the SwiftUI environment before `sizeThatFits` measures.
        let root = Text(text)
            .fondType(style)
            .fixedSize()
            .environment(\.dynamicTypeSize, dynamicTypeSize)
        let host = UIHostingController(rootView: root)
        host.view.setNeedsLayout()
        host.view.layoutIfNeeded()
        return host.sizeThatFits(in: CGSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude))
            .width
    }
}
