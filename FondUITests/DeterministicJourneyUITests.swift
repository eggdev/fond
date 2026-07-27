import XCTest

@MainActor
final class DeterministicJourneyUITests: XCTestCase {
    private let verificationStorageID = UUID().uuidString

    func testFixtureBackedJourneyPersistsThroughSimulatedOfflineRecoveryExportsAndResets() {
        var app = launchFresh(arguments: ["-ui-health-available"])

        completeOnboarding(in: app)
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 4))
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.staticTexts[
            "2,800 kcal − 500 kcal + 0 kcal = 2,300 kcal today"
        ].waitForExistence(timeout: 3))

        logFoodBySearch("chicken thigh", in: app)
        XCTAssertTrue(app.staticTexts["Chicken thigh, cooked"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["209 kcal"].exists)

        openDirectTool("Nutrition Label", identifier: "quick-log-menu-nutrition-label", in: app)
        XCTAssertTrue(app.staticTexts["Count what you ate."].waitForExistence(timeout: 5))
        let wholeServings = app.buttons["label-consumed-servings-whole"]
        let fractionServings = app.buttons["label-consumed-servings-fraction"]
        scrollToHittable(wholeServings, in: app)
        // Two and a half servings, picked up from the label's own single serving.
        chooseAmount("label-consumed-servings-whole-2", fromMenu: "label-consumed-servings-whole", in: app)
        chooseAmount("label-consumed-servings-fraction-half", fromMenu: "label-consumed-servings-fraction", in: app)
        XCTAssertEqual(wholeServings.value as? String, "2")
        XCTAssertEqual(fractionServings.value as? String, "one half")
        XCTAssertTrue(app.staticTexts["400 kcal"].waitForExistence(timeout: 3))
        app.buttons["Confirm label meal"].tap()
        XCTAssertTrue(app.staticTexts["The label is counted."].waitForExistence(timeout: 4))
        app.buttons["Done"].tap()

        app.terminate()
        app = launchKeepingState(arguments: ["-ui-analysis-offline"])
        XCTAssertTrue(app.staticTexts["209 kcal"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["400 kcal"].exists)
        openDirectTool("Photo", identifier: "quick-log-menu-photo", in: app)
        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Retry now"].exists)

        app.terminate()
        app = launchKeepingState()
        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        app.buttons["Retry now"].tap()
        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["analysis-item-name-0"].label, "Chicken grain bowl")
        // The row owns the per-item figure, and the total is still a range, so
        // nothing counts toward today until the meal is confirmed.
        XCTAssertEqual(app.staticTexts["analysis-item-calories-0"].label, "510 kcal")
        let range = app.descendants(matching: .any)["analysis-calorie-range"].firstMatch
        XCTAssertTrue(range.exists)
        XCTAssertTrue(
            range.label.contains("430–620 kcal"),
            "The estimate no longer reads as a range; it read \"\(range.label)\"."
        )
        scrollToHittable(app.buttons["Confirm meal"], in: app)
        app.buttons["Confirm meal"].tap()
        XCTAssertTrue(app.staticTexts["This meal is yours."].waitForExistence(timeout: 4))
        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["510 kcal"].waitForExistence(timeout: 4))

        openPreferences(in: app)
        XCTAssertTrue(app.staticTexts["Preferences"].waitForExistence(timeout: 4))
        let exportJSON = app.buttons["settings-export-json"]
        scrollToHittable(exportJSON, in: app)
        exportJSON.tap()
        let shareSheet = app.descendants(matching: .any)["settings-share-sheet"]
        XCTAssertTrue(shareSheet.waitForExistence(timeout: 5))
        XCTAssertFalse(app.descendants(matching: .any)["settings-error"].exists)
        let closeShareSheet = app.buttons["Close"]
        XCTAssertTrue(closeShareSheet.waitForExistence(timeout: 3))
        closeShareSheet.tap()
        XCTAssertFalse(shareSheet.waitForExistence(timeout: 3))

        let reset = app.buttons["settings-reset"]
        scrollToHittable(reset, in: app)
        reset.tap()
        let confirmation = app.textFields["settings-reset-confirmation"]
        XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
        confirmation.tap()
        confirmation.typeText("DELETE")
        app.buttons["settings-reset-delete"].tap()
        _ = confirmation.waitForNonExistence(timeout: 5)
        app.terminate()
        app = launchKeepingState(arguments: ["-ui-health-denied"])
        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 4))
        XCTAssertFalse(app.descendants(matching: .any)["today-target"].exists)
    }

    func testPersistentDescriptionResolvesInlineCanBeEditedAndUndone() {
        let app = launchFresh(arguments: ["-ui-completed", "-ui-analysis-delay"])

        let field = app.textFields["quick-log-field"]
        XCTAssertTrue(field.waitForExistence(timeout: 6))
        field.tap()
        field.typeText("Turkey sandwich, apple, and sparkling water")
        app.buttons["quick-log-send"].tap()

        XCTAssertTrue(
            app.staticTexts["Turkey sandwich, apple, and sparkling water"].waitForExistence(timeout: 4)
        )
        XCTAssertTrue(app.staticTexts["Chicken grain bowl"].waitForExistence(timeout: 8))
        XCTAssertTrue(app.descendants(matching: .any)["undo-toast"].waitForExistence(timeout: 4))

        let confirmedRow = app.descendants(matching: .any)
            .matching(NSPredicate(format: "identifier BEGINSWITH 'today-meal-'"))
            .firstMatch
        XCTAssertTrue(confirmedRow.waitForExistence(timeout: 4))
        confirmedRow.tap()
        XCTAssertTrue(app.staticTexts["EDIT LOGGED MEAL"].waitForExistence(timeout: 4))
        app.buttons["Cancel"].tap()

        XCTAssertTrue(app.buttons["undo-log"].waitForExistence(timeout: 4))
        app.buttons["undo-log"].tap()
        XCTAssertTrue(app.staticTexts["Chicken grain bowl"].waitForNonExistence(timeout: 6))
    }

    func testComposerDraftSurvivesDirectSearchCancellationAndDescribeIsGone() {
        let app = launchFresh(arguments: ["-ui-completed"])

        let field = app.textFields["quick-log-field"]
        XCTAssertTrue(field.waitForExistence(timeout: 6))
        field.tap()
        field.typeText("Oatmeal with berries and almond butter")

        openDirectTool("Search", identifier: "quick-log-menu-search", in: app)
        XCTAssertTrue(app.textFields["food-search-query"].waitForExistence(timeout: 5))
        app.buttons["food-search-cancel"].tap()

        XCTAssertTrue(field.waitForExistence(timeout: 5))
        XCTAssertEqual(field.value as? String, "Oatmeal with berries and almond butter")
        XCTAssertFalse(app.buttons["capture-mode-description"].exists)
    }

    func testDirectCaptureCancellationReturnsThePreservedDraftToComposer() {
        let app = launchFresh(arguments: ["-ui-completed", "-ui-camera-unavailable"])
        let field = app.textFields["quick-log-field"]
        XCTAssertTrue(field.waitForExistence(timeout: 6))
        field.tap()
        field.typeText("Draft survives every capture tool")

        for tool in [
            ("Photo", "quick-log-menu-photo"),
            ("Nutrition Label", "quick-log-menu-nutrition-label"),
        ] {
            openDirectTool(tool.0, identifier: tool.1, in: app)
            XCTAssertTrue(
                app.descendants(matching: .any)["capture-camera-unavailable"]
                    .waitForExistence(timeout: 5)
            )
            app.buttons["Cancel"].firstMatch.tap()
            XCTAssertTrue(field.waitForExistence(timeout: 5))
            XCTAssertEqual(field.value as? String, "Draft survives every capture tool")
        }

        openDirectTool("Scan", identifier: "quick-log-menu-scan", in: app)
        XCTAssertTrue(app.staticTexts["Scan the package."].waitForExistence(timeout: 5))
        app.buttons["Cancel"].firstMatch.tap()
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        XCTAssertEqual(field.value as? String, "Draft survives every capture tool")
    }

    func testForegroundHealthRefreshUpdatesTodayActivityCredit() {
        let app = launchFresh(arguments: [
            "-ui-completed",
            "-ui-live-health"
        ])

        XCTAssertTrue(app.staticTexts["Target 2,350"].waitForExistence(timeout: 5))
        app.buttons["today-target-explanation"].tap()
        let equation = app.staticTexts[
            "2,500 kcal − 300 kcal + 150 kcal = 2,350 kcal today"
        ]
        scrollToHittable(equation, in: app)
    }

    func testTrendsShowsLatestLocallyPersistedAppleHealthData() {
        let app = launchFresh(arguments: [
            "-ui-completed",
            "-ui-live-health"
        ])

        selectFondTab("Trends", in: app)

        XCTAssertTrue(app.descendants(matching: .any)[
            "live-health-summary"
        ].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["149.9 lb"].exists)
        XCTAssertTrue(app.staticTexts["7.5 hr"].exists)
        XCTAssertTrue(app.staticTexts["750 kcal"].exists)
        XCTAssertTrue(app.staticTexts["620 kcal"].exists)
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "live-health-trends"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }

    func testFixtureBackedEvidenceConnectsCoachingTargetAndCalibrationReason() {
        let app = launchFresh(arguments: [
            "-ui-completed",
            "-ui-poor-sleep",
            "-ui-trends-eligible"
        ])

        XCTAssertTrue(app.descendants(matching: .any)[
            "today-guidance-expectMoreHunger"
        ].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["Sleep was shorter than your recent baseline."].exists)
        XCTAssertTrue(app.staticTexts["Target 2,200"].exists)
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.staticTexts[
            "2,500 kcal − 300 kcal + 0 kcal = 2,200 kcal today"
        ].waitForExistence(timeout: 3))

        selectFondTab("Trends", in: app)
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["Eligible"].exists)
        XCTAssertTrue(app.staticTexts["+100 kcal"].exists)
        XCTAssertTrue(app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'Fond used at least 14 complete days'")
        ).firstMatch.exists)
    }

    private func launchFresh(arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-reset"] + arguments
        app.launch()
        return app
    }

    private func launchKeepingState(arguments: [String] = []) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-keep-state"] + arguments
        app.launch()
        return app
    }

    private var verificationArguments: [String] {
        ["-ui-testing", "-verification-storage-id", verificationStorageID]
    }

    private func completeOnboarding(in app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 3))
        app.buttons["Continue"].tap()
        app.buttons["Connect Apple Health"].tap()
        XCTAssertTrue(app.staticTexts["Your Health picture is ready."].waitForExistence(timeout: 3))
        app.buttons["Review details"].tap()
        app.buttons["Use these details"].tap()
        XCTAssertTrue(
            app.staticTexts["Choose the range you want to live in."].waitForExistence(timeout: 3)
        )
        app.buttons["save-target-weight-range"].tap()
        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
        app.buttons["1 lb per week"].tap()
        app.buttons["Choose this pace"].tap()
        XCTAssertTrue(app.staticTexts["A steady pace"].waitForExistence(timeout: 3))
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))
    }

    private func openDirectTool(
        _ name: String,
        identifier: String,
        in app: XCUIApplication
    ) {
        openQuickLogMenu(in: app)
        let tool = app.buttons[identifier]
        XCTAssertTrue(tool.waitForExistence(timeout: 5), "\(name) is missing from quick log.")
        tool.tap()
    }

    /// The Settings gear is gone; its content lives under Library › Preferences.
    private func openPreferences(in app: XCUIApplication) {
        selectFondTab("Library", in: app)
        let preferences = app.descendants(matching: .any)["library-preferences"].firstMatch
        XCTAssertTrue(preferences.waitForExistence(timeout: 5))
        preferences.tap()
        XCTAssertTrue(app.descendants(matching: .any)["settings-export-json"].waitForExistence(timeout: 5))
    }

}
