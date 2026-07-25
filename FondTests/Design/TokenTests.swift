import SwiftUI
import UIKit
import XCTest
@testable import Fond

/// Guards the palette against silent drift.
///
/// Colour values are the one part of a design system where a typo produces
/// something that still looks deliberate. These tests pin every swatch to the
/// hex in the handoff so a wrong digit fails a build instead of shipping.
final class TokenTests: XCTestCase {

    // MARK: - Spec table

    private struct Swatch {
        let name: String
        let color: Color
        let hex: UInt32

        init(_ name: String, _ color: Color, _ hex: UInt32) {
            self.name = name
            self.color = color
            self.hex = hex
        }
    }

    func testEveryTokenMatchesTheSpecHex() {
        let expected: [Swatch] = [
            Swatch("canvas", FondColor.canvas, 0x0E0D0A),
            Swatch("surface", FondColor.surface, 0x17150F),
            Swatch("raised", FondColor.raised, 0x201D16),
            Swatch("hairline", FondColor.hairline, 0x2A261C),
            Swatch("border", FondColor.border, 0x24211A),
            Swatch("borderRaised", FondColor.borderRaised, 0x35301F),
            Swatch("borderStrong", FondColor.borderStrong, 0x4A4230),
            Swatch("overBorder", FondColor.overBorder, 0x4A3128),
            Swatch("textPrimary", FondColor.textPrimary, 0xF7F2EA),
            Swatch("textSecondary", FondColor.textSecondary, 0xB8AE9C),
            Swatch("textTertiary", FondColor.textTertiary, 0xA39A8B),
            Swatch("textBodyWarm", FondColor.textBodyWarm, 0xDCD4C6),
            Swatch("brass", FondColor.brass, 0xD2A132),
            Swatch("brassHover", FondColor.brassHover, 0xE8A553),
            Swatch("brassHighlight", FondColor.brassHighlight, 0xEED79A),
            Swatch("state.optimal", FondColor.State.optimal, 0x43B39B),
            Swatch("state.good", FondColor.State.good, 0x9FBF4F),
            Swatch("state.watch", FondColor.State.watch, 0xD2A132),
            Swatch("state.needsCare", FondColor.State.needsCare, 0xD97A5C),
            Swatch("state.needsCareText", FondColor.State.needsCareText, 0xE8907A),
            Swatch("state.rest", FondColor.State.rest, 0x6FA8C7),
            Swatch("macro.protein", FondColor.Macro.protein, 0x43B39B),
            Swatch("macro.carbohydrate", FondColor.Macro.carbohydrate, 0xD2A132),
            Swatch("macro.fat", FondColor.Macro.fat, 0xD97A5C)
        ]

        for token in expected {
            XCTAssertEqual(
                hex(of: token.color),
                token.hex,
                "\(token.name) drifted from the design handoff."
            )
        }
    }

    /// `swatch` shifts a packed literal into three channels. A transposed shift
    /// would still produce a plausible colour, so pin an asymmetric value where
    /// every channel differs.
    func testSwatchUnpacksChannelsInRedGreenBlueOrder() {
        XCTAssertEqual(components(of: FondColor.swatch(0x11_22_33)), [0x11, 0x22, 0x33])
    }

    // MARK: - Dark-only

    /// Fond is dark-only. Tokens must not resolve differently under a light
    /// trait collection — if one ever does, some screen will flip appearance
    /// when the system does and nobody will notice until a screenshot.
    func testTokensDoNotVaryWithSystemAppearance() {
        let light = UITraitCollection(userInterfaceStyle: .light)
        let dark = UITraitCollection(userInterfaceStyle: .dark)

        let tokens: [(String, Color)] = [
            ("canvas", FondColor.canvas),
            ("surface", FondColor.surface),
            ("raised", FondColor.raised),
            ("textPrimary", FondColor.textPrimary),
            ("textSecondary", FondColor.textSecondary),
            ("brass", FondColor.brass),
            ("state.optimal", FondColor.State.optimal),
            ("state.needsCare", FondColor.State.needsCare)
        ]

        for (name, color) in tokens {
            let resolved = UIColor(color)
            XCTAssertEqual(
                hex(of: resolved.resolvedColor(with: light)),
                hex(of: resolved.resolvedColor(with: dark)),
                "\(name) changes with system appearance; the palette must be dark-only."
            )
        }
    }

