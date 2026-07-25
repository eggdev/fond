import XCTest

@MainActor
final class FondUITests: XCTestCase {
    private let verificationStorageID = UUID().uuidString

    func testOnboardingWithoutHealth() {
        let app = launch(arguments: ["-ui-health-denied"])

        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 3))
        app.buttons["Continue"].tap()
        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))

        app.buttons["Connect Apple Health"].tap()
        XCTAssertTrue(app.staticTexts["We’ll start with a few details."].waitForExistence(timeout: 3))
        app.buttons["Enter details"].tap()

        XCTAssertTrue(app.staticTexts["Tell us enough to begin."].waitForExistence(timeout: 3))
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
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "today-target").firstMatch.exists)
    }

    func testOnboardingResumesPersistedStepAfterRelaunch() {
        var app = launch(arguments: ["-ui-health-denied"])
        app.buttons["Continue"].tap()
        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-health-denied", "-ui-keep-state"]
        app.launch()

        XCTAssertTrue(app.staticTexts["Connect the pieces you already have."].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["Your health stays yours."].exists)
    }

    func testAggressivePaceRequiresAcknowledgment() {
        let app = launch(arguments: ["-ui-health-available"])
        advanceToPace(in: app)
        app.buttons["2 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["An aggressive pace"].waitForExistence(timeout: 3))
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.staticTexts["An aggressive pace"].exists)

        app.buttons["I understand this pace is aggressive"].tap()
        app.buttons["Start with this target"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))
    }

    func testBelowRestingPaceIsNotRecommendedAndOffersSlowerChoice() {
        let app = launch(arguments: ["-ui-health-below-resting"])
        advanceToPace(in: app)
        app.buttons["1 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["Recommended"].exists)
        app.buttons["Choose 0.5 lb per week"].tap()

        XCTAssertTrue(app.staticTexts["Choose a pace you can live with."].waitForExistence(timeout: 3))
        app.buttons["Choose this pace"].tap()
        XCTAssertTrue(app.staticTexts["A steady pace"].waitForExistence(timeout: 3))
    }

    func testMinimumPaceBelowRestingResumesAndStartsAtMaintenance() {
        var app = launch(arguments: ["-ui-health-min-rate-below-resting"])
        advanceToPace(in: app)
        app.buttons["0.25 lb per week"].tap()
        app.buttons["Choose this pace"].tap()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.staticTexts["No supported loss pace stays above your resting needs with today’s data."].exists)
        capture("minimum-rate-safety")
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + [
            "-ui-health-min-rate-below-resting",
            "-ui-keep-state"
        ]
        app.launch()

        XCTAssertTrue(app.staticTexts["Below your resting needs"].waitForExistence(timeout: 3))
        app.buttons["Start at maintenance"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))
        XCTAssertTrue(app.descendants(matching: .any).matching(identifier: "today-target").firstMatch.exists)
        capture("today-maintenance-start")
    }

    func testProfileEntryAtAccessibilityTextSizeKeepsContentReadable() {
        let app = launch(arguments: [
            "-ui-health-denied",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL"
        ])
        app.buttons["Continue"].tap()
        app.buttons["Connect Apple Health"].tap()
        XCTAssertTrue(app.staticTexts["We’ll start with a few details."].waitForExistence(timeout: 3))
        app.buttons["Enter details"].tap()

        XCTAssertTrue(app.buttons["Use these details"].exists)
        let height = app.textFields["Height in inches"]
        let weight = app.textFields["Weight in pounds"]
        for _ in 0..<8 where !weight.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(height.exists)
        XCTAssertTrue(weight.isHittable)
        capture("profile-accessibility-xxxl")
    }

    func testManualMealLifecyclePersistsAndCompletionIsReversible() {
        let app = launch(arguments: ["-ui-completed"])
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 3))

        openQuickAdd(in: app)
        XCTAssertTrue(app.staticTexts["Log what you know."].waitForExistence(timeout: 3))
        captureTask6("manual-entry")

        let name = app.textFields["manual-meal-name"]
        name.tap()
        name.typeText("Dinner\n")
        let calories = app.textFields["manual-meal-calories"]
        calories.typeText("650")
        app.buttons["Done"].tap()
        XCTAssertTrue(app.buttons["Save meal"].isHittable)
        captureTask6("manual-entry-filled")
        app.buttons["Save meal"].tap()

        XCTAssertTrue(app.staticTexts["650 kcal"].waitForExistence(timeout: 3))
        for _ in 0..<4 {
            app.swipeDown()
        }
        captureTask6("today-with-meal")

        app.tabBars.buttons["Today"].tap()
        XCTAssertTrue(app.staticTexts["Dinner"].waitForExistence(timeout: 3))
        // Rows open the editor on tap now, rather than exposing a separate
        // "Edit <name>" button the way the History list did.
        app.staticTexts["Dinner"].tap()
        XCTAssertTrue(app.buttons["Save changes"].waitForExistence(timeout: 3))
        let editedCalories = app.textFields["manual-meal-calories"]
        editedCalories.tap()
        let deleteKey = app.keys.matching(NSPredicate(format: "label == 'Delete'")).firstMatch
        for _ in 0..<3 {
            deleteKey.tap()
        }
        editedCalories.typeText("700")
        app.buttons["Save changes"].tap()

        app.tabBars.buttons["Today"].tap()
        XCTAssertTrue(app.staticTexts["700 kcal"].waitForExistence(timeout: 3))

        app.tabBars.buttons["Today"].tap()
        XCTAssertEqual(app.staticTexts.matching(NSPredicate(format: "label == 'Dinner'")).count, 1)
        app.buttons["Mark day complete"].tap()
        XCTAssertTrue(app.buttons["Mark day incomplete"].waitForExistence(timeout: 3))
        let historyHeader = app.descendants(matching: .any)["today-target"]
        for _ in 0..<4 where !historyHeader.isHittable {
            app.swipeDown()
        }
        captureTask6("history-complete")
        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.staticTexts["Trends"].waitForExistence(timeout: 3))
        captureTask6("trends-empty")

        app.terminate()
        app.launchArguments = verificationArguments + [
            "-ui-reset", "-ui-keep-state", "-ui-completed"
        ]
        app.launch()
        XCTAssertTrue(app.staticTexts["700 kcal"].waitForExistence(timeout: 3))

        app.tabBars.buttons["Today"].tap()
        XCTAssertTrue(app.buttons["Mark day incomplete"].waitForExistence(timeout: 3))
        app.buttons["Mark day incomplete"].tap()
        XCTAssertTrue(app.buttons["Mark day complete"].waitForExistence(timeout: 3))
        // Delete is reachable from the row's context menu as well as the swipe.
        app.staticTexts["Dinner"].press(forDuration: 1.1)
        let deleteAction = app.buttons.matching(NSPredicate(format: "label == 'Delete'")).firstMatch
        XCTAssertTrue(deleteAction.waitForExistence(timeout: 4))
        deleteAction.tap()
        let confirmDelete = app.alerts.buttons["Delete"]
        XCTAssertTrue(confirmDelete.waitForExistence(timeout: 3))
        confirmDelete.tap()
        XCTAssertFalse(app.staticTexts["Dinner"].waitForExistence(timeout: 2))

        app.tabBars.buttons["Today"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-entries-empty"].waitForExistence(timeout: 3))
        XCTAssertFalse(app.staticTexts["700 kcal"].exists)
    }

    func testTrackerKeepsCoreActionsReachableAtAccessibilityTextSize() {
        let app = launch(arguments: [
            "-ui-completed",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL",
            "-UIAccessibilityReduceMotionEnabled",
            "YES"
        ])

        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.tabBars.buttons["Today"].isHittable)
        openQuickAdd(in: app)
        XCTAssertTrue(app.textFields["manual-meal-name"].waitForExistence(timeout: 3))
        XCTAssertTrue(app.textFields["manual-meal-calories"].exists)
        XCTAssertTrue(app.buttons["Save meal"].exists)
        XCTAssertTrue(app.buttons["Cancel"].isHittable)
        app.buttons["Cancel"].tap()
        XCTAssertTrue(app.tabBars.buttons["Library"].isHittable)
        XCTAssertTrue(app.tabBars.buttons["Trends"].isHittable)
    }

    func testTargetExplanationDisclosesEveryInput() {
        let app = launch(arguments: [
            "-ui-completed",
            "-AppleInterfaceStyle",
            "Dark"
        ])

        XCTAssertTrue(app.buttons["today-target-explanation"].waitForExistence(timeout: 3))
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["today-target-explanation-details"].waitForExistence(timeout: 3))
        for label in [
            "Estimated maintenance",
            "Planned daily deficit",
            "Activity baseline",
            "Activity credit",
            "Last calibration",
            "Safety check",
        ] {
            XCTAssertTrue(app.staticTexts[label].exists, "\(label) should be disclosed")
        }
        XCTAssertTrue(app.staticTexts["Not calibrated yet"].exists)
        let scrollView = app.scrollViews.firstMatch
        scrollView.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.75))
            .press(
                forDuration: 0.1,
                thenDragTo: scrollView.coordinate(
                    withNormalizedOffset: CGVector(dx: 0.5, dy: 0.48)
                )
            )
        captureTask7("today-target-explanation")
    }

    func testLiveCoachGuidanceUsesShortSleepAsContextOnly() {
        let app = launch(arguments: ["-ui-completed", "-ui-poor-sleep"])

        XCTAssertTrue(app.descendants(matching: .any)[
            "today-guidance-expectMoreHunger"
        ].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts[
            "Sleep was shorter than your recent baseline."
        ].exists)
        XCTAssertTrue(app.staticTexts["Target 2,200"].exists)
    }

    func testLegacyTargetExplanationMarksMissingEvidenceNotRecorded() {
        let app = launch(arguments: ["-ui-completed", "-ui-legacy-target"])

        XCTAssertTrue(app.buttons["today-target-explanation"].waitForExistence(timeout: 3))
        app.buttons["today-target-explanation"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(
            format: "label == 'Estimated resting floor' AND value == 'Not recorded'"
        )).firstMatch.exists)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(
            format: "label == 'Activity baseline' AND value == 'Not recorded'"
        )).firstMatch.exists)
    }

    func testTrendsShowsEligibleEvidenceAndAccessibleChartSummary() {
        let app = launch(arguments: [
            "-ui-completed",
            "-ui-trends-eligible",
            "-AppleInterfaceStyle",
            "Dark"
        ])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let chart = app.descendants(matching: .any)["weight-trend-chart"]
        XCTAssertTrue(chart.exists)
        XCTAssertEqual(chart.label, "Smoothed weight trend")
        XCTAssertTrue(app.staticTexts["Eligible"].exists)
        XCTAssertTrue(app.staticTexts["+100 kcal"].exists)
        captureTask7("trends-eligible")
        let textualSummary = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'Smoothed weight moved'")
        ).firstMatch
        for _ in 0..<3 where !textualSummary.exists {
            app.swipeUp()
        }
        XCTAssertTrue(textualSummary.exists)
    }

    func testTrendsShowsReasonedHold() {
        let app = launch(arguments: [
            "-ui-completed",
            "-ui-trends-hold",
            "-AppleInterfaceStyle",
            "Dark"
        ])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let eligibility = app.staticTexts["Target held"]
        for _ in 0..<5 where !eligibility.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(eligibility.isHittable)
        XCTAssertTrue(app.staticTexts["No change"].exists)
        XCTAssertTrue(app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS '14 complete days'")
        ).firstMatch.exists)
        captureTask7("trends-ineligible-hold")
    }

    func testTrendsEvidenceRemainsReachableAtAccessibilitySize() {
        let app = launch(arguments: [
            "-ui-completed",
            "-ui-trends-hold",
            "-UIPreferredContentSizeCategoryName",
            "UICTContentSizeCategoryAccessibilityXXXL",
            "-UIAccessibilityReduceMotionEnabled",
            "YES"
        ])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 4))
        let eligibility = app.staticTexts["Target held"]
        for _ in 0..<24 where !eligibility.isHittable {
            app.scrollViews.firstMatch.swipeUp()
        }
        XCTAssertTrue(eligibility.isHittable)
        XCTAssertTrue(app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS '14 complete days'")
        ).firstMatch.exists)
    }

    func testPhotoCandidateCorrectionConfirmationAndRecipeReuse() {
        let app = launch(arguments: ["-ui-completed"])
        openPhotoCapture(in: app)
        app.buttons["capture-mode-description"].tap()
        app.buttons["capture-occasion-dinner"].tap()
        let description = app.textFields["capture-meal-description"]
        description.tap()
        description.typeText("Grilled salmon, rice, and roasted broccoli")
        captureTask10("00-description-input")
        app.buttons["capture-mode-meal"].tap()
        XCTAssertEqual(
            app.textFields["capture-meal-description"].value as? String,
            "Grilled salmon, rice, and roasted broccoli"
        )

        XCTAssertTrue(app.descendants(matching: .any)["capture-meal-framing"].waitForExistence(timeout: 3))
        captureTask10("01-meal-framing")
        app.buttons["capture-camera"].tap()

        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["analysis-calorie-range"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["analysis-hidden-calorie-prompts"].exists)
        XCTAssertEqual(app.textFields["analysis-item-name-0"].value as? String, "Chicken grain bowl")
        XCTAssertTrue(app.staticTexts["low confidence"].exists)
        captureTask10("02-meal-candidate")

        let calories = app.textFields["analysis-item-calories-0"]
        scrollToHittable(calories, in: app)
        replaceNumericField(calories, deleting: 3, with: "680", in: app)
        scrollToHittable(app.buttons["Save correction"], in: app)
        app.buttons["Save correction"].tap()
        XCTAssertTrue(app.staticTexts["Correction saved"].waitForExistence(timeout: 3))
        captureTask10("03-meal-correction")

        app.buttons["Confirm meal"].tap()
        XCTAssertTrue(app.staticTexts["This meal is yours."].waitForExistence(timeout: 4))
        XCTAssertFalse(app.staticTexts["430–620 kcal"].exists)
        XCTAssertTrue(app.staticTexts["680 kcal"].exists)

        for _ in 0..<4 {
            app.swipeDown()
        }
        captureTask10("04-meal-confirmed")

        let recipeName = app.textFields["recipe-name"]
        scrollToHittable(recipeName, in: app)
        recipeName.tap()
        recipeName.typeText("Post-run bowl\n")
        scrollToHittable(app.buttons["Save as recipe"], in: app)
        app.buttons["Save as recipe"].tap()
        XCTAssertTrue(app.staticTexts["Saved Post-run bowl"].waitForExistence(timeout: 3))
        captureTask10("05-recipe-saved")

        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["680 kcal"].waitForExistence(timeout: 4))
        openPhotoCapture(in: app)
        let useRecipe = app.buttons["Use Post-run bowl"]
        scrollToHittable(useRecipe, in: app)
        useRecipe.tap()
        let loggedRecipeCalories = app.staticTexts.matching(NSPredicate(format: "label == '680 kcal'"))
        XCTAssertTrue(loggedRecipeCalories.element(boundBy: 1).waitForExistence(timeout: 4))
        captureTask10("06-recipe-used")
    }

    func testNutritionLabelServingMathStaysLocal() {
        let app = launch(arguments: ["-ui-completed"])
        openPhotoCapture(in: app)
        app.buttons["capture-mode-label"].tap()

        XCTAssertTrue(app.descendants(matching: .any)["capture-label-framing"].waitForExistence(timeout: 3))
        captureTask10("07-label-framing")
        app.buttons["capture-camera"].tap()

        XCTAssertTrue(app.staticTexts["Count what you ate."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["label-extracted-serving"].exists)
        XCTAssertEqual(app.textFields["label-consumed-servings"].value as? String, "1")
        captureTask10("08-label-candidate")

        let servings = app.textFields["label-consumed-servings"]
        scrollToHittable(servings, in: app)
        replaceNumericField(servings, deleting: 1, with: "101", in: app)
        scrollToHittable(app.buttons["Update servings"], in: app)
        app.buttons["Update servings"].tap()
        let servingsError = app.staticTexts["label-servings-error"]
        XCTAssertTrue(servingsError.waitForExistence(timeout: 3))
        XCTAssertEqual(servingsError.label, "Error: Enter a value from 0.01 to 100 servings.")

        replaceNumericField(servings, deleting: 3, with: "2.5", in: app)

        scrollToHittable(servings, in: app)
        scrollToHittable(app.buttons["Update servings"], in: app)
        app.buttons["Update servings"].tap()
        XCTAssertTrue(app.staticTexts["400 kcal"].waitForExistence(timeout: 3))
        captureTask10("09-label-servings")

        app.buttons["Confirm label meal"].tap()
        XCTAssertTrue(app.staticTexts["The label is counted."].waitForExistence(timeout: 4))
        captureTask10("10-label-confirmed")

        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["400 kcal"].waitForExistence(timeout: 4))
    }

    func testUnavailableAnalyzerPreservesPhotoAndOffersManualEntry() {
        let app = launch(arguments: ["-ui-completed", "-ui-analysis-unavailable"])
        openPhotoCapture(in: app)
        app.buttons["capture-camera"].tap()
        let enterManually = app.buttons["Enter manually"]
        XCTAssertTrue(enterManually.waitForExistence(timeout: 5))
        enterManually.tap()
        XCTAssertTrue(app.staticTexts["Log what you know."].waitForExistence(timeout: 4))
    }

    func testOfflineCaptureRelaunchesWithDurableDraftAndManualRetry() {
        var app = launch(arguments: ["-ui-completed", "-ui-analysis-offline"])
        openPhotoCapture(in: app)
        app.buttons["capture-camera"].tap()

        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Retry now"].exists)
        captureTask10("11-offline-safe")
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-completed", "-ui-keep-state"]
        app.launch()
        XCTAssertTrue(app.staticTexts["The photo is safe offline."].waitForExistence(timeout: 5))
        captureTask10("12-offline-relaunch")

        app.buttons["Retry now"].tap()
        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        captureTask10("13-manual-retry")
        XCTAssertEqual(app.textFields["analysis-item-name-0"].value as? String, "Chicken grain bowl")
    }

    func testCompletedCandidateRelaunchesForConfirmation() {
        var app = launch(arguments: ["-ui-completed"])
        openPhotoCapture(in: app)
        app.buttons["capture-camera"].tap()
        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(app.textFields["analysis-item-name-0"].value as? String, "Chicken grain bowl")
        app.terminate()

        app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-completed", "-ui-keep-state"]
        app.launch()

        XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 5))
        XCTAssertEqual(app.textFields["analysis-item-name-0"].value as? String, "Chicken grain bowl")
        captureTask10("14-completed-candidate-relaunch")
    }

    func testBarcodeCaptureOffersSimulatorFallbackAndRejectsInvalidGTIN() {
        let app = launch(arguments: ["-ui-completed"])
        openPhotoCapture(in: app)
        let scanBarcode = app.buttons["capture-scan-barcode"]
        scrollToHittable(scanBarcode, in: app)
        app.scrollViews.firstMatch.swipeUp()
        scanBarcode.tap()

        XCTAssertTrue(app.staticTexts["Scan the package."].waitForExistence(timeout: 4))
        XCTAssertTrue(app.descendants(matching: .any)["barcode-camera-unavailable"].exists)
        let barcode = app.textFields["barcode-manual-input"]
        barcode.tap()
        barcode.typeText("123")
        app.buttons["barcode-manual-lookup"].tap()

        XCTAssertTrue(
            app.staticTexts[
                "Error: Enter a valid 8, 12, 13, or 14 digit barcode, including its check digit."
            ].waitForExistence(timeout: 3)
        )
    }

    /// Capture now lives behind the log pill rather than a Today toolbar button.
    /// The Photo mode keeps the identifier and label the journey has always used.
    private func openPhotoCapture(in app: XCUIApplication) {
        let pill = app.descendants(matching: .any)["log-pill"].firstMatch
        XCTAssertTrue(pill.waitForExistence(timeout: 6))
        pill.tap()
        XCTAssertTrue(app.buttons["Analyze a meal"].waitForExistence(timeout: 4))
        app.buttons["Analyze a meal"].tap()
        let title = app.staticTexts["Show the whole meal."]
        XCTAssertTrue(title.waitForExistence(timeout: 5))
        XCTAssertTrue(title.isHittable)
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

    /// Today is identified by its hero rather than by a headline, since the
    /// redesign replaced the editorial title with the calorie card.
    private func assertOnToday(_ app: XCUIApplication, timeout: TimeInterval = 5) {
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: timeout))
    }

    private func scrollToHittable(
        _ element: XCUIElement,
        in app: XCUIApplication,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        let scrollView = app.scrollViews.firstMatch
        for _ in 0..<12 where !element.isHittable {
            scrollView.swipeUp()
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

    func testSettingsRequiresExactTypedDeleteAndReturnsToOnboarding() {
        let app = launch(arguments: ["-ui-completed"])
        openPreferences(in: app)
        // Health availability lives on Library itself; goal pace moved to Plan.
        XCTAssertTrue(app.staticTexts["Preferences"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.descendants(matching: .any)["settings-units"].exists)
        XCTAssertTrue(app.descendants(matching: .any)["settings-image-policy"].exists)
        let reset = app.buttons["settings-reset"]
        for _ in 0..<2 { app.scrollViews.firstMatch.swipeUp() }
        XCTAssertTrue(reset.isHittable)
        reset.tap()

        let confirmation = app.textFields["settings-reset-confirmation"]
        XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
        confirmation.tap()
        confirmation.typeText("delete")
        XCTAssertFalse(app.buttons["settings-reset-delete"].isEnabled)
        app.buttons["Cancel"].tap()
        XCTAssertFalse(confirmation.waitForExistence(timeout: 2))
        reset.tap()
        XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
        confirmation.tap()
        confirmation.typeText("DELETE")
        XCTAssertTrue(app.buttons["settings-reset-delete"].isEnabled)
        app.buttons["settings-reset-delete"].tap()

        XCTAssertTrue(app.staticTexts["Your health stays yours."].waitForExistence(timeout: 5))
    }

    /// The custom floating tab bar this used to guard against is gone; the system
    /// tab bar and its accessory own their safe area, and content is meant to
    /// scroll underneath them.
    ///
    /// The property still worth holding is the one a person actually feels: the
    /// last thing on each tab can be scrolled to and tapped, rather than sitting
    /// permanently trapped behind the bar.
    func testLastContentOnEachTabRemainsReachableBehindTheTabBar() {
        let app = launch(arguments: ["-ui-completed", "-ui-trends-eligible"])
        XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 6))

        assertReachableAfterScrolling(
            app.descendants(matching: .any).matching(
                NSPredicate(format: "identifier BEGINSWITH 'today-complete-'")
            ).firstMatch,
            in: app,
            screen: "Today"
        )

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-evidence"].waitForExistence(timeout: 6))
        assertReachableAfterScrolling(
            app.staticTexts.matching(
                NSPredicate(format: "label BEGINSWITH 'Fond used at least 14 complete days'")
            ).firstMatch,
            in: app,
            screen: "Trends"
        )

        app.tabBars.buttons["Plan"].tap()
        assertReachableAfterScrolling(
            app.descendants(matching: .any)["plan-scheduling-soon"].firstMatch,
            in: app,
            screen: "Plan"
        )

        app.tabBars.buttons["Library"].tap()
        assertReachableAfterScrolling(
            app.descendants(matching: .any)["library-preferences"].firstMatch,
            in: app,
            screen: "Library"
        )
    }

    private func assertReachableAfterScrolling(
        _ element: XCUIElement,
        in app: XCUIApplication,
        screen: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertTrue(
            element.waitForExistence(timeout: 6),
            "\(screen): the last content element never appeared",
            file: file,
            line: line
        )
        // Not `scrollViews.firstMatch`: Today's date rail is a horizontal scroll
        // view and matches first, so swiping it scrolls the days instead of the
        // page. Driving the app hits whichever scroll view is under the gesture.
        for _ in 0..<10 where !element.isHittable {
            app.swipeUp()
        }
        XCTAssertTrue(
            element.isHittable,
            "\(screen): the last content element stays trapped behind the tab bar",
            file: file,
            line: line
        )
    }

    func testTask11VisualMatrix() {
        let configurations: [(String, [String])] = [
            ("light-default", ["-AppleInterfaceStyle", "Light"]),
            ("dark-default", ["-AppleInterfaceStyle", "Dark"]),
            ("light-xxxl", [
                "-AppleInterfaceStyle",
                "Light",
                "-UIPreferredContentSizeCategoryName",
                "UICTContentSizeCategoryAccessibilityXXXL",
                "-UIAccessibilityReduceMotionEnabled",
                "YES",
            ]),
            ("dark-xxxl", [
                "-AppleInterfaceStyle",
                "Dark",
                "-UIPreferredContentSizeCategoryName",
                "UICTContentSizeCategoryAccessibilityXXXL",
                "-UIAccessibilityReduceMotionEnabled",
                "YES",
            ]),
        ]

        for (appearance, arguments) in configurations {
            XCUIDevice.shared.appearance = appearance.hasPrefix("dark") ? .dark : .light
            let prefix = "\(task11DeviceName)-\(appearance)"
            let app = launch(arguments: ["-ui-completed", "-ui-trends-eligible"] + arguments)
            XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 4))
            captureTask11("\(prefix)-today")

            app.tabBars.buttons["Today"].tap()
            XCTAssertTrue(app.descendants(matching: .any)["today-target"].waitForExistence(timeout: 4))
            // The eligible-trends fixture marks some days complete, so the row
            // reads either way depending on the seeded state.
            let completion = app.buttons.matching(
                NSPredicate(format: "label BEGINSWITH 'Mark day '")
            ).firstMatch
            for _ in 0..<6 where !completion.exists { app.swipeUp() }
            XCTAssertTrue(completion.waitForExistence(timeout: 4))
            captureTask11("\(prefix)-history")

            app.tabBars.buttons["Trends"].tap()
            XCTAssertTrue(app.staticTexts["Trends"].waitForExistence(timeout: 4))
            XCTAssertTrue(app.descendants(matching: .any)["weight-trend-chart"].waitForExistence(timeout: 4))
            XCTAssertTrue(app.descendants(matching: .any)["weight-trend-chart-summary"].exists)
            captureTask11("\(prefix)-trends")

            app.tabBars.buttons["Today"].tap()
            openPhotoCapture(in: app)
            captureTask11("\(prefix)-capture")
            app.buttons["capture-camera"].tap()
            XCTAssertTrue(app.staticTexts["Make the estimate yours."].waitForExistence(timeout: 6))
            captureTask11("\(prefix)-confirmation")
            app.buttons["Done"].tap()

            // The Settings gear is gone; Preferences lives under Library.
            openPreferences(in: app)
            XCTAssertTrue(app.staticTexts["Preferences"].waitForExistence(timeout: 4))
            captureTask11("\(prefix)-settings")
            if prefix == "iphone-17-pro-light-default" {
                let reset = app.buttons["settings-reset"]
                scrollToHittable(reset, in: app)
                reset.tap()
                let confirmation = app.textFields["settings-reset-confirmation"]
                XCTAssertTrue(confirmation.waitForExistence(timeout: 3))
                confirmation.tap()
                confirmation.typeText("DELETE")
                XCTAssertTrue(app.buttons["settings-reset-delete"].isEnabled)
                captureTask11("iphone-17-pro-light-default-settings-reset-confirmation")
                app.buttons["Cancel"].tap()
            }
            app.terminate()

            let onboarding = launch(arguments: ["-ui-health-denied"] + arguments)
            XCTAssertTrue(onboarding.staticTexts["Your health stays yours."].waitForExistence(timeout: 4))
            captureTask11("\(prefix)-onboarding")
            onboarding.terminate()
        }
    }

    func testTrendsEmptyStateDirectsTheNextAction() {
        let app = launch(arguments: ["-ui-completed"])

        app.tabBars.buttons["Trends"].tap()
        XCTAssertTrue(app.descendants(matching: .any)["trends-empty"].waitForExistence(timeout: 4))
        XCTAssertTrue(app.staticTexts["A pattern needs complete days."].exists)
    }

    private var task11DeviceName: String {
        let rawName = ProcessInfo.processInfo.environment["SIMULATOR_DEVICE_NAME"] ?? "simulator"
        return rawName.lowercased().replacingOccurrences(
            of: "[^a-z0-9]+",
            with: "-",
            options: .regularExpression
        ).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
    }

    private var verificationArguments: [String] {
        ["-ui-testing", "-verification-storage-id", verificationStorageID]
    }

    private func launch(arguments: [String]) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchArguments = verificationArguments + ["-ui-reset"] + arguments
        app.launch()
        return app
    }

    private func advanceToPace(in app: XCUIApplication) {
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
                .appending(path: ".superpowers/sdd/task-5-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

    private func captureTask6(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-6-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

    private func captureTask7(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-7-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

    private func captureTask10(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-10-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

    private func captureTask11(
        _ name: String,
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        do {
            let repository = URL(fileURLWithPath: #filePath)
                .deletingLastPathComponent()
                .deletingLastPathComponent()
            let directory = repository
                .appending(path: ".superpowers/sdd/task-11-screenshots", directoryHint: .isDirectory)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            try XCUIScreen.main.screenshot().pngRepresentation.write(
                to: directory.appending(path: "\(name).png")
            )
        } catch {
            XCTFail("Could not write screenshot: \(error)", file: file, line: line)
        }
    }

}
