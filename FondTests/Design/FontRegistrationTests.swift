import CoreText
import Foundation
import UIKit
import XCTest
@testable import Fond

/// Guards the font bundling contract established when the design system landed.
///
/// A font that fails to register does not crash — UIKit silently substitutes San
/// Francisco, which renders a plausible-looking app that is entirely off-design.
/// These tests turn that silent substitution into a build failure.
final class FontRegistrationTests: XCTestCase {
    private static let declaredFontFiles = [
        "Sora-Variable.ttf",
        "HankenGrotesk-Variable.ttf",
        "DMMono-Regular.ttf",
        "DMMono-Medium.ttf"
    ]

    /// `wght`, the OpenType variation axis the typography layer pins to select weight.
    private static let weightAxisIdentifier = 0x7767_6874

    private var appBundle: Bundle { Bundle(for: TodayViewModel.self) }

    // MARK: - Bundling

    func testInfoPlistDeclaresEveryBundledFontFile() throws {
        let declared = try XCTUnwrap(
            appBundle.object(forInfoDictionaryKey: "UIAppFonts") as? [String],
            "UIAppFonts is missing from the app Info.plist. It is generated from project.yml — "
                + "adding font files without the manifest entry registers nothing."
        )

        XCTAssertEqual(
            Set(declared),
            Set(Self.declaredFontFiles),
            "UIAppFonts drifted from the fonts the design system expects."
        )
    }

    func testEveryDeclaredFontFileIsPresentInTheBundle() throws {
        let declared = try XCTUnwrap(appBundle.object(forInfoDictionaryKey: "UIAppFonts") as? [String])

        for file in declared {
            let name = (file as NSString).deletingPathExtension
            let ext = (file as NSString).pathExtension
            XCTAssertNotNil(
                appBundle.url(forResource: name, withExtension: ext),
                "\(file) is declared in UIAppFonts but is not in the bundle."
            )
        }
    }

    // MARK: - Resolution

    func testDesignFamiliesResolveToBundledFacesRatherThanTheSystemFallback() {
        let systemFamily = UIFont.systemFont(ofSize: 17).familyName

        for family in ["Sora", "Hanken Grotesk", "DM Mono"] {
            XCTAssertFalse(
                UIFont.fontNames(forFamilyName: family).isEmpty,
                "\(family) registered no faces — the design system would silently fall back to \(systemFamily)."
            )
        }
    }

    func testStaticMonoFacesResolveByPostScriptName() {
        for postScriptName in ["DMMono-Regular", "DMMono-Medium"] {
            let font = UIFont(name: postScriptName, size: 11)
            XCTAssertEqual(
                font?.fontName,
                postScriptName,
                "\(postScriptName) did not resolve; UIKit substituted \(font?.fontName ?? "nothing")."
            )
        }
    }

    // MARK: - Variable axis

    /// The typography layer selects weight by pinning the `wght` axis rather than by
    /// PostScript name, because Google ships these families as variable fonts whose
    /// named instances carry compound names (`Sora-Regular_SemiBold`). Those names are
    /// upstream implementation detail; the axis is the stable contract.
    func testVariableFamiliesExposeTheWeightAxisAcrossTheRangeTheDesignUses() throws {
        let expectedRanges = ["Sora": (min: 100.0, max: 800.0), "Hanken Grotesk": (min: 100.0, max: 900.0)]

        for (family, range) in expectedRanges {
            let descriptor = UIFontDescriptor(fontAttributes: [.family: family])
            let font = CTFontCreateWithFontDescriptor(descriptor as CTFontDescriptor, 16, nil)
            let axes = try XCTUnwrap(
                CTFontCopyVariationAxes(font) as? [[String: Any]],
                "\(family) exposed no variation axes — it is not the variable font the typography layer expects."
            )

            let weightAxis = axes.first { axis in
                axis[kCTFontVariationAxisIdentifierKey as String] as? Int == Self.weightAxisIdentifier
            }
            let axis = try XCTUnwrap(weightAxis, "\(family) has no wght axis.")

            let minimum = axis[kCTFontVariationAxisMinimumValueKey as String] as? Double
            let maximum = axis[kCTFontVariationAxisMaximumValueKey as String] as? Double
            XCTAssertEqual(minimum, range.min, "\(family) wght minimum moved.")
            XCTAssertEqual(maximum, range.max, "\(family) wght maximum moved.")
        }
    }

    /// The spec's heaviest requested weights must be reachable on the axis: Sora 700 for
    /// hero numerals, Hanken Grotesk 700 for the log pill label.
    func testSpecifiedWeightsFallInsideEachFamilysAxisRange() throws {
        let requested: [(family: String, weight: Double)] = [
            ("Sora", 600), ("Sora", 700),
            ("Hanken Grotesk", 400), ("Hanken Grotesk", 600), ("Hanken Grotesk", 700)
        ]

        for (family, weight) in requested {
            let descriptor = UIFontDescriptor(fontAttributes: [.family: family])
            let font = CTFontCreateWithFontDescriptor(descriptor as CTFontDescriptor, 16, nil)
            let axes = try XCTUnwrap(CTFontCopyVariationAxes(font) as? [[String: Any]])
            let axis = try XCTUnwrap(
                axes.first { $0[kCTFontVariationAxisIdentifierKey as String] as? Int == Self.weightAxisIdentifier }
            )
            let minimum = try XCTUnwrap(axis[kCTFontVariationAxisMinimumValueKey as String] as? Double)
            let maximum = try XCTUnwrap(axis[kCTFontVariationAxisMaximumValueKey as String] as? Double)

            XCTAssertTrue(
                (minimum...maximum).contains(weight),
                "\(family) cannot render weight \(weight); axis covers \(minimum)...\(maximum)."
            )
        }
    }
}
