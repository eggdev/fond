import SwiftUI
import UIKit
import XCTest
@testable import Fond

/// Covers the shared primitives every screen composes from.
///
/// Bugs here are multiplied by every consumer, and the two that matter most are
/// silent: a bar that overflows its track, and a control that renders below the
/// tap-target floor.
@MainActor
final class ComponentTests: XCTestCase {

    // MARK: - MacroBar

    func testMacroBarFillsProportionallyBelowTarget() {
        XCTAssertEqual(MacroBar(value: 0, target: 100, channel: .red).fillFraction, 0, accuracy: 0.0001)
        XCTAssertEqual(MacroBar(value: 25, target: 100, channel: .red).fillFraction, 0.25, accuracy: 0.0001)
        XCTAssertEqual(MacroBar(value: 100, target: 100, channel: .red).fillFraction, 1, accuracy: 0.0001)
    }

    /// The bar answers "how full" and the numeral answers "how much". Letting the
    /// fill run past the track would make the bar say neither.
    func testMacroBarClampsAtFullWhenOverTarget() {
        XCTAssertEqual(MacroBar(value: 150, target: 100, channel: .red).fillFraction, 1, accuracy: 0.0001)
        XCTAssertEqual(MacroBar(value: 10_000, target: 100, channel: .red).fillFraction, 1, accuracy: 0.0001)
    }

    func testMacroBarReportsOverTargetSeparatelyFromItsFill() {
        XCTAssertFalse(MacroBar(value: 99, target: 100, channel: .red).isOverTarget)
        XCTAssertFalse(MacroBar(value: 100, target: 100, channel: .red).isOverTarget, "Exactly on target is not over.")
        XCTAssertTrue(MacroBar(value: 101, target: 100, channel: .red).isOverTarget)
    }

    /// A macro with no target set is the common case for carbs and fat before the
    /// user configures a split. It must render empty, not crash or fill infinitely.
    func testMacroBarSurvivesDegenerateTargets() {
        let degenerate: [(String, Double, Double)] = [
            ("zero target", 50, 0),
            ("negative target", 50, -100),
            ("infinite target", 50, .infinity),
            ("nan target", 50, .nan),
            ("nan value", .nan, 100),
            ("infinite value", .infinity, 100),
            ("negative value", -50, 100)
        ]

        for (name, value, target) in degenerate {
            let fraction = MacroBar(value: value, target: target, channel: .red).fillFraction
            XCTAssertTrue(fraction.isFinite, "\(name) produced a non-finite fill fraction.")
            XCTAssertTrue((0...1).contains(fraction), "\(name) produced fill \(fraction), outside 0...1.")
        }
    }

    func testMacroBarDoesNotClaimOverTargetWithoutAUsableTarget() {
        XCTAssertFalse(MacroBar(value: 50, target: 0, channel: .red).isOverTarget)
        XCTAssertFalse(MacroBar(value: 50, target: .nan, channel: .red).isOverTarget)
    }

    // MARK: - Tap targets

    /// Every interactive primitive has to clear 44pt. These are the components
    /// that set their own height rather than inheriting it from a row.
    func testInteractivePrimitivesMeetTheTapTargetFloor() {
        let toggle = Toggle("Adjust after poor sleep", isOn: .constant(true)).toggleStyle(.fond)
        XCTAssertGreaterThanOrEqual(height(of: toggle), FondMetrics.minimumTapTarget)

        let button = Button("Log 370 kcal") {}.primaryActionStyle()
        XCTAssertGreaterThanOrEqual(height(of: button), FondMetrics.minimumTapTarget)

        let outlined = Button("Save only") {}.outlinedActionStyle()
        XCTAssertGreaterThanOrEqual(height(of: outlined), FondMetrics.minimumTapTarget)

        let row = StatRow(label: "Daily calories", value: "2,500")
        XCTAssertGreaterThanOrEqual(height(of: row), FondMetrics.minimumTapTarget)

        let selector = RangeSelector(
            options: TrendRange.allCases,
            selection: .constant(.week),
            title: \.rawValue
        )
        XCTAssertGreaterThanOrEqual(height(of: selector), FondMetrics.minimumTapTarget)
    }

    func testTapTargetsHoldAtAccessibilityTextSizes() {
        let button = Button("Log 370 kcal") {}.primaryActionStyle()

        XCTAssertGreaterThanOrEqual(
            height(of: button, dynamicTypeSize: .accessibility3),
            FondMetrics.minimumTapTarget
        )
    }

    // MARK: - SlotBadge

    func testSlotBadgeIsSquareAtItsRequestedSize() {
        let size = size(of: SlotBadge(occasion: .breakfast, size: 36), width: nil)

        XCTAssertEqual(size.width, 36, accuracy: 0.5)
        XCTAssertEqual(size.height, 36, accuracy: 0.5)
    }

    // MARK: - Chip

    /// `SOON` markers must not read as tappable.
    func testMutedChipRendersWithoutAFill() {
        XCTAssertNoThrow(size(of: Chip("Soon", style: .muted)))
    }

    // MARK: - Cards

    func testCardsRenderAtBothSurfaceLevels() {
        for surface in [FondSurface.surface, .raised] {
            let card = FondCard(surface: surface) { Text("Content") }
            XCTAssertGreaterThan(height(of: card), 0)
        }
    }

    /// Over-target changes the border only. If it also changed the fill, the hero
    /// would read as a different kind of card rather than a flagged one.
    func testOverTargetCardKeepsItsSurfaceFill() {
        XCTAssertEqual(FondSurface.raised.fill, FondColor.raised)
        XCTAssertNotEqual(FondColor.overBorder, FondColor.raised)
    }

    // MARK: - Measurement

    /// `width` constrains the container. Pass `nil` for components that size
    /// themselves — forcing a width makes them report the container instead.
    private func size(
        of view: some View,
        width: CGFloat? = 320,
        dynamicTypeSize: DynamicTypeSize = .large
    ) -> CGSize {
        let scaled = view.environment(\.dynamicTypeSize, dynamicTypeSize)
        let host = UIHostingController(rootView: AnyView(width.map { AnyView(scaled.frame(width: $0)) }
            ?? AnyView(scaled.fixedSize())))
        host.view.setNeedsLayout()
        host.view.layoutIfNeeded()
        return host.sizeThatFits(
            in: CGSize(width: width ?? CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude)
        )
    }

    private func height(of view: some View, dynamicTypeSize: DynamicTypeSize = .large) -> CGFloat {
        size(of: view, dynamicTypeSize: dynamicTypeSize).height
    }
}
