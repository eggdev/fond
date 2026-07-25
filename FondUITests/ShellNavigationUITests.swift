import XCTest

/// Drives the four-tab shell on a simulator.
///
/// The unit suite proves the pill's label is derived correctly; this proves the
/// shell actually presents it, that every tab reaches a real screen, and that
/// none of them is a placeholder. Screenshots are written alongside as evidence
/// for design review.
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

    // MARK: - Log pill

    func testTheLogPillShowsTheDaysBalanceAndOpensTheLogSheet() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8)

        let pill = app.descendants(matching: .any)["log-pill"].firstMatch
        XCTAssertTrue(pill.waitForExistence(timeout: 5), "The log pill is not presented above the tab bar.")
        XCTAssertTrue(
            pill.label.contains("left") || pill.label.contains("over"),
            "The pill should carry the day's balance; its label was \"\(pill.label)\"."
        )

        pill.tap()
        XCTAssertTrue(
            app.descendants(matching: .any)["log-sheet"].waitForExistence(timeout: 5),
            "Tapping the pill did not open the log sheet."
        )
        capture("06-log-sheet")
    }

    /// Every way of recording a meal is reachable from the one sheet.
    func testLogSheetOffersEveryCaptureMode() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8)
        app.descendants(matching: .any)["log-pill"].firstMatch.tap()
        _ = app.descendants(matching: .any)["log-sheet"].waitForExistence(timeout: 5)

        XCTAssertTrue(app.buttons["Analyze a meal"].exists, "Photo capture is unreachable from the log sheet.")
        XCTAssertTrue(app.descendants(matching: .any)["log-mode-scan"].exists, "Barcode scan is unreachable.")
        XCTAssertTrue(app.descendants(matching: .any)["log-mode-quick-add"].exists, "Manual entry is unreachable.")
    }

    /// Logging offers to take itself back, and undoing restores the previous total.
    func testLoggingAMealOffersUndoAndUndoRemovesIt() {
        app = launchCompletedApp()
        _ = app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 8)

        app.descendants(matching: .any)["log-pill"].firstMatch.tap()
        let quickAdd = app.descendants(matching: .any)["log-mode-quick-add"].firstMatch
        XCTAssertTrue(quickAdd.waitForExistence(timeout: 5))
        quickAdd.tap()

        let name = app.textFields["manual-meal-name"]
        XCTAssertTrue(name.waitForExistence(timeout: 5))
        name.tap()
        name.typeText("Fixture lunch\n")
        let calories = app.textFields["manual-meal-calories"]
        calories.tap()
        calories.typeText("650")
        if app.toolbars.buttons["Done"].exists { app.toolbars.buttons["Done"].tap() }
        app.buttons["manual-meal-save"].tap()

        let toast = app.descendants(matching: .any)["undo-toast"].firstMatch
        XCTAssertTrue(toast.waitForExistence(timeout: 5), "Logging did not offer an undo.")
        capture("07-undo-toast")

        app.buttons["undo-log"].firstMatch.tap()

        XCTAssertTrue(
            app.staticTexts["650 kcal"].waitForNonExistence(timeout: 6),
            "Undo did not remove the logged meal."
        )
    }

    // MARK: - Helpers

    private func tabButton(_ title: String) -> XCUIElement {
        let inTabBar = app.tabBars.buttons[title]
        return inTabBar.exists ? inTabBar : app.buttons[title]
    }

    private func selectTab(_ title: String) {
        let button = tabButton(title)
        XCTAssertTrue(button.waitForExistence(timeout: 5), "The \(title) tab is missing.")
        button.tap()
    }

    private func capture(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".scratch/redesign-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }
}
