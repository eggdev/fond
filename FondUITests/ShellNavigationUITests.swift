import XCTest

/// Drives the four-tab shell on a simulator.
///
/// The unit suite proves the pill's label is derived correctly; this proves the
/// shell actually presents it, that every tab reaches a real screen, and that
/// none of them is a placeholder. Screenshots are written alongside as evidence
/// for design review.
@MainActor
final class ShellNavigationUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = false
    }

    private func launchCompletedApp() -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = [
            "-ui-testing",
            "-verification-storage-id", "shell-nav-\(UUID().uuidString.prefix(8))",
            "-ui-reset",
            "-ui-completed"
        ]
        app.launch()
        return app
    }

    // MARK: - Information architecture

    func testEveryTabIsReachableAndShowsItsOwnScreen() {
        app = launchCompletedApp()

        XCTAssertTrue(
            app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8),
            "Today did not appear as the launch tab."
        )
        capture("01-today")

        selectTab("Trends")
        XCTAssertTrue(
            app.staticTexts["Trends"].firstMatch.waitForExistence(timeout: 5),
            "Trends tab did not present the Trends screen."
        )
        capture("02-trends")

        selectTab("Plan")
        XCTAssertTrue(
            app.descendants(matching: .any)["plan-current-rate"].waitForExistence(timeout: 5),
            "Plan tab did not present a real Plan screen."
        )
        XCTAssertTrue(app.descendants(matching: .any)["plan-targets"].exists, "Plan is missing its targets list.")
        capture("03-plan")

        selectTab("Library")
        XCTAssertTrue(
            app.descendants(matching: .any)["library-saved-meals"].waitForExistence(timeout: 5),
            "Library tab did not present a real Library screen."
        )
        capture("04-library")

        selectTab("Today")
        XCTAssertTrue(
            app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 5),
            "Returning to Today did not restore its screen."
        )
    }

    /// The History tab is gone; its content moved into Today. A leftover tab
    /// would mean the IA change only half landed.
    func testTheShellPresentsExactlyTheFourDesignedTabs() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8)
        revealFondTabs(in: app)

        for expected in ["Today", "Trends", "Plan", "Library"] {
            XCTAssertTrue(tabButton(expected).exists, "The \(expected) tab is missing.")
        }
        XCTAssertFalse(tabButton("History").exists, "History should no longer be a tab.")
    }

    /// Settings used to hang off a gear in Today's toolbar. It now lives under
    /// Library, and the gear should be gone.
    func testSettingsIsReachableFromLibraryRatherThanAToolbarGear() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8)

        XCTAssertFalse(app.buttons["open-settings"].exists, "The Settings gear should be gone from Today.")

        selectTab("Library")
        XCTAssertTrue(
            app.descendants(matching: .any)["settings-health-availability"].waitForExistence(timeout: 5),
            "Health availability should be reachable from Library."
        )

        app.descendants(matching: .any)["library-preferences"].firstMatch.tap()
        XCTAssertTrue(
            app.descendants(matching: .any)["settings-export-json"].waitForExistence(timeout: 5),
            "Preferences did not present the export controls that used to live in Settings."
        )
        XCTAssertTrue(app.descendants(matching: .any)["settings-reset"].exists, "Reset is unreachable.")
        capture("05-preferences")
    }

    // MARK: - Quick-log chrome

    func testLaunchComposerScrollAndCompactLogChrome() {
        app = launchCompletedApp()
        let composer = app.descendants(matching: .any)["quick-log-composer"].firstMatch
        XCTAssertTrue(composer.waitForExistence(timeout: 8))
        XCTAssertFalse(app.keyboards.firstMatch.exists, "Launch must not raise the keyboard.")
        XCTAssertFalse(app.tabBars.buttons["Today"].isHittable, "Composer and native tabs must not coexist.")

        revealFondTabs(in: app)
        let pill = app.descendants(matching: .any)["log-pill"].firstMatch
        XCTAssertTrue(pill.waitForExistence(timeout: 5))
        XCTAssertTrue(pill.label.contains("left") || pill.label.contains("over"))
        XCTAssertFalse(composer.exists)

        pill.tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertFalse(app.tabBars.buttons["Today"].isHittable)
    }

    func testCompactLogReturnsFromEveryTabAndPreservesDraft() {
        app = launchCompletedApp()
        let field = app.textFields["quick-log-field"]
        XCTAssertTrue(field.waitForExistence(timeout: 8))
        field.tap()
        field.typeText("draft survives navigation")

        for tab in ["Trends", "Plan", "Library"] {
            selectTab(tab)
            let pill = app.descendants(matching: .any)["log-pill"].firstMatch
            XCTAssertTrue(pill.waitForExistence(timeout: 5))
            pill.tap()
            XCTAssertTrue(field.waitForExistence(timeout: 5), "Compact Log did not return from \(tab).")
            XCTAssertEqual(field.value as? String, "draft survives navigation")
            XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        }
    }

    func testCompactLogRestoresLiveTodayFromHistoricalDateAndDetail() {
        app = launchCompletedApp()
        let previousDay = Self.localDay(daysFromToday: -1)
        let historical = app.buttons["date-rail-day-\(previousDay)"]
        XCTAssertTrue(historical.waitForExistence(timeout: 8))
        historical.tap()
        XCTAssertTrue(app.descendants(matching: .any)["log-pill"].waitForExistence(timeout: 5))
        app.descendants(matching: .any)["log-pill"].tap()
        XCTAssertTrue(app.textFields["quick-log-field"].waitForExistence(timeout: 5))

        app.buttons["quick-log-keyboard-done"].tap()
        let details = app.buttons["today-hero-detail"]
        XCTAssertTrue(details.waitForExistence(timeout: 5))
        details.tap()
        XCTAssertTrue(app.descendants(matching: .any)["energy-detail-chart"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["log-pill"].waitForExistence(timeout: 5))
        app.descendants(matching: .any)["log-pill"].tap()
        XCTAssertTrue(app.textFields["quick-log-field"].waitForExistence(timeout: 5))
    }

    func testComposerMenuExposesOnlyDirectCaptureRoutes() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["quick-log-composer"].waitForExistence(timeout: 8)
        openQuickLogMenu(in: app)

        for identifier in [
            "quick-log-menu-photo",
            "quick-log-menu-scan",
            "quick-log-menu-nutrition-label",
            "quick-log-menu-search",
        ] {
            XCTAssertTrue(app.buttons[identifier].exists, "\(identifier) is unreachable.")
        }
        XCTAssertFalse(app.buttons["capture-mode-description"].exists)
    }

    /// Logging offers to take itself back, and undoing restores the previous total.
    func testLoggingAMealOffersUndoAndUndoRemovesIt() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8)

        logFoodBySearch("chicken thigh", in: app)

        let toast = app.descendants(matching: .any)["undo-toast"].firstMatch
        XCTAssertTrue(toast.waitForExistence(timeout: 5), "Logging did not offer an undo.")
        capture("07-undo-toast")

        app.buttons["undo-log"].firstMatch.tap()

        XCTAssertTrue(
            app.staticTexts["209 kcal"].waitForNonExistence(timeout: 6),
            "Undo did not remove the logged meal."
        )
    }

    // MARK: - Helpers

    private func tabButton(_ title: String) -> XCUIElement {
        let inTabBar = app.tabBars.buttons[title]
        return inTabBar.exists ? inTabBar : app.buttons[title]
    }

    private func selectTab(_ title: String) {
        revealFondTabs(in: app)
        let button = tabButton(title)
        XCTAssertTrue(button.waitForExistence(timeout: 5), "The \(title) tab is missing.")
        button.tap()
    }

    private static func localDay(daysFromToday: Int) -> String {
        let calendar = Calendar.current
        let date = calendar.date(byAdding: .day, value: daysFromToday, to: Date()) ?? Date()
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = calendar.timeZone
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }

    private func capture(_ name: String) {
        captureScreenshot(named: name, into: ".scratch/redesign-screenshots")
    }
}
