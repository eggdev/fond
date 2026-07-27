import Foundation

/// The four system tabs Fond exposes. This value is shared with the chrome
/// resolver so the shell has one selection model rather than parallel booleans.
enum MainTabSelection: Hashable, CaseIterable, Sendable {
    case today
    case trends
    case plan
    case library
}

/// The only scroll information Today exports to the shell.
enum QuickLogScrollState: Equatable, Sendable {
    case top
    case scrolled
}

/// Exactly one bottom-chrome composition is active at a time.
enum QuickLogChromeState: Equatable, Sendable {
    case composer
    case nativeTabs

    var showsComposer: Bool { self == .composer }
    var showsNativeTabs: Bool { self == .nativeTabs }
    var showsCompactLog: Bool { self == .nativeTabs }

    static func resolve(
        selectedTab: MainTabSelection,
        isLiveDate: Bool,
        isTodayRoot: Bool,
        isComposerFocused: Bool,
        scrollState: QuickLogScrollState,
        showsTabsOverride: Bool
    ) -> Self {
        guard selectedTab == .today,
              isLiveDate,
              isTodayRoot,
              !showsTabsOverride else {
            return .nativeTabs
        }

        if isComposerFocused { return .composer }
        return scrollState == .top ? .composer : .nativeTabs
    }
}

/// Applies separate hide/show thresholds only while a person-driven scroll is
/// active. Programmatic layout and safe-area changes therefore cannot toggle
/// shell chrome around the boundary.
enum QuickLogScrollHysteresis {
    static let hideThreshold: Double = 56
    static let showThreshold: Double = 12

    static func resolve(
        current: QuickLogScrollState,
        topDistance: Double,
        isUserScrolling: Bool
    ) -> QuickLogScrollState {
        guard isUserScrolling else { return current }

        switch current {
        case .top:
            return topDistance > hideThreshold ? .scrolled : .top
        case .scrolled:
            return topDistance < showThreshold ? .top : .scrolled
        }
    }
}

/// The accessibility-only Show Tabs latch is explicit state, not a side effect
/// of focus or geometry. Every navigation path names when it resets the latch.
struct QuickLogShowTabsOverride: Equatable, Sendable {
    enum Event: Equatable, Sendable {
        case accessibilityShowTabs
        case compactLog
        case leavingOrReturningToday
        case explicitNavigation
    }

    private(set) var isActive = false

    mutating func handle(_ event: Event) {
        switch event {
        case .accessibilityShowTabs:
            isActive = true
        case .compactLog, .leavingOrReturningToday, .explicitNavigation:
            isActive = false
        }
    }
}

struct QuickLogNavigationIntent: Equatable, Sendable {
    let generation: Int
}

/// Replacing `pending` gives compact Log coalescing semantics. A stale Today
/// acknowledgement cannot focus the composer after a newer request or cancel.
struct QuickLogNavigationIntentState: Equatable, Sendable {
    private(set) var pending: QuickLogNavigationIntent?
    private var latestGeneration = 0

    mutating func request() -> QuickLogNavigationIntent {
        latestGeneration += 1
        let intent = QuickLogNavigationIntent(generation: latestGeneration)
        pending = intent
        return intent
    }

    mutating func acknowledge(generation: Int) -> Bool {
        guard pending?.generation == generation else { return false }
        pending = nil
        return true
    }

    mutating func cancel() {
        pending = nil
    }
}

enum UndoFailureState: Equatable, Sendable {
    case deletionFailed
}

/// Meal-bound FIFO state. The current entry remains actionable until deletion
/// commits (deleting an already-absent meal is also a successful store write).
struct UndoQueueState: Equatable, Sendable {
    private var entries: [UndoableEntry] = []
    private(set) var inFlightMealID: UUID?
    private(set) var failure: UndoFailureState?

    var current: UndoableEntry? { entries.first }
    var isUndoInFlight: Bool { inFlightMealID != nil }
    var count: Int { entries.count }

    mutating func enqueue(_ entry: UndoableEntry) {
        entries.append(entry)
    }


    mutating func beginUndo(expectedMealID: UUID) -> UndoableEntry? {
        guard inFlightMealID == nil, let current, current.id == expectedMealID else {
            return nil
        }
        failure = nil
        inFlightMealID = current.id
        return current
    }

    mutating func completeUndo(mealID: UUID) -> Bool {
        guard inFlightMealID == mealID, current?.id == mealID else { return false }
        entries.removeFirst()
        inFlightMealID = nil
        failure = nil
        return true
    }

    mutating func failUndo(mealID: UUID) -> Bool {
        guard inFlightMealID == mealID, current?.id == mealID else { return false }
        inFlightMealID = nil
        failure = .deletionFailed
        return true
    }

    @discardableResult
    mutating func dismissCurrent(expectedMealID: UUID) -> Bool {
        guard inFlightMealID == nil, current?.id == expectedMealID else { return false }
        entries.removeFirst()
        failure = nil
        return true
    }

    func allowsAutomaticDismissal(
        voiceOverEnabled: Bool,
        switchControlEnabled: Bool
    ) -> Bool {
        current != nil && !isUndoInFlight && failure == nil
            && !voiceOverEnabled && !switchControlEnabled
    }
}