    // MARK: - Semantic integrity

    func testSemanticStatesCarryDistinctMeaningsAndDistinctColors() {
        let states: [(String, Color)] = [
            ("optimal", FondColor.State.optimal),
            ("good", FondColor.State.good),
            ("needsCare", FondColor.State.needsCare),
            ("rest", FondColor.State.rest)
        ]

        for (lhsIndex, lhs) in states.enumerated() {
            for rhs in states[(lhsIndex + 1)...] {
                XCTAssertNotEqual(
                    hex(of: lhs.1),
                    hex(of: rhs.1),
                    "\(lhs.0) and \(rhs.0) share a colour; the state palette stops distinguishing states."
                )
            }
        }
    }

    /// `watch` and `brass` share a hex on purpose — brand and drifting-state
    /// happen to land on the same gold. They stay separately named so that
    /// restyling the brand does not silently restyle a state, and vice versa.
    /// This test documents the collision so a future reader does not "fix" it.
    func testWatchStateIntentionallySharesTheBrassHex() {
        XCTAssertEqual(hex(of: FondColor.State.watch), hex(of: FondColor.brass))
    }

    /// The handoff fixes each macro to a channel hue. Reassigning one silently
    /// re-teaches every bar and legend in the app.
    func testMacroChannelsMatchTheirFixedHues() {
        XCTAssertEqual(hex(of: FondColor.Macro.protein), 0x43B39B)
        XCTAssertEqual(hex(of: FondColor.Macro.carbohydrate), 0xD2A132)
        XCTAssertEqual(hex(of: FondColor.Macro.fat), 0xD97A5C)

        let channels = [
            hex(of: FondColor.Macro.protein),
            hex(of: FondColor.Macro.carbohydrate),
            hex(of: FondColor.Macro.fat)
        ]
        XCTAssertEqual(Set(channels).count, 3, "Two macro channels share a hue and can no longer be told apart.")
    }

    // MARK: - Metrics

    func testSpacingScaleIsMonotonicAndOnTheFourPointGrid() {
        let scale = [
            FondMetrics.Space.step4, FondMetrics.Space.step8, FondMetrics.Space.step12,
            FondMetrics.Space.step16, FondMetrics.Space.step24, FondMetrics.Space.step32,
            FondMetrics.Space.step48
        ]

        XCTAssertEqual(scale, scale.sorted(), "The spacing scale is out of order.")
        for value in scale + [FondMetrics.Space.gutter, FondMetrics.Space.section] {
            XCTAssertEqual(value.truncatingRemainder(dividingBy: 4), 0, "\(value) is off the 4pt grid.")
        }
    }

    func testTapTargetMeetsTheAccessibilityFloor() {
        XCTAssertGreaterThanOrEqual(FondMetrics.minimumTapTarget, 44)
    }

    // MARK: - Helpers

    private func components(of color: Color) -> [Int] {
        components(of: UIColor(color))
    }

    private func components(of color: UIColor) -> [Int] {
        var red: CGFloat = 0, green: CGFloat = 0, blue: CGFloat = 0, alpha: CGFloat = 0
        color.getRed(&red, green: &green, blue: &blue, alpha: &alpha)
        return [red, green, blue].map { Int(($0 * 255).rounded()) }
    }

    private func hex(of color: Color) -> UInt32 {
        hex(of: UIColor(color))
    }

    private func hex(of color: UIColor) -> UInt32 {
        let parts = components(of: color)
        return UInt32(parts[0] << 16 | parts[1] << 8 | parts[2])
    }
}
