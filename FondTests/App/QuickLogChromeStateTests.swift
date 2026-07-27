import XCTest
@testable import Fond

final class QuickLogChromeStateTests: XCTestCase {
    func testResolverShowsComposerOnlyOnLiveTodayRootAtTop() {
        let composer = QuickLogChromeState.resolve(
            selectedTab: .today,
            isLiveDate: true,
            isTodayRoot: true,
            isComposerFocused: false,
            scrollState: .top,
            showsTabsOverride: false
        )

        XCTAssertEqual(composer, .composer)
        XCTAssertTrue(composer.showsComposer)
        XCTAssertFalse(composer.showsNativeTabs)
        XCTAssertFalse(composer.showsCompactLog)

        let nativeCases: [(MainTabSelection, Bool, Bool, QuickLogScrollState)] = [
            (.trends, true, true, .top),
            (.plan, true, true, .top),
            (.library, true, true, .top),
            (.today, false, true, .top),
            (.today, true, false, .top),
            (.today, true, true, .scrolled),
        ]

        for (tab, isLiveDate, isTodayRoot, scrollState) in nativeCases {
            let state = QuickLogChromeState.resolve(
                selectedTab: tab,
                isLiveDate: isLiveDate,
                isTodayRoot: isTodayRoot,
                isComposerFocused: false,
                scrollState: scrollState,
                showsTabsOverride: false
            )
            XCTAssertEqual(state, .nativeTabs)
            XCTAssertFalse(state.showsComposer)
            XCTAssertTrue(state.showsNativeTabs)
            XCTAssertTrue(state.showsCompactLog)
        }
    }

    func testFocusOverridesScrollOnlyOnLiveTodayRoot() {
        XCTAssertEqual(
            QuickLogChromeState.resolve(
                selectedTab: .today,
                isLiveDate: true,
                isTodayRoot: true,
                isComposerFocused: true,
                scrollState: .scrolled,
                showsTabsOverride: false
            ),
            .composer
        )

        XCTAssertEqual(
            QuickLogChromeState.resolve(
                selectedTab: .today,
                isLiveDate: false,
                isTodayRoot: true,
                isComposerFocused: true,
                scrollState: .top,
                showsTabsOverride: false
            ),
            .nativeTabs
        )
        XCTAssertEqual(
            QuickLogChromeState.resolve(
                selectedTab: .today,
                isLiveDate: true,
                isTodayRoot: false,
                isComposerFocused: true,
                scrollState: .top,
                showsTabsOverride: false
            ),
            .nativeTabs
        )
        XCTAssertEqual(
            QuickLogChromeState.resolve(
                selectedTab: .trends,
                isLiveDate: true,
                isTodayRoot: true,
                isComposerFocused: true,
                scrollState: .top,
                showsTabsOverride: false
            ),
            .nativeTabs
        )
    }

    func testAccessibilityShowTabsOverrideAndDeterministicResets() {
        var override = QuickLogShowTabsOverride()
        override.handle(.accessibilityShowTabs)
        XCTAssertTrue(override.isActive)
        XCTAssertEqual(
            QuickLogChromeState.resolve(
                selectedTab: .today,
                isLiveDate: true,
                isTodayRoot: true,
                isComposerFocused: true,
                scrollState: .top,
                showsTabsOverride: override.isActive
            ),
            .nativeTabs
        )

        for reset in [
            QuickLogShowTabsOverride.Event.compactLog,
            .leavingOrReturningToday,
            .explicitNavigation,
        ] {
            override.handle(reset)
            XCTAssertFalse(override.isActive)
            override.handle(.accessibilityShowTabs)
        }
    }

