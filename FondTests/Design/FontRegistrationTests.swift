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

    // MARK: - Named instances

    /// The typography ramp addresses weights by PostScript name. Sora and Hanken
    /// Grotesk ship as variable fonts, but every weight the design uses exists as
    /// a named instance, so no axis interpolation is involved.
    ///
    /// Depending on upstream's compound names (`Sora-Regular_SemiBold`) is safe
    /// only because the font files are vendored — this test is what makes that
    /// safety real, by failing the moment a bundled file stops providing one.
    func testEveryWeightTheDesignUsesExistsAsANamedInstance() {
        let required = [
            "Sora": ["Sora-Regular_SemiBold", "Sora-Regular_Bold"],
            "Hanken Grotesk": [
                "HankenGrotesk-Regular",
                "HankenGrotesk-Regular_SemiBold",
                "HankenGrotesk-Regular_Bold"
            ],
            "DM Mono": ["DMMono-Regular", "DMMono-Medium"]
        ]

        for (family, faces) in required {
            let available = Set(UIFont.fontNames(forFamilyName: family))
            for face in faces {
                XCTAssertTrue(
                    available.contains(face),
                    "\(family) no longer provides \(face). The vendored font file changed underneath the type ramp."
                )
            }
        }
    }

    /// The ramp's own face list must stay reachable — a name added there without a
    /// corresponding bundled face renders as San Francisco at that role only,
    /// which is easy to miss in review.
    func testTypographyRampRequestsOnlyResolvableFaces() {
        for face in FondTypography.bundledFaceNames {
            XCTAssertNotNil(UIFont(name: face, size: 12), "The type ramp requests \(face), which does not resolve.")
        }
    }
}
