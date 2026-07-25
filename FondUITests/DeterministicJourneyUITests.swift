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

        openQuickAdd(in: app)
        XCTAssertTrue(app.staticTexts["Log what you know."].waitForExistence(timeout: 3))
        let manualName = app.textFields["manual-meal-name"]
        manualName.tap()
        manualName.typeText("Fixture lunch\n")
        let manualCalories = app.textFields["manual-meal-calories"]
        manualCalories.typeText("650")
        app.toolbars.buttons["Done"].tap()
        app.buttons["Save meal"].tap()
        XCTAssertTrue(app.staticTexts["650 kcal"].waitForExistence(timeout: 4))

        openPhotoCapture(in: app)
        app.buttons["capture-mode-label"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["capture-label-framing"].waitForExistence(timeout: 3))
        app.buttons["capture-camera"].tap()
        XCTAssertTrue(app.staticTexts["Count what you ate."].waitForExistence(timeout: 5))
        let servings = app.textFields["label-consumed-servings"]
        scrollToHittable(servings, in: app)
        replaceNumericField(servings, deleting: 1, with: "2.5", in: app)
        scrollToHittable(app.buttons["Update servings"], in: app)
        app.buttons["Update servings"].tap()
        XCTAssertTrue(app.staticTexts["400 kcal"].waitForExistence(timeout: 3))
        app.buttons["Confirm label meal"].tap()
        XCTAssertTrue(app.staticTexts["The label is counted."].waitForExistence(timeout: 4))
        app.buttons["Done"].tap()

        app.terminate()
        app = launchKeepingState(arguments: ["-ui-analysis-offline"])
        XCTAssertTrue(app.staticTexts["650 kcal"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["400 kcal"].exists)
        openPhotoCapture(in: app)
        app.buttons["capture-camera"].tap()
        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Retry now"].exists)

        app.terminate()
        app = launchKeepingState()
        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        app.buttons["Retry now"].tap()
        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(app.textFields["analysis-item-name-0"].value as? String, "Chicken grain bowl")
        XCTAssertFalse(app.staticTexts["510 kcal"].exists)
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

    func testDescribedMealCanBeEstimatedWithoutPhoto() {
        let app = launchFresh(arguments: ["-ui-completed"])

        openPhotoCapture(in: app)
        app.buttons["capture-mode-description"].tap()
        XCTAssertTrue(app.staticTexts["Tell Fond what you had."].waitForExistence(timeout: 3))
        app.buttons["capture-occasion-lunch"].tap()
        let description = app.textFields["capture-meal-description"]
        description.tap()
        description.typeText("Turkey sandwich, apple, and sparkling water")
        app.buttons["capture-analyze-description"].tap()

        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(
            app.textFields["analysis-item-name-0"].value as? String,
            "Chicken grain bowl"
        )
        scrollToHittable(app.buttons["Confirm meal"], in: app)
        app.buttons["Confirm meal"].tap()
        XCTAssertTrue(app.staticTexts["This meal is yours."].waitForExistence(timeout: 4))
        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["510 kcal"].waitForExistence(timeout: 4))
    }

    func testDescriptionDraftRequiresDiscardConfirmation() {
        let app = launchFresh(arguments: ["-ui-completed"])

        openPhotoCapture(in: app)
        app.buttons["capture-mode-description"].tap()
        let description = app.textFields["capture-meal-description"]
        description.tap()
        description.typeText("Oatmeal with berries and almond butter")
        app.buttons["Cancel"].tap()

        XCTAssertTrue(app.staticTexts["Discard this meal?"].waitForExistence(timeout: 3))
        app.buttons["Keep Editing"].tap()
        XCTAssertEqual(
            app.textFields["capture-meal-description"].value as? String,
            "Oatmeal with berries and almond butter"
        )
    }

    func testForegroundHealthRefreshUpdatesTodayActivityCredit() {
        let app = launchFresh(arguments: [
            "-ui-completed",
            "-ui-live-health"
        ])

        XCTAssertTrue(app.staticTexts["Target 2,350"].waitForExistence(timeout: 5))
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.staticTexts[
            "2,500 kcal − 300 kcal + 150 kcal = 2,350 kcal today"
        ].waitForExistence(timeout: 3))
    }

    func testTrendsShowsLatestLocallyPersistedAppleHealthData() {
        let app = launchFresh(arguments: [
            "-ui-completed",
            "-ui-live-health"
        ])

        app.tabBars.buttons["Trends"].tap()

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

        app.tabBars.buttons["Trends"].tap()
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

    /// Capture now lives behind the log pill rather than a Today toolbar button.
    private func openPhotoCapture(in app: XCUIApplication) {
        let pill = app.descendants(matching: .any)["log-pill"].firstMatch
        XCTAssertTrue(pill.waitForExistence(timeout: 6))
        pill.tap()
        XCTAssertTrue(app.buttons["Analyze a meal"].waitForExistence(timeout: 4))
        app.buttons["Analyze a meal"].tap()
        XCTAssertTrue(app.staticTexts["Show the whole meal."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.textFields["capture-meal-description"].exists)
        XCTAssertTrue(app.buttons["capture-camera"].isHittable)
    }

    /// Manual entry moved behind the log pill's Quick add mode.
    private func openQuickAdd(in app: XCUIApplication) {
        let pill = app.descendants(matching: .any)["log-pill"].firstMatch
        XCTAssertTrue(pill.waitForExistence(timeout: 6))
        pill.tap()
        let quickAdd = app.descendants(matching: .any)["log-mode-quick-add"].firstMatch
        XCTAssertTrue(quickAdd.waitForExistence(timeout: 4))
        quickAdd.tap()
    }

    /// The Settings gear is gone; its content lives under Library › Preferences.
    private func openPreferences(in app: XCUIApplication) {
        app.tabBars.buttons["Library"].tap()
        let preferences = app.descendants(matching: .any)["library-preferences"].firstMatch
        XCTAssertTrue(preferences.waitForExistence(timeout: 5))
        preferences.tap()
        XCTAssertTrue(app.descendants(matching: .any)["settings-export-json"].waitForExistence(timeout: 5))
    }

    private func scrollToHittable(
        _ element: XCUIElement,
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        for _ in 0..<12 where !element.isHittable {
            app.scrollViews.firstMatch.swipeUp()
        }
        XCTAssertTrue(element.isHittable, file: file, line: line)
    }

    private func replaceNumericField(
        _ field: XCUIElement,
        deleting count: Int,
        with value: String,
        in app: XCUIApplication
    ) {
        field.tap()
        let deleteKey = app.keys.matching(NSPredicate(format: "label == 'Delete'")).firstMatch
        for _ in 0..<count {
            deleteKey.tap()
        }
        field.typeText(value)
        app.toolbars.buttons["Done"].tap()
    }
}