    func testScrollHysteresisRequiresUserScrollAndSeparateThresholds() {
        XCTAssertEqual(
            QuickLogScrollHysteresis.resolve(
                current: .top,
                topDistance: QuickLogScrollHysteresis.hideThreshold + 1,
                isUserScrolling: false
            ),
            .top
        )
        XCTAssertEqual(
            QuickLogScrollHysteresis.resolve(
                current: .top,
                topDistance: QuickLogScrollHysteresis.hideThreshold - 1,
                isUserScrolling: true
            ),
            .top
        )
        XCTAssertEqual(
            QuickLogScrollHysteresis.resolve(
                current: .top,
                topDistance: QuickLogScrollHysteresis.hideThreshold + 1,
                isUserScrolling: true
            ),
            .scrolled
        )
        XCTAssertEqual(
            QuickLogScrollHysteresis.resolve(
                current: .scrolled,
                topDistance: QuickLogScrollHysteresis.showThreshold + 1,
                isUserScrolling: true
            ),
            .scrolled
        )
        XCTAssertEqual(
            QuickLogScrollHysteresis.resolve(
                current: .scrolled,
                topDistance: QuickLogScrollHysteresis.showThreshold - 1,
                isUserScrolling: true
            ),
            .top
        )
    }

    func testNavigationIntentCoalescesAndOnlyLatestGenerationAcknowledges() {
        var state = QuickLogNavigationIntentState()
        let first = state.request()
        let second = state.request()

        XCTAssertGreaterThan(second.generation, first.generation)
        XCTAssertEqual(state.pending, second)
        XCTAssertFalse(state.acknowledge(generation: first.generation))
        XCTAssertEqual(state.pending, second)
        XCTAssertTrue(state.acknowledge(generation: second.generation))
        XCTAssertNil(state.pending)
    }

    func testUndoQueueIsFIFOAndFailureRetainsCurrentAction() {
        let first = UndoableEntry(id: UUID(), name: "First", calories: 100)
        let second = UndoableEntry(id: UUID(), name: "Second", calories: 200)
        var state = UndoQueueState()
        state.enqueue(first)
        state.enqueue(second)

        XCTAssertEqual(state.current, first)
        XCTAssertNil(state.beginUndo(expectedMealID: second.id))
        XCTAssertEqual(state.current, first)
        XCTAssertEqual(state.beginUndo(expectedMealID: first.id), first)
        XCTAssertTrue(state.isUndoInFlight)
        XCTAssertTrue(state.failUndo(mealID: first.id))
        XCTAssertFalse(state.isUndoInFlight)
        XCTAssertEqual(state.current, first)
        XCTAssertEqual(state.failure, .deletionFailed)

        XCTAssertFalse(state.allowsAutomaticDismissal(
            voiceOverEnabled: false,
            switchControlEnabled: false
        ))
        XCTAssertEqual(state.beginUndo(expectedMealID: first.id), first)
        XCTAssertTrue(state.completeUndo(mealID: first.id))
        XCTAssertEqual(state.current, second)
        XCTAssertNil(state.failure)
        XCTAssertFalse(state.isUndoInFlight)
        XCTAssertFalse(state.dismissCurrent(expectedMealID: first.id))
        XCTAssertTrue(state.dismissCurrent(expectedMealID: second.id))
        XCTAssertNil(state.current)
    }

    func testUndoTimeoutPausesInFlightAndForAssistiveTechnology() {
        var state = UndoQueueState()
        state.enqueue(UndoableEntry(id: UUID(), name: "Meal", calories: 300))

        XCTAssertTrue(state.allowsAutomaticDismissal(voiceOverEnabled: false, switchControlEnabled: false))
        XCTAssertFalse(state.allowsAutomaticDismissal(voiceOverEnabled: true, switchControlEnabled: false))
        XCTAssertFalse(state.allowsAutomaticDismissal(voiceOverEnabled: false, switchControlEnabled: true))

        _ = state.beginUndo(expectedMealID: state.current!.id)
        XCTAssertFalse(state.allowsAutomaticDismissal(voiceOverEnabled: false, switchControlEnabled: false))
        XCTAssertFalse(state.dismissCurrent(expectedMealID: state.current!.id))
    }
}
